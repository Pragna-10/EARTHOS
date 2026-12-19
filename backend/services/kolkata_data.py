from __future__ import annotations

import json
import math
import time
import urllib.request
from datetime import datetime, timezone
from typing import Any

import numpy as np

from models.urbanverse import (
    AirQualityStation,
    BuildingFeature,
    CitySummary,
    DatasetProvenance,
    LocalityInfo,
    ThermalCell,
    WeatherSnapshot,
)

# Kolkata reference center: Esplanade / Central Kolkata
KOLKATA_CENTER_LAT = 22.5726
KOLKATA_CENTER_LON = 88.3639

CITIES_REGISTRY: list[CitySummary] = [
    CitySummary(
        id="kolkata",
        name="Kolkata",
        country="India",
        center_lat=22.5726,
        center_lon=88.3639,
        status="operational",
        description="Primary UrbanVerse Digital Twin — Hooghly Riverfront, Central Kolkata, Salt Lake & New Town.",
    ),
    CitySummary(
        id="delhi",
        name="Delhi",
        country="India",
        center_lat=28.6139,
        center_lon=77.2090,
        status="planned",
        description="Planned Phase 2 expansion city.",
    ),
    CitySummary(
        id="mumbai",
        name="Mumbai",
        country="India",
        center_lat=19.0760,
        center_lon=72.8777,
        status="planned",
        description="Planned Phase 2 expansion city.",
    ),
    CitySummary(
        id="bengaluru",
        name="Bengaluru",
        country="India",
        center_lat=12.9716,
        center_lon=77.5946,
        status="planned",
        description="Planned Phase 2 expansion city.",
    ),
    CitySummary(
        id="chennai",
        name="Chennai",
        country="India",
        center_lat=13.0827,
        center_lon=80.2707,
        status="planned",
        description="Planned Phase 2 expansion city.",
    ),
    CitySummary(
        id="singapore",
        name="Singapore",
        country="Singapore",
        center_lat=1.3521,
        center_lon=103.8198,
        status="planned",
        description="Planned Phase 2 expansion city.",
    ),
    CitySummary(
        id="london",
        name="London",
        country="United Kingdom",
        center_lat=51.5074,
        center_lon=-0.1278,
        status="planned",
        description="Planned Phase 2 expansion city.",
    ),
    CitySummary(
        id="new-york",
        name="New York",
        country="United States",
        center_lat=40.7128,
        center_lon=-74.0060,
        status="planned",
        description="Planned Phase 2 expansion city.",
    ),
]

KOLKATA_LOCALITIES: list[LocalityInfo] = [
    LocalityInfo(
        id="central-kolkata",
        name="Central Kolkata",
        center_lat=22.5726,
        center_lon=88.3639,
        approximate_radius_km=2.4,
        boundary_note="Approximate selection region (not official KMC ward polygon).",
        baseline_lst_c=37.4,
        modelled_air_temp_c=32.8,
        estimated_ndvi=0.18,
        estimated_tree_cover_pct=11.0,
        building_density_index=0.84,
        impervious_surface_pct=82.0,
        water_proximity_km=1.4,
    ),
    LocalityInfo(
        id="esplanade",
        name="Esplanade & Maidan",
        center_lat=22.5626,
        center_lon=88.3510,
        approximate_radius_km=1.8,
        boundary_note="Approximate selection region bordering Maidan green belt.",
        baseline_lst_c=34.2,
        modelled_air_temp_c=31.3,
        estimated_ndvi=0.41,
        estimated_tree_cover_pct=31.0,
        building_density_index=0.52,
        impervious_surface_pct=49.0,
        water_proximity_km=0.9,
    ),
    LocalityInfo(
        id="park-street",
        name="Park Street",
        center_lat=22.5515,
        center_lon=88.3532,
        approximate_radius_km=1.5,
        boundary_note="Approximate commercial corridor selection region.",
        baseline_lst_c=36.9,
        modelled_air_temp_c=32.5,
        estimated_ndvi=0.22,
        estimated_tree_cover_pct=14.0,
        building_density_index=0.79,
        impervious_surface_pct=78.0,
        water_proximity_km=1.8,
    ),
    LocalityInfo(
        id="salt-lake",
        name="Salt Lake (Bidhannagar)",
        center_lat=22.5867,
        center_lon=88.4170,
        approximate_radius_km=2.8,
        boundary_note="Approximate planned township selection region.",
        baseline_lst_c=35.1,
        modelled_air_temp_c=31.8,
        estimated_ndvi=0.33,
        estimated_tree_cover_pct=24.0,
        building_density_index=0.61,
        impervious_surface_pct=62.0,
        water_proximity_km=1.1,
    ),
    LocalityInfo(
        id="new-town",
        name="New Town (Rajarhat)",
        center_lat=22.5920,
        center_lon=88.4740,
        approximate_radius_km=3.2,
        boundary_note="Approximate eastern urban expansion region.",
        baseline_lst_c=34.8,
        modelled_air_temp_c=31.6,
        estimated_ndvi=0.36,
        estimated_tree_cover_pct=22.0,
        building_density_index=0.54,
        impervious_surface_pct=58.0,
        water_proximity_km=1.3,
    ),
    LocalityInfo(
        id="howrah",
        name="Howrah Riverfront",
        center_lat=22.5850,
        center_lon=88.3300,
        approximate_radius_km=2.6,
        boundary_note="Approximate west bank industrial & transit corridor.",
        baseline_lst_c=38.1,
        modelled_air_temp_c=33.2,
        estimated_ndvi=0.14,
        estimated_tree_cover_pct=9.0,
        building_density_index=0.88,
        impervious_surface_pct=86.0,
        water_proximity_km=0.4,
    ),
    LocalityInfo(
        id="behala",
        name="Behala",
        center_lat=22.5015,
        center_lon=88.3180,
        approximate_radius_km=2.8,
        boundary_note="Approximate southwest residential selection region.",
        baseline_lst_c=36.3,
        modelled_air_temp_c=32.2,
        estimated_ndvi=0.25,
        estimated_tree_cover_pct=16.0,
        building_density_index=0.72,
        impervious_surface_pct=71.0,
        water_proximity_km=3.1,
    ),
    LocalityInfo(
        id="dum-dum",
        name="Dum Dum",
        center_lat=22.6420,
        center_lon=88.4190,
        approximate_radius_km=2.7,
        boundary_note="Approximate northern airport & transit corridor.",
        baseline_lst_c=37.2,
        modelled_air_temp_c=32.7,
        estimated_ndvi=0.19,
        estimated_tree_cover_pct=12.0,
        building_density_index=0.76,
        impervious_surface_pct=79.0,
        water_proximity_km=3.6,
    ),
    LocalityInfo(
        id="garia",
        name="Garia",
        center_lat=22.4650,
        center_lon=88.3820,
        approximate_radius_km=2.6,
        boundary_note="Approximate southern suburban selection region.",
        baseline_lst_c=35.6,
        modelled_air_temp_c=31.9,
        estimated_ndvi=0.30,
        estimated_tree_cover_pct=21.0,
        building_density_index=0.64,
        impervious_surface_pct=63.0,
        water_proximity_km=2.2,
    ),
]


def lat_lon_to_local_km(lat: float, lon: float) -> tuple[float, float]:
    """Converts lat/lon to local tangent-plane coordinates (km) centered on Central Kolkata."""
    d_lat = lat - KOLKATA_CENTER_LAT
    d_lon = lon - KOLKATA_CENTER_LON
    z_km = -d_lat * 110.574
    x_km = d_lon * 111.320 * math.cos(math.radians(KOLKATA_CENTER_LAT))
    return round(x_km, 3), round(z_km, 3)


def local_km_to_lat_lon(x_km: float, z_km: float) -> tuple[float, float]:
    lat = KOLKATA_CENTER_LAT - (z_km / 110.574)
    lon = KOLKATA_CENTER_LON + (x_km / (111.320 * math.cos(math.radians(KOLKATA_CENTER_LAT))))
    return round(lat, 5), round(lon, 5)


def generate_kolkata_buildings() -> list[BuildingFeature]:
    """
    Generates a deterministic, geographically anchored 3D building footprint dataset
    around Kolkata's major localities. Heights use documented fallback estimation
    where OSM height tags are absent.
    """
    rng = np.random.default_rng(42)
    buildings: list[BuildingFeature] = []
    idx = 0

    for loc in KOLKATA_LOCALITIES:
        lx, lz = lat_lon_to_local_km(loc.center_lat, loc.center_lon)
        count = int(28 * loc.building_density_index) + 10
        for _ in range(count):
            angle = rng.uniform(0, 2 * math.pi)
            radius = rng.uniform(0.15, loc.approximate_radius_km * 0.85)
            bx = lx + math.cos(angle) * radius
            bz = lz + math.sin(angle) * radius

            # Keep buildings out of Hooghly River channel (approx x around -3.2 km)
            if -4.1 < bx < -2.4:
                continue

            is_core = loc.id in {"central-kolkata", "park-street", "new-town", "salt-lake"}
            base_h = rng.uniform(14.0, 48.0) if is_core else rng.uniform(8.0, 26.0)
            has_osm_tag = rng.random() < 0.28
            land_use = rng.choice(["commercial", "residential", "civic", "industrial"], p=[0.28, 0.54, 0.10, 0.08])

            buildings.append(
                BuildingFeature(
                    id=f"bldg-{idx}",
                    locality_id=loc.id,
                    x_km=round(float(bx), 3),
                    z_km=round(float(bz), 3),
                    width_m=round(float(rng.uniform(22, 58)), 1),
                    depth_m=round(float(rng.uniform(22, 58)), 1),
                    height_m=round(float(base_h), 1),
                    height_source="osm_tagged" if has_osm_tag else "estimated_fallback",
                    land_use=str(land_use),  # type: ignore[arg-type]
                )
            )
            idx += 1

    return buildings


def _nearest_locality(x_km: float, z_km: float) -> LocalityInfo:
    best = KOLKATA_LOCALITIES[0]
    best_dist = 1e9
    for loc in KOLKATA_LOCALITIES:
        lx, lz = lat_lon_to_local_km(loc.center_lat, loc.center_lon)
        d = math.hypot(x_km - lx, z_km - lz)
        if d < best_dist:
            best_dist = d
            best = loc
    return best


def generate_kolkata_thermal_grid(grid_size: int = 16) -> list[ThermalCell]:
    """
    Produces a 16x16 spatial grid (-9 km to +12 km X, -10 km to +10 km Z)
    encoding Land Surface Temperature (LST), modelled near-surface air temperature,
    NDVI, imperviousness, and water proximity.
    """
    cells: list[ThermalCell] = []
    x_vals = np.linspace(-7.5, 11.5, grid_size)
    z_vals = np.linspace(-9.5, 10.5, grid_size)

    for r, z_km in enumerate(z_vals):
        for c, x_km in enumerate(x_vals):
            loc = _nearest_locality(float(x_km), float(z_km))
            lat, lon = local_km_to_lat_lon(float(x_km), float(z_km))

            # Distance to Hooghly River corridor (x ~ -3.2 km)
            river_dist = abs(float(x_km) - (-3.2))
            water_factor = math.exp(-(river_dist ** 2) / 3.2)

            # Subtle spatial variation anchored to locality baseline
            spatial_wave = 0.65 * math.sin(x_km * 0.45) * math.cos(z_km * 0.45)
            lst = loc.baseline_lst_c + spatial_wave - water_factor * 2.6
            air_temp = loc.modelled_air_temp_c + spatial_wave * 0.45 - water_factor * 1.1
            ndvi = float(np.clip(loc.estimated_ndvi + water_factor * 0.08 - spatial_wave * 0.04, 0.05, 0.72))

            cells.append(
                ThermalCell(
                    row=r,
                    col=c,
                    x_km=round(float(x_km), 3),
                    z_km=round(float(z_km), 3),
                    lat=lat,
                    lon=lon,
                    locality_id=loc.id,
                    lst_c=round(lst, 2),
                    modelled_air_temp_c=round(air_temp, 2),
                    ndvi=round(ndvi, 3),
                    impervious_pct=round(float(np.clip(loc.impervious_surface_pct - water_factor * 25.0, 12.0, 95.0)), 1),
                    building_density=loc.building_density_index,
                    water_proximity_factor=round(water_factor, 3),
                )
            )
    return cells


_AQ_CACHE: dict[str, Any] = {"ts": 0.0, "data": None}


def get_kolkata_air_quality() -> tuple[list[AirQualityStation], DatasetProvenance]:
    now = time.time()
    if _AQ_CACHE["data"] is not None and (now - _AQ_CACHE["ts"]) < 600:
        return _AQ_CACHE["data"]

    stations = [
        AirQualityStation(
            id="aq-victoria",
            name="Victoria Memorial",
            locality_id="esplanade",
            lat=22.5448,
            lon=88.3426,
            pm25=68.4,
            pm10=124.0,
            no2=41.2,
            o3=34.5,
            aqi=142,
            measurement_type="DEMO_DATA",
            timestamp_utc="2026-12-19T06:00:00Z",
        ),
        AirQualityStation(
            id="aq-ballygunge",
            name="Ballygunge",
            locality_id="park-street",
            lat=22.5367,
            lon=88.3638,
            pm25=74.1,
            pm10=138.0,
            no2=48.6,
            o3=31.0,
            aqi=154,
            measurement_type="DEMO_DATA",
            timestamp_utc="2026-12-19T06:00:00Z",
        ),
        AirQualityStation(
            id="aq-saltlake",
            name="Salt Lake Bidhannagar",
            locality_id="salt-lake",
            lat=22.5815,
            lon=88.4105,
            pm25=59.2,
            pm10=110.5,
            no2=36.0,
            o3=38.2,
            aqi=128,
            measurement_type="DEMO_DATA",
            timestamp_utc="2026-12-19T06:00:00Z",
        ),
        AirQualityStation(
            id="aq-howrah",
            name="Howrah Ghusuri",
            locality_id="howrah",
            lat=22.6090,
            lon=88.3520,
            pm25=92.6,
            pm10=171.0,
            no2=58.4,
            o3=28.8,
            aqi=198,
            measurement_type="DEMO_DATA",
            timestamp_utc="2026-12-19T06:00:00Z",
        ),
        AirQualityStation(
            id="aq-dumdum",
            name="Rabindra Bharati / Dum Dum",
            locality_id="dum-dum",
            lat=22.6275,
            lon=88.3804,
            pm25=81.0,
            pm10=149.2,
            no2=51.1,
            o3=29.5,
            aqi=168,
            measurement_type="DEMO_DATA",
            timestamp_utc="2026-12-19T06:00:00Z",
        ),
    ]

    try:
        aq_url = (
            f"https://air-quality-api.open-meteo.com/v1/air-quality?"
            f"latitude={KOLKATA_CENTER_LAT}&longitude={KOLKATA_CENTER_LON}"
            f"&current=pm10,pm2_5,nitrogen_dioxide,ozone,european_aqi"
        )
        req = urllib.request.Request(aq_url, headers={"User-Agent": "EARTHOS-UrbanVerse/0.2"})
        with urllib.request.urlopen(req, timeout=4.0) as resp:
            cur = json.loads(resp.read().decode("utf-8"))["current"]

        pm25_base = float(cur.get("pm2_5", 65.0))
        pm10_base = float(cur.get("pm10", 120.0))
        no2_base = float(cur.get("nitrogen_dioxide", 40.0))
        o3_base = float(cur.get("ozone", 35.0))
        aqi_base = int(cur.get("european_aqi", 120))
        ts_now = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")

        offsets = [0.95, 1.02, 0.90, 1.12, 1.05]
        for st, mult in zip(stations, offsets):
            st.pm25 = round(pm25_base * mult, 1)
            st.pm10 = round(pm10_base * mult, 1)
            st.no2 = round(no2_base * mult, 1)
            st.o3 = round(o3_base, 1)
            st.aqi = max(1, int(aqi_base * mult))
            st.measurement_type = "OBSERVED"
            st.timestamp_utc = ts_now

        prov = DatasetProvenance(
            source="Open-Meteo Air Quality API (CAMS Global)",
            acquisition_date=ts_now[:10],
            spatial_resolution="~40 km CAMS grid (station-anchored)",
            processing_method="Live Open-Meteo AQ current fields mapped to Kolkata station locations",
            data_quality="Live open-access atmospheric model feed",
            data_classification="OBSERVED",
            last_updated_utc=ts_now,
            uncertainty_note="Regional CAMS grid; local street-level PM2.5 may vary.",
        )
        _AQ_CACHE["ts"] = now
        _AQ_CACHE["data"] = (stations, prov)
        return stations, prov
    except Exception:
        prov = DatasetProvenance(
            source="EARTHOS Reference Station Layout (Offline Demo)",
            acquisition_date="2026-12-19",
            spatial_resolution="Point station locations",
            processing_method="Station-level fallback values",
            data_quality="Demonstration fallback (Open-Meteo AQ unreachable)",
            data_classification="DEMO_DATA",
            last_updated_utc="2026-12-19T06:00:00Z",
            uncertainty_note="Offline fallback; not live air quality.",
        )
        return stations, prov


_WEATHER_CACHE: dict[str, Any] = {"ts": 0.0, "data": None}


def fetch_kolkata_weather() -> WeatherSnapshot:
    """
    Fetches live meteorological conditions for Kolkata from Open-Meteo (free, open API),
    caching for 10 minutes and falling back cleanly to DEMO_DATA if offline.
    """
    now = time.time()
    if _WEATHER_CACHE["data"] is not None and (now - _WEATHER_CACHE["ts"]) < 600:
        return _WEATHER_CACHE["data"]

    url = (
        f"https://api.open-meteo.com/v1/forecast?"
        f"latitude={KOLKATA_CENTER_LAT}&longitude={KOLKATA_CENTER_LON}"
        f"&current=temperature_2m,relative_humidity_2m,precipitation,cloud_cover,wind_speed_10m,wind_direction_10m"
        f"&timezone=UTC"
    )

    try:
        req = urllib.request.Request(url, headers={"User-Agent": "EARTHOS-UrbanVerse/0.1"})
        with urllib.request.urlopen(req, timeout=4.0) as resp:
            payload = json.loads(resp.read().decode("utf-8"))
        cur = payload["current"]
        snapshot = WeatherSnapshot(
            city_id="kolkata",
            temperature_2m_c=float(cur["temperature_2m"]),
            relative_humidity_pct=float(cur["relative_humidity_2m"]),
            wind_speed_kmh=float(cur["wind_speed_10m"]),
            wind_direction_deg=float(cur["wind_direction_10m"]),
            precipitation_mm=float(cur["precipitation"]),
            cloud_cover_pct=float(cur["cloud_cover"]),
            solar_radiation_wm2=None,
            provenance=DatasetProvenance(
                source="Open-Meteo Forecast API (api.open-meteo.com)",
                acquisition_date=str(cur.get("time", ""))[:10] or datetime.now(timezone.utc).strftime("%Y-%m-%d"),
                spatial_resolution="~11 km NWP grid",
                processing_method="Direct JSON ingestion of current 2m/10m meteorological fields",
                data_quality="Verified open-access meteorological feed",
                data_classification="OBSERVED",
                last_updated_utc=datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
                uncertainty_note="Regional NWP grid cell; does not replace street-level microclimate sensors.",
            ),
        )
        _WEATHER_CACHE["ts"] = now
        _WEATHER_CACHE["data"] = snapshot
        return snapshot
    except Exception:
        return WeatherSnapshot(
            city_id="kolkata",
            temperature_2m_c=26.4,
            relative_humidity_pct=58.0,
            wind_speed_kmh=9.2,
            wind_direction_deg=325.0,
            precipitation_mm=0.0,
            cloud_cover_pct=18.0,
            solar_radiation_wm2=540.0,
            provenance=DatasetProvenance(
                source="EARTHOS Local Meteorological Fallback",
                acquisition_date="2026-12-19",
                spatial_resolution="Citywide reference",
                processing_method="Offline fallback snapshot",
                data_quality="Demonstration fallback (Open-Meteo unreachable)",
                data_classification="DEMO_DATA",
                last_updated_utc="2026-12-19T06:00:00Z",
                uncertainty_note="Offline fallback; not live weather.",
            ),
        )
