from __future__ import annotations

import json
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Optional

from app.climate_simulation.scenario_engine import list_cool_scenarios, simulate_cool_scenario
from db.sensor_db import SensorDeviceORM, SessionLocal
from models.predict import PredictionRunRequest
from services.kolkata_data import KOLKATA_LOCALITIES, fetch_kolkata_weather
from services.predict_engine import generate_prediction_map
from services.sensor_quality import refresh_device_statuses

SNAPSHOTS_FILE = Path(__file__).resolve().parent.parent.parent / "models_registry" / "twin_snapshots.json"
_TWIN_EVENTS: list[dict[str, Any]] = []


def record_twin_event(event_type: str, source: str, detail: str) -> dict[str, Any]:
    evt = {
        "event_id": f"evt-{uuid.uuid4().hex[:8]}",
        "event_type": event_type,
        "source": source,
        "detail": detail,
        "timestamp_utc": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
    }
    _TWIN_EVENTS.insert(0, evt)
    if len(_TWIN_EVENTS) > 50:
        _TWIN_EVENTS.pop()
    return evt


def get_twin_events() -> list[dict[str, Any]]:
    if not _TWIN_EVENTS:
        record_twin_event("twin_initialized", "digital_twin", "Unified Kolkata Digital Twin state synchronized.")
    return _TWIN_EVENTS


def get_twin_layers_metadata() -> list[dict[str, Any]]:
    return [
        {"layer_id": "buildings", "name": "3D Urban Morphology", "source": "OSM-aligned Synthetic Footprints", "resolution": "Building-scale", "classification": "DEMO_DATA"},
        {"layer_id": "sensors", "name": "SENSORGRID Telemetry", "source": "SQLAlchemy SensorGrid DB", "resolution": "Point stations", "classification": "DEMO_AND_PHYSICAL"},
        {"layer_id": "weather", "name": "Kolkata Meteorology", "source": "Open-Meteo API / Fallback", "resolution": "~11 km NWP", "classification": "OBSERVED_OR_FALLBACK"},
        {"layer_id": "prediction_lst", "name": "PREDICT Spatial LST", "source": "EARTHOS PREDICT RF", "resolution": "~1.2 km (16x16)", "classification": "EXPERIMENTAL_ML"},
        {"layer_id": "cool_scenario", "name": "COOL Counterfactuals", "source": "EARTHOS COOL Engine", "resolution": "~1.2 km (16x16)", "classification": "MODELLED_COUNTERFACTUAL"},
    ]


def get_data_freshness() -> dict[str, Any]:
    weather = fetch_kolkata_weather()
    db = SessionLocal()
    try:
        refresh_device_statuses(db)
        devices = db.query(SensorDeviceORM).all()
        online = sum(1 for d in devices if d.status == "online")
        physical = sum(1 for d in devices if not d.is_demo_device)
    finally:
        db.close()

    return {
        "weather_last_updated_utc": weather.provenance.last_updated_utc,
        "weather_classification": weather.provenance.data_classification,
        "sensors_online": online,
        "sensors_total": len(devices),
        "physical_sensors": physical,
        "checked_utc": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
    }


def build_unified_city_state(
    date: Optional[str] = None,
    scenario_id: Optional[str] = None,
) -> dict[str, Any]:
    weather = fetch_kolkata_weather()
    pred_lst = generate_prediction_map(PredictionRunRequest(target_variable="lst_c"))
    freshness = get_data_freshness()

    scenarios = list_cool_scenarios()
    active_scen = next((s for s in scenarios if s.scenario_id == scenario_id), scenarios[0] if scenarios else None)
    cool_res = simulate_cool_scenario(active_scen) if active_scen else None

    return {
        "city": "Kolkata, India",
        "crs": "EPSG:32645 / WGS84",
        "requested_date": date or "2026-12-19",
        "data_freshness": freshness,
        "weather": weather.model_dump(),
        "localities_count": len(KOLKATA_LOCALITIES),
        "prediction_summary": {
            "model_id": pred_lst.model_id,
            "mean_lst_c": pred_lst.mean_predicted,
            "mean_spread_c": pred_lst.mean_uncertainty_spread,
            "classification": pred_lst.data_classification,
        },
        "active_scenario": {
            "scenario_id": active_scen.scenario_id if active_scen else None,
            "name": active_scen.name if active_scen else None,
            "lst_delta_c": cool_res["thermal_indicators"]["lst_delta_c"] if cool_res else 0.0,
            "classification": "MODELLED_COUNTERFACTUAL_ESTIMATE",
        },
        "layers": get_twin_layers_metadata(),
    }


def get_entity_detail(entity_id: str) -> Optional[dict[str, Any]]:
    loc = next((l for l in KOLKATA_LOCALITIES if l.id == entity_id), None)
    if loc:
        return {"entity_type": "locality", "provenance": "KOLKATA_LOCALITIES (Approximate)", "data": loc.model_dump()}
    db = SessionLocal()
    try:
        dev = db.query(SensorDeviceORM).filter(SensorDeviceORM.device_id == entity_id).first()
        if dev:
            return {
                "entity_type": "sensor",
                "provenance": "DEMO_DEVICE" if dev.is_demo_device else "PHYSICAL_HARDWARE",
                "data": {
                    "device_id": dev.device_id,
                    "name": dev.name,
                    "status": dev.status,
                    "latitude": dev.latitude,
                    "longitude": dev.longitude,
                },
            }
    finally:
        db.close()
    return None


def save_twin_snapshot(date: Optional[str] = None, scenario_id: Optional[str] = None) -> dict[str, Any]:
    state = build_unified_city_state(date=date, scenario_id=scenario_id)
    snap_id = f"snap-{uuid.uuid4().hex[:8]}"
    snap = {
        "snapshot_id": snap_id,
        "created_utc": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "state": state,
    }
    SNAPSHOTS_FILE.parent.mkdir(parents=True, exist_ok=True)
    snaps: list[dict[str, Any]] = []
    if SNAPSHOTS_FILE.exists():
        with SNAPSHOTS_FILE.open("r", encoding="utf-8") as f:
            snaps = json.load(f)
    snaps.insert(0, snap)
    with SNAPSHOTS_FILE.open("w", encoding="utf-8") as f:
        json.dump(snaps[:20], f, indent=2)
    record_twin_event("snapshot_saved", "digital_twin", f"Saved unified city snapshot {snap_id}")
    return snap


def get_twin_snapshot(snapshot_id: str) -> Optional[dict[str, Any]]:
    if not SNAPSHOTS_FILE.exists():
        return None
    with SNAPSHOTS_FILE.open("r", encoding="utf-8") as f:
        snaps = json.load(f)
    return next((s for s in snaps if s["snapshot_id"] == snapshot_id), None)
