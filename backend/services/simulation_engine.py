from __future__ import annotations

import uuid
from datetime import datetime, timezone

import numpy as np

from models.urbanverse import (
    DatasetProvenance,
    ScenarioComparisonResponse,
    SimulationOutcome,
    SimulationParams,
)
from services.kolkata_data import generate_kolkata_thermal_grid

_SIMULATION_STORE: dict[str, SimulationOutcome] = {}
_SAVED_SCENARIOS: dict[str, SimulationOutcome] = {}

DENSITY_LST_PENALTY_C = {
    "low": -0.45,
    "existing": 0.0,
    "medium": 0.35,
    "high": 0.85,
}


def run_urban_simulation(params: SimulationParams) -> SimulationOutcome:
    """
    Transparent, configurable experimental scenario model for Urban Heat Island
    interventions. Uses documented linear/spatial sensitivity coefficients rather
    than unvalidated ML claims.
    """
    cells = generate_kolkata_thermal_grid(16)
    base_lst = np.array([c.lst_c for c in cells], dtype=float)
    base_air = np.array([c.modelled_air_temp_c for c in cells], dtype=float)
    base_ndvi = np.array([c.ndvi for c in cells], dtype=float)

    deltas = np.zeros(len(cells), dtype=float)
    ndvi_deltas = np.zeros(len(cells), dtype=float)

    for i, cell in enumerate(cells):
        in_target = (
            params.target_locality_id is None
            or cell.locality_id == params.target_locality_id
        )
        weight = 1.0 if in_target else 0.15

        # 1. Tree cover intervention
        zone_mult = 1.0
        if params.planting_zone == "parks":
            zone_mult = 1.15 if cell.ndvi > 0.28 else 0.65
        elif params.planting_zone == "roadsides":
            zone_mult = 1.1 if cell.impervious_pct > 70 else 0.85
        elif params.planting_zone == "urban_blocks":
            zone_mult = 1.2 if cell.building_density > 0.7 else 0.8

        tree_lst_delta = -0.065 * params.tree_cover_delta_pct * zone_mult * weight
        tree_ndvi_delta = (params.tree_cover_delta_pct / 100.0) * 0.45 * zone_mult * weight

        # 2. Cool roof albedo intervention (scaled by building density)
        roof_lst_delta = -0.024 * params.cool_roof_pct * cell.building_density * weight

        # 3. Building density morphology shift
        density_delta = DENSITY_LST_PENALTY_C[params.building_density_mode] * weight

        # 4. Green corridors
        corridor_delta = 0.0
        if params.green_corridors:
            # Stronger effect along central-to-east park connectors
            corridor_delta = (-0.42 if abs(cell.z_km) < 3.5 else -0.18) * weight
            tree_ndvi_delta += 0.04 * weight

        # 5. Water-body restoration
        water_delta = 0.0
        if params.water_restoration:
            water_delta = (-0.55 * (0.4 + cell.water_proximity_factor)) * weight

        deltas[i] = tree_lst_delta + roof_lst_delta + density_delta + corridor_delta + water_delta
        ndvi_deltas[i] = tree_ndvi_delta

    sim_lst = np.clip(base_lst + deltas, 24.0, 46.0)
    # Near-surface air temperature responds at ~42% of surface LST change
    air_deltas = deltas * 0.42
    sim_air = np.clip(base_air + air_deltas, 20.0, 42.0)
    sim_ndvi = np.clip(base_ndvi + ndvi_deltas, 0.05, 0.85)

    affected_cells = sum(1 for d in deltas if abs(d) > 0.05)
    # Each cell in 16x16 over ~19km x 20km represents ~1.48 km2
    affected_area_km2 = round(affected_cells * 1.48, 1)

    sim_id = f"sim-{uuid.uuid4().hex[:8]}"
    assumptions = [
        "Experimental linear-spatial sensitivity model (not a validated CFD/WRF microclimate solver).",
        "Tree cover coefficient: -0.065 °C LST per +1% canopy delta, weighted by planting zone.",
        "Cool roof coefficient: -0.024 °C LST per 1% adoption, scaled by local building density.",
        "Near-surface air temperature response damped to 42% of Land Surface Temperature delta.",
        f"Building density mode '{params.building_density_mode}' applies {DENSITY_LST_PENALTY_C[params.building_density_mode]:+.2f} °C morphology offset.",
    ]

    outcome = SimulationOutcome(
        simulation_id=sim_id,
        params=params,
        baseline_mean_lst_c=round(float(np.mean(base_lst)), 2),
        simulated_mean_lst_c=round(float(np.mean(sim_lst)), 2),
        lst_delta_c=round(float(np.mean(sim_lst) - np.mean(base_lst)), 2),
        baseline_mean_air_c=round(float(np.mean(base_air)), 2),
        simulated_mean_air_c=round(float(np.mean(sim_air)), 2),
        air_temp_delta_c=round(float(np.mean(sim_air) - np.mean(base_air)), 2),
        baseline_mean_ndvi=round(float(np.mean(base_ndvi)), 3),
        simulated_mean_ndvi=round(float(np.mean(sim_ndvi)), 3),
        affected_area_km2=affected_area_km2,
        uncertainty_c=0.40,
        cell_deltas_c=[round(float(d), 2) for d in deltas],
        simulated_cell_lst_c=[round(float(v), 2) for v in sim_lst],
        assumptions=assumptions,
        provenance=DatasetProvenance(
            source="EARTHOS UrbanVerse Experimental Impact Engine v0.1",
            acquisition_date=datetime.now(timezone.utc).strftime("%Y-%m-%d"),
            spatial_resolution="~1.2 km grid (16x16 over Kolkata metro)",
            processing_method="Configurable parametric UHI sensitivity model",
            data_quality="Experimental scenario estimate — requires local sensor calibration",
            data_classification="EXPERIMENTAL_SIMULATION",
            last_updated_utc=datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
            uncertainty_note="Estimated uncertainty ±0.40 °C; do not treat as measured temperature.",
        ),
    )

    _SIMULATION_STORE[sim_id] = outcome
    return outcome


def _seed_default_scenarios() -> None:
    if _SAVED_SCENARIOS:
        return
    presets = [
        (
            "scenario-a",
            SimulationParams(name="Scenario A: Existing City Baseline"),
        ),
        (
            "scenario-b",
            SimulationParams(
                name="Scenario B: +20% Tree Canopy",
                tree_cover_delta_pct=20.0,
                planting_zone="all",
            ),
        ),
        (
            "scenario-c",
            SimulationParams(
                name="Scenario C: 50% Cool Roofs + Green Corridors",
                tree_cover_delta_pct=10.0,
                cool_roof_pct=50.0,
                green_corridors=True,
                water_restoration=True,
            ),
        ),
    ]
    for key, p in presets:
        res = run_urban_simulation(p)
        res.simulation_id = key
        _SIMULATION_STORE[key] = res
        _SAVED_SCENARIOS[key] = res


_seed_default_scenarios()


def get_simulation(sim_id: str) -> SimulationOutcome | None:
    return _SIMULATION_STORE.get(sim_id)


def save_scenario(params: SimulationParams) -> SimulationOutcome:
    outcome = run_urban_simulation(params)
    _SAVED_SCENARIOS[outcome.simulation_id] = outcome
    return outcome


def list_scenarios() -> list[SimulationOutcome]:
    return list(_SAVED_SCENARIOS.values())


def compare_scenarios(params_a: SimulationParams, params_b: SimulationParams) -> ScenarioComparisonResponse:
    res_a = run_urban_simulation(params_a)
    res_b = run_urban_simulation(params_b)
    lst_diff = round(res_b.simulated_mean_lst_c - res_a.simulated_mean_lst_c, 2)
    air_diff = round(res_b.simulated_mean_air_c - res_a.simulated_mean_air_c, 2)
    ndvi_diff = round(res_b.simulated_mean_ndvi - res_a.simulated_mean_ndvi, 3)

    return ScenarioComparisonResponse(
        scenario_a=res_a,
        scenario_b=res_b,
        lst_difference_c=lst_diff,
        air_temp_difference_c=air_diff,
        ndvi_difference=ndvi_diff,
        summary=(
            f"Scenario B projects {lst_diff:+.2f} °C LST and {air_diff:+.2f} °C modelled air "
            f"temperature difference relative to Scenario A (±{res_b.uncertainty_c:.2f} °C experimental uncertainty)."
        ),
    )
