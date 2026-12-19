import type {
  AirQualityStation,
  BuildingFeature,
  CitySummary,
  LocalityInfo,
  SimulationOutcome,
  SimulationParams,
  ThermalCell,
  WeatherSnapshot,
} from '../types/urbanverse';

export const KOLKATA_CENTER = { lat: 22.5726, lon: 88.3639 };

export const FALLBACK_CITIES: CitySummary[] = [
  {
    id: 'kolkata',
    name: 'Kolkata',
    country: 'India',
    center_lat: 22.5726,
    center_lon: 88.3639,
    status: 'operational',
    description:
      'Primary UrbanVerse Digital Twin — Hooghly Riverfront, Central Kolkata, Salt Lake & New Town.',
  },
  { id: 'delhi', name: 'Delhi', country: 'India', center_lat: 28.6139, center_lon: 77.209, status: 'planned', description: 'Phase 2 expansion city.' },
  { id: 'mumbai', name: 'Mumbai', country: 'India', center_lat: 19.076, center_lon: 72.8777, status: 'planned', description: 'Phase 2 expansion city.' },
  { id: 'bengaluru', name: 'Bengaluru', country: 'India', center_lat: 12.9716, center_lon: 77.5946, status: 'planned', description: 'Phase 2 expansion city.' },
  { id: 'chennai', name: 'Chennai', country: 'India', center_lat: 13.0827, center_lon: 80.2707, status: 'planned', description: 'Phase 2 expansion city.' },
  { id: 'singapore', name: 'Singapore', country: 'Singapore', center_lat: 1.3521, center_lon: 103.8198, status: 'planned', description: 'Phase 2 expansion city.' },
  { id: 'london', name: 'London', country: 'United Kingdom', center_lat: 51.5074, center_lon: -0.1278, status: 'planned', description: 'Phase 2 expansion city.' },
  { id: 'new-york', name: 'New York', country: 'United States', center_lat: 40.7128, center_lon: -74.006, status: 'planned', description: 'Phase 2 expansion city.' },
];

export const FALLBACK_LOCALITIES: LocalityInfo[] = [
  {
    id: 'central-kolkata',
    name: 'Central Kolkata',
    center_lat: 22.5726,
    center_lon: 88.3639,
    approximate_radius_km: 2.4,
    boundary_note: 'Approximate selection region (not official KMC ward polygon).',
    baseline_lst_c: 37.4,
    modelled_air_temp_c: 32.8,
    estimated_ndvi: 0.18,
    estimated_tree_cover_pct: 11.0,
    building_density_index: 0.84,
    impervious_surface_pct: 82.0,
    water_proximity_km: 1.4,
  },
  {
    id: 'esplanade',
    name: 'Esplanade & Maidan',
    center_lat: 22.5626,
    center_lon: 88.351,
    approximate_radius_km: 1.8,
    boundary_note: 'Approximate selection region bordering Maidan green belt.',
    baseline_lst_c: 34.2,
    modelled_air_temp_c: 31.3,
    estimated_ndvi: 0.41,
    estimated_tree_cover_pct: 31.0,
    building_density_index: 0.52,
    impervious_surface_pct: 49.0,
    water_proximity_km: 0.9,
  },
  {
    id: 'park-street',
    name: 'Park Street',
    center_lat: 22.5515,
    center_lon: 88.3532,
    approximate_radius_km: 1.5,
    boundary_note: 'Approximate commercial corridor selection region.',
    baseline_lst_c: 36.9,
    modelled_air_temp_c: 32.5,
    estimated_ndvi: 0.22,
    estimated_tree_cover_pct: 14.0,
    building_density_index: 0.79,
    impervious_surface_pct: 78.0,
    water_proximity_km: 1.8,
  },
  {
    id: 'salt-lake',
    name: 'Salt Lake (Bidhannagar)',
    center_lat: 22.5867,
    center_lon: 88.417,
    approximate_radius_km: 2.8,
    boundary_note: 'Approximate planned township selection region.',
    baseline_lst_c: 35.1,
    modelled_air_temp_c: 31.8,
    estimated_ndvi: 0.33,
    estimated_tree_cover_pct: 24.0,
    building_density_index: 0.61,
    impervious_surface_pct: 62.0,
    water_proximity_km: 1.1,
  },
  {
    id: 'new-town',
    name: 'New Town (Rajarhat)',
    center_lat: 22.592,
    center_lon: 88.474,
    approximate_radius_km: 3.2,
    boundary_note: 'Approximate eastern urban expansion region.',
    baseline_lst_c: 34.8,
    modelled_air_temp_c: 31.6,
    estimated_ndvi: 0.36,
    estimated_tree_cover_pct: 22.0,
    building_density_index: 0.54,
    impervious_surface_pct: 58.0,
    water_proximity_km: 1.3,
  },
  {
    id: 'howrah',
    name: 'Howrah Riverfront',
    center_lat: 22.585,
    center_lon: 88.33,
    approximate_radius_km: 2.6,
    boundary_note: 'Approximate west bank industrial & transit corridor.',
    baseline_lst_c: 38.1,
    modelled_air_temp_c: 33.2,
    estimated_ndvi: 0.14,
    estimated_tree_cover_pct: 9.0,
    building_density_index: 0.88,
    impervious_surface_pct: 86.0,
    water_proximity_km: 0.4,
  },
  {
    id: 'behala',
    name: 'Behala',
    center_lat: 22.5015,
    center_lon: 88.318,
    approximate_radius_km: 2.8,
    boundary_note: 'Approximate southwest residential selection region.',
    baseline_lst_c: 36.3,
    modelled_air_temp_c: 32.2,
    estimated_ndvi: 0.25,
    estimated_tree_cover_pct: 16.0,
    building_density_index: 0.72,
    impervious_surface_pct: 71.0,
    water_proximity_km: 3.1,
  },
  {
    id: 'dum-dum',
    name: 'Dum Dum',
    center_lat: 22.642,
    center_lon: 88.419,
    approximate_radius_km: 2.7,
    boundary_note: 'Approximate northern airport & transit corridor.',
    baseline_lst_c: 37.2,
    modelled_air_temp_c: 32.7,
    estimated_ndvi: 0.19,
    estimated_tree_cover_pct: 12.0,
    building_density_index: 0.76,
    impervious_surface_pct: 79.0,
    water_proximity_km: 3.6,
  },
  {
    id: 'garia',
    name: 'Garia',
    center_lat: 22.465,
    center_lon: 88.382,
    approximate_radius_km: 2.6,
    boundary_note: 'Approximate southern suburban selection region.',
    baseline_lst_c: 35.6,
    modelled_air_temp_c: 31.9,
    estimated_ndvi: 0.3,
    estimated_tree_cover_pct: 21.0,
    building_density_index: 0.64,
    impervious_surface_pct: 63.0,
    water_proximity_km: 2.2,
  },
];

export const HOOGHLY_RIVER_LATLON: Array<[number, number]> = [
  [22.665, 88.362], // Dakshineswar / Vivekananda Setu
  [22.635, 88.361], // Baranagar
  [22.610, 88.361], // Cossipore / Bagbazar
  [22.5851, 88.3468], // Howrah Bridge (Rabindra Setu)
  [22.567, 88.338], // Babughat / Eden Gardens
  [22.5567, 88.3283], // Vidyasagar Setu (2nd Hooghly Bridge)
  [22.548, 88.302], // Kidderpore / Garden Reach
  [22.532, 88.268], // Metiabruz / Budge Budge bend
];

export function latLonToKolkataKm(lat: number, lon: number): { x_km: number; z_km: number } {
  const dLat = lat - KOLKATA_CENTER.lat;
  const dLon = lon - KOLKATA_CENTER.lon;
  return {
    x_km: Number((dLon * 111.32 * Math.cos((KOLKATA_CENTER.lat * Math.PI) / 180)).toFixed(3)),
    z_km: Number((-dLat * 110.574).toFixed(3)),
  };
}

function distToSegmentSq(px: number, pz: number, ax: number, az: number, bx: number, bz: number): number {
  const dx = bx - ax;
  const dz = bz - az;
  const lenSq = dx * dx + dz * dz;
  if (lenSq === 0) return (px - ax) ** 2 + (pz - az) ** 2;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / lenSq));
  const projX = ax + t * dx;
  const projZ = az + t * dz;
  return (px - projX) ** 2 + (pz - projZ) ** 2;
}

function isInsideWaterOrPark(bx: number, bz: number): boolean {
  const riverKm = HOOGHLY_RIVER_LATLON.map(([lat, lon]) => latLonToKolkataKm(lat, lon));
  for (let i = 0; i < riverKm.length - 1; i++) {
    const a = riverKm[i];
    const b = riverKm[i + 1];
    if (distToSegmentSq(bx, bz, a.x_km, a.z_km, b.x_km, b.z_km) < 0.42 * 0.42) {
      return true;
    }
  }
  // Maidan green belt (-2.1..-0.7 km E, 0.3..2.2 km S)
  if (bx > -2.1 && bx < -0.7 && bz > 0.3 && bz < 2.2) return true;
  // East Kolkata Wetlands
  if ((bx - 7.8) ** 2 + (bz - 3.2) ** 2 < 1.75 * 1.75) return true;
  return false;
}

function seededRand(seed: number): number {
  const x = Math.sin(seed * 9301 + 49297) * 233280;
  return x - Math.floor(x);
}

export function generateFallbackBuildings(): BuildingFeature[] {
  const buildings: BuildingFeature[] = [];
  let idx = 0;

  for (const loc of FALLBACK_LOCALITIES) {
    const center = latLonToKolkataKm(loc.center_lat, loc.center_lon);
    const count = Math.round(24 * loc.building_density_index) + 10;
    for (let i = 0; i < count; i++) {
      const s = idx * 17 + i * 31;
      const angle = seededRand(s) * Math.PI * 2;
      const rad = (0.15 + seededRand(s + 1) * 0.85) * loc.approximate_radius_km;
      const bx = center.x_km + Math.cos(angle) * rad;
      const bz = center.z_km + Math.sin(angle) * rad;
      if (isInsideWaterOrPark(bx, bz)) continue;

      const isCore = ['central-kolkata', 'park-street', 'new-town', 'salt-lake'].includes(loc.id);
      const height = isCore
        ? 14 + seededRand(s + 2) * 34
        : 8 + seededRand(s + 2) * 18;

      buildings.push({
        id: `bldg-${idx}`,
        locality_id: loc.id,
        x_km: Number(bx.toFixed(3)),
        z_km: Number(bz.toFixed(3)),
        width_m: Number((22 + seededRand(s + 3) * 34).toFixed(1)),
        depth_m: Number((22 + seededRand(s + 4) * 34).toFixed(1)),
        height_m: Number(height.toFixed(1)),
        height_source: seededRand(s + 5) < 0.28 ? 'osm_tagged' : 'estimated_fallback',
        land_use: isCore ? 'commercial' : 'residential',
      });
      idx++;
    }
  }
  return buildings;
}

export function generateFallbackThermalGrid(gridSize = 16): ThermalCell[] {
  const cells: ThermalCell[] = [];
  for (let r = 0; r < gridSize; r++) {
    const z_km = -9.5 + (r / (gridSize - 1)) * 20.0;
    for (let c = 0; c < gridSize; c++) {
      const x_km = -7.5 + (c / (gridSize - 1)) * 19.0;

      let nearest = FALLBACK_LOCALITIES[0];
      let bestDist = 1e9;
      for (const loc of FALLBACK_LOCALITIES) {
        const lc = latLonToKolkataKm(loc.center_lat, loc.center_lon);
        const d = Math.hypot(x_km - lc.x_km, z_km - lc.z_km);
        if (d < bestDist) {
          bestDist = d;
          nearest = loc;
        }
      }

      const riverDist = Math.abs(x_km - -3.2);
      const waterFactor = Math.exp(-(riverDist * riverDist) / 3.2);
      const wave = 0.65 * Math.sin(x_km * 0.45) * Math.cos(z_km * 0.45);
      const lst = nearest.baseline_lst_c + wave - waterFactor * 2.6;
      const air = nearest.modelled_air_temp_c + wave * 0.45 - waterFactor * 1.1;
      const ndvi = Math.max(0.05, Math.min(0.72, nearest.estimated_ndvi + waterFactor * 0.08 - wave * 0.04));

      cells.push({
        row: r,
        col: c,
        x_km: Number(x_km.toFixed(3)),
        z_km: Number(z_km.toFixed(3)),
        lat: Number((KOLKATA_CENTER.lat - z_km / 110.574).toFixed(5)),
        lon: Number((KOLKATA_CENTER.lon + x_km / (111.32 * Math.cos((KOLKATA_CENTER.lat * Math.PI) / 180))).toFixed(5)),
        locality_id: nearest.id,
        lst_c: Number(lst.toFixed(2)),
        modelled_air_temp_c: Number(air.toFixed(2)),
        ndvi: Number(ndvi.toFixed(3)),
        impervious_pct: Number(Math.max(12, Math.min(95, nearest.impervious_surface_pct - waterFactor * 25)).toFixed(1)),
        building_density: nearest.building_density_index,
        water_proximity_factor: Number(waterFactor.toFixed(3)),
      });
    }
  }
  return cells;
}

export const FALLBACK_AQ_STATIONS: AirQualityStation[] = [
  { id: 'aq-victoria', name: 'Victoria Memorial', locality_id: 'esplanade', lat: 22.5448, lon: 88.3426, pm25: 68.4, pm10: 124.0, no2: 41.2, o3: 34.5, aqi: 142, measurement_type: 'DEMO_DATA', timestamp_utc: '2026-12-19T06:00:00Z' },
  { id: 'aq-ballygunge', name: 'Ballygunge', locality_id: 'park-street', lat: 22.5367, lon: 88.3638, pm25: 74.1, pm10: 138.0, no2: 48.6, o3: 31.0, aqi: 154, measurement_type: 'DEMO_DATA', timestamp_utc: '2026-12-19T06:00:00Z' },
  { id: 'aq-saltlake', name: 'Salt Lake Bidhannagar', locality_id: 'salt-lake', lat: 22.5815, lon: 88.4105, pm25: 59.2, pm10: 110.5, no2: 36.0, o3: 38.2, aqi: 128, measurement_type: 'DEMO_DATA', timestamp_utc: '2026-12-19T06:00:00Z' },
  { id: 'aq-howrah', name: 'Howrah Ghusuri', locality_id: 'howrah', lat: 22.609, lon: 88.352, pm25: 92.6, pm10: 171.0, no2: 58.4, o3: 28.8, aqi: 198, measurement_type: 'DEMO_DATA', timestamp_utc: '2026-12-19T06:00:00Z' },
  { id: 'aq-dumdum', name: 'Rabindra Bharati / Dum Dum', locality_id: 'dum-dum', lat: 22.6275, lon: 88.3804, pm25: 81.0, pm10: 149.2, no2: 51.1, o3: 29.5, aqi: 168, measurement_type: 'DEMO_DATA', timestamp_utc: '2026-12-19T06:00:00Z' },
];

export const FALLBACK_WEATHER: WeatherSnapshot = {
  city_id: 'kolkata',
  temperature_2m_c: 26.4,
  relative_humidity_pct: 58.0,
  wind_speed_kmh: 9.2,
  wind_direction_deg: 325.0,
  precipitation_mm: 0.0,
  cloud_cover_pct: 18.0,
  solar_radiation_wm2: 540.0,
  provenance: {
    source: 'EARTHOS Local Meteorological Fallback',
    acquisition_date: '2026-12-19',
    spatial_resolution: 'Citywide reference',
    processing_method: 'Offline fallback snapshot',
    data_quality: 'Demonstration fallback',
    data_classification: 'DEMO_DATA',
    last_updated_utc: '2026-12-19T06:00:00Z',
    uncertainty_note: 'Offline fallback; not live weather.',
  },
};

const DENSITY_PENALTY: Record<SimulationParams['building_density_mode'], number> = {
  low: -0.45,
  existing: 0.0,
  medium: 0.35,
  high: 0.85,
};

export function runFallbackSimulation(
  params: SimulationParams,
  cells: ThermalCell[]
): SimulationOutcome {
  const deltas: number[] = [];
  const simLst: number[] = [];
  let sumBaseLst = 0;
  let sumSimLst = 0;
  let sumBaseAir = 0;
  let sumSimAir = 0;
  let sumBaseNdvi = 0;
  let sumSimNdvi = 0;
  let affectedCount = 0;

  for (const cell of cells) {
    const inTarget = !params.target_locality_id || cell.locality_id === params.target_locality_id;
    const weight = inTarget ? 1.0 : 0.15;

    let zoneMult = 1.0;
    if (params.planting_zone === 'parks') zoneMult = cell.ndvi > 0.28 ? 1.15 : 0.65;
    else if (params.planting_zone === 'roadsides') zoneMult = cell.impervious_pct > 70 ? 1.1 : 0.85;
    else if (params.planting_zone === 'urban_blocks') zoneMult = cell.building_density > 0.7 ? 1.2 : 0.8;

    const treeDelta = -0.065 * params.tree_cover_delta_pct * zoneMult * weight;
    const ndviTree = (params.tree_cover_delta_pct / 100) * 0.45 * zoneMult * weight;
    const roofDelta = -0.024 * params.cool_roof_pct * cell.building_density * weight;
    const densityDelta = DENSITY_PENALTY[params.building_density_mode] * weight;
    const corridorDelta = params.green_corridors ? (Math.abs(cell.z_km) < 3.5 ? -0.42 : -0.18) * weight : 0;
    const waterDelta = params.water_restoration ? -0.55 * (0.4 + cell.water_proximity_factor) * weight : 0;

    const d = treeDelta + roofDelta + densityDelta + corridorDelta + waterDelta;
    const nextLst = Math.max(24, Math.min(46, cell.lst_c + d));
    const nextAir = Math.max(20, Math.min(42, cell.modelled_air_temp_c + d * 0.42));
    const nextNdvi = Math.max(0.05, Math.min(0.85, cell.ndvi + ndviTree + (params.green_corridors ? 0.04 * weight : 0)));

    if (Math.abs(d) > 0.05) affectedCount++;
    deltas.push(Number(d.toFixed(2)));
    simLst.push(Number(nextLst.toFixed(2)));
    sumBaseLst += cell.lst_c;
    sumSimLst += nextLst;
    sumBaseAir += cell.modelled_air_temp_c;
    sumSimAir += nextAir;
    sumBaseNdvi += cell.ndvi;
    sumSimNdvi += nextNdvi;
  }

  const n = Math.max(1, cells.length);
  const baseMeanLst = sumBaseLst / n;
  const simMeanLst = sumSimLst / n;
  const baseMeanAir = sumBaseAir / n;
  const simMeanAir = sumSimAir / n;

  return {
    simulation_id: `sim-local-${Date.now().toString(36)}`,
    params,
    baseline_mean_lst_c: Number(baseMeanLst.toFixed(2)),
    simulated_mean_lst_c: Number(simMeanLst.toFixed(2)),
    lst_delta_c: Number((simMeanLst - baseMeanLst).toFixed(2)),
    baseline_mean_air_c: Number(baseMeanAir.toFixed(2)),
    simulated_mean_air_c: Number(simMeanAir.toFixed(2)),
    air_temp_delta_c: Number((simMeanAir - baseMeanAir).toFixed(2)),
    baseline_mean_ndvi: Number((sumBaseNdvi / n).toFixed(3)),
    simulated_mean_ndvi: Number((sumSimNdvi / n).toFixed(3)),
    affected_area_km2: Number((affectedCount * 1.48).toFixed(1)),
    uncertainty_c: 0.4,
    cell_deltas_c: deltas,
    simulated_cell_lst_c: simLst,
    assumptions: [
      'Experimental linear-spatial sensitivity model (not a validated CFD/WRF microclimate solver).',
      'Tree cover: -0.065 °C LST per +1% canopy delta, weighted by planting zone.',
      'Cool roofs: -0.024 °C LST per 1% adoption, scaled by local building density.',
      'Near-surface air temperature damped to 42% of Land Surface Temperature delta.',
    ],
    provenance: {
      source: 'EARTHOS UrbanVerse Experimental Impact Engine (Client Fallback)',
      acquisition_date: new Date().toISOString().slice(0, 10),
      spatial_resolution: '~1.2 km grid (16x16 over Kolkata metro)',
      processing_method: 'Configurable parametric UHI sensitivity model',
      data_quality: 'Experimental scenario estimate — requires local sensor calibration',
      data_classification: 'EXPERIMENTAL_SIMULATION',
      last_updated_utc: new Date().toISOString(),
      uncertainty_note: 'Estimated uncertainty ±0.40 °C; do not treat as measured temperature.',
    },
  };
}
