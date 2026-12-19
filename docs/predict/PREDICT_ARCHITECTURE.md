# EARTHOS PREDICT — Architecture

## Pipeline Overview
1. **Feature Engineering** (`backend/services/predict_features.py`): Joins Kolkata 16×16 spatial grid (EPSG:32645), vegetation, urban morphology, Open-Meteo weather, and SQLAlchemy SensorGrid measurements into a Pandas DataFrame.
2. **ML Engine & Registry** (`backend/services/predict_engine.py`): Trains CPU-compatible `scikit-learn` pipelines (`DummyRegressor`, `Ridge`, `RandomForestRegressor`, `GradientBoostingRegressor`) with `SimpleImputer`, persists models via `joblib`, and logs metadata in `backend/models_registry/registry.json`.
3. **API & Background Jobs** (`backend/api/predict_routes.py`): Non-blocking `BackgroundTasks` training with job status polling and duplicate-job locking.
4. **Visualization**: Dedicated `PredictPage.tsx` and 3D overlay in `UrbanVersePage.tsx`.
