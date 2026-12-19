from __future__ import annotations

from typing import Literal, Optional
from pydantic import BaseModel, Field

DataSourceType = Literal["physical_sensor", "simulated_firmware", "demo_device"]
QualityFlag = Literal["VALID", "OUTLIER_SPIKE", "SUSPECT_FLAGGED", "INVALID_REJECTED"]


class SensorRegisterRequest(BaseModel):
    device_id: str = Field(..., min_length=3, max_length=32)
    name: str = Field(..., min_length=2, max_length=128)
    locality_id: str = "central-kolkata"
    city: str = "Kolkata"
    latitude: float = Field(..., ge=-90.0, le=90.0)
    longitude: float = Field(..., ge=-180.0, le=180.0)
    hardware_config: str = "ESP32 + BME280 (I2C) + DS18B20 (OneWire)"
    is_demo_device: bool = False
    device_token: Optional[str] = None


class SensorTelemetryPayload(BaseModel):
    device_id: str
    city: str = "Kolkata"
    timestamp: str
    temperature_c: float
    humidity_percent: float
    pressure_hpa: float
    contact_temperature_c: Optional[float] = None
    battery_voltage: Optional[float] = None
    source: DataSourceType = "physical_sensor"


class CalibrationRequest(BaseModel):
    sensor_type: Literal["temperature_c", "humidity_percent"]
    calibration_offset: float = Field(..., ge=-15.0, le=15.0)
    calibration_notes: str = ""


class FlagReadingRequest(BaseModel):
    quality_flag: QualityFlag


class SensorMeasurementOut(BaseModel):
    id: int
    device_id: str
    timestamp_utc: str
    raw_temperature_c: float
    calibrated_temperature_c: float
    raw_humidity_percent: float
    calibrated_humidity_percent: float
    pressure_hpa: float
    contact_temperature_c: Optional[float]
    battery_voltage: Optional[float]
    data_source: str
    quality_flag: str
    is_calibrated: bool


class SensorDeviceOut(BaseModel):
    device_id: str
    name: str
    locality_id: str
    city: str
    latitude: float
    longitude: float
    hardware_config: str
    is_demo_device: bool
    installation_date: str
    status: Literal["online", "offline"]
    last_seen_utc: Optional[str]
    latest_measurement: Optional[SensorMeasurementOut] = None


class SensorNetworkHealth(BaseModel):
    total_devices: int
    online_devices: int
    offline_devices: int
    physical_devices: int
    demo_devices: int
    mean_temperature_c: Optional[float]
    mean_humidity_percent: Optional[float]
    mqtt_broker_status: str
    heartbeat_timeout_sec: int
