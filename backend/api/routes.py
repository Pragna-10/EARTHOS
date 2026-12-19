from fastapi import APIRouter, Query
from typing import Optional

from models.planetary import EarthMarkerModel, PlanetaryStatsModel
from services.telemetry_service import get_planetary_stats, list_markers

router = APIRouter(prefix="/api/v1", tags=["earthos"])


@router.get("/health")
def health_check() -> dict[str, str]:
    return {
        "status": "operational",
        "platform": "EARTHOS",
        "data_mode": "DEMO_DATA",
    }


@router.get("/planetary/stats", response_model=PlanetaryStatsModel)
def read_planetary_stats() -> PlanetaryStatsModel:
    return get_planetary_stats()


@router.get("/planetary/markers", response_model=list[EarthMarkerModel])
def read_planetary_markers(category: Optional[str] = Query(default=None)) -> list[EarthMarkerModel]:
    return list_markers(category=category)
