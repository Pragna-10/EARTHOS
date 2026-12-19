from __future__ import annotations

from datetime import datetime, timezone
from typing import Optional

from fastapi import APIRouter, Header, HTTPException, Query, WebSocket, WebSocketDisconnect
from sqlalchemy.orm import Session

from db.sensor_db import (
    SessionLocal,
    SensorCalibrationORM,
    SensorDeviceORM,
    SensorMeasurementORM,
)
from models.sensorgrid import (
    CalibrationRequest,
    FlagReadingRequest,
    SensorDeviceOut,
    SensorMeasurementOut,
    SensorNetworkHealth,
    SensorRegisterRequest,
    SensorTelemetryPayload,
)
from services.kolkata_data import KOLKATA_LOCALITIES, fetch_kolkata_weather
from services.mqtt_ingestor import mqtt_ingestor
from services.sensor_quality import (
    HEARTBEAT_TIMEOUT_SEC,
    hash_device_token,
    process_and_store_reading,
    refresh_device_statuses,
)

sensor_router = APIRouter(prefix="/api/sensors", tags=["sensorgrid"])

_WS_CLIENTS: set[WebSocket] = set()


def _to_measurement_out(row: SensorMeasurementORM) -> SensorMeasurementOut:
    return SensorMeasurementOut(
        id=row.id,
        device_id=row.device_id,
        timestamp_utc=row.timestamp_utc.isoformat(),
        raw_temperature_c=row.raw_temperature_c,
        calibrated_temperature_c=row.calibrated_temperature_c,
        raw_humidity_percent=row.raw_humidity_percent,
        calibrated_humidity_percent=row.calibrated_humidity_percent,
        pressure_hpa=row.pressure_hpa,
        contact_temperature_c=row.contact_temperature_c,
        battery_voltage=row.battery_voltage,
        data_source=row.data_source,
        quality_flag=row.quality_flag,
        is_calibrated=row.is_calibrated,
    )


def _to_device_out(db: Session, dev: SensorDeviceORM) -> SensorDeviceOut:
    latest = (
        db.query(SensorMeasurementORM)
        .filter(SensorMeasurementORM.device_id == dev.device_id)
        .order_by(SensorMeasurementORM.timestamp_utc.desc())
        .first()
    )
    return SensorDeviceOut(
        device_id=dev.device_id,
        name=dev.name,
        locality_id=dev.locality_id,
        city=dev.city,
        latitude=dev.latitude,
        longitude=dev.longitude,
        hardware_config=dev.hardware_config,
        is_demo_device=dev.is_demo_device,
        installation_date=dev.installation_date,
        status="online" if dev.status == "online" else "offline",
        last_seen_utc=dev.last_seen_utc.isoformat() if dev.last_seen_utc else None,
        latest_measurement=_to_measurement_out(latest) if latest else None,
    )


@sensor_router.post("/register", response_model=SensorDeviceOut)
def register_sensor(req: SensorRegisterRequest) -> SensorDeviceOut:
    db = SessionLocal()
    try:
        existing = db.query(SensorDeviceORM).filter(SensorDeviceORM.device_id == req.device_id).first()
        if existing:
            raise HTTPException(status_code=409, detail=f"Device '{req.device_id}' already registered")

        dev = SensorDeviceORM(
            device_id=req.device_id,
            name=req.name,
            locality_id=req.locality_id,
            city=req.city,
            latitude=req.latitude,
            longitude=req.longitude,
            hardware_config=req.hardware_config,
            is_demo_device=req.is_demo_device,
            device_token_hash=hash_device_token(req.device_token) if req.device_token else None,
            installation_date=datetime.now(timezone.utc).strftime("%Y-%m-%d"),
            status="offline",
            last_seen_utc=None,
        )
        db.add(dev)
        db.commit()
        db.refresh(dev)
        return _to_device_out(db, dev)
    finally:
        db.close()


@sensor_router.post("/ingest", response_model=SensorMeasurementOut)
async def ingest_reading(
    payload: SensorTelemetryPayload,
    x_device_token: Optional[str] = Header(default=None),
) -> SensorMeasurementOut:
    db = SessionLocal()
    try:
        dev = db.query(SensorDeviceORM).filter(SensorDeviceORM.device_id == payload.device_id).first()
        if not dev:
            raise HTTPException(status_code=404, detail=f"Device '{payload.device_id}' not registered")
        if dev.device_token_hash:
            if not x_device_token or hash_device_token(x_device_token) != dev.device_token_hash:
                raise HTTPException(status_code=401, detail="Invalid X-Device-Token")

        saved, msg = process_and_store_reading(db, payload)
        if not saved:
            raise HTTPException(status_code=422, detail=msg)

        # Broadcast to live WebSocket listeners
        dead: list[WebSocket] = []
        for ws in _WS_CLIENTS:
            try:
                await ws.send_json({"type": "measurement", "data": saved.model_dump()})
            except Exception:
                dead.append(ws)
        for ws in dead:
            _WS_CLIENTS.discard(ws)

        return saved
    finally:
        db.close()


@sensor_router.get("", response_model=list[SensorDeviceOut])
def list_sensors(mode: Optional[str] = Query(default=None)) -> list[SensorDeviceOut]:
    db = SessionLocal()
    try:
        refresh_device_statuses(db)
        q = db.query(SensorDeviceORM)
        if mode == "hardware":
            q = q.filter(SensorDeviceORM.is_demo_device.is_(False))
        elif mode == "demo":
            q = q.filter(SensorDeviceORM.is_demo_device.is_(True))
        return [_to_device_out(db, d) for d in q.all()]
    finally:
        db.close()


@sensor_router.get("/live", response_model=list[SensorMeasurementOut])
def get_live_measurements(limit: int = Query(default=20, ge=1, le=100)) -> list[SensorMeasurementOut]:
    db = SessionLocal()
    try:
        rows = (
            db.query(SensorMeasurementORM)
            .order_by(SensorMeasurementORM.timestamp_utc.desc())
            .limit(limit)
            .all()
        )
        return [_to_measurement_out(r) for r in rows]
    finally:
        db.close()


@sensor_router.get("/health", response_model=SensorNetworkHealth)
def get_network_health() -> SensorNetworkHealth:
    db = SessionLocal()
    try:
        refresh_device_statuses(db)
        devices = db.query(SensorDeviceORM).all()
        online = sum(1 for d in devices if d.status == "online")
        physical = sum(1 for d in devices if not d.is_demo_device)
        demo = sum(1 for d in devices if d.is_demo_device)

        temps: list[float] = []
        hums: list[float] = []
        for d in devices:
            latest = (
                db.query(SensorMeasurementORM)
                .filter(SensorMeasurementORM.device_id == d.device_id)
                .order_by(SensorMeasurementORM.timestamp_utc.desc())
                .first()
            )
            if latest and latest.quality_flag != "INVALID_REJECTED":
                temps.append(latest.calibrated_temperature_c)
                hums.append(latest.calibrated_humidity_percent)

        return SensorNetworkHealth(
            total_devices=len(devices),
            online_devices=online,
            offline_devices=len(devices) - online,
            physical_devices=physical,
            demo_devices=demo,
            mean_temperature_c=round(sum(temps) / len(temps), 2) if temps else None,
            mean_humidity_percent=round(sum(hums) / len(hums), 2) if hums else None,
            mqtt_broker_status=mqtt_ingestor.status,
            heartbeat_timeout_sec=HEARTBEAT_TIMEOUT_SEC,
        )
    finally:
        db.close()


@sensor_router.get("/locations")
def get_sensor_locations_geojson() -> dict:
    db = SessionLocal()
    try:
        refresh_device_statuses(db)
        devices = db.query(SensorDeviceORM).all()
        features = []
        for d in devices:
            out = _to_device_out(db, d)
            features.append(
                {
                    "type": "Feature",
                    "properties": {
                        "device_id": out.device_id,
                        "name": out.name,
                        "status": out.status,
                        "is_demo_device": out.is_demo_device,
                        "temperature_c": out.latest_measurement.calibrated_temperature_c
                        if out.latest_measurement
                        else None,
                    },
                    "geometry": {"type": "Point", "coordinates": [out.longitude, out.latitude]},
                }
            )
        return {"type": "FeatureCollection", "features": features}
    finally:
        db.close()


@sensor_router.get("/fusion/dataset")
def get_satellite_sensor_fusion_dataset() -> dict:
    """
    Combines registered ground sensor measurements (air & contact temp) with
    Kolkata locality baseline LST and current weather observations for ML research.
    """
    db = SessionLocal()
    try:
        weather = fetch_kolkata_weather()
        devices = db.query(SensorDeviceORM).all()
        loc_map = {l.id: l for l in KOLKATA_LOCALITIES}
        rows = []
        for d in devices:
            out = _to_device_out(db, d)
            if not out.latest_measurement:
                continue
            loc = loc_map.get(d.locality_id)
            rows.append(
                {
                    "device_id": d.device_id,
                    "locality_id": d.locality_id,
                    "is_demo_device": d.is_demo_device,
                    "data_source": out.latest_measurement.data_source,
                    "ground_air_temp_c": out.latest_measurement.calibrated_temperature_c,
                    "sensor_contact_temp_c": out.latest_measurement.contact_temperature_c,
                    "relative_humidity_percent": out.latest_measurement.calibrated_humidity_percent,
                    "satellite_baseline_lst_c": loc.baseline_lst_c if loc else None,
                    "weather_2m_temp_c": weather.temperature_2m_c,
                    "weather_source": weather.provenance.data_classification,
                    "timestamp_utc": out.latest_measurement.timestamp_utc,
                }
            )
        return {
            "city": "Kolkata",
            "records": rows,
            "note": "Ground air temperature, contact temperature, satellite LST, and weather 2m temperature are kept in distinct fields with separate physical meanings.",
        }
    finally:
        db.close()


@sensor_router.get("/{device_id}", response_model=SensorDeviceOut)
def get_sensor_detail(device_id: str) -> SensorDeviceOut:
    db = SessionLocal()
    try:
        refresh_device_statuses(db)
        dev = db.query(SensorDeviceORM).filter(SensorDeviceORM.device_id == device_id).first()
        if not dev:
            raise HTTPException(status_code=404, detail=f"Device '{device_id}' not found")
        return _to_device_out(db, dev)
    finally:
        db.close()


@sensor_router.get("/{device_id}/readings", response_model=list[SensorMeasurementOut])
def get_sensor_readings(
    device_id: str,
    limit: int = Query(default=48, ge=1, le=500),
) -> list[SensorMeasurementOut]:
    db = SessionLocal()
    try:
        rows = (
            db.query(SensorMeasurementORM)
            .filter(SensorMeasurementORM.device_id == device_id)
            .order_by(SensorMeasurementORM.timestamp_utc.desc())
            .limit(limit)
            .all()
        )
        return [_to_measurement_out(r) for r in rows]
    finally:
        db.close()


@sensor_router.post("/{device_id}/calibration")
def calibrate_sensor(device_id: str, req: CalibrationRequest) -> dict:
    db = SessionLocal()
    try:
        dev = db.query(SensorDeviceORM).filter(SensorDeviceORM.device_id == device_id).first()
        if not dev:
            raise HTTPException(status_code=404, detail=f"Device '{device_id}' not found")

        cal = SensorCalibrationORM(
            device_id=device_id,
            sensor_type=req.sensor_type,
            calibration_offset=req.calibration_offset,
            calibration_date=datetime.now(timezone.utc),
            calibration_notes=req.calibration_notes,
        )
        db.add(cal)
        db.commit()
        return {
            "status": "calibrated",
            "device_id": device_id,
            "sensor_type": req.sensor_type,
            "calibration_offset": req.calibration_offset,
            "note": "Raw historical readings remain untouched; future readings apply this offset separately.",
        }
    finally:
        db.close()


@sensor_router.post("/readings/{reading_id}/flag")
def flag_reading(reading_id: int, req: FlagReadingRequest) -> dict:
    db = SessionLocal()
    try:
        row = db.query(SensorMeasurementORM).filter(SensorMeasurementORM.id == reading_id).first()
        if not row:
            raise HTTPException(status_code=404, detail="Reading not found")
        row.quality_flag = req.quality_flag
        db.commit()
        return {"id": reading_id, "quality_flag": req.quality_flag}
    finally:
        db.close()


@sensor_router.websocket("/ws")
async def sensor_websocket(websocket: WebSocket) -> None:
    await websocket.accept()
    _WS_CLIENTS.add(websocket)
    try:
        while True:
            await websocket.receive_text()
    except WebSocketDisconnect:
        _WS_CLIENTS.discard(websocket)
