from __future__ import annotations

from typing import Literal, Optional
from pydantic import BaseModel, Field

SatelliteMission = Literal["sentinel-2-l2a", "landsat-c2-l2"]
SpectralProduct = Literal[
    "natural_color",
    "false_color",
    "ndvi",
    "ndwi",
    "lst",
    "lulc",
]


class SatelliteSearchRequest(BaseModel):
    city_id: str = "kolkata"
    bbox: list[float] = Field(
        default=[88.28, 22.46, 88.48, 22.65],
        min_length=4,
        max_length=4,
        description="[min_lon, min_lat, max_lon, max_lat]",
    )
    start_date: str = "2024-01-01"
    end_date: str = "2026-12-19"
    mission: SatelliteMission = "sentinel-2-l2a"
    max_cloud_cover: float = Field(default=30.0, ge=0.0, le=100.0)
    limit: int = Field(default=12, ge=1, le=30)


class SatelliteSceneMetadata(BaseModel):
    scene_id: str
    mission: SatelliteMission
    platform: str
    acquisition_datetime_utc: str
    acquisition_date: str
    cloud_cover_pct: float
    processing_level: str
    spatial_resolution_m: int
    available_bands: list[str]
    bbox: list[float]
    provider: str
    thumbnail_url: Optional[str] = None
    stac_item_url: Optional[str] = None


class SatelliteSearchResponse(BaseModel):
    provider: str
    connection_status: Literal["CONNECTED_LIVE_STAC", "OFFLINE_NO_LIVE_CATALOG"]
    mission: SatelliteMission
    bbox: list[float]
    scenes: list[SatelliteSceneMetadata]
    note: str


class RasterProcessRequest(BaseModel):
    scene_id: str
    mission: SatelliteMission = "sentinel-2-l2a"
    acquisition_date: str
    cloud_cover_pct: float = 8.0
    product: SpectralProduct = "ndvi"
    bbox: list[float] = [88.28, 22.46, 88.48, 22.65]


class ClassStat(BaseModel):
    label: str
    color_hex: str
    pixel_count: int
    percentage: float
    area_km2: float


class RasterProvenance(BaseModel):
    data_source: str
    acquisition_date: str
    spatial_resolution: str
    projection_crs: str
    processing_level: str
    cloud_masking: str
    nodata_handling: str
    calculation_method: str
    band_source_mode: Literal["CALIBRATED_SAMPLE_RASTER", "LIVE_COG_WINDOW"]
    known_limitations: list[str]


class RasterAnalysisResponse(BaseModel):
    analysis_id: str
    scene_id: str
    mission: SatelliteMission
    product: SpectralProduct
    acquisition_date: str
    width: int
    height: int
    bbox: list[float]
    image_data_url: str
    min_value: float
    max_value: float
    mean_value: float
    unit: str
    cloud_masked_pct: float
    valid_pixel_pct: float
    total_area_km2: float
    class_distribution: list[ClassStat]
    grid_values: list[list[Optional[float]]]
    provenance: RasterProvenance


class ChangeDetectionRequest(BaseModel):
    earlier_scene_id: str
    earlier_date: str
    later_scene_id: str
    later_date: str
    mission: SatelliteMission = "sentinel-2-l2a"
    index_type: Literal["ndvi", "ndwi", "lulc"] = "ndvi"
    bbox: list[float] = [88.28, 22.46, 88.48, 22.65]


class ChangeDetectionResponse(BaseModel):
    comparison_id: str
    earlier_date: str
    later_date: str
    mission: SatelliteMission
    index_type: str
    earlier_image_data_url: str
    later_image_data_url: str
    change_image_data_url: str
    mean_delta: float
    built_up_expansion_km2: float
    vegetation_gain_km2: float
    vegetation_loss_km2: float
    water_change_km2: float
    cloud_masked_pct: float
    caveat: str
    provenance: RasterProvenance
