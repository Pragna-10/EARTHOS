import json
from pathlib import Path
from typing import Optional

from models.planetary import EarthMarkerModel, PlanetaryStatsModel

DATA_FILE = Path(__file__).resolve().parent.parent / "data" / "demo_planetary_data.json"


def _load_dataset() -> dict:
    with DATA_FILE.open("r", encoding="utf-8") as handle:
        return json.load(handle)


def get_planetary_stats() -> PlanetaryStatsModel:
    payload = _load_dataset()
    return PlanetaryStatsModel(**payload["planetary_stats"])


def list_markers(category: Optional[str] = None) -> list[EarthMarkerModel]:
    payload = _load_dataset()
    markers = [EarthMarkerModel(**item) for item in payload["markers"]]
    if category:
        return [m for m in markers if m.category == category]
    return markers
