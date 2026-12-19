export type TargetVariable = 'lst_c' | 'air_temp_c';
export type ModelAlgorithm = 'mean_baseline' | 'ridge_regression' | 'random_forest' | 'gradient_boosting';
export type ValidationMethod = 'spatial_block' | 'leave_one_neighbourhood_out' | 'temporal_split';

export interface ValidationMetrics {
  mae: number;
  rmse: number;
  r2: number;
  train_samples: number;
  test_samples: number;
  validation_method: string;
  temporal_period: string;
  insufficient_data_warning?: string | null;
}

export interface FeatureImportanceItem {
  feature: string;
  importance: number;
  note: string;
}

export interface ModelRegistryEntry {
  model_id: string;
  model_type: ModelAlgorithm;
  target_variable: TargetVariable;
  feature_list: string[];
  training_date_utc: string;
  dataset_version: string;
  training_period: string;
  validation_strategy: ValidationMethod;
  metrics: ValidationMetrics;
  feature_importances: FeatureImportanceItem[];
  hyperparameters: Record<string, unknown>;
  status: 'experimental' | 'validated' | 'retired';
  data_classification: string;
}

export interface PredictionCellOut {
  row: number;
  col: number;
  x_km: number;
  z_km: number;
  lat: number;
  lon: number;
  locality_id: string;
  predicted_value: number;
  unit: string;
  uncertainty_spread: number;
  data_coverage_score: number;
  support_status: 'SUPPORTED_OBSERVATION' | 'INTERPOLATED' | 'EXTRAPOLATED_LOW_CONFIDENCE';
  nearest_sensor_id?: string | null;
  nearest_sensor_dist_km?: number | null;
}

export interface PredictionMapResponse {
  prediction_id: string;
  model_id: string;
  model_type: string;
  target_variable: TargetVariable;
  unit: string;
  input_data_date: string;
  prediction_timestamp_utc: string;
  sensor_availability: string;
  mean_predicted: number;
  mean_uncertainty_spread: number;
  low_coverage_cell_count: number;
  cells: PredictionCellOut[];
  data_classification: string;
  disclaimer: string;
}

export interface FusionComparisonResult {
  target_variable: TargetVariable;
  validation_method: ValidationMethod;
  satellite_only_metrics: ValidationMetrics;
  satellite_plus_sensor_metrics?: ValidationMetrics | null;
  mae_delta?: number | null;
  rmse_delta?: number | null;
  r2_delta?: number | null;
  valid_sensor_observations: number;
  physical_sensors_connected: number;
  status_note: string;
}

export interface ExperimentRecord {
  experiment_id: string;
  title: string;
  hypothesis: string;
  dataset_version: string;
  feature_configuration: string[];
  model_configuration: string;
  validation_method: string;
  metrics: Record<string, unknown>;
  result_summary: string;
  limitations: string[];
  timestamp_utc: string;
}
