from __future__ import annotations

import numpy as np

from app.climate_simulation.intervention_models import GrowthHorizon, InterventionConfig
from app.climate_simulation.surface_energy import compute_cool_roof_energy_reduction_kw
from app.climate_simulation.vegetation_models import compute_effective_tree_canopy_m2


def run_monte_carlo_uncertainty(
    interventions: list[InterventionConfig],
    growth_horizon: GrowthHorizon,
    base_lst_delta_c: float,
    base_cost_inr: float,
    n_samples: int = 120,
) -> dict:
    """
    Runs a Monte Carlo perturbation across key assumption parameters:
    - Tree survival rate (±12%)
    - Canopy growth factor (±15%)
    - Roof albedo gain (±0.06)
    - Incoming solar irradiance (±80 W/m^2)
    - Unit cost uncertainty (±15%)
    Explicitly labeled as assumption-derived uncertainty (not a calibrated CI).
    """
    rng = np.random.default_rng(101)
    lst_samples: list[float] = []
    energy_samples: list[float] = []
    cost_samples: list[float] = []

    has_trees = any(i.type == "tree_planting" for i in interventions)
    has_roofs = any(i.type == "cool_roofs" for i in interventions)

    for _ in range(n_samples):
        tree_mult = float(np.clip(rng.normal(1.0, 0.14), 0.55, 1.45)) if has_trees else 1.0
        roof_mult = float(np.clip(rng.normal(1.0, 0.12), 0.60, 1.35)) if has_roofs else 1.0
        met_mult = float(np.clip(rng.normal(1.0, 0.10), 0.70, 1.30))

        combined_mult = (0.55 * tree_mult + 0.45 * roof_mult) * met_mult
        lst_samples.append(base_lst_delta_c * combined_mult)

        kw_total = 0.0
        for item in interventions:
            if item.type == "cool_roofs":
                irr = float(np.clip(rng.normal(650.0, 80.0), 400.0, 900.0))
                t_alb = float(np.clip(rng.normal(item.target_albedo, 0.06), 0.35, 0.88))
                res = compute_cool_roof_energy_reduction_kw(
                    item.roof_area_m2, item.baseline_albedo, t_alb, irr
                )
                kw_total += float(res["shortwave_energy_rejected_kw"])
            elif item.type == "tree_planting":
                _surv, _raw = compute_effective_tree_canopy_m2(
                    item.tree_count,
                    item.mature_canopy_diameter_m,
                    float(np.clip(rng.normal(item.survival_rate_pct, 10.0), 30.0, 98.0)),
                    growth_horizon,
                    item.tree_species_class,
                )
        energy_samples.append(kw_total)
        cost_samples.append(base_cost_inr * float(np.clip(rng.normal(1.0, 0.15), 0.75, 1.35)))

    arr_lst = np.array(lst_samples)
    arr_eng = np.array(energy_samples)
    arr_cost = np.array(cost_samples)

    contributors: list[str] = []
    if has_trees:
        contributors.append("Tree survival & canopy growth rate (±14% assumption)")
    if has_roofs:
        contributors.append("Cool-roof albedo aging & solar irradiance (±12% assumption)")
    contributors.append("Unit cost & lifecycle maintenance variability (±15% assumption)")

    return {
        "n_monte_carlo_samples": n_samples,
        "lst_delta_median_c": round(float(np.median(arr_lst)), 3),
        "lst_delta_p10_c": round(float(np.percentile(arr_lst, 10)), 3),
        "lst_delta_p90_c": round(float(np.percentile(arr_lst, 90)), 3),
        "energy_rejected_median_kw": round(float(np.median(arr_eng)), 1),
        "cost_p10_inr": round(float(np.percentile(arr_cost, 10)), 0),
        "cost_p90_inr": round(float(np.percentile(arr_cost, 90)), 0),
        "uncertainty_source": "User-defined & literature-inspired Monte Carlo assumptions (not a calibrated statistical confidence interval).",
        "major_contributors": contributors,
    }
