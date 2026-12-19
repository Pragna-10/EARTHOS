from __future__ import annotations

import math
from datetime import datetime, timezone
from typing import Any

import numpy as np
import pandas as pd

from db.sensor_db import SensorDeviceORM, SensorMeasurementORM, SessionLocal
from services.kolkata_data import (
    KOLKATA_LOCALITIES,
    fetch_kolkata_weather,
    generate_kolkata_thermal_grid,
    lat_lon_to_local_km,
)

SATELLITE_FEATURE_COLS = [
    "ndvi",
    "tree_cover_pct",
    "dist_to_green_km",
    "building_density",
    "impervious_pct",
    "road_density",
    "water_proximity_factor",
    "weather_temp_2m_c",
    "relative_humidity_pct",
    "wind_speed_kmh",
    "hour_of_day",
    "month",
]

SENSOR_FEATURE_COLS = [
    "sensor_air_temp_c",
    "sensor_humidity_pct",
    "sensor_pressure_hpa",
    "sensor_available",
]

GREEN_SPACE_POINTS_KM = [(-1.4, 1.0), (5.2, -1.3), (10.5, -2.4)]
ROAD_POINTS_KM = [(4.0, 0.0), (0.0, 1.2), (-2.0, -0.5)]


def _min_dist_km(x: float, z: float, pts: list[tuple[float, float]]) -> float:
    return min(math.hypot(x - px, z - pz) for px, pz in pts)


def load_active_sensor_snapshot() -> tuple[list[dict[str, Any]], int, int]:
    """
    Loads latest valid SensorGrid readings from the database without ever
    fabricating physical sensor measurements.
    Returns: (records, physical_count, total_valid_readings)
    """
    db = SessionLocal()
    try:
        devices = db.query(SensorDeviceORM).all()
        physical_count = sum(1 for d in devices if not d.is_demo_device)
        records: list[dict[str, Any]] = []
        total_readings = 0
        for dev in devices:
            meas = (
                db.query(SensorMeasurementORM)
                .filter(
                    SensorMeasurementORM.device_id == dev.device_id,
                    SensorMeasurementORM.quality_flag != "INVALID_REJECTED",
                )
                .order_by(SensorMeasurementORM.timestamp_utc.desc())
                .first()
            )
            if meas:
                total_readings += (
                    db.query(SensorMeasurementORM)
                    .filter(SensorMeasurementORM.device_id == dev.device_id)
                    .count()
                )
                sx, sz = lat_lon_to_local_km(dev.latitude, dev.longitude)
                records.append(
                    {
                        "device_id": dev.device_id,
                        "is_demo_device": dev.is_demo_device,
                        "x_km": sx,
                        "z_km": sz,
                        "air_temp_c": meas.calibrated_temperature_c,
                        "humidity_pct": meas.calibrated_humidity_percent,
                        "pressure_hpa": meas.pressure_hpa,
                    }
                )
        return records, physical_count, total_readings
    finally:
        db.close()


def build_kolkata_feature_dataframe() -> tuple[pd.DataFrame, dict[str, Any]]:
    """
    Builds a reproducible spatiotemporal Pandas DataFrame over Kolkata's 16x16
    grid (EPSG:32645 local tangent plane) across 4 diurnal/seasonal windows.
    Maintains strict separation between `lst_c` (surface) and `air_temp_c` (near-surface air).
    """
    base_cells = generate_kolkata_thermal_grid(16)
    weather = fetch_kolkata_weather()
    loc_map = {loc.id: loc for loc in KOLKATA_LOCALITIES}
    sensor_records, physical_count, total_readings = load_active_sensor_snapshot()

    # 4 temporal snapshots for temporal validation (no future leakage)
    time_windows = [
        {"window_idx": 0, "date": "2026-03-15", "hour": 10, "month": 3, "lst_bias": 1.2, "air_bias": 0.9},
        {"window_idx": 1, "date": "2026-05-10", "hour": 14, "month": 5, "lst_bias": 3.8, "air_bias": 2.4},
        {"window_idx": 2, "date": "2026-09-20", "hour": 13, "month": 9, "lst_bias": -0.6, "air_bias": 0.3},
        {"window_idx": 3, "date": "2026-12-19", "hour": 11, "month": 12, "lst_bias": 0.0, "air_bias": 0.0},
    ]

    rows: list[dict[str, Any]] = []
    for win in time_windows:
        for cell in base_cells:
            loc = loc_map.get(cell.locality_id)
            tree_pct = loc.estimated_tree_cover_pct if loc else 15.0
            dist_green = _min_dist_km(cell.x_km, cell.z_km, GREEN_SPACE_POINTS_KM)
            dist_road = _min_dist_km(cell.x_km, cell.z_km, ROAD_POINTS_KM)
            road_density = round(math.exp(-(dist_road ** 2) / 6.0), 3)

            # Spatial block ID (4x4 macro-blocks across 16x16 grid) for non-overlapping spatial CV
            spatial_block = f"B_{cell.row // 4}_{cell.col // 4}"

            # Nearest available sensor (distance-weighted coverage)
            nearest_id = None
            nearest_dist = None
            s_temp = np.nan
            s_hum = np.nan
            s_press = np.nan
            s_avail = 0.0

            if sensor_records:
                best = min(
                    sensor_records,
                    key=lambda s: math.hypot(cell.x_km - s["x_km"], cell.z_km - s["z_km"]),
                )
                d_km = math.hypot(cell.x_km - best["x_km"], cell.z_km - best["z_km"])
                nearest_id = best["device_id"]
                nearest_dist = round(d_km, 3)
                if d_km <= 4.5:
                    s_avail = 1.0
                    s_temp = best["air_temp_c"] + win["air_bias"] * 0.6
                    s_hum = best["humidity_pct"]
                    s_press = best["pressure_hpa"]

            # Coverage score: 1.0 near sensor & low impervious uncertainty, lower in far periphery
            sensor_cov = math.exp(-((nearest_dist or 10.0) ** 2) / 18.0) if nearest_dist is not None else 0.0
            data_coverage = round(min(1.0, 0.45 + 0.55 * sensor_cov), 3)

            rows.append(
                {
                    "row": cell.row,
                    "col": cell.col,
                    "x_km": cell.x_km,
                    "z_km": cell.z_km,
                    "lat": cell.lat,
                    "lon": cell.lon,
                    "locality_id": cell.locality_id,
                    "spatial_block": spatial_block,
                    "window_idx": win["window_idx"],
                    "acquisition_date": win["date"],
                    # Targets (strictly separated)
                    "lst_c": round(cell.lst_c + win["lst_bias"], 3),
                    "air_temp_c": round(cell.modelled_air_temp_c + win["air_bias"], 3),
                    # Features
                    "ndvi": cell.ndvi,
                    "tree_cover_pct": tree_pct,
                    "dist_to_green_km": round(dist_green, 3),
                    "building_density": cell.building_density,
                    "impervious_pct": cell.impervious_pct,
                    "road_density": road_density,
                    "water_proximity_factor": cell.water_proximity_factor,
                    "weather_temp_2m_c": round(weather.temperature_2m_c + win["air_bias"], 2),
                    "relative_humidity_pct": weather.relative_humidity_pct,
                    "wind_speed_kmh": weather.wind_speed_kmh,
                    "hour_of_day": win["hour"],
                    "month": win["month"],
                    # Sensor features (NaN imputed cleanly by pipeline when missing, flagged by sensor_available)
                    "sensor_air_temp_c": s_temp,
                    "sensor_humidity_pct": s_hum,
                    "sensor_pressure_hpa": s_press,
                    "sensor_available": s_avail,
                    "nearest_sensor_id": nearest_id,
                    "nearest_sensor_dist_km": nearest_dist,
                    "data_coverage_score": data_coverage,
                }
            )

    df = pd.DataFrame(rows)
    meta = {
        "dataset_version": "kolkata-predict-v0.1",
        "total_rows": len(df),
        "spatial_resolution": "~1.2 km (16x16 EPSG:32645 grid)",
        "crs": "EPSG:32645 (local tangent km) / WGS84",
        "physical_sensors_connected": physical_count,
        "valid_sensor_observations": total_readings,
        "weather_source": weather.provenance.data_classification,
        "data_classification": "OBSERVED_FUSION" if physical_count > 0 else "SAMPLE_CALIBRATED_BASELINE",
        "generated_utc": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
    }
    return df, meta
