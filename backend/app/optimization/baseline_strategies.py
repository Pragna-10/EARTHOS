from __future__ import annotations

from app.optimization.schemas import (
    CandidateIntervention,
    OptimizationRequest,
    StrategySummary,
)


def _evaluate_allocation_dict(
    name: str,
    allocs: dict[str, float],
    cand_map: dict[str, CandidateIntervention],
    req: OptimizationRequest,
) -> StrategySummary:
    total_cost = 0.0
    ann_maint = 0.0
    life_cost = 0.0
    shade = 0.0
    storm = 0.0
    therm = 0.0
    locs: set[str] = set()
    types: set[str] = set()

    for cid, qty in allocs.items():
        if qty <= 0:
            continue
        c = cand_map[cid]
        cap = qty * c.unit_cost_inr
        ann = qty * c.annual_maintenance_inr
        total_cost += cap
        ann_maint += ann
        life_cost += cap + ann * c.lifetime_years
        shade += qty * c.shade_m2_per_unit
        storm += qty * c.stormwater_l_per_unit
        therm += qty * c.thermal_benefit_per_unit
        locs.add(c.locality_id)
        types.add(c.intervention_type)

    violations: list[str] = []
    if len(locs) < req.min_localities_covered:
        violations.append(f"Covers {len(locs)} localities (< min {req.min_localities_covered})")
    if req.require_intervention_diversity and len(types) < 2:
        violations.append(f"Only {len(types)} intervention type(s) (< 2 required)")

    return StrategySummary(
        strategy_name=name,
        total_initial_cost_inr=round(total_cost, 0),
        annual_maintenance_inr=round(ann_maint, 0),
        lifecycle_cost_inr=round(life_cost, 0),
        localities_covered=len(locs),
        interventions_selected=sum(1 for q in allocs.values() if q > 0),
        total_shade_m2=round(shade, 1),
        total_stormwater_l=round(storm, 0),
        total_thermal_score=round(therm, 3),
        constraint_violations=violations,
    )


def compute_baseline_strategies(
    candidates: list[CandidateIntervention],
    req: OptimizationRequest,
) -> list[StrategySummary]:
    cand_map = {c.candidate_id: c for c in candidates}
    eligible = [c for c in candidates if c.candidate_id not in req.excluded_candidate_ids]
    budget = req.budget_inr

    # Baseline 1: Equal allocation across localities (pick 1st candidate per locality)
    by_loc: dict[str, list[CandidateIntervention]] = {}
    for c in eligible:
        by_loc.setdefault(c.locality_id, []).append(c)

    equal_alloc: dict[str, float] = {}
    if by_loc:
        per_loc_budget = budget / len(by_loc)
        for _loc, cands in by_loc.items():
            c = cands[0]
            qty = min(c.max_quantity, per_loc_budget / c.unit_cost_inr)
            if qty >= c.min_step:
                equal_alloc[c.candidate_id] = round(qty, 1)

    # Baseline 2: Highest hotspot first (sort by baseline_lst_c desc)
    hotspot_alloc: dict[str, float] = {}
    rem = budget
    for c in sorted(eligible, key=lambda x: x.baseline_lst_c, reverse=True):
        if rem < c.min_step * c.unit_cost_inr:
            continue
        qty = min(c.max_quantity, rem / c.unit_cost_inr)
        if qty >= c.min_step:
            hotspot_alloc[c.candidate_id] = round(qty, 1)
            rem -= qty * c.unit_cost_inr

    # Baseline 3: Lowest cost per unit first
    cheap_alloc: dict[str, float] = {}
    rem = budget
    for c in sorted(eligible, key=lambda x: x.unit_cost_inr):
        if rem < c.min_step * c.unit_cost_inr:
            continue
        qty = min(c.max_quantity, rem / c.unit_cost_inr)
        if qty >= c.min_step:
            cheap_alloc[c.candidate_id] = round(qty, 1)
            rem -= qty * c.unit_cost_inr

    return [
        _evaluate_allocation_dict("Baseline 1: Equal Allocation", equal_alloc, cand_map, req),
        _evaluate_allocation_dict("Baseline 2: Highest Hotspot First", hotspot_alloc, cand_map, req),
        _evaluate_allocation_dict("Baseline 3: Lowest Cost First", cheap_alloc, cand_map, req),
    ]
