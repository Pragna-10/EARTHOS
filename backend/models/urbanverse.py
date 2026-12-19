from __future__ import annotations

from typing import Literal, Optional
from pydantic import BaseModel, Field

DataClassification = Literal[
    "OBSERVED",
    "MODELLED_BASELINE",
    "EXPERIMENTAL_SIMULATION",
    "DEMO_DATA",
]


class DatasetProvenance(BaseModel):
    source: str
    acquisition_date: str
    spatial_resolution: str
    processing_method: str
    data_quality: str
    data_classification: DataClassification
    last_updated_utc: str
    uncertainty_note: Optional[str] = None


class CitySummary(BaseModel):
    id: str
    name: str
    country: str
    center_lat: float
    center_lon: float
    status: Literal["operational", "planned"]
    description: str


class LocalityInfo(BaseModel):
    id: str
    name: str
    center_lat: float
    center_lon: float
    approximate_radius_km: float
    boundary_note: str
    baseline_lst_c: float
    modelled_air_temp_c: float
    estimated_ndvi: float
    estimated_tree_cover_pct: float
    building_density_index: float
    impervious_surface_pct: float
    water_proximity_km: float


class BuildingFeature(BaseModel):
    id: str
    locality_id: str
    x_km: float
    z_km: float
    width_m: float
    depth_m: float
    height_m: float
    height_source: Literal["osm_tagged", "estimated_fallback"]
    land_use: Literal["commercial", "residential", "civic", "industrial"]


class ThermalCell(BaseModel):
    row: int
    col: int
    x_km: float
    z_km: float
    lat: float
    lon: float
    locality_id: str
    lst_c: float
    modelled_air_temp_c: float
    ndvi: float
    impervious_pct: float
    building_density: float
    water_proximity_factor: float


class AirQualityStation(BaseModel):
    id: str
    name: str
    locality_id: str
    lat: float
    lon: float
    pm25: float
    pm10: float
    no2: float
    o3: float
    aqi: int
    measurement_type: DataClassification
    timestamp_utc: str


class WeatherSnapshot(BaseModel):
    city_id: str
    temperature_2m_c: float
    relative_humidity_pct: float
    wind_speed_kmh: float
    wind_direction_deg: float
    precipitation_mm: float
    cloud_cover_pct: float
    solar_radiation_wm2: Optional[float] = None
    provenance: DatasetProvenance


class SimulationParams(BaseModel):
    name: str = "Custom Urban Scenario"
    city_id: str = "kolkata"
    target_locality_id: Optional[str] = None
    tree_cover_delta_pct: float = Field(default=0.0, ge=0.0, le=45.0)
    planting_zone: Literal["all", "parks", "roadsides", "urban_blocks"] = "all"
    cool_roof_pct: float = Field(default=0.0, ge=0.0, le=100.0)
    building_density_mode: Literal["low", "existing", "medium", "high"] = "existing"
    green_corridors: bool = False
    water_restoration: bool = False


class SimulationOutcome(BaseModel):
    simulation_id: str
    params: SimulationParams
    baseline_mean_lst_c: float
    simulated_mean_lst_c: float
    lst_delta_c: float
    baseline_mean_air_c: float
    simulated_mean_air_c: float
    air_temp_delta_c: float
    baseline_mean_ndvi: float
    simulated_mean_ndvi: float
    affected_area_km2: float
    uncertainty_c: float
    cell_deltas_c: list[float]
    simulated_cell_lst_c: list[float]
    assumptions: list[str]
    provenance: DatasetProvenance


class ScenarioComparisonResponse(BaseModel):
    scenario_a: SimulationOutcome
    scenario_b: SimulationOutcome
    lst_difference_c: float
    air_temp_difference_c: float
    ndvi_difference: float
    summary: str
