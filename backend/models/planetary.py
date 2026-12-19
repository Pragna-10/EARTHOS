from __future__ import annotations

from typing import Literal
from pydantic import BaseModel, Field


DataSourceMode = Literal["DEMO_DATA", "VERIFIED_LIVE"]


class Coordinates(BaseModel):
    lat: float = Field(..., ge=-90.0, le=90.0)
    lon: float = Field(..., ge=-180.0, le=180.0)


class EarthMarkerModel(BaseModel):
    id: str
    name: str
    category: Literal["city", "earthquake", "wildfire", "weather", "ocean", "station"]
    region: str
    coordinates: Coordinates
    severity: Literal["nominal", "advisory", "elevated", "critical"]
    summary: str
    metrics: dict[str, str]
    source_mode: DataSourceMode = "DEMO_DATA"
    timestamp_utc: str


class PlanetaryStatsModel(BaseModel):
    global_mean_temp_c: float
    co2_ppm: float
    active_weather_systems: int
    monitored_seismic_events: int
    active_wildfire_clusters: int
    ocean_buoys_online: int
    source_mode: DataSourceMode = "DEMO_DATA"
    updated_utc: str
