# EARTHOS PREDICT — Model Card

- **Model Types**: `mean_baseline`, `ridge_regression`, `random_forest`, `gradient_boosting`.
- **Targets**: `lst_c` (Land Surface Temperature) and `air_temp_c` (Near-surface air temperature), strictly separated.
- **Intended Use**: Exploratory urban climate research and spatial heat-island pattern analysis over Kolkata (`16×16` grid).
- **Training Data**: Sample-calibrated Kolkata spatiotemporal baseline (`1,024` rows across 4 windows) + optional SensorGrid DB readings.
- **Limitations & Failure Modes**:
  - Not trained on multi-year raw Landsat/Sentinel COG archives or dense physical sensor deployments.
  - RF tree-spread (`uncertainty_spread`) is an ensemble dispersion diagnostic, not a calibrated conformal prediction interval.
  - Represents current spatial estimation, not a multi-day meteorological forecast.
