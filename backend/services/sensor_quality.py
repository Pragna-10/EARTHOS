from __future__ import annotations

import hashlib
import os
from datetime import datetime, timezone
from typing import Optional

from sqlalchemy.orm import Session

from db.sensor_db import SensorCalibrationORM, SensorDeviceORM, SensorMeasurementORM
from models.sensorgrid import SensorMeasurementOut, SensorTelemetryPayload

HEARTBEAT_TIMEOUT_SEC = int(os.getenv("SENSOR_HEARTBEAT_TIMEOUT_SEC", "90"))


def hash_device_token(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def normalize_timestamp(ts_str: str) -> datetime:
    cleaned = ts_str.strip()
    if cleaned.endswith("Z"):
        cleaned = cleaned[:-1] + "+00:00"
    try:
        dt = datetime.fromisoformat(cleaned)
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=timezone.utc)
        return dt.astimezone(timezone.utc)
    except Exception:
        return datetime.now(timezone.utc)


def check_plausibility(payload: SensorTelemetryPayload) -> tuple[bool, str]:
    if not (-10.0 <= payload.temperature_c <= 65.0):
        return False, f"Implausible air temperature: {payload.temperature_c} °C"
    if not (0.0 <= payload.humidity_percent <= 100.0):
        return False, f"Implausible relative humidity: {payload.humidity_percent}%"
    if not (850.0 <= payload.pressure_hpa <= 1100.0):
        return False, f"Implausible pressure: {payload.pressure_hpa} hPa"
    if payload.contact_temperature_c is not None and not (-20.0 <= payload.contact_temperature_c <= 95.0):
        return False, f"Implausible contact temperature: {payload.contact_temperature_c} °C"
    return True, "OK"


def get_latest_offsets(db: Session, device_id: str) -> tuple[float, float, bool]:
    temp_cal = (
        db.query(SensorCalibrationORM)
        .filter(
            SensorCalibrationORM.device_id == device_id,
            SensorCalibrationORM.sensor_type == "temperature_c",
        )
        .order_by(SensorCalibrationORM.calibration_date.desc())
        .first()
    )
    hum_cal = (
        db.query(SensorCalibrationORM)
        .filter(
            SensorCalibrationORM.device_id == device_id,
            SensorCalibrationORM.sensor_type == "humidity_percent",
        )
        .order_by(SensorCalibrationORM.calibration_date.desc())
        .first()
    )
    t_off = float(temp_cal.calibration_offset) if temp_cal else 0.0
    h_off = float(hum_cal.calibration_offset) if hum_cal else 0.0
    is_cal = (temp_cal is not None) or (hum_cal is not None)
    return t_off, h_off, is_cal


def refresh_device_statuses(db: Session) -> None:
    now = datetime.now(timezone.utc)
    devices = db.query(SensorDeviceORM).all()
    changed = False
    for dev in devices:
        if dev.last_seen_utc is None:
            if dev.status != "offline":
                dev.status = "offline"
                changed = True
            continue
        last_seen = dev.last_seen_utc
        if last_seen.tzinfo is None:
            last_seen = last_seen.replace(tzinfo=timezone.utc)
        elapsed = (now - last_seen).total_seconds()
        expected = "online" if elapsed <= HEARTBEAT_TIMEOUT_SEC else "offline"
        if dev.status != expected:
            dev.status = expected
            changed = True
    if changed:
        db.commit()


def process_and_store_reading(
    db: Session,
    payload: SensorTelemetryPayload,
) -> tuple[Optional[SensorMeasurementOut], str]:
    ok, reason = check_plausibility(payload)
    if not ok:
        return None, reason

    dev = db.query(SensorDeviceORM).filter(SensorDeviceORM.device_id == payload.device_id).first()
    if not dev:
        return None, f"Unregistered device_id: {payload.device_id}"

    ts = normalize_timestamp(payload.timestamp)

    # Duplicate detection
    dup = (
        db.query(SensorMeasurementORM)
        .filter(
            SensorMeasurementORM.device_id == payload.device_id,
            SensorMeasurementORM.timestamp_utc == ts,
        )
        .first()
    )
    if dup:
        return None, "Duplicate timestamp ignored"

    # Outlier detection against last 5 readings
    recent = (
        db.query(SensorMeasurementORM)
        .filter(SensorMeasurementORM.device_id == payload.device_id)
        .order_by(SensorMeasurementORM.timestamp_utc.desc())
        .limit(5)
        .all()
    )
    quality_flag = "VALID"
    if recent:
        avg_t = sum(r.raw_temperature_c for r in recent) / len(recent)
        if abs(payload.temperature_c - avg_t) > 6.0:
            quality_flag = "OUTLIER_SPIKE"

    t_off, h_off, is_cal = get_latest_offsets(db, payload.device_id)
    cal_temp = round(payload.temperature_c + t_off, 2)
    cal_hum = round(max(0.0, min(100.0, payload.humidity_percent + h_off)), 2)

    row = SensorMeasurementORM(
        device_id=payload.device_id,
        timestamp_utc=ts,
        raw_temperature_c=round(payload.temperature_c, 2),
        calibrated_temperature_c=cal_temp,
        raw_humidity_percent=round(payload.humidity_percent, 2),
        calibrated_humidity_percent=cal_hum,
        pressure_hpa=round(payload.pressure_hpa, 2),
        contact_temperature_c=(
            round(payload.contact_temperature_c, 2)
            if payload.contact_temperature_c is not None
            else None
        ),
        battery_voltage=payload.battery_voltage,
        data_source="demo_device" if dev.is_demo_device else payload.source,
        quality_flag=quality_flag,
        is_calibrated=is_cal,
    )
    db.add(row)
    dev.last_seen_utc = datetime.now(timezone.utc)
    dev.status = "online"
    db.commit()
    db.refresh(row)

    return (
        SensorMeasurementOut(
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
        ),
        "OK",
    )
