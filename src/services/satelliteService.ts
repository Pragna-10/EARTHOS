import {
  compareSatelliteScenesLocal,
  processSatelliteSceneLocal,
} from './satelliteFallback';
import type {
  ChangeDetectionResponse,
  RasterAnalysisResponse,
  SatelliteMission,
  SatelliteSceneMetadata,
  SatelliteSearchRequest,
  SatelliteSearchResponse,
  SpectralProduct,
} from '../types/satellite';

const RAW_BASE =
  (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? 'http://localhost:8000/api/v1';
const API_SAT_ROOT = RAW_BASE.replace(/\/api\/v1\/?$/, '') + '/api/satellite';
const ELEMENT84_STAC_URL = 'https://earth-search.aws.element84.com/v1/search';

async function fetchJson<T>(url: string, init?: RequestInit, timeoutMs = 5500): Promise<T> {
  const controller = new AbortController();
  const id = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...init, signal: controller.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return (await res.json()) as T;
  } finally {
    window.clearTimeout(id);
  }
}

export async function searchSatelliteCatalog(
  req: SatelliteSearchRequest
): Promise<SatelliteSearchResponse> {
  try {
    return await fetchJson<SatelliteSearchResponse>(`${API_SAT_ROOT}/search`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(req),
    });
  } catch {
    // Direct browser fallback to Element84 Earth Search STAC if local FastAPI is offline
    try {
      const payload = {
        collections: [req.mission],
        bbox: req.bbox,
        datetime: `${req.start_date}T00:00:00Z/${req.end_date}T23:59:59Z`,
        query: { 'eo:cloud_cover': { lte: req.max_cloud_cover } },
        limit: req.limit,
        sortby: [{ field: 'properties.datetime', direction: 'desc' }],
      };
      const stac = await fetchJson<{ features: Array<Record<string, unknown>> }>(
        ELEMENT84_STAC_URL,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        },
        7000
      );

      const scenes: SatelliteSceneMetadata[] = (stac.features ?? []).map((f) => {
        const props = (f.properties ?? {}) as Record<string, unknown>;
        const dt = String(props.datetime ?? '');
        return {
          scene_id: String(f.id ?? 'unknown'),
          mission: req.mission,
          platform: String(props.platform ?? req.mission),
          acquisition_datetime_utc: dt,
          acquisition_date: dt.slice(0, 10) || 'unknown',
          cloud_cover_pct: Number(Number(props['eo:cloud_cover'] ?? 0).toFixed(2)),
          processing_level:
            req.mission === 'sentinel-2-l2a'
              ? 'L2A (Surface Reflectance)'
              : 'Collection 2 Level-2 (SR + ST)',
          spatial_resolution_m: req.mission === 'sentinel-2-l2a' ? 10 : 30,
          available_bands:
            req.mission === 'sentinel-2-l2a'
              ? ['B02', 'B03', 'B04', 'B08', 'B11', 'B12', 'SCL']
              : ['SR_B2', 'SR_B3', 'SR_B4', 'SR_B5', 'ST_B10', 'QA_PIXEL', 'QA_RADSAT'],
          bbox: (f.bbox as number[]) ?? req.bbox,
          provider: 'Element84 Earth Search STAC (Direct)',
          thumbnail_url: null,
          stac_item_url: null,
        };
      });

      return {
        provider: 'Element84 Earth Search STAC (Direct)',
        connection_status: 'CONNECTED_LIVE_STAC',
        mission: req.mission,
        bbox: req.bbox,
        scenes,
        note: `Retrieved ${scenes.length} real STAC scenes directly from Element84.`,
      };
    } catch {
      return {
        provider: 'STAC Unreachable',
        connection_status: 'OFFLINE_NO_LIVE_CATALOG',
        mission: req.mission,
        bbox: req.bbox,
        scenes: [],
        note: 'Backend and STAC providers unreachable. No fabricated acquisition dates returned.',
      };
    }
  }
}

export async function processSatelliteScene(params: {
  scene_id: string;
  mission: SatelliteMission;
  acquisition_date: string;
  cloud_cover_pct: number;
  product: SpectralProduct;
  bbox: [number, number, number, number];
}): Promise<RasterAnalysisResponse> {
  try {
    return await fetchJson<RasterAnalysisResponse>(`${API_SAT_ROOT}/process`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
  } catch {
    return processSatelliteSceneLocal(params);
  }
}

export async function compareSatelliteScenes(params: {
  earlier_scene_id: string;
  earlier_date: string;
  later_scene_id: string;
  later_date: string;
  mission: SatelliteMission;
  index_type: 'ndvi' | 'ndwi' | 'lulc';
  bbox: [number, number, number, number];
}): Promise<ChangeDetectionResponse> {
  try {
    return await fetchJson<ChangeDetectionResponse>(`${API_SAT_ROOT}/compare`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
  } catch {
    return compareSatelliteScenesLocal(params);
  }
}

export async function fetchExportGeoJson(analysisId: string): Promise<Record<string, unknown>> {
  return fetchJson<Record<string, unknown>>(`${API_SAT_ROOT}/export/${analysisId}`);
}
