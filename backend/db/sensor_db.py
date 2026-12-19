from __future__ import annotations

import os
from datetime import datetime, timedelta, timezone

from sqlalchemy import Boolean, Column, DateTime, Float, ForeignKey, Integer, String, Text, UniqueConstraint, create_engine
from sqlalchemy.orm import declarative_base, sessionmaker

DATABASE_URL = os.getenv("EARTHOS_DATABASE_URL", "sqlite:///./earthos_sensorgrid.db")

connect_args = {"check_same_thread": False} if DATABASE_URL.startswith("sqlite") else {}
engine = create_engine(DATABASE_URL, connect_args=connect_args, future=True)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine, future=True)
Base = declarative_base()


class SensorDeviceORM(Base):
    __tablename__ = "sensor_devices"

    device_id = Column(String(32), primary_key=True, index=True)
    name = Column(String(128), nullable=False)
    locality_id = Column(String(64), nullable=False)
    city = Column(String(64), nullable=False, default="Kolkata")
    latitude = Column(Float, nullable=False)
    longitude = Column(Float, nullable=False)
    hardware_config = Column(String(256), nullable=False)
    is_demo_device = Column(Boolean, nullable=False, default=False)
    device_token_hash = Column(String(128), nullable=True)
    installation_date = Column(String(32), nullable=False)
    status = Column(String(24), nullable=False, default="offline")
    last_seen_utc = Column(DateTime(timezone=True), nullable=True)


class SensorMeasurementORM(Base):
    __tablename__ = "sensor_measurements"
    __table_args__ = (UniqueConstraint("device_id", "timestamp_utc", name="uq_device_timestamp"),)

    id = Column(Integer, primary_key=True, autoincrement=True)
    device_id = Column(String(32), ForeignKey("sensor_devices.device_id", ondelete="CASCADE"), nullable=False, index=True)
    timestamp_utc = Column(DateTime(timezone=True), nullable=False, index=True)
    raw_temperature_c = Column(Float, nullable=False)
    calibrated_temperature_c = Column(Float, nullable=False)
    raw_humidity_percent = Column(Float, nullable=False)
    calibrated_humidity_percent = Column(Float, nullable=False)
    pressure_hpa = Column(Float, nullable=False)
    contact_temperature_c = Column(Float, nullable=True)
    battery_voltage = Column(Float, nullable=True)
    data_source = Column(String(32), nullable=False)
    quality_flag = Column(String(32), nullable=False, default="VALID")
    is_calibrated = Column(Boolean, nullable=False, default=False)


class SensorCalibrationORM(Base):
    __tablename__ = "sensor_calibrations"

    id = Column(Integer, primary_key=True, autoincrement=True)
    device_id = Column(String(32), ForeignKey("sensor_devices.device_id", ondelete="CASCADE"), nullable=False, index=True)
    sensor_type = Column(String(32), nullable=False)
    calibration_offset = Column(Float, nullable=False, default=0.0)
    calibration_date = Column(DateTime(timezone=True), nullable=False)
    calibration_notes = Column(Text, nullable=True)


def init_sensor_db() -> None:
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        now = datetime.now(timezone.utc)
        existing_ids = {row[0] for row in db.query(SensorDeviceORM.device_id).all()}
        demo_specs = [
            ("KOL-DEMO-01", "Esplanade Demo Node", "esplanade", 22.5626, 88.3510, 31.4),
            ("KOL-DEMO-02", "Salt Lake Demo Node", "salt-lake", 22.5867, 88.4170, 32.1),
            ("KOL-DEMO-03", "Howrah Riverfront Demo Node", "howrah", 22.5850, 88.3300, 33.6),
            ("KOL-DEMO-04", "Central Kolkata BBD Bagh Node", "central-kolkata", 22.5726, 88.3639, 33.2),
            ("KOL-DEMO-05", "Park Street Corridor Node", "park-street", 22.5515, 88.3532, 32.8),
            ("KOL-DEMO-06", "New Town Eco Park Node", "new-town", 22.5920, 88.4740, 31.7),
            ("KOL-DEMO-07", "Dum Dum Airport Corridor Node", "dum-dum", 22.6420, 88.4190, 32.9),
            ("KOL-DEMO-08", "Behala Urban Microclimate Node", "behala", 22.5015, 88.3180, 32.4),
            ("KOL-DEMO-09", "Garia Southern Metro Node", "garia", 22.4650, 88.3820, 31.9),
        ]
        added_ids: list[tuple[str, float]] = []
        for dev_id, name, loc_id, lat, lon, base_t in demo_specs:
            if dev_id not in existing_ids:
                db.add(
                    SensorDeviceORM(
                        device_id=dev_id,
                        name=name,
                        locality_id=loc_id,
                        city="Kolkata",
                        latitude=lat,
                        longitude=lon,
                        hardware_config="Virtual ESP32 + BME280 + DS18B20 (DEMO)",
                        is_demo_device=True,
                        installation_date="2026-12-01",
                        status="online",
                        last_seen_utc=now,
                    )
                )
                added_ids.append((dev_id, base_t))
        if added_ids:
            db.commit()
            # Seed 6 hours of historical demo measurements for each newly added node
            for dev_id, base_t in added_ids:
                for step in range(6, 0, -1):
                    ts = now - timedelta(hours=step)
                    t_val = round(base_t + (3 - step) * 0.25, 2)
                    h_val = round(64.0 - (3 - step) * 1.1, 2)
                    db.add(
                        SensorMeasurementORM(
                            device_id=dev_id,
                            timestamp_utc=ts,
                            raw_temperature_c=t_val,
                            calibrated_temperature_c=t_val,
                            raw_humidity_percent=h_val,
                            calibrated_humidity_percent=h_val,
                            pressure_hpa=1006.8,
                            contact_temperature_c=round(t_val + 2.3, 2),
                            battery_voltage=3.92,
                            data_source="demo_device",
                            quality_flag="VALID",
                            is_calibrated=False,
                        )
                    )
            db.commit()
    finally:
        db.close()
