import { DEMO_MARKERS, DEMO_PLANETARY_STATS } from '../data/demoMarkers';
import type { EarthMarker, MarkerCategory, PlanetaryStats } from '../types/earthos';

const USGS_EQ_URL =
  'https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/4.5_week.geojson';
const NASA_EONET_URL =
  'https://eonet.gsfc.nasa.gov/api/v3/events?limit=16&status=open';

const GLOBAL_STATIONS: Array<{
  id: string;
  name: string;
  category: MarkerCategory;
  region: string;
  countryCode: string;
  lat: number;
  lon: number;
}> = [
  { id: 'live-kolkata', name: 'Kolkata Urban Climate Hub', category: 'city', region: 'India / South Asia', countryCode: 'IN', lat: 22.5726, lon: 88.3639 },
  { id: 'live-delhi', name: 'New Delhi Atmospheric Node', category: 'city', region: 'India / South Asia', countryCode: 'IN', lat: 28.6139, lon: 77.209 },
  { id: 'live-london', name: 'London Thames Met Station', category: 'station', region: 'Europe', countryCode: 'GB', lat: 51.5074, lon: -0.1278 },
  { id: 'live-tokyo', name: 'Tokyo Bay Observatory', category: 'city', region: 'East Asia', countryCode: 'JP', lat: 35.6762, lon: 139.6503 },
  { id: 'live-nyc', name: 'New York Coastal Node', category: 'city', region: 'North America', countryCode: 'US', lat: 40.7128, lon: -74.006 },
  { id: 'live-saopaulo', name: 'São Paulo Basin Station', category: 'city', region: 'South America', countryCode: 'BR', lat: -23.5505, lon: -46.6333 },
  { id: 'live-sydney', name: 'Sydney Harbour Climate Node', category: 'station', region: 'Australia & Oceania', countryCode: 'AU', lat: -33.8688, lon: 151.2093 },
  { id: 'live-nairobi', name: 'Nairobi Highland Observatory', category: 'station', region: 'Africa', countryCode: 'KE', lat: -1.2921, lon: 36.8219 },
  { id: 'live-cairo', name: 'Cairo Nile Delta Station', category: 'station', region: 'Africa', countryCode: 'EG', lat: 30.0444, lon: 31.2357 },
  { id: 'live-tromso', name: 'Tromsø Arctic Climate Node', category: 'station', region: 'Arctic Circle', countryCode: 'NO', lat: 69.6492, lon: 18.9553 },
];

const OCEAN_BUOYS: Array<{
  id: string;
  name: string;
  region: string;
  lat: number;
  lon: number;
}> = [
  { id: 'buoy-bengal', name: 'Bay of Bengal Buoy (BD-08)', region: 'Bay of Bengal', lat: 18.5, lon: 89.0 },
  { id: 'buoy-arabian', name: 'Arabian Sea Buoy (AS-04)', region: 'Arabian Sea', lat: 15.2, lon: 65.5 },
  { id: 'buoy-natlantic', name: 'North Atlantic Buoy (NA-12)', region: 'North Atlantic Ocean', lat: 36.0, lon: -42.0 },
  { id: 'buoy-coral', name: 'Coral Sea Buoy (CS-07)', region: 'South Pacific Ocean', lat: -22.5, lon: 155.0 },
];

async function fetchJsonWithTimeout<T>(url: string, timeoutMs = 5500): Promise<T> {
  const controller = new AbortController();
  const id = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return (await res.json()) as T;
  } finally {
    window.clearTimeout(id);
  }
}

async function fetchUsgsEarthquakes(): Promise<EarthMarker[]> {
  const geo = await fetchJsonWithTimeout<{
    features: Array<{
      id: string;
      properties: { mag: number; place: string; time: number };
      geometry: { coordinates: [number, number, number] };
    }>;
  }>(USGS_EQ_URL);

  return (geo.features ?? []).slice(0, 12).map((f) => {
    const [lon, lat, depth] = f.geometry.coordinates;
    const mag = Number(f.properties.mag ?? 4.5);
    return {
      id: `usgs-${f.id}`,
      name: `${f.properties.place ?? 'Seismic Event'} (M${mag.toFixed(1)})`,
      category: 'earthquake',
      region: 'USGS Live Feed',
      coordinates: { lat, lon },
      severity: mag >= 6.0 ? 'critical' : mag >= 5.2 ? 'elevated' : 'advisory',
      summary: `Live USGS M${mag.toFixed(1)} earthquake at ${depth.toFixed(1)} km depth.`,
      metrics: {
        Magnitude: `${mag.toFixed(1)} Mw`,
        Depth: `${depth.toFixed(1)} km`,
        Source: 'USGS GeoJSON',
      },
      sourceMode: 'VERIFIED_LIVE',
      timestampUtc: new Date(f.properties.time).toISOString(),
    };
  });
}

async function fetchNasaEonetEvents(): Promise<EarthMarker[]> {
  const data = await fetchJsonWithTimeout<{
    events: Array<{
      id: string;
      title: string;
      categories: Array<{ id: string; title: string }>;
      geometry: Array<{ date: string; type: string; coordinates: [number, number] | number[][] }>;
    }>;
  }>(NASA_EONET_URL);

  const markers: EarthMarker[] = [];
  for (const ev of data.events ?? []) {
    const geom = ev.geometry?.[ev.geometry.length - 1];
    if (!geom || geom.type !== 'Point' || !Array.isArray(geom.coordinates)) continue;
    const [lon, lat] = geom.coordinates as [number, number];
    const catId = ev.categories?.[0]?.id ?? 'wildfires';
    const category: MarkerCategory =
      catId === 'wildfires' || catId === 'volcanoes'
        ? 'wildfire'
        : catId === 'severeStorms'
          ? 'weather'
          : 'station';

    markers.push({
      id: `eonet-${ev.id}`,
      name: ev.title,
      category,
      region: ev.categories?.[0]?.title ?? 'NASA EONET',
      coordinates: { lat, lon },
      severity: category === 'wildfire' ? 'elevated' : 'advisory',
      summary: `Live NASA EONET natural event (${ev.categories?.[0]?.title ?? 'Observed'}).`,
      metrics: {
        Category: ev.categories?.[0]?.title ?? 'Natural Event',
        Source: 'NASA EONET v3',
      },
      sourceMode: 'VERIFIED_LIVE',
      timestampUtc: geom.date ?? new Date().toISOString(),
    });
  }
  return markers.slice(0, 12);
}

async function fetchLiveClimateNodes(): Promise<EarthMarker[]> {
  const lats = GLOBAL_STATIONS.map((s) => s.lat).join(',');
  const lons = GLOBAL_STATIONS.map((s) => s.lon).join(',');
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${lats}&longitude=${lons}&current=temperature_2m,relative_humidity_2m,wind_speed_10m,surface_pressure`;

  const payload = await fetchJsonWithTimeout<
    Array<{
      current?: {
        time: string;
        temperature_2m: number;
        relative_humidity_2m: number;
        wind_speed_10m: number;
        surface_pressure: number;
      };
    }>
  >(url);

  if (!Array.isArray(payload)) return [];
  return GLOBAL_STATIONS.map((st, idx) => {
    const cur = payload[idx]?.current;
    const temp = cur?.temperature_2m ?? 0;
    const rh = cur?.relative_humidity_2m ?? 0;
    const wind = cur?.wind_speed_10m ?? 0;
    const pres = cur?.surface_pressure ?? 1013;
    return {
      id: st.id,
      name: st.name,
      category: st.category,
      region: st.region,
      countryCode: st.countryCode,
      coordinates: { lat: st.lat, lon: st.lon },
      severity: temp >= 36 ? 'elevated' : 'nominal',
      summary: `Live meteorological telemetry via Open-Meteo (${temp.toFixed(1)}°C, ${rh}% RH).`,
      metrics: {
        'Air Temp': `${temp.toFixed(1)} °C`,
        Humidity: `${rh}%`,
        Wind: `${wind.toFixed(1)} km/h`,
        Pressure: `${pres.toFixed(0)} hPa`,
      },
      sourceMode: 'VERIFIED_LIVE',
      timestampUtc: cur?.time ? `${cur.time}:00Z` : new Date().toISOString(),
    };
  });
}

async function fetchLiveOceanBuoys(): Promise<EarthMarker[]> {
  const lats = OCEAN_BUOYS.map((b) => b.lat).join(',');
  const lons = OCEAN_BUOYS.map((b) => b.lon).join(',');
  const url = `https://marine-api.open-meteo.com/v1/marine?latitude=${lats}&longitude=${lons}&current=wave_height,sea_surface_temperature`;

  const payload = await fetchJsonWithTimeout<
    Array<{
      current?: {
        time: string;
        wave_height?: number;
        sea_surface_temperature?: number;
      };
    }>
  >(url);

  if (!Array.isArray(payload)) return [];
  return OCEAN_BUOYS.map((buoy, idx) => {
    const cur = payload[idx]?.current;
    const wave = cur?.wave_height ?? 1.2;
    const sst = cur?.sea_surface_temperature;
    return {
      id: buoy.id,
      name: buoy.name,
      category: 'ocean',
      region: buoy.region,
      coordinates: { lat: buoy.lat, lon: buoy.lon },
      severity: wave >= 3.5 ? 'elevated' : 'nominal',
      summary: `Live marine wave & sea-surface telemetry via Open-Meteo Marine.`,
      metrics: {
        'Wave Height': `${wave.toFixed(2)} m`,
        ...(sst !== undefined ? { 'Sea Surface Temp': `${sst.toFixed(1)} °C` } : {}),
        Source: 'Open-Meteo Marine',
      },
      sourceMode: 'VERIFIED_LIVE',
      timestampUtc: cur?.time ? `${cur.time}:00Z` : new Date().toISOString(),
    };
  });
}

/**
 * Fetches live multi-domain monitoring nodes (USGS Earthquakes, NASA EONET natural events,
 * Open-Meteo Global Climate Stations, and Open-Meteo Marine Buoys) in parallel.
 */
export async function fetchPlanetaryMarkers(): Promise<EarthMarker[]> {
  const [eqRes, eonetRes, wxRes, oceanRes] = await Promise.allSettled([
    fetchUsgsEarthquakes(),
    fetchNasaEonetEvents(),
    fetchLiveClimateNodes(),
    fetchLiveOceanBuoys(),
  ]);

  const liveEqs = eqRes.status === 'fulfilled' ? eqRes.value : [];
  const liveEonet = eonetRes.status === 'fulfilled' ? eonetRes.value : [];
  const liveWx = wxRes.status === 'fulfilled' ? wxRes.value : [];
  const liveOcean = oceanRes.status === 'fulfilled' ? oceanRes.value : [];

  const liveMarkers = [...liveWx, ...liveOcean, ...liveEonet, ...liveEqs];
  if (liveMarkers.length === 0) {
    return DEMO_MARKERS;
  }

  // Keep reference mission-control nodes that are not duplicated by live feeds
  const refStations = DEMO_MARKERS.filter((m) => m.id === 'loc-houston-jsc' || m.id === 'loc-geneva-obs');
  return [...liveMarkers, ...refStations];
}

export async function fetchPlanetaryStats(): Promise<PlanetaryStats> {
  return DEMO_PLANETARY_STATS;
}
