export type SatelliteMission = 'sentinel-2-l2a' | 'landsat-c2-l2';

export type SpectralProduct =
  | 'natural_color'
  | 'false_color'
  | 'ndvi'
  | 'ndwi'
  | 'lst'
  | 'lulc';

export interface SatelliteSearchRequest {
  city_id: string;
  bbox: [number, number, number, number];
  start_date: string;
  end_date: string;
  mission: SatelliteMission;
  max_cloud_cover: number;
  limit: number;
}

export interface SatelliteSceneMetadata {
  scene_id: string;
  mission: SatelliteMission;
  platform: string;
  acquisition_datetime_utc: string;
  acquisition_date: string;
  cloud_cover_pct: number;
  processing_level: string;
  spatial_resolution_m: number;
  available_bands: string[];
  bbox: number[];
  provider: string;
  thumbnail_url?: string | null;
  stac_item_url?: string | null;
}

export interface SatelliteSearchResponse {
  provider: string;
  connection_status: 'CONNECTED_LIVE_STAC' | 'OFFLINE_NO_LIVE_CATALOG';
  mission: SatelliteMission;
  bbox: number[];
  scenes: SatelliteSceneMetadata[];
  note: string;
}

export interface ClassStat {
  label: string;
  color_hex: string;
  pixel_count: number;
  percentage: number;
  area_km2: number;
}

export interface RasterProvenance {
  data_source: string;
  acquisition_date: string;
  spatial_resolution: string;
  projection_crs: string;
  processing_level: string;
  cloud_masking: string;
  nodata_handling: string;
  calculation_method: string;
  band_source_mode: 'CALIBRATED_SAMPLE_RASTER' | 'LIVE_COG_WINDOW';
  known_limitations: string[];
}

export interface RasterAnalysisResponse {
  analysis_id: string;
  scene_id: string;
  mission: SatelliteMission;
  product: SpectralProduct;
  acquisition_date: string;
  width: number;
  height: number;
  bbox: number[];
  image_data_url: string;
  min_value: number;
  max_value: number;
  mean_value: number;
  unit: string;
  cloud_masked_pct: number;
  valid_pixel_pct: number;
  total_area_km2: number;
  class_distribution: ClassStat[];
  grid_values: Array<Array<number | null>>;
  provenance: RasterProvenance;
}

export interface ChangeDetectionResponse {
  comparison_id: string;
  earlier_date: string;
  later_date: string;
  mission: SatelliteMission;
  index_type: string;
  earlier_image_data_url: string;
  later_image_data_url: string;
  change_image_data_url: string;
  mean_delta: number;
  built_up_expansion_km2: number;
  vegetation_gain_km2: number;
  vegetation_loss_km2: number;
  water_change_km2: number;
  cloud_masked_pct: number;
  caveat: string;
  provenance: RasterProvenance;
}
