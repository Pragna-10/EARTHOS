export type DataClassification =
  | 'OBSERVED'
  | 'MODELLED_BASELINE'
  | 'EXPERIMENTAL_SIMULATION'
  | 'DEMO_DATA';

export interface DatasetProvenance {
  source: string;
  acquisition_date: string;
  spatial_resolution: string;
  processing_method: string;
  data_quality: string;
  data_classification: DataClassification;
  last_updated_utc: string;
  uncertainty_note?: string | null;
}

export interface CitySummary {
  id: string;
  name: string;
  country: string;
  center_lat: number;
  center_lon: number;
  status: 'operational' | 'planned';
  description: string;
}

export interface LocalityInfo {
  id: string;
  name: string;
  center_lat: number;
  center_lon: number;
  approximate_radius_km: number;
  boundary_note: string;
  baseline_lst_c: number;
  modelled_air_temp_c: number;
  estimated_ndvi: number;
  estimated_tree_cover_pct: number;
  building_density_index: number;
  impervious_surface_pct: number;
  water_proximity_km: number;
}

export interface BuildingFeature {
  id: string;
  locality_id: string;
  x_km: number;
  z_km: number;
  width_m: number;
  depth_m: number;
  height_m: number;
  height_source: 'osm_tagged' | 'estimated_fallback';
  land_use: 'commercial' | 'residential' | 'civic' | 'industrial';
}

export interface ThermalCell {
  row: number;
  col: number;
  x_km: number;
  z_km: number;
  lat: number;
  lon: number;
  locality_id: string;
  lst_c: number;
  modelled_air_temp_c: number;
  ndvi: number;
  impervious_pct: number;
  building_density: number;
  water_proximity_factor: number;
}

export interface AirQualityStation {
  id: string;
  name: string;
  locality_id: string;
  lat: number;
  lon: number;
  pm25: number;
  pm10: number;
  no2: number;
  o3: number;
  aqi: number;
  measurement_type: DataClassification;
  timestamp_utc: string;
}

export interface WeatherSnapshot {
  city_id: string;
  temperature_2m_c: number;
  relative_humidity_pct: number;
  wind_speed_kmh: number;
  wind_direction_deg: number;
  precipitation_mm: number;
  cloud_cover_pct: number;
  solar_radiation_wm2?: number | null;
  provenance: DatasetProvenance;
}

export type PlantingZone = 'all' | 'parks' | 'roadsides' | 'urban_blocks';
export type BuildingDensityMode = 'low' | 'existing' | 'medium' | 'high';

export interface SimulationParams {
  name: string;
  city_id: string;
  target_locality_id: string | null;
  tree_cover_delta_pct: number;
  planting_zone: PlantingZone;
  cool_roof_pct: number;
  building_density_mode: BuildingDensityMode;
  green_corridors: boolean;
  water_restoration: boolean;
}

export interface SimulationOutcome {
  simulation_id: string;
  params: SimulationParams;
  baseline_mean_lst_c: number;
  simulated_mean_lst_c: number;
  lst_delta_c: number;
  baseline_mean_air_c: number;
  simulated_mean_air_c: number;
  air_temp_delta_c: number;
  baseline_mean_ndvi: number;
  simulated_mean_ndvi: number;
  affected_area_km2: number;
  uncertainty_c: number;
  cell_deltas_c: number[];
  simulated_cell_lst_c: number[];
  assumptions: string[];
  provenance: DatasetProvenance;
}

export interface UrbanLayers {
  temperature: boolean;
  vegetation: boolean;
  airQuality: boolean;
  weather: boolean;
  buildings: boolean;
  roads: boolean;
  water: boolean;
  sensors: boolean;
  prediction: boolean;
}

export type HeatmapDisplayMode = 'baseline' | 'simulated' | 'difference';
