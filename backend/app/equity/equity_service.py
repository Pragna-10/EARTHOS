from __future__ import annotations

import math
from typing import Any

import numpy as np
from pydantic import BaseModel, Field

from app.optimization.optimizer import solve_budget_optimization
from app.optimization.schemas import OptimizationRequest
from services.kolkata_data import KOLKATA_LOCALITIES
from services.predict_features import GREEN_SPACE_POINTS_KM, build_kolkata_feature_dataframe
from services.kolkata_data import lat_lon_to_local_km


class EquityWeightsBody(BaseModel):
    exposure_weight: float = Field(default=0.40, ge=0.0, le=1.0)
    sensitivity_weight: float = Field(default=0.30, ge=0.0, le=1.0)
    adaptive_capacity_weight: float = Field(default=0.30, ge=0.0, le=1.0)


def _gini(values: list[float]) -> float:
    arr = np.sort(np.array(values, dtype=float))
    n = len(arr)
    if n == 0 or np.sum(arr) == 0:
        return 0.0
    idx = np.arange(1, n + 1)
    return round(float((2.0 * np.sum(idx * arr) / (n * np.sum(arr))) - (n + 1) / n), 4)


def compute_exposure_and_green_access() -> list[dict[str, Any]]:
    df, _ = build_kolkata_feature_dataframe()
    latest = df[df["window_idx"] == df["window_idx"].max()]

    rows: list[dict[str, Any]] = []
    for loc in KOLKATA_LOCALITIES:
        lx, lz = lat_lon_to_local_km(loc.center_lat, loc.center_lon)
        dist_green = min(math.hypot(lx - gx, lz - gz) for gx, gz in GREEN_SPACE_POINTS_KM)
        sub = latest[latest["locality_id"] == loc.id]
        cov = float(sub["data_coverage_score"].mean()) if not sub.empty else 0.5

        exp_level = (
            "HIGH_EXPOSURE"
            if loc.baseline_lst_c >= 36.8
            else "MODERATE_EXPOSURE"
            if loc.baseline_lst_c >= 35.0
            else "LOWER_EXPOSURE"
        )
        rows.append({
            "locality_id": loc.id,
            "locality_name": loc.name,
            "latitude": loc.center_lat,
            "longitude": loc.center_lon,
            "baseline_lst_c": loc.baseline_lst_c,
            "modelled_air_temp_c": loc.modelled_air_temp_c,
            "exposure_category": exp_level,
            "tree_cover_pct": loc.estimated_tree_cover_pct,
            "impervious_pct": loc.impervious_surface_pct,
            "building_density": loc.building_density_index,
            "straight_line_dist_to_green_km": round(dist_green, 2),
            "green_access_status": "ACCESS_UNVERIFIED_STRAIGHT_LINE",
            "data_coverage_score": round(cov, 3),
            "population_data_status": "DEMOGRAPHIC_WARD_CENSUS_NOT_INGESTED",
        })
    return rows


def compute_inequality_metrics() -> dict[str, Any]:
    rows = compute_exposure_and_green_access()
    lsts = [r["baseline_lst_c"] for r in rows]
    trees = [r["tree_cover_pct"] for r in rows]
    dists = [r["straight_line_dist_to_green_km"] for r in rows]
    covs = [r["data_coverage_score"] for r in rows]

    return {
        "lst_range_c": round(max(lsts) - min(lsts), 2),
        "tree_cover_gini": _gini(trees),
        "tree_cover_p90_p10_ratio": round(float(np.percentile(trees, 90) / max(1.0, np.percentile(trees, 10))), 2),
        "green_distance_gini": _gini(dists),
        "sensor_coverage_gini": _gini(covs),
        "caveat": "Disparity metrics describe spatial distribution across approximate Kolkata localities; they do not establish causation or infer demographic attributes.",
    }


def calculate_configurable_equity_index(weights: EquityWeightsBody) -> dict[str, Any]:
    rows = compute_exposure_and_green_access()
    w_sum = (weights.exposure_weight + weights.sensitivity_weight + weights.adaptive_capacity_weight) or 1.0
    we = weights.exposure_weight / w_sum
    ws = weights.sensitivity_weight / w_sum
    wa = weights.adaptive_capacity_weight / w_sum

    scored = []
    for r in rows:
        exp_norm = max(0.0, min(1.0, (r["baseline_lst_c"] - 33.5) / 5.0))
        sens_norm = max(0.0, min(1.0, r["building_density"] * 0.6 + (r["impervious_pct"] / 100.0) * 0.4))
        adap_deficit = max(0.0, min(1.0, 1.0 - (r["tree_cover_pct"] / 35.0)))
        idx_score = round(we * exp_norm + ws * sens_norm + wa * adap_deficit, 4)

        scored.append({
            "locality_id": r["locality_id"],
            "locality_name": r["locality_name"],
            "composite_equity_need_index": idx_score,
            "exposure_component": round(exp_norm, 3),
            "built_sensitivity_component": round(sens_norm, 3),
            "adaptive_deficit_component": round(adap_deficit, 3),
            "demographic_completeness": "INCOMPLETE (Ward census not ingested)",
        })

    scored.sort(key=lambda x: x["composite_equity_need_index"], reverse=True)
    return {
        "weights": {"exposure": round(we, 3), "sensitivity": round(ws, 3), "adaptive_capacity": round(wa, 3)},
        "classification": "EXPLORATORY_ENVIRONMENTAL_EQUITY_INDEX",
        "disclaimer": "Not an official government vulnerability index; uses physical/environmental proxies only (no person-level profiling).",
        "localities": scored,
    }


def compare_investment_equity(budget_inr: float = 500000.0) -> dict[str, Any]:
    unconstrained = solve_budget_optimization(
        OptimizationRequest(budget_inr=budget_inr, objective="thermal_adaptation", min_localities_covered=2)
    )
    equity_aware = solve_budget_optimization(
        OptimizationRequest(budget_inr=budget_inr, objective="equity_aware", min_localities_covered=3)
    )
    return {
        "budget_inr": budget_inr,
        "unconstrained_thermal": {
            "allocated_inr": unconstrained.allocated_budget_inr,
            "localities_covered": unconstrained.summary.localities_covered,
            "thermal_score": unconstrained.summary.total_thermal_score,
            "selected_localities": sorted({a.locality_id for a in unconstrained.selected_allocations}),
        },
        "equity_aware": {
            "allocated_inr": equity_aware.allocated_budget_inr,
            "localities_covered": equity_aware.summary.localities_covered,
            "thermal_score": equity_aware.summary.total_thermal_score,
            "selected_localities": sorted({a.locality_id for a in equity_aware.selected_allocations}),
        },
        "tradeoff_note": "Equity constraints broaden geographic coverage across underserved localities, potentially trading off peak single-hotspot thermal score.",
    }
