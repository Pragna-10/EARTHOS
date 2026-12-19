from __future__ import annotations

import json
import os
import urllib.request
from typing import Any

from models.satellite import (
    SatelliteSceneMetadata,
    SatelliteSearchRequest,
    SatelliteSearchResponse,
)

ELEMENT84_STAC_URL = "https://earth-search.aws.element84.com/v1/search"
MPC_STAC_URL = "https://planetarycomputer.microsoft.com/api/stac/v1/search"

# Optional credentials for authenticated providers (never hardcoded)
COPERNICUS_CLIENT_ID = os.getenv("COPERNICUS_CLIENT_ID", "")
NASA_EARTHDATA_TOKEN = os.getenv("NASA_EARTHDATA_TOKEN", "")

SENTINEL2_BANDS = ["B02", "B03", "B04", "B08", "B11", "B12", "SCL"]
LANDSAT_BANDS = ["SR_B2", "SR_B3", "SR_B4", "SR_B5", "ST_B10", "QA_PIXEL", "QA_RADSAT"]


def _post_stac_search(url: str, payload: dict[str, Any], timeout: float = 7.0) -> dict[str, Any]:
    data = json.dumps(payload).encode("utf-8")
    req = urllib.request.Request(
        url,
        data=data,
        headers={
            "Content-Type": "application/json",
            "User-Agent": "EARTHOS-Satellite-Intelligence/0.1",
        },
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return json.loads(resp.read().decode("utf-8"))


def _parse_stac_features(
    features: list[dict[str, Any]],
    mission: str,
    provider_name: str,
) -> list[SatelliteSceneMetadata]:
    scenes: list[SatelliteSceneMetadata] = []
    for feat in features:
        props = feat.get("properties", {})
        assets = feat.get("assets", {})
        dt = str(props.get("datetime", ""))
        acq_date = dt[:10] if len(dt) >= 10 else "unknown"
        cloud = float(props.get("eo:cloud_cover", 0.0))
        platform = str(props.get("platform", mission))

        thumb = None
        for key in ("thumbnail", "rendered_preview", "preview"):
            if key in assets and isinstance(assets[key], dict):
                thumb = assets[key].get("href")
                break

        self_link = None
        for link in feat.get("links", []):
            if link.get("rel") == "self":
                self_link = link.get("href")
                break

        scenes.append(
            SatelliteSceneMetadata(
                scene_id=str(feat.get("id", "unknown")),
                mission=mission,  # type: ignore[arg-type]
                platform=platform,
                acquisition_datetime_utc=dt,
                acquisition_date=acq_date,
                cloud_cover_pct=round(cloud, 2),
                processing_level="L2A (Surface Reflectance)"
                if mission == "sentinel-2-l2a"
                else "Collection 2 Level-2 (SR + ST)",
                spatial_resolution_m=10 if mission == "sentinel-2-l2a" else 30,
                available_bands=SENTINEL2_BANDS if mission == "sentinel-2-l2a" else LANDSAT_BANDS,
                bbox=feat.get("bbox", [88.28, 22.46, 88.48, 22.65]),
                provider=provider_name,
                thumbnail_url=thumb,
                stac_item_url=self_link,
            )
        )
    return scenes


def search_satellite_scenes(req: SatelliteSearchRequest) -> SatelliteSearchResponse:
    """
    Queries live open STAC APIs (Element84 Earth Search primary, Microsoft Planetary
    Computer secondary) for real Sentinel-2 L2A or Landsat Collection 2 Level-2 scenes.
    Never invents acquisition dates if providers are unreachable.
    """
    stac_body = {
        "collections": [req.mission],
        "bbox": req.bbox,
        "datetime": f"{req.start_date}T00:00:00Z/{req.end_date}T23:59:59Z",
        "query": {"eo:cloud_cover": {"lte": req.max_cloud_cover}},
        "limit": req.limit,
        "sortby": [{"field": "properties.datetime", "direction": "desc"}],
    }

    # 1. Try Element84 Earth Search STAC
    try:
        payload = _post_stac_search(ELEMENT84_STAC_URL, stac_body)
        features = payload.get("features", [])
        scenes = _parse_stac_features(features, req.mission, "Element84 Earth Search STAC")
        return SatelliteSearchResponse(
            provider="Element84 Earth Search STAC (v1)",
            connection_status="CONNECTED_LIVE_STAC",
            mission=req.mission,
            bbox=req.bbox,
            scenes=scenes,
            note=f"Retrieved {len(scenes)} real STAC acquisitions for bbox {req.bbox}.",
        )
    except Exception:
        pass

    # 2. Fallback to Microsoft Planetary Computer STAC
    try:
        payload = _post_stac_search(MPC_STAC_URL, stac_body)
        features = payload.get("features", [])
        scenes = _parse_stac_features(features, req.mission, "Microsoft Planetary Computer STAC")
        return SatelliteSearchResponse(
            provider="Microsoft Planetary Computer STAC (v1)",
            connection_status="CONNECTED_LIVE_STAC",
            mission=req.mission,
            bbox=req.bbox,
            scenes=scenes,
            note=f"Retrieved {len(scenes)} real STAC acquisitions via MPC STAC.",
        )
    except Exception as exc:
        return SatelliteSearchResponse(
            provider="STAC Providers Unreachable",
            connection_status="OFFLINE_NO_LIVE_CATALOG",
            mission=req.mission,
            bbox=req.bbox,
            scenes=[],
            note=f"Unable to reach Element84 or MPC STAC API ({exc}). No fabricated dates returned.",
        )
