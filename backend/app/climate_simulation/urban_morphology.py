from __future__ import annotations

import math
from typing import Any, Optional

from services.predict_features import build_kolkata_feature_dataframe


def compute_study_area_baseline(locality_id: Optional[str]) -> dict[str, Any]:
    """
    Computes the immutable baseline urban morphology and thermal state for a
    selected Kolkata locality (or citywide if locality_id is None).
    Each 16x16 grid cell represents ~1.48 km^2 (1,480,000 m^2).
    """
    df, meta = build_kolkata_feature_dataframe()
    latest = df[df["window_idx"] == df["window_idx"].max()].copy()
    if locality_id:
        subset = latest[latest["locality_id"] == locality_id]
        if not subset.empty:
            latest = subset

    cell_count = len(latest)
    total_area_km2 = round(cell_count * 1.48, 2)
    total_area_m2 = total_area_km2 * 1_000_000.0

    building_density = float(latest["building_density"].mean())
    impervious_pct = float(latest["impervious_pct"].mean())
    veg_pct = float(latest["tree_cover_pct"].mean())

    # Approximate rooftop & open-space eligibility fractions
    eligible_roof_m2 = round(total_area_m2 * (building_density * 0.32), 0)
    eligible_open_m2 = round(total_area_m2 * max(0.08, (1.0 - building_density * 0.65) * 0.35), 0)

    return {
        "locality_id": locality_id or "citywide",
        "cell_count": cell_count,
        "total_area_km2": total_area_km2,
        "eligible_roof_m2": eligible_roof_m2,
        "eligible_open_m2": eligible_open_m2,
        "baseline_lst_c": round(float(latest["lst_c"].mean()), 2),
        "baseline_air_temp_c": round(float(latest["air_temp_c"].mean()), 2),
        "baseline_ndvi": round(float(latest["ndvi"].mean()), 3),
        "existing_vegetation_pct": round(veg_pct, 1),
        "building_density": round(building_density, 3),
        "impervious_pct": round(impervious_pct, 1),
        "weather_temp_2m_c": round(float(latest["weather_temp_2m_c"].mean()), 2),
        "data_coverage_score": round(float(latest["data_coverage_score"].mean()), 3),
        "data_classification": meta["data_classification"],
        "row_indices": latest.index.tolist(),
    }


def canopy_overlap_adjusted_area_m2(
    tree_count: int,
    canopy_area_per_tree_m2: float,
    eligible_open_m2: float,
) -> float:
    """
    Poisson/random-overlap correction: A_shaded = A_eligible * (1 - exp(-sum_A / A_eligible)).
    Prevents double-counting overlapping tree crowns.
    """
    if tree_count <= 0 or canopy_area_per_tree_m2 <= 0 or eligible_open_m2 <= 0:
        return 0.0
    raw_sum = tree_count * canopy_area_per_tree_m2
    return round(eligible_open_m2 * (1.0 - math.exp(-raw_sum / eligible_open_m2)), 1)
