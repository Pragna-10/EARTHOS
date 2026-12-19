from __future__ import annotations

from typing import Any

from app.climate_simulation.scenario_engine import get_cool_scenario, simulate_cool_scenario


def compare_cool_scenarios(scenario_ids: list[str]) -> dict[str, Any]:
    """
    Compares multiple COOL scenarios side-by-side showing trade-offs in
    physical coverage, thermal indicators, uncertainty, and INR lifecycle cost
    without declaring a single winner based on one metric.
    """
    rows: list[dict[str, Any]] = []
    for sid in scenario_ids:
        rec = get_cool_scenario(sid)
        if not rec:
            continue
        res = simulate_cool_scenario(rec)
        rows.append(
            {
                "scenario_id": rec.scenario_id,
                "scenario_name": rec.name,
                "locality_id": rec.locality_id or "citywide",
                "growth_horizon": rec.growth_horizon,
                "lst_delta_c": res["thermal_indicators"]["lst_delta_c"],
                "air_temp_delta_c": res["thermal_indicators"]["air_temp_delta_c"],
                "uncertainty_p10_c": res["uncertainty"]["lst_delta_p10_c"],
                "uncertainty_p90_c": res["uncertainty"]["lst_delta_p90_c"],
                "new_shade_m2": res["urban_environment"]["new_shade_coverage_m2"],
                "treated_cool_roof_m2": res["urban_environment"]["treated_cool_roof_m2"],
                "treated_green_roof_m2": res["urban_environment"]["treated_green_roof_m2"],
                "stormwater_retained_l": res["environmental_indicators"]["stormwater_retention_liters_25mm"],
                "initial_investment_inr": res["financial_indicators"]["initial_investment_inr"],
                "annual_maintenance_inr": res["financial_indicators"]["annual_maintenance_inr"],
                "lifecycle_cost_inr": res["financial_indicators"]["lifecycle_cost_inr"],
            }
        )

    return {
        "scenarios": rows,
        "tradeoff_note": (
            "Strategies involve trade-offs across capital cost, maintenance, stormwater co-benefits, "
            "and time-to-maturity; no single metric determines an optimal strategy."
        ),
    }
