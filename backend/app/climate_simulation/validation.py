from __future__ import annotations

from datetime import datetime, timezone
from typing import Any

from app.climate_simulation.intervention_models import CoolScenarioRecord, InterventionConfig
from app.climate_simulation.scenario_engine import simulate_cool_scenario
from app.climate_simulation.surface_energy import compute_cool_roof_energy_reduction_kw


def run_cool_validation_experiments() -> list[dict[str, Any]]:
    now = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    base_rec = CoolScenarioRecord(
        scenario_id="exp-tmp",
        name="Experiment Temp",
        locality_id="central-kolkata",
        growth_horizon="year_5",
        interventions=[],
        created_utc=now,
        updated_utc=now,
    )

    # C1: Cool Roof Sensitivity across albedos
    c1_rows = []
    for alb in (0.45, 0.60, 0.75, 0.85):
        e = compute_cool_roof_energy_reduction_kw(25000.0, 0.20, alb, 650.0)
        c1_rows.append({"target_albedo": alb, "rejected_kw": e["shortwave_energy_rejected_kw"]})

    # C2: Tree Canopy Growth across horizons
    tree_rec = base_rec.model_copy(
        update={
            "interventions": [
                InterventionConfig(id="c2-t", type="tree_planting", label="500 Trees", tree_count=500)
            ]
        }
    )
    c2_rows = []
    for hor in ("year_1", "year_3", "year_5", "year_10", "mature"):
        res = simulate_cool_scenario(tree_rec, horizon_override=hor)  # type: ignore[arg-type]
        c2_rows.append(
            {
                "horizon": hor,
                "shade_m2": res["urban_environment"]["new_shade_coverage_m2"],
                "lst_delta_c": res["thermal_indicators"]["lst_delta_c"],
            }
        )

    # C3: Mixed vs Single Intervention
    roof_res = simulate_cool_scenario(
        base_rec.model_copy(
            update={
                "interventions": [
                    InterventionConfig(id="c3-r", type="cool_roofs", label="25k Cool Roof", roof_area_m2=25000)
                ]
            }
        )
    )
    mixed_res = simulate_cool_scenario(
        base_rec.model_copy(
            update={
                "interventions": [
                    InterventionConfig(id="c3-t", type="tree_planting", label="500 Trees", tree_count=500),
                    InterventionConfig(id="c3-r", type="cool_roofs", label="25k Cool Roof", roof_area_m2=25000),
                ]
            }
        )
    )

    # C4: Spatial Distribution (Central Kolkata vs Citywide)
    city_res = simulate_cool_scenario(
        tree_rec.model_copy(update={"locality_id": None})
    )

    # C5: Uncertainty Sensitivity
    unc = mixed_res["uncertainty"]

    return [
        {
            "experiment_id": "C1-cool-roof-sensitivity",
            "title": "C1 — Cool Roof Albedo Sensitivity",
            "category": "PHYSICALLY_CALCULATED_INDICATOR",
            "results": c1_rows,
            "note": "Shortwave energy rejected at building scale scales linearly with delta albedo.",
        },
        {
            "experiment_id": "C2-tree-canopy-growth",
            "title": "C2 — Tree Canopy Growth Horizon",
            "category": "EXPLORATORY_SCENARIO_ESTIMATE",
            "results": c2_rows,
            "note": "Year 1 shade is 14% of mature canopy; trees do not provide instant mature cooling.",
        },
        {
            "experiment_id": "C3-mixed-interventions",
            "title": "C3 — Single vs Mixed Adaptation Strategy",
            "category": "MODELLED_COUNTERFACTUAL_ESTIMATE",
            "results": {
                "cool_roof_only_lst_delta_c": roof_res["thermal_indicators"]["lst_delta_c"],
                "mixed_lst_delta_c": mixed_res["thermal_indicators"]["lst_delta_c"],
            },
            "note": "Combined vegetation + reflective roofs target both ground/canopy and rooftop surfaces.",
        },
        {
            "experiment_id": "C4-spatial-distribution",
            "title": "C4 — Concentrated Hotspot vs Citywide",
            "category": "MODELLED_COUNTERFACTUAL_ESTIMATE",
            "results": {
                "central_kolkata_lst_delta_c": c2_rows[2]["lst_delta_c"],
                "citywide_lst_delta_c": city_res["thermal_indicators"]["lst_delta_c"],
            },
            "note": "Concentrating 500 trees in one locality produces higher local density than citywide dispersion.",
        },
        {
            "experiment_id": "C5-uncertainty-sensitivity",
            "title": "C5 — Monte Carlo Uncertainty Sensitivity",
            "category": "ASSUMPTION_SENSITIVITY",
            "results": unc,
            "note": "P10–P90 spread reflects user-defined albedo, survival, and cost assumptions.",
        },
    ]
