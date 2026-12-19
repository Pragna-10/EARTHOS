from __future__ import annotations

from typing import Any, Literal, Optional
from pydantic import BaseModel, Field

TargetVariable = Literal["lst_c", "air_temp_c"]
ModelAlgorithm = Literal["mean_baseline", "ridge_regression", "random_forest", "gradient_boosting"]
ValidationMethod = Literal["spatial_block", "leave_one_neighbourhood_out", "temporal_split"]
ModelStatus = Literal["experimental", "validated", "retired"]


class TrainRequest(BaseModel):
    target_variable: TargetVariable = "lst_c"
    model_type: ModelAlgorithm = "random_forest"
    validation_method: ValidationMethod = "spatial_block"
    include_sensor_features: bool = False
    study_area: str = "kolkata"


class ValidationMetrics(BaseModel):
    mae: float
    rmse: float
    r2: float
    train_samples: int
    test_samples: int
    validation_method: str
    temporal_period: str
    insufficient_data_warning: Optional[str] = None


class FeatureImportanceItem(BaseModel):
    feature: str
    importance: float
    note: str = "Model-intrinsic importance (does not establish causation)"


class ModelRegistryEntry(BaseModel):
    model_id: str
    model_type: ModelAlgorithm
    target_variable: TargetVariable
    feature_list: list[str]
    training_date_utc: str
    dataset_version: str
    training_period: str
    validation_strategy: ValidationMethod
    metrics: ValidationMetrics
    feature_importances: list[FeatureImportanceItem]
    hyperparameters: dict[str, Any]
    model_file_path: str
    software_version: str = "earthos-predict-0.1.0"
    status: ModelStatus = "experimental"
    data_classification: Literal["SAMPLE_CALIBRATED_BASELINE", "OBSERVED_FUSION"]


class PredictionRunRequest(BaseModel):
    target_variable: TargetVariable = "lst_c"
    model_id: Optional[str] = None
    include_sensor_features: bool = False


class PredictionCellOut(BaseModel):
    row: int
    col: int
    x_km: float
    z_km: float
    lat: float
    lon: float
    locality_id: str
    predicted_value: float
    unit: str
    uncertainty_spread: float
    data_coverage_score: float
    support_status: Literal[
        "SUPPORTED_OBSERVATION",
        "INTERPOLATED",
        "EXTRAPOLATED_LOW_CONFIDENCE",
    ]
    nearest_sensor_id: Optional[str] = None
    nearest_sensor_dist_km: Optional[float] = None


class PredictionMapResponse(BaseModel):
    prediction_id: str
    model_id: str
    model_type: str
    target_variable: TargetVariable
    unit: str
    input_data_date: str
    prediction_timestamp_utc: str
    sensor_availability: str
    mean_predicted: float
    mean_uncertainty_spread: float
    low_coverage_cell_count: int
    cells: list[PredictionCellOut]
    data_classification: str
    disclaimer: str


class FusionComparisonResult(BaseModel):
    target_variable: TargetVariable
    validation_method: ValidationMethod
    satellite_only_metrics: ValidationMetrics
    satellite_plus_sensor_metrics: Optional[ValidationMetrics] = None
    mae_delta: Optional[float] = None
    rmse_delta: Optional[float] = None
    r2_delta: Optional[float] = None
    valid_sensor_observations: int
    physical_sensors_connected: int
    status_note: str


class ExperimentRecord(BaseModel):
    experiment_id: str
    title: str
    hypothesis: str
    dataset_version: str
    feature_configuration: list[str]
    model_configuration: str
    validation_method: str
    metrics: dict[str, Any]
    result_summary: str
    limitations: list[str]
    timestamp_utc: str
