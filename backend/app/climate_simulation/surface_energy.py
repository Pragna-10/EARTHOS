from __future__ import annotations


def compute_cool_roof_energy_reduction_kw(
    treated_roof_m2: float,
    baseline_albedo: float,
    target_albedo: float,
    solar_irradiance_wm2: float = 650.0,
) -> dict[str, float | str]:
    """
    Simplified shortwave radiation balance at building/surface scale:
    Delta_Q_sw (W) = I_solar (W/m^2) * (alpha_target - alpha_base) * A_treated (m^2).
    """
    delta_albedo = max(0.0, target_albedo - baseline_albedo)
    watts_reduced = solar_irradiance_wm2 * delta_albedo * treated_roof_m2
    return {
        "scale": "building",
        "delta_albedo": round(delta_albedo, 3),
        "solar_irradiance_wm2": solar_irradiance_wm2,
        "shortwave_energy_rejected_kw": round(watts_reduced / 1000.0, 1),
        "equation": "Delta_Q_sw = I_solar * (alpha_target - alpha_base) * A_treated",
    }


def compute_green_roof_indicators(
    treated_roof_m2: float,
    substrate_depth_cm: float,
    irrigated: bool,
) -> dict[str, float | str]:
    """
    Estimates stormwater retention capacity (L/event for 25mm rainfall) and
    evapotranspiration index (building scale).
    """
    retention_frac = min(0.75, 0.25 + (substrate_depth_cm / 40.0) * 0.45)
    rain_l_per_m2 = 25.0  # 25 mm design storm
    stormwater_retained_l = treated_roof_m2 * rain_l_per_m2 * retention_frac
    et_factor = 1.0 if irrigated else 0.45
    return {
        "scale": "building",
        "stormwater_retention_liters_25mm": round(stormwater_retained_l, 0),
        "evapotranspiration_factor": et_factor,
    }


def compute_permeable_surface_indicators(
    surface_area_m2: float,
    material: str,
) -> dict[str, float | str]:
    albedo_gain = 0.22 if material == "high_albedo_pavement" else 0.12
    infiltration_l_per_m2 = 20.0 if material != "high_albedo_pavement" else 2.0
    return {
        "scale": "material_surface",
        "assumed_albedo_gain": albedo_gain,
        "stormwater_infiltration_liters_25mm": round(surface_area_m2 * infiltration_l_per_m2, 0),
    }
