from __future__ import annotations

from typing import Any, Optional

from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel

from app.digital_twin.city_state import (
    build_unified_city_state,
    get_data_freshness,
    get_entity_detail,
    get_twin_events,
    get_twin_layers_metadata,
    get_twin_snapshot,
    save_twin_snapshot,
)
from services.kolkata_data import KOLKATA_LOCALITIES

digital_twin_router = APIRouter(prefix="/api/digital-twin", tags=["living-city"])


class SnapshotBody(BaseModel):
    date: Optional[str] = None
    scenario_id: Optional[str] = None


@digital_twin_router.get("/state")
def read_city_state(
    date: Optional[str] = Query(default=None),
    scenario_id: Optional[str] = Query(default=None),
) -> dict[str, Any]:
    return build_unified_city_state(date=date, scenario_id=scenario_id)


@digital_twin_router.get("/layers")
def read_twin_layers() -> list[dict[str, Any]]:
    return get_twin_layers_metadata()


@digital_twin_router.get("/entities/{entity_id}")
def read_twin_entity(entity_id: str) -> dict[str, Any]:
    ent = get_entity_detail(entity_id)
    if not ent:
        raise HTTPException(status_code=404, detail=f"Entity '{entity_id}' not found")
    return ent


@digital_twin_router.get("/history")
def read_twin_history() -> dict[str, Any]:
    return {
        "available_dates": ["2026-03-15", "2026-05-10", "2026-09-20", "2026-12-19"],
        "note": "Historical windows correspond to calibrated Kolkata spatiotemporal snapshots; missing dates are not fabricated.",
    }


@digital_twin_router.get("/compare")
def compare_twin_states(
    date_a: str = Query(default="2026-05-10"),
    date_b: str = Query(default="2026-12-19"),
) -> dict[str, Any]:
    s_a = build_unified_city_state(date=date_a)
    s_b = build_unified_city_state(date=date_b)
    return {"state_a": s_a, "state_b": s_b}


@digital_twin_router.get("/events")
def read_twin_events() -> list[dict[str, Any]]:
    return get_twin_events()


@digital_twin_router.get("/changes")
def read_twin_changes() -> dict[str, Any]:
    return {
        "city": "Kolkata",
        "changes": [
            {
                "locality_id": l.id,
                "locality_name": l.name,
                "classification": "DERIVED",
                "indicator": "Seasonal LST & Vegetation Baseline",
                "caveat": "Derived from sample-calibrated baseline; do not interpret seasonal variation as permanent land-cover change.",
            }
            for l in KOLKATA_LOCALITIES[:4]
        ],
    }


@digital_twin_router.get("/data-freshness")
def read_data_freshness() -> dict[str, Any]:
    return get_data_freshness()


@digital_twin_router.post("/snapshot")
def create_snapshot(body: Optional[SnapshotBody] = None) -> dict[str, Any]:
    return save_twin_snapshot(
        date=body.date if body else None,
        scenario_id=body.scenario_id if body else None,
    )


@digital_twin_router.get("/snapshot/{snapshot_id}")
def read_snapshot(snapshot_id: str) -> dict[str, Any]:
    snap = get_twin_snapshot(snapshot_id)
    if not snap:
        raise HTTPException(status_code=404, detail=f"Snapshot '{snapshot_id}' not found")
    return snap
