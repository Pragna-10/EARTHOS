from __future__ import annotations

import math
from app.climate_simulation.intervention_models import GrowthHorizon

# Growth maturity fraction (0..1) by horizon: newly planted trees do NOT give mature shade!
GROWTH_MATURITY_FACTOR: dict[GrowthHorizon, float] = {
    "year_1": 0.14,
    "year_3": 0.36,
    "year_5": 0.58,
    "year_10": 0.85,
    "mature": 1.00,
}

SPECIES_SHADE_FACTOR: dict[str, float] = {
    "generic_broadleaf": 1.0,
    "native_shade_neem_banyan": 1.15,
    "palm_low_shade": 0.42,
}


def compute_effective_tree_canopy_m2(
    tree_count: int,
    mature_canopy_diameter_m: float,
    survival_rate_pct: float,
    growth_horizon: GrowthHorizon,
    species_class: str,
) -> tuple[float, float]:
    """
    Returns (surviving_trees, raw_canopy_area_m2) accounting for survival rate,
    growth horizon maturity curve, and species crown factor.
    """
    surviving = tree_count * (survival_rate_pct / 100.0)
    maturity = GROWTH_MATURITY_FACTOR[growth_horizon]
    species_mult = SPECIES_SHADE_FACTOR.get(species_class, 1.0)
    effective_diam = mature_canopy_diameter_m * math.sqrt(maturity) * math.sqrt(species_mult)
    crown_area = math.pi * ((effective_diam / 2.0) ** 2)
    return round(surviving, 1), round(surviving * crown_area, 1)


def compute_green_connectivity_gain(corridor_length_km: float, total_area_km2: float) -> float:
    """Normalized landscape connectivity indicator gain (0.0 - 0.35)."""
    if corridor_length_km <= 0 or total_area_km2 <= 0:
        return 0.0
    return round(min(0.35, (corridor_length_km / max(2.0, total_area_km2)) * 0.45), 3)
