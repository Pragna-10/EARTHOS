from __future__ import annotations

import json
from pathlib import Path
from typing import Any, Optional

from app.climate_simulation.intervention_models import CoolScenarioCreate, InterventionConfig
from app.climate_simulation.scenario_engine import create_cool_scenario
from app.optimization.optimizer import solve_budget_optimization
from app.optimization.schemas import OptimizationRequest, OptimizationResult
from app.optimization.sensitivity_analysis import run_cost_and_robustness_sensitivity

OPT_RESULTS_FILE = Path(__file__).resolve().parent.parent.parent / "models_registry" / "optimize_results.json"


def _load_results() -> list[OptimizationResult]:
    if not OPT_RESULTS_FILE.exists():
        return []
    with OPT_RESULTS_FILE.open("r", encoding="utf-8") as f:
        return [OptimizationResult(**item) for item in json.load(f)]


def _save_results(items: list[OptimizationResult]) -> None:
    OPT_RESULTS_FILE.parent.mkdir(parents=True, exist_ok=True)
    with OPT_RESULTS_FILE.open("w", encoding="utf-8") as f:
        json.dump([i.model_dump() for i in items], f, indent=2)


def store_optimization_result(res: OptimizationResult) -> OptimizationResult:
    items = _load_results()
    items.insert(0, res)
    _save_results(items[:30])
    return res


def get_optimization_result(result_id: str) -> Optional[OptimizationResult]:
    return next((r for r in _load_results() if r.result_id == result_id), None)


def approve_and_save_to_cool(result_id: str) -> Optional[dict[str, Any]]:
    items = _load_results()
    for idx, res in enumerate(items):
        if res.result_id == result_id:
            updated = res.model_copy(update={"approval_status": "approved"})
            items[idx] = updated
            _save_results(items)

            # Group by first locality or citywide
            interventions: list[InterventionConfig] = []
            for a in res.selected_allocations:
                if a.intervention_type == "tree_planting":
                    interventions.append(
                        InterventionConfig(
                            id=a.candidate_id,
                            type="tree_planting",
                            label=f"{int(a.quantity)} Trees ({a.locality_name})",
                            tree_count=int(a.quantity),
                        )
                    )
                elif a.intervention_type in ("cool_roofs", "green_roofs"):
                    interventions.append(
                        InterventionConfig(
                            id=a.candidate_id,
                            type=a.intervention_type,  # type: ignore[arg-type]
                            label=f"{a.quantity:,.0f} m² {a.intervention_type} ({a.locality_name})",
                            roof_area_m2=a.quantity,
                        )
                    )
                elif a.intervention_type == "permeable_surfaces":
                    interventions.append(
                        InterventionConfig(
                            id=a.candidate_id,
                            type="permeable_surfaces",
                            label=f"{a.quantity:,.0f} m² Permeable ({a.locality_name})",
                            surface_area_m2=a.quantity,
                        )
                    )
            cool_rec = create_cool_scenario(
                CoolScenarioCreate(
                    name=f"Optimized ₹{res.budget_inr:,.0f} ({res.objective})",
                    locality_id=None,
                    growth_horizon="year_5",
                    interventions=interventions,
                )
            )
            return {"result": updated.model_dump(), "cool_scenario_id": cool_rec.scenario_id}
    return None


def result_to_geojson(res: OptimizationResult) -> dict[str, Any]:
    return {
        "type": "FeatureCollection",
        "properties": {
            "result_id": res.result_id,
            "solver_status": res.solver_status,
            "budget_inr": res.budget_inr,
            "allocated_budget_inr": res.allocated_budget_inr,
        },
        "features": [
            {
                "type": "Feature",
                "properties": {
                    "candidate_id": a.candidate_id,
                    "locality": a.locality_name,
                    "intervention_type": a.intervention_type,
                    "quantity": a.quantity,
                    "unit": a.unit_name,
                    "initial_cost_inr": a.initial_cost_inr,
                    "shade_m2": a.shade_m2,
                },
                "geometry": {"type": "Point", "coordinates": [a.longitude, a.latitude]},
            }
            for a in res.selected_allocations
        ],
    }


def run_optimization_experiments() -> list[dict[str, Any]]:
    base_req = OptimizationRequest(budget_inr=500_000.0, objective="balanced")
    opt_res = solve_budget_optimization(base_req)
    sens = run_cost_and_robustness_sensitivity(base_req)
    eq_res = solve_budget_optimization(OptimizationRequest(budget_inr=500_000.0, objective="equity_aware"))
    therm_res = solve_budget_optimization(OptimizationRequest(budget_inr=500_000.0, objective="thermal_adaptation"))

    return [
        {
            "experiment_id": "O1-optimized-vs-equal",
            "title": "O1 — OR-Tools Optimized vs Equal Allocation",
            "result": f"Optimized thermal score: {opt_res.summary.total_thermal_score} vs Equal: {opt_res.baselines[0].total_thermal_score}.",
        },
        {
            "experiment_id": "O2-optimized-vs-hotspot",
            "title": "O2 — Multi-Criteria vs Highest Hotspot First",
            "result": f"Optimized covers {opt_res.summary.localities_covered} localities vs Hotspot-first {opt_res.baselines[1].localities_covered} localities.",
        },
        {
            "experiment_id": "O3-intervention-diversity",
            "title": "O3 — Intervention Diversity Impact",
            "result": f"Selected {opt_res.summary.interventions_selected} diverse interventions (Shade {opt_res.summary.total_shade_m2} m², Stormwater {opt_res.summary.total_stormwater_l} L).",
        },
        {
            "experiment_id": "O4-budget-sensitivity",
            "title": "O4 — Budget Sweep (₹1L, ₹5L, ₹10L, ₹25L)",
            "result": f"Evaluated {len(sens['budget_sweep'])} budget tiers.",
            "sweep": sens["budget_sweep"],
        },
        {
            "experiment_id": "O5-equity-constraints",
            "title": "O5 — Equity-Aware vs Thermal-Only Allocation",
            "result": f"Equity thermal score: {eq_res.summary.total_thermal_score} vs Thermal-only: {therm_res.summary.total_thermal_score}.",
        },
        {
            "experiment_id": "O6-cost-uncertainty",
            "title": "O6 — Cost +20% Sensitivity",
            "result": f"At +20% cost: ₹{sens['cost_plus_20_pct_inr']:,.0f} (Within budget: {sens['remains_within_budget_at_plus_20_pct']}).",
        },
        {
            "experiment_id": "O7-robustness",
            "title": "O7 — Monte Carlo Feasibility Robustness",
            "result": f"Remained within ₹5L budget in {sens['budget_feasibility_rate_pct']}% of {sens['monte_carlo_trials']} perturbed trials.",
        },
    ]
