-- EARTHOS SENSORGRID — PostgreSQL + PostGIS Production Schema
CREATE EXTENSION IF NOT EXISTS postgis;

CREATE TABLE IF NOT EXISTS sensor_devices (
    device_id VARCHAR(32) PRIMARY KEY,
    name VARCHAR(128) NOT NULL,
    locality_id VARCHAR(64) NOT NULL,
    city VARCHAR(64) NOT NULL DEFAULT 'Kolkata',
    latitude DOUBLE PRECISION NOT NULL,
    longitude DOUBLE PRECISION NOT NULL,
    geom GEOGRAPHY(Point, 4326) NOT NULL,
    hardware_config VARCHAR(256) NOT NULL,
    is_demo_device BOOLEAN NOT NULL DEFAULT FALSE,
    device_token_hash VARCHAR(128),
    installation_date DATE NOT NULL,
    status VARCHAR(24) NOT NULL DEFAULT 'offline',
    last_seen_utc TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_sensor_devices_geom ON sensor_devices USING GIST (geom);

CREATE TABLE IF NOT EXISTS sensor_measurements (
    id BIGSERIAL PRIMARY KEY,
    device_id VARCHAR(32) NOT NULL REFERENCES sensor_devices(device_id) ON DELETE CASCADE,
    timestamp_utc TIMESTAMPTZ NOT NULL,
    raw_temperature_c DOUBLE PRECISION NOT NULL,
    calibrated_temperature_c DOUBLE PRECISION NOT NULL,
    raw_humidity_percent DOUBLE PRECISION NOT NULL,
    calibrated_humidity_percent DOUBLE PRECISION NOT NULL,
    pressure_hpa DOUBLE PRECISION NOT NULL,
    contact_temperature_c DOUBLE PRECISION,
    battery_voltage DOUBLE PRECISION,
    data_source VARCHAR(32) NOT NULL,
    quality_flag VARCHAR(32) NOT NULL DEFAULT 'VALID',
    is_calibrated BOOLEAN NOT NULL DEFAULT FALSE,
    UNIQUE (device_id, timestamp_utc)
);

CREATE INDEX IF NOT EXISTS idx_sensor_meas_device_time
    ON sensor_measurements (device_id, timestamp_utc DESC);

CREATE TABLE IF NOT EXISTS sensor_calibrations (
    id BIGSERIAL PRIMARY KEY,
    device_id VARCHAR(32) NOT NULL REFERENCES sensor_devices(device_id) ON DELETE CASCADE,
    sensor_type VARCHAR(32) NOT NULL,
    calibration_offset DOUBLE PRECISION NOT NULL DEFAULT 0.0,
    calibration_date TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    calibration_notes TEXT
);
