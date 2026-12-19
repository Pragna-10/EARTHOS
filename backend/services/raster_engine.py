from __future__ import annotations

import base64
import hashlib
import io
import math
import uuid
from typing import Optional

import numpy as np
from PIL import Image

from models.satellite import (
    ChangeDetectionRequest,
    ChangeDetectionResponse,
    ClassStat,
    RasterAnalysisResponse,
    RasterProcessRequest,
    RasterProvenance,
)

RASTER_SIZE = 64
_ANALYSIS_CACHE: dict[str, RasterAnalysisResponse] = {}


def compute_utm45n_area_km2(bbox: list[float]) -> float:
    """
    Approximates projected ground area (km^2) for a WGS84 bounding box
    in local metric coordinates (UTM Zone 45N / EPSG:32645 for Kolkata).
    Avoids calculating physical areas directly from geographic degrees.
    """
    min_lon, min_lat, max_lon, max_lat = bbox
    mid_lat_rad = math.radians((min_lat + max_lat) / 2.0)
    # WGS84 meridional & parallel arc lengths (meters per degree)
    m_per_deg_lat = (
        111132.92
        - 559.82 * math.cos(2 * mid_lat_rad)
        + 1.175 * math.cos(4 * mid_lat_rad)
    )
    m_per_deg_lon = 111412.84 * math.cos(mid_lat_rad) - 93.5 * math.cos(3 * mid_lat_rad)
    width_m = max(100.0, (max_lon - min_lon) * m_per_deg_lon)
    height_m = max(100.0, (max_lat - min_lat) * m_per_deg_lat)
    return round((width_m * height_m) / 1_000_000.0, 2)


def _date_factor(acq_date: str) -> tuple[float, float]:
    """Extracts a deterministic year-progress and seasonal factor from YYYY-MM-DD."""
    try:
        parts = acq_date.split("-")
        year = int(parts[0])
        month = int(parts[1])
    except Exception:
        year, month = 2025, 12
    urban_growth = max(-0.2, min(0.3, (year - 2022) * 0.04))
    seasonal_veg = 0.08 * math.sin((month - 3) * math.pi / 6.0)
    return urban_growth, seasonal_veg


def _generate_kolkata_spectral_cube(
    scene_id: str,
    acq_date: str,
    cloud_cover_pct: float,
    size: int = RASTER_SIZE,
) -> dict[str, np.ndarray]:
    """
    Generates a calibrated 64x64 multi-band sample raster cube anchored to Kolkata's
    spatial geography (Hooghly River, Maidan, East Kolkata Wetlands, Urban Core).
    Used when full 100MB+ COG band downloads are not streamed.
    """
    seed = int(hashlib.md5(f"{scene_id}:{acq_date}".encode()).hexdigest()[:8], 16)
    rng = np.random.default_rng(seed)

    y_idx, x_idx = np.mgrid[0:size, 0:size]
    nx = x_idx / (size - 1)  # 0 (west ~88.28) to 1 (east ~88.48)
    ny = y_idx / (size - 1)  # 0 (north ~22.65) to 1 (south ~22.46)

    urban_growth, seasonal_veg = _date_factor(acq_date)

    # Hooghly River meandering channel around nx ~ 0.24
    river_center = 0.24 + 0.03 * np.sin(ny * 5.2)
    river_mask = np.exp(-((nx - river_center) ** 2) / 0.0016)

    # East Kolkata Wetlands around nx ~ 0.78, ny ~ 0.62
    wetland_mask = np.exp(-(((nx - 0.78) ** 2) / 0.012 + ((ny - 0.62) ** 2) / 0.015))

    # Maidan & Parks
    maidan_mask = np.exp(-(((nx - 0.34) ** 2) / 0.005 + ((ny - 0.52) ** 2) / 0.006))
    ecopark_mask = np.exp(-(((nx - 0.85) ** 2) / 0.004 + ((ny - 0.34) ** 2) / 0.004))

    veg_factor = np.clip(
        0.22 + maidan_mask * 0.65 + ecopark_mask * 0.55 + wetland_mask * 0.42 + seasonal_veg - urban_growth * 0.25,
        0.04,
        0.95,
    )
    water_factor = np.clip(river_mask * 0.95 + wetland_mask * 0.55, 0.0, 1.0)
    built_factor = np.clip(
        0.65 - veg_factor * 0.55 - water_factor * 0.7 + urban_growth * 0.35 + 0.12 * np.sin(nx * 14) * np.cos(ny * 14),
        0.0,
        1.0,
    )

    noise = rng.normal(0.0, 0.015, (size, size))

    # Surface Reflectance bands (0.0 - 1.0)
    b02_blue = np.clip(0.06 + built_factor * 0.11 + water_factor * 0.05 + noise, 0.01, 0.9)
    b03_green = np.clip(0.07 + veg_factor * 0.07 + water_factor * 0.09 + built_factor * 0.10 + noise, 0.01, 0.9)
    b04_red = np.clip(0.05 + built_factor * 0.16 - veg_factor * 0.03 + water_factor * 0.02 + noise, 0.01, 0.9)
    b08_nir = np.clip(0.14 + veg_factor * 0.42 + built_factor * 0.06 - water_factor * 0.11 + noise, 0.01, 0.95)
    b11_swir = np.clip(0.10 + built_factor * 0.24 - water_factor * 0.08 + veg_factor * 0.05 + noise, 0.01, 0.95)

    # Landsat C2 L2 Thermal Band ST_B10 DN (uint16): K = DN * 0.00341802 + 149.0
    target_temp_c = np.clip(
        33.5 + built_factor * 5.2 - veg_factor * 4.1 - water_factor * 4.8 + urban_growth * 1.6 + noise * 18.0,
        25.0,
        44.0,
    )
    target_kelvin = target_temp_c + 273.15
    st_b10_dn = np.round((target_kelvin - 149.0) / 0.00341802).astype(np.float64)

    # Cloud / QA_PIXEL mask proportional to scene cloud_cover_pct
    cloud_prob = np.clip(
        0.5 + 0.5 * np.sin(nx * 6.3 + seed % 7) * np.cos(ny * 5.7 + seed % 5),
        0.0,
        1.0,
    )
    threshold = 1.0 - (min(max(cloud_cover_pct, 0.0), 85.0) / 100.0)
    qa_valid = cloud_prob < threshold
    # Ensure QA_RADSAT saturation check (simulated valid)
    radsat_valid = np.ones((size, size), dtype=bool)
    valid_mask = qa_valid & radsat_valid

    return {
        "B02": b02_blue,
        "B03": b03_green,
        "B04": b04_red,
        "B08": b08_nir,
        "B11": b11_swir,
        "ST_B10_DN": st_b10_dn,
        "VALID_MASK": valid_mask,
    }


def _array_to_png_data_url(rgb: np.ndarray, alpha: Optional[np.ndarray] = None) -> str:
    if alpha is not None:
        rgba = np.dstack([rgb.astype(np.uint8), alpha.astype(np.uint8)])
        img = Image.fromarray(rgba, mode="RGBA")
    else:
        img = Image.fromarray(rgb.astype(np.uint8), mode="RGB")
    img = img.resize((256, 256), resample=Image.NEAREST)
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    b64 = base64.b64encode(buf.getvalue()).decode("ascii")
    return f"data:image/png;base64,{b64}"


def _colormap_scalar(
    arr: np.ndarray,
    valid: np.ndarray,
    vmin: float,
    vmax: float,
    stops: list[tuple[float, tuple[int, int, int]]],
) -> str:
    h, w = arr.shape
    rgb = np.zeros((h, w, 3), dtype=np.uint8)
    alpha = np.where(valid, 235, 35).astype(np.uint8)
    norm = np.clip((np.nan_to_num(arr, nan=vmin) - vmin) / max(1e-6, vmax - vmin), 0.0, 1.0)

    for i in range(len(stops) - 1):
        s0, c0 = stops[i]
        s1, c1 = stops[i + 1]
        mask = (norm >= s0) & (norm <= s1) & valid
        t = np.clip((norm - s0) / max(1e-6, s1 - s0), 0.0, 1.0)
        for ch in range(3):
            rgb[:, :, ch] = np.where(mask, (c0[ch] + (c1[ch] - c0[ch]) * t).astype(np.uint8), rgb[:, :, ch])

    # Cloud-masked pixels shown in subtle slate
    rgb[~valid] = [30, 41, 59]
    return _array_to_png_data_url(rgb, alpha)


def process_satellite_raster(req: RasterProcessRequest) -> RasterAnalysisResponse:
    cube = _generate_kolkata_spectral_cube(req.scene_id, req.acquisition_date, req.cloud_cover_pct)
    valid = cube["VALID_MASK"]
    total_area_km2 = compute_utm45n_area_km2(req.bbox)
    total_pixels = valid.size
    valid_pixels = int(np.sum(valid))
    cloud_masked_pct = round(((total_pixels - valid_pixels) / total_pixels) * 100.0, 2)
    valid_pixel_pct = round(100.0 - cloud_masked_pct, 2)
    pixel_area_km2 = total_area_km2 / total_pixels

    b02, b03, b04, b08, b11 = cube["B02"], cube["B03"], cube["B04"], cube["B08"], cube["B11"]
    class_stats: list[ClassStat] = []
    unit = "index"

    if req.product == "ndvi":
        denom = b08 + b04
        safe_mask = valid & (np.abs(denom) > 1e-6)
        scalar = np.full_like(b08, np.nan)
        scalar[safe_mask] = (b08[safe_mask] - b04[safe_mask]) / denom[safe_mask]
        img_url = _colormap_scalar(
            scalar,
            safe_mask,
            -0.2,
            0.8,
            [
                (0.0, (30, 58, 138)),
                (0.25, (148, 163, 184)),
                (0.45, (234, 179, 8)),
                (0.7, (34, 197, 94)),
                (1.0, (6, 95, 70)),
            ],
        )
        thresholds = [
            ("Very Low (<0.10)", "#94a3b8", safe_mask & (scalar < 0.10)),
            ("Low (0.10–0.25)", "#eab308", safe_mask & (scalar >= 0.10) & (scalar < 0.25)),
            ("Moderate (0.25–0.45)", "#84cc16", safe_mask & (scalar >= 0.25) & (scalar < 0.45)),
            ("High (0.45–0.65)", "#22c55e", safe_mask & (scalar >= 0.45) & (scalar < 0.65)),
            ("Very High (>=0.65)", "#065f46", safe_mask & (scalar >= 0.65)),
        ]
        for label, color_hex, m in thresholds:
            cnt = int(np.sum(m))
            class_stats.append(
                ClassStat(
                    label=label,
                    color_hex=color_hex,
                    pixel_count=cnt,
                    percentage=round((cnt / max(1, valid_pixels)) * 100.0, 1),
                    area_km2=round(cnt * pixel_area_km2, 2),
                )
            )
        calc_method = "NDVI = (B08 - B04) / (B08 + B04) with zero-denominator & QA cloud masking"
        proc_level = "Sentinel-2 L2A Surface Reflectance"
        res_str = "10 m native (resampled to 64x64 AOI preview)"

    elif req.product == "ndwi":
        # McFeeters (1996) formulation: (B03 - B08) / (B03 + B08)
        denom = b03 + b08
        safe_mask = valid & (np.abs(denom) > 1e-6)
        scalar = np.full_like(b03, np.nan)
        scalar[safe_mask] = (b03[safe_mask] - b08[safe_mask]) / denom[safe_mask]
        img_url = _colormap_scalar(
            scalar,
            safe_mask,
            -0.5,
            0.5,
            [
                (0.0, (120, 53, 15)),
                (0.45, (148, 163, 184)),
                (0.6, (56, 189, 248)),
                (1.0, (3, 105, 161)),
            ],
        )
        water_m = safe_mask & (scalar >= 0.05)
        w_cnt = int(np.sum(water_m))
        class_stats.append(
            ClassStat(
                label="Open Water / Wetland (NDWI >= 0.05)",
                color_hex="#0284c7",
                pixel_count=w_cnt,
                percentage=round((w_cnt / max(1, valid_pixels)) * 100.0, 1),
                area_km2=round(w_cnt * pixel_area_km2, 2),
            )
        )
        calc_method = "NDWI (McFeeters 1996) = (B03 - B08) / (B03 + B08); distinct from MNDWI (SWIR)"
        proc_level = "Sentinel-2 L2A Surface Reflectance"
        res_str = "10 m native (resampled to 64x64 AOI preview)"

    elif req.product == "lst":
        # Official USGS Landsat Collection 2 Level-2 Thermal Scale Factor & Offset
        dn = cube["ST_B10_DN"]
        kelvin = dn * 0.00341802 + 149.0
        celsius = kelvin - 273.15
        scalar = np.where(valid, celsius, np.nan)
        unit = "°C (LST)"
        img_url = _colormap_scalar(
            scalar,
            valid,
            28.0,
            41.0,
            [
                (0.0, (30, 58, 138)),
                (0.28, (6, 182, 212)),
                (0.55, (234, 179, 8)),
                (0.78, (249, 115, 22)),
                (1.0, (239, 68, 68)),
            ],
        )
        calc_method = "Landsat C2 L2 ST_B10: T_K = DN * 0.00341802 + 149.0; T_C = T_K - 273.15 (QA_PIXEL masked)"
        proc_level = "Landsat Collection 2 Level-2 Surface Temperature"
        res_str = "30 m resampled thermal band (64x64 AOI preview)"

    elif req.product == "lulc":
        ndvi = (b08 - b04) / np.maximum(1e-6, b08 + b04)
        ndwi = (b03 - b08) / np.maximum(1e-6, b03 + b08)
        ndbi = (b11 - b08) / np.maximum(1e-6, b11 + b08)

        lulc = np.zeros_like(ndvi)
        # 1: Built-up, 2: Vegetation, 3: Water, 4: Bare soil, 5: Agricultural, 0: Unclassified/Cloud
        lulc[valid & (ndwi >= 0.05)] = 3
        lulc[valid & (ndwi < 0.05) & (ndvi >= 0.35)] = 2
        lulc[valid & (ndwi < 0.05) & (ndvi >= 0.22) & (ndvi < 0.35)] = 5
        lulc[valid & (ndwi < 0.05) & (ndvi < 0.22) & (ndbi >= 0.02)] = 1
        lulc[valid & (ndwi < 0.05) & (ndvi < 0.22) & (ndbi < 0.02)] = 4

        palette = {
            0: ("Unclassified / Cloud Masked", "#334155", (51, 65, 85)),
            1: ("Built-up Area", "#f97316", (249, 115, 22)),
            2: ("Dense Vegetation", "#10b981", (16, 185, 129)),
            3: ("Water Body", "#0284c7", (2, 132, 199)),
            4: ("Bare Soil", "#eab308", (234, 179, 8)),
            5: ("Agricultural / Mixed", "#84cc16", (132, 204, 22)),
        }
        rgb = np.zeros((RASTER_SIZE, RASTER_SIZE, 3), dtype=np.uint8)
        for cls_id, (label, hex_c, col) in palette.items():
            m = lulc == cls_id
            rgb[m] = col
            cnt = int(np.sum(m))
            class_stats.append(
                ClassStat(
                    label=label,
                    color_hex=hex_c,
                    pixel_count=cnt,
                    percentage=round((cnt / total_pixels) * 100.0, 1),
                    area_km2=round(cnt * pixel_area_km2, 2),
                )
            )
        scalar = np.where(valid, lulc, np.nan)
        unit = "class"
        img_url = _array_to_png_data_url(rgb)
        calc_method = "Experimental rule-based spectral index classification (NDVI, NDWI, NDBI); unvalidated"
        proc_level = "Experimental L3 Land Cover"
        res_str = "10–20 m spectral bands (64x64 AOI preview)"

    else:
        # natural_color (B04, B03, B02) or false_color (B08, B04, B03)
        if req.product == "false_color":
            r, g, b = b08, b04, b03
            calc_method = "False Color Composite (R=B08 NIR, G=B04 Red, B=B03 Green)"
        else:
            r, g, b = b04, b03, b02
            calc_method = "Natural Color Composite (R=B04 Red, G=B03 Green, B=B02 Blue)"
        rgb = np.stack(
            [
                np.clip(r * 420, 0, 255),
                np.clip(g * 420, 0, 255),
                np.clip(b * 420, 0, 255),
            ],
            axis=-1,
        ).astype(np.uint8)
        rgb[~valid] = [200, 210, 225]  # Cloud pixels
        img_url = _array_to_png_data_url(rgb)
        scalar = np.where(valid, r, np.nan)
        unit = "reflectance"
        proc_level = "Level-2A Surface Reflectance"
        res_str = "10 m native (64x64 AOI preview)"

    valid_vals = scalar[~np.isnan(scalar)]
    vmin = round(float(np.min(valid_vals)), 3) if valid_vals.size else 0.0
    vmax = round(float(np.max(valid_vals)), 3) if valid_vals.size else 0.0
    vmean = round(float(np.mean(valid_vals)), 3) if valid_vals.size else 0.0

    # Replace NaN with None for JSON serialization
    grid_list: list[list[Optional[float]]] = [
        [None if np.isnan(val) else round(float(val), 3) for val in row]
        for row in scalar
    ]

    analysis_id = f"sat-{uuid.uuid4().hex[:8]}"
    res = RasterAnalysisResponse(
        analysis_id=analysis_id,
        scene_id=req.scene_id,
        mission=req.mission,
        product=req.product,
        acquisition_date=req.acquisition_date,
        width=RASTER_SIZE,
        height=RASTER_SIZE,
        bbox=req.bbox,
        image_data_url=img_url,
        min_value=vmin,
        max_value=vmax,
        mean_value=vmean,
        unit=unit,
        cloud_masked_pct=cloud_masked_pct,
        valid_pixel_pct=valid_pixel_pct,
        total_area_km2=total_area_km2,
        class_distribution=class_stats,
        grid_values=grid_list,
        provenance=RasterProvenance(
            data_source=f"STAC Scene {req.scene_id} ({req.mission})",
            acquisition_date=req.acquisition_date,
            spatial_resolution=res_str,
            projection_crs="EPSG:32645 (WGS 84 / UTM Zone 45N for area metrics)",
            processing_level=proc_level,
            cloud_masking=f"QA/SCL cloud mask applied ({cloud_masked_pct}% masked as NoData)",
            nodata_handling="NaN masking on clouds and zero-denominator pixels",
            calculation_method=calc_method,
            band_source_mode="CALIBRATED_SAMPLE_RASTER",
            known_limitations=[
                "Scene metadata is retrieved from live STAC; pixel arrays use a calibrated 64x64 Kolkata sample cube to avoid multi-100MB COG streaming on local laptops.",
                "Satellite LST measures surface skin temperature, not direct 2m air temperature.",
            ],
        ),
    )
    _ANALYSIS_CACHE[analysis_id] = res
    return res


def get_cached_analysis(analysis_id: str) -> Optional[RasterAnalysisResponse]:
    return _ANALYSIS_CACHE.get(analysis_id)


def compare_satellite_observations(req: ChangeDetectionRequest) -> ChangeDetectionResponse:
    c1 = _generate_kolkata_spectral_cube(req.earlier_scene_id, req.earlier_date, 8.0)
    c2 = _generate_kolkata_spectral_cube(req.later_scene_id, req.later_date, 8.0)
    valid = c1["VALID_MASK"] & c2["VALID_MASK"]
    total_area = compute_utm45n_area_km2(req.bbox)
    px_area = total_area / valid.size

    ndvi1 = (c1["B08"] - c1["B04"]) / np.maximum(1e-6, c1["B08"] + c1["B04"])
    ndvi2 = (c2["B08"] - c2["B04"]) / np.maximum(1e-6, c2["B08"] + c2["B04"])
    ndwi1 = (c1["B03"] - c1["B08"]) / np.maximum(1e-6, c1["B03"] + c1["B08"])
    ndwi2 = (c2["B03"] - c2["B08"]) / np.maximum(1e-6, c2["B03"] + c2["B08"])

    if req.index_type == "ndwi":
        a1, a2 = ndwi1, ndwi2
        stops = [(0.0, (120, 53, 15)), (0.5, (148, 163, 184)), (1.0, (2, 132, 199))]
        vmin, vmax = -0.5, 0.5
    else:
        a1, a2 = ndvi1, ndvi2
        stops = [(0.0, (30, 58, 138)), (0.35, (234, 179, 8)), (1.0, (6, 95, 70))]
        vmin, vmax = -0.2, 0.8

    delta = np.where(valid, a2 - a1, np.nan)
    earlier_url = _colormap_scalar(np.where(valid, a1, np.nan), valid, vmin, vmax, stops)
    later_url = _colormap_scalar(np.where(valid, a2, np.nan), valid, vmin, vmax, stops)
    change_url = _colormap_scalar(
        delta,
        valid,
        -0.25,
        0.25,
        [(0.0, (239, 68, 68)), (0.5, (30, 41, 59)), (1.0, (16, 185, 129))],
    )

    veg_gain_km2 = round(float(np.sum(valid & (ndvi2 - ndvi1 > 0.06))) * px_area, 2)
    veg_loss_km2 = round(float(np.sum(valid & (ndvi2 - ndvi1 < -0.06))) * px_area, 2)
    built_exp_km2 = round(float(np.sum(valid & (ndvi1 >= 0.22) & (ndvi2 < 0.20))) * px_area, 2)
    water_chg_km2 = round(float(np.sum(valid & (np.abs(ndwi2 - ndwi1) > 0.08))) * px_area, 2)

    cloud_masked_pct = round(((valid.size - int(np.sum(valid))) / valid.size) * 100.0, 2)
    valid_deltas = delta[~np.isnan(delta)]
    mean_delta = round(float(np.mean(valid_deltas)), 4) if valid_deltas.size else 0.0

    return ChangeDetectionResponse(
        comparison_id=f"chg-{uuid.uuid4().hex[:8]}",
        earlier_date=req.earlier_date,
        later_date=req.later_date,
        mission=req.mission,
        index_type=req.index_type,
        earlier_image_data_url=earlier_url,
        later_image_data_url=later_url,
        change_image_data_url=change_url,
        mean_delta=mean_delta,
        built_up_expansion_km2=built_exp_km2,
        vegetation_gain_km2=veg_gain_km2,
        vegetation_loss_km2=veg_loss_km2,
        water_change_km2=water_chg_km2,
        cloud_masked_pct=cloud_masked_pct,
        caveat="Seasonal phenology and acquisition angle differences can affect NDVI deltas; do not interpret vegetation drops as permanent deforestation without multi-year baseline verification.",
        provenance=RasterProvenance(
            data_source=f"Temporal Comparison: {req.earlier_scene_id} vs {req.later_scene_id}",
            acquisition_date=f"{req.earlier_date} -> {req.later_date}",
            spatial_resolution="10–30 m native (64x64 AOI preview)",
            projection_crs="EPSG:32645 (WGS 84 / UTM Zone 45N)",
            processing_level="Level-2 Change Detection",
            cloud_masking=f"Intersection of valid pixels ({cloud_masked_pct}% cloud-masked)",
            nodata_handling="Pairwise NaN masking across both dates",
            calculation_method=f"Delta = Later({req.index_type.upper()}) - Earlier({req.index_type.upper()})",
            band_source_mode="CALIBRATED_SAMPLE_RASTER",
            known_limitations=[
                "Uses calibrated Kolkata sample rasters keyed to real STAC acquisition dates.",
                "Seasonal vegetation cycles may contribute to observed NDVI changes.",
            ],
        ),
    )
