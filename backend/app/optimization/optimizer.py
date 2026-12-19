from __future__ import annotations

import uuid
from datetime import datetime, timezone

from ortools.linear_solver import pywraplp

from app.optimization.baseline_strategies import compute_baseline_strategies
from app.optimization.intervention_candidates import generate_optimization_candidates
from app.optimization.schemas import (
    CandidateIntervention,
    OptimizationRequest,
    OptimizationResult,
    SelectedAllocationItem,
    StrategySummary,
)


def solve_budget_optimization(req: OptimizationRequest) -> OptimizationResult:
    candidates = generate_optimization_candidates(req.study_locality_id)
    baselines = compute_baseline_strategies(candidates, req)
    now_iso = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    result_id = f"opt-{uuid.uuid4().hex[:8]}"

    solver = pywraplp.Solver.CreateSolver("SCIP") or pywraplp.Solver.CreateSolver("CBC")
    if solver is None:
        raise RuntimeError("OR-Tools MIP solver (SCIP/CBC) unavailable.")

    # Decision variables: q[c] quantity, y[c] binary selection
    q_vars: dict[str, pywraplp.Variable] = {}
    y_vars: dict[str, pywraplp.Variable] = {}

    for c in candidates:
        q_vars[c.candidate_id] = solver.NumVar(0.0, c.max_quantity, f"q_{c.candidate_id}")
        y_vars[c.candidate_id] = solver.BoolVar(f"y_{c.candidate_id}")

        # Semi-continuous link: min_step * y <= q <= max_quantity * y
        solver.Add(q_vars[c.candidate_id] <= c.max_quantity * y_vars[c.candidate_id])
        solver.Add(q_vars[c.candidate_id] >= c.min_step * y_vars[c.candidate_id])

        if c.candidate_id in req.excluded_candidate_ids:
            solver.Add(y_vars[c.candidate_id] == 0)
        if c.candidate_id in req.locked_candidate_ids and c.candidate_id not in req.excluded_candidate_ids:
            solver.Add(y_vars[c.candidate_id] == 1)

    # 1. Capital budget constraint
    solver.Add(
        solver.Sum(c.unit_cost_inr * q_vars[c.candidate_id] for c in candidates) <= req.budget_inr
    )

    # 2. Optional annual maintenance budget constraint
    if req.annual_maintenance_budget_inr is not None:
        solver.Add(
            solver.Sum(c.annual_maintenance_inr * q_vars[c.candidate_id] for c in candidates)
            <= req.annual_maintenance_budget_inr
        )

    # 3. Spatial land & rooftop mutual-exclusion caps per locality
    by_loc: dict[str, list[CandidateIntervention]] = {}
    by_type: dict[str, list[CandidateIntervention]] = {}
    for c in candidates:
        by_loc.setdefault(c.locality_id, []).append(c)
        by_type.setdefault(c.intervention_type, []).append(c)

    for loc_id, cands in by_loc.items():
        roof_cands = [c for c in cands if c.intervention_type in ("cool_roofs", "green_roofs")]
        if roof_cands:
            solver.Add(
                solver.Sum(q_vars[c.candidate_id] for c in roof_cands)
                <= roof_cands[0].eligible_area_m2
            )
        open_cands = [
            c
            for c in cands
            if c.intervention_type in ("tree_planting", "shaded_corridors", "permeable_surfaces")
        ]
        if open_cands:
            solver.Add(
                solver.Sum(
                    (45.0 if c.intervention_type == "tree_planting" else 1.0)
                    * q_vars[c.candidate_id]
                    for c in open_cands
                )
                <= open_cands[0].eligible_area_m2
            )

    # 4. Geographic coverage constraint
    loc_selected: dict[str, pywraplp.Variable] = {}
    for loc_id, cands in by_loc.items():
        lv = solver.BoolVar(f"loc_{loc_id}")
        loc_selected[loc_id] = lv
        solver.Add(lv <= solver.Sum(y_vars[c.candidate_id] for c in cands))
    eff_min_locs = min(req.min_localities_covered, len(by_loc))
    if eff_min_locs > 0:
        solver.Add(solver.Sum(loc_selected.values()) >= eff_min_locs)

    # 5. Intervention diversity constraint
    if req.require_intervention_diversity and len(by_type) >= 2:
        type_selected: dict[str, pywraplp.Variable] = {}
        for t_name, cands in by_type.items():
            tv = solver.BoolVar(f"type_{t_name}")
            type_selected[t_name] = tv
            solver.Add(tv <= solver.Sum(y_vars[c.candidate_id] for c in cands))
        solver.Add(solver.Sum(type_selected.values()) >= 2)

    # 6. Max interventions constraint
    solver.Add(solver.Sum(y_vars.values()) <= req.max_interventions)

    # Objective function
    if req.objective == "minimum_cost":
        solver.Add(
            solver.Sum(c.shade_m2_per_unit * q_vars[c.candidate_id] for c in candidates)
            >= req.target_shade_m2
        )
        solver.Minimize(solver.Sum(c.unit_cost_inr * q_vars[c.candidate_id] for c in candidates))
    elif req.objective == "thermal_adaptation":
        solver.Maximize(
            solver.Sum(c.thermal_benefit_per_unit * q_vars[c.candidate_id] for c in candidates)
        )
    elif req.objective == "environmental_cobenefits":
        solver.Maximize(
            solver.Sum(
                (c.shade_m2_per_unit / 20.0 + c.stormwater_l_per_unit / 100.0)
                * q_vars[c.candidate_id]
                for c in candidates
            )
        )
    elif req.objective == "equity_aware":
        solver.Maximize(
            solver.Sum(
                c.thermal_benefit_per_unit * c.equity_multiplier * q_vars[c.candidate_id]
                for c in candidates
            )
        )
    else:
        # Balanced multi-objective with explicit normalized weights
        w_sum = (req.weight_thermal + req.weight_cobenefit + req.weight_equity) or 1.0
        wt = req.weight_thermal / w_sum
        wc = req.weight_cobenefit / w_sum
        we = req.weight_equity / w_sum
        solver.Maximize(
            solver.Sum(
                (
                    wt * c.thermal_benefit_per_unit
                    + wc * (c.shade_m2_per_unit / 250.0 + c.stormwater_l_per_unit / 1500.0)
                    + we * (c.thermal_benefit_per_unit * c.equity_multiplier)
                )
                * q_vars[c.candidate_id]
                for c in candidates
            )
        )

    status_code = solver.Solve()

    if status_code not in (pywraplp.Solver.OPTIMAL, pywraplp.Solver.FEASIBLE):
        reason = (
            f"Problem is INFEASIBLE under budget ₹{req.budget_inr:,.0f}, "
            f"min_localities={eff_min_locs}, diversity={req.require_intervention_diversity}"
            + (f", target_shade={req.target_shade_m2} m²" if req.objective == "minimum_cost" else "")
            + ". Relax budget, min_localities, or target shade."
        )
        return OptimizationResult(
            result_id=result_id,
            solver_name="OR-Tools SCIP/CBC MIP",
            solver_status="INFEASIBLE",
            objective=req.objective,
            budget_inr=req.budget_inr,
            allocated_budget_inr=0.0,
            unallocated_budget_inr=req.budget_inr,
            annual_maintenance_inr=0.0,
            lifecycle_cost_inr=0.0,
            selected_allocations=[],
            rejected_count=len(candidates),
            summary=StrategySummary(
                strategy_name="OR-Tools Optimized (Infeasible)",
                total_initial_cost_inr=0.0,
                annual_maintenance_inr=0.0,
                lifecycle_cost_inr=0.0,
                localities_covered=0,
                interventions_selected=0,
                total_shade_m2=0.0,
                total_stormwater_l=0.0,
                total_thermal_score=0.0,
                constraint_violations=[reason],
            ),
            baselines=baselines,
            binding_constraints=["budget_cap" if req.budget_inr < 100000 else "feasibility_conflict"],
            infeasibility_reason=reason,
            explanation=[reason],
            created_utc=now_iso,
            request_params=req.model_dump(),
        )

    selected: list[SelectedAllocationItem] = []
    alloc_cost = 0.0
    ann_maint = 0.0
    life_cost = 0.0
    total_shade = 0.0
    total_storm = 0.0
    total_therm = 0.0
    sel_locs: set[str] = set()

    for c in candidates:
        qty = float(q_vars[c.candidate_id].solution_value())
        if qty < 1e-3:
            continue
        qty_r = round(qty, 1)
        cap = round(qty_r * c.unit_cost_inr, 0)
        ann = round(qty_r * c.annual_maintenance_inr, 0)
        life = round(cap + ann * c.lifetime_years, 0)
        sh = round(qty_r * c.shade_m2_per_unit, 1)
        st = round(qty_r * c.stormwater_l_per_unit, 0)
        th = round(qty_r * c.thermal_benefit_per_unit, 3)

        alloc_cost += cap
        ann_maint += ann
        life_cost += life
        total_shade += sh
        total_storm += st
        total_therm += th
        sel_locs.add(c.locality_id)

        selected.append(
            SelectedAllocationItem(
                candidate_id=c.candidate_id,
                locality_id=c.locality_id,
                locality_name=c.locality_name,
                latitude=c.latitude,
                longitude=c.longitude,
                intervention_type=c.intervention_type,
                quantity=qty_r,
                unit_name=c.unit_name,
                initial_cost_inr=cap,
                annual_maintenance_inr=ann,
                lifecycle_cost_inr=life,
                shade_m2=sh,
                stormwater_l=st,
                thermal_score=th,
                reason=(
                    f"Selected under '{req.objective}' objective (baseline LST {c.baseline_lst_c}°C, "
                    f"equity mult {c.equity_multiplier})."
                ),
            )
        )

    binding: list[str] = []
    if req.budget_inr - alloc_cost < 5000.0:
        binding.append("Capital budget cap is binding")
    if len(sel_locs) == eff_min_locs:
        binding.append(f"Minimum locality coverage ({eff_min_locs}) is binding")

    explanation = [
        f"OR-Tools MIP solver found {'OPTIMAL' if status_code == pywraplp.Solver.OPTIMAL else 'FEASIBLE'} allocation.",
        f"Allocated ₹{alloc_cost:,.0f} of ₹{req.budget_inr:,.0f} across {len(selected)} interventions in {len(sel_locs)} Kolkata localities.",
        "All land, rooftop mutual-exclusion, diversity, and geographic coverage constraints satisfied.",
    ]

    return OptimizationResult(
        result_id=result_id,
        solver_name="OR-Tools SCIP/CBC MIP",
        solver_status="OPTIMAL" if status_code == pywraplp.Solver.OPTIMAL else "FEASIBLE",
        objective=req.objective,
        budget_inr=req.budget_inr,
        allocated_budget_inr=round(alloc_cost, 0),
        unallocated_budget_inr=round(max(0.0, req.budget_inr - alloc_cost), 0),
        annual_maintenance_inr=round(ann_maint, 0),
        lifecycle_cost_inr=round(life_cost, 0),
        selected_allocations=selected,
        rejected_count=len(candidates) - len(selected),
        summary=StrategySummary(
            strategy_name="OR-Tools Optimized Strategy",
            total_initial_cost_inr=round(alloc_cost, 0),
            annual_maintenance_inr=round(ann_maint, 0),
            lifecycle_cost_inr=round(life_cost, 0),
            localities_covered=len(sel_locs),
            interventions_selected=len(selected),
            total_shade_m2=round(total_shade, 1),
            total_stormwater_l=round(total_storm, 0),
            total_thermal_score=round(total_therm, 3),
            constraint_violations=[],
        ),
        baselines=baselines,
        binding_constraints=binding,
        explanation=explanation,
        created_utc=now_iso,
        request_params=req.model_dump(),
    )
