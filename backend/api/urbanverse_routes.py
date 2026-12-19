from __future__ import annotations

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from models.urbanverse import (
    CitySummary,
    DatasetProvenance,
    ScenarioComparisonResponse,
    SimulationOutcome,
    SimulationParams,
    WeatherSnapshot,
)
from services.kolkata_data import (
    CITIES_REGISTRY,
    KOLKATA_LOCALITIES,
    generate_kolkata_buildings,
    generate_kolkata_thermal_grid,
    get_kolkata_air_quality,
    fetch_kolkata_weather,
)
from services.simulation_engine import (
    compare_scenarios,
    get_simulation,
    list_scenarios,
    run_urban_simulation,
    save_scenario,
)

urbanverse_router = APIRouter(prefix="/api", tags=["urbanverse"])


class CompareRequest(BaseModel):
    scenario_a: SimulationParams
    scenario_b: SimulationParams


@urbanverse_router.get("/cities", response_model=list[CitySummary])
def get_cities() -> list[CitySummary]:
    return CITIES_REGISTRY


@urbanverse_router.get("/cities/{city_id}")
def get_city_detail(city_id: str) -> dict:
    city = next((c for c in CITIES_REGISTRY if c.id == city_id), None)
    if not city:
        raise HTTPException(status_code=404, detail=f"City '{city_id}' not found")
    if city_id != "kolkata":
        return {
            "city": city,
            "localities": [],
            "status_note": "City registered for Phase 2 expansion. Kolkata is currently operational.",
        }
    return {
        "city": city,
        "localities": KOLKATA_LOCALITIES,
        "provenance": DatasetProvenance(
            source="EARTHOS Kolkata Locality Registry (Approximate Regions)",
            acquisition_date="2026-12-19",
            spatial_resolution="Locality-level (~1.5–3.2 km radius)",
            processing_method="Curated reference coordinates & baseline urban morphology",
            data_quality="Demonstration baseline; approximate selection regions (not official ward polygons)",
            data_classification="DEMO_DATA",
            last_updated_utc="2026-12-19T06:00:00Z",
        ),
    }


@urbanverse_router.get("/cities/kolkata/buildings")
def get_kolkata_buildings() -> dict:
    buildings = generate_kolkata_buildings()
    return {
        "city_id": "kolkata",
        "count": len(buildings),
        "buildings": buildings,
        "provenance": DatasetProvenance(
            source="OSM-aligned Synthetic Footprint Generator (Kolkata Localities)",
            acquisition_date="2026-12-19",
            spatial_resolution="Building-scale footprint (22–58 m)",
            processing_method="Geographically anchored footprints; missing heights use documented fallback",
            data_quality="Demonstration 3D morphology; estimated heights explicitly tagged",
            data_classification="DEMO_DATA",
            last_updated_utc="2026-12-19T06:00:00Z",
        ),
    }


@urbanverse_router.get("/cities/kolkata/vegetation")
def get_kolkata_vegetation() -> dict:
    cells = generate_kolkata_thermal_grid(16)
    return {
        "city_id": "kolkata",
        "mean_ndvi": round(sum(c.ndvi for c in cells) / len(cells), 3),
        "cells": [
            {
                "row": c.row,
                "col": c.col,
                "x_km": c.x_km,
                "z_km": c.z_km,
                "locality_id": c.locality_id,
                "ndvi": c.ndvi,
                "greening_opportunity": round(max(0.0, 0.55 - c.ndvi), 3),
            }
            for c in cells
        ],
        "provenance": DatasetProvenance(
            source="Sentinel-2 / Landsat-aligned NDVI Baseline (Demo)",
            acquisition_date="2026-12-19",
            spatial_resolution="~1.2 km aggregated grid",
            processing_method="Satellite-derived vegetation index proxy (not individual tree inventory)",
            data_quality="Demonstration baseline",
            data_classification="DEMO_DATA",
            last_updated_utc="2026-12-19T06:00:00Z",
        ),
    }


@urbanverse_router.get("/cities/kolkata/temperature")
def get_kolkata_temperature() -> dict:
    cells = generate_kolkata_thermal_grid(16)
    return {
        "city_id": "kolkata",
        "mean_lst_c": round(sum(c.lst_c for c in cells) / len(cells), 2),
        "mean_modelled_air_c": round(sum(c.modelled_air_temp_c for c in cells) / len(cells), 2),
        "cells": cells,
        "provenance": DatasetProvenance(
            source="Landsat 8/9 Thermal Band Proxy + Urban Morphology Model (Demo)",
            acquisition_date="2026-12-19",
            spatial_resolution="~1.2 km grid",
            processing_method="Explicit separation of Land Surface Temperature (LST) and modelled near-surface air temperature",
            data_quality="Demonstration baseline; experimental air-temp estimate",
            data_classification="MODELLED_BASELINE",
            last_updated_utc="2026-12-19T06:00:00Z",
            uncertainty_note="LST is surface skin temperature, not direct 2m air temperature.",
        ),
    }


@urbanverse_router.get("/cities/kolkata/heatmap")
def get_kolkata_heatmap() -> dict:
    return get_kolkata_temperature()


@urbanverse_router.get("/cities/kolkata/air-quality")
def get_kolkata_aq() -> dict:
    stations, prov = get_kolkata_air_quality()
    return {
        "city_id": "kolkata",
        "stations": stations,
        "provenance": prov,
    }


@urbanverse_router.get("/cities/kolkata/weather", response_model=WeatherSnapshot)
def get_kolkata_weather() -> WeatherSnapshot:
    return fetch_kolkata_weather()


@urbanverse_router.post("/simulation/create", response_model=SimulationOutcome)
def create_simulation(params: SimulationParams) -> SimulationOutcome:
    return run_urban_simulation(params)


@urbanverse_router.post("/simulation/run", response_model=SimulationOutcome)
def execute_simulation(params: SimulationParams) -> SimulationOutcome:
    return run_urban_simulation(params)


@urbanverse_router.post("/simulation/compare", response_model=ScenarioComparisonResponse)
def compare_simulation_scenarios(body: CompareRequest) -> ScenarioComparisonResponse:
    return compare_scenarios(body.scenario_a, body.scenario_b)


@urbanverse_router.get("/simulation/{sim_id}", response_model=SimulationOutcome)
def read_simulation(sim_id: str) -> SimulationOutcome:
    res = get_simulation(sim_id)
    if not res:
        raise HTTPException(status_code=404, detail=f"Simulation '{sim_id}' not found")
    return res


@urbanverse_router.post("/scenarios/save", response_model=SimulationOutcome)
def save_user_scenario(params: SimulationParams) -> SimulationOutcome:
    return save_scenario(params)


@urbanverse_router.get("/scenarios", response_model=list[SimulationOutcome])
def read_saved_scenarios() -> list[SimulationOutcome]:
    return list_scenarios()
