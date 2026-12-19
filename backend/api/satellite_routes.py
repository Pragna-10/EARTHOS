from __future__ import annotations

from fastapi import APIRouter, HTTPException

from models.satellite import (
    ChangeDetectionRequest,
    ChangeDetectionResponse,
    RasterAnalysisResponse,
    RasterProcessRequest,
    SatelliteSearchRequest,
    SatelliteSearchResponse,
)
from services.raster_engine import (
    compare_satellite_observations,
    get_cached_analysis,
    process_satellite_raster,
)
from services.satellite_providers import search_satellite_scenes

satellite_router = APIRouter(prefix="/api/satellite", tags=["satellite"])


@satellite_router.post("/search", response_model=SatelliteSearchResponse)
def search_scenes(req: SatelliteSearchRequest) -> SatelliteSearchResponse:
    return search_satellite_scenes(req)


@satellite_router.post("/process", response_model=RasterAnalysisResponse)
def process_scene(req: RasterProcessRequest) -> RasterAnalysisResponse:
    return process_satellite_raster(req)


@satellite_router.post("/compare", response_model=ChangeDetectionResponse)
def compare_scenes(req: ChangeDetectionRequest) -> ChangeDetectionResponse:
    return compare_satellite_observations(req)


@satellite_router.get("/export/{analysis_id}")
def export_georeferenced_analysis(analysis_id: str) -> dict:
    analysis = get_cached_analysis(analysis_id)
    if not analysis:
        raise HTTPException(status_code=404, detail=f"Analysis '{analysis_id}' not found in cache")

    min_lon, min_lat, max_lon, max_lat = analysis.bbox
    return {
        "type": "FeatureCollection",
        "name": f"EARTHOS_{analysis.product}_{analysis.acquisition_date}",
        "crs": {"type": "name", "properties": {"name": "urn:ogc:def:crs:OGC:1.3:CRS84"}},
        "earthos_metadata": {
            "analysis_id": analysis.analysis_id,
            "scene_id": analysis.scene_id,
            "mission": analysis.mission,
            "product": analysis.product,
            "acquisition_date": analysis.acquisition_date,
            "min_value": analysis.min_value,
            "max_value": analysis.max_value,
            "mean_value": analysis.mean_value,
            "unit": analysis.unit,
            "total_area_km2": analysis.total_area_km2,
            "provenance": analysis.provenance.model_dump(),
        },
        "features": [
            {
                "type": "Feature",
                "properties": {
                    "scene_id": analysis.scene_id,
                    "product": analysis.product,
                    "mean_value": analysis.mean_value,
                    "unit": analysis.unit,
                    "cloud_masked_pct": analysis.cloud_masked_pct,
                },
                "geometry": {
                    "type": "Polygon",
                    "coordinates": [
                        [
                            [min_lon, min_lat],
                            [max_lon, min_lat],
                            [max_lon, max_lat],
                            [min_lon, max_lat],
                            [min_lon, min_lat],
                        ]
                    ],
                },
            }
        ],
    }
