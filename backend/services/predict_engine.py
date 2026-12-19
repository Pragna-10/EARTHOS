from __future__ import annotations

import json
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Optional

import joblib
import numpy as np
import pandas as pd
from sklearn.dummy import DummyRegressor
from sklearn.ensemble import GradientBoostingRegressor, RandomForestRegressor
from sklearn.impute import SimpleImputer
from sklearn.linear_model import Ridge
from sklearn.metrics import mean_absolute_error, r2_score, root_mean_squared_error
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler

from models.predict import (
    ExperimentRecord,
    FeatureImportanceItem,
    FusionComparisonResult,
    ModelAlgorithm,
    ModelRegistryEntry,
    PredictionCellOut,
    PredictionMapResponse,
    PredictionRunRequest,
    TargetVariable,
    TrainRequest,
    ValidationMethod,
    ValidationMetrics,
)
from services.predict_features import (
    SATELLITE_FEATURE_COLS,
    SENSOR_FEATURE_COLS,
    build_kolkata_feature_dataframe,
)

REGISTRY_DIR = Path(__file__).resolve().parent.parent / "models_registry"
REGISTRY_DIR.mkdir(parents=True, exist_ok=True)
REGISTRY_FILE = REGISTRY_DIR / "registry.json"
EXPERIMENTS_FILE = REGISTRY_DIR / "experiments.json"

HOLDOUT_SPATIAL_BLOCKS = {"B_2_2", "B_2_3", "B_3_2", "B_3_3", "B_0_3"}
HOLDOUT_NEIGHBOURHOODS = {"howrah", "new-town", "garia"}


def _build_estimator(model_type: ModelAlgorithm) -> tuple[Pipeline, dict[str, Any]]:
    if model_type == "mean_baseline":
        pipe = Pipeline([("imputer", SimpleImputer(strategy="median")), ("model", DummyRegressor(strategy="mean"))])
        return pipe, {"strategy": "mean"}
    if model_type == "ridge_regression":
        pipe = Pipeline([
            ("imputer", SimpleImputer(strategy="median")),
            ("scaler", StandardScaler()),
            ("model", Ridge(alpha=1.0)),
        ])
        return pipe, {"alpha": 1.0}
    if model_type == "gradient_boosting":
        pipe = Pipeline([
            ("imputer", SimpleImputer(strategy="median")),
            ("model", GradientBoostingRegressor(n_estimators=80, max_depth=4, learning_rate=0.08, random_state=42)),
        ])
        return pipe, {"n_estimators": 80, "max_depth": 4, "learning_rate": 0.08}

    pipe = Pipeline([
        ("imputer", SimpleImputer(strategy="median")),
        ("model", RandomForestRegressor(n_estimators=80, max_depth=10, random_state=42, n_jobs=-1)),
    ])
    return pipe, {"n_estimators": 80, "max_depth": 10, "random_state": 42}


def split_geospatial_dataframe(
    df: pd.DataFrame,
    method: ValidationMethod,
) -> tuple[pd.DataFrame, pd.DataFrame, str]:
    """
    Performs non-overlapping spatial or temporal validation splitting.
    Never uses random train/test splitting alone.
    """
    if method == "leave_one_neighbourhood_out":
        test_mask = df["locality_id"].isin(HOLDOUT_NEIGHBOURHOODS)
        desc = f"Holdout unseen localities: {sorted(HOLDOUT_NEIGHBOURHOODS)}"
    elif method == "temporal_split":
        test_mask = df["window_idx"] == df["window_idx"].max()
        desc = "Train on earlier windows (0..2), test on latest window (3)"
    else:
        test_mask = df["spatial_block"].isin(HOLDOUT_SPATIAL_BLOCKS)
        desc = f"Non-overlapping 4x4 spatial blocks holdout: {sorted(HOLDOUT_SPATIAL_BLOCKS)}"

    train_df = df[~test_mask].copy()
    test_df = df[test_mask].copy()
    return train_df, test_df, desc


def _load_registry() -> list[ModelRegistryEntry]:
    if not REGISTRY_FILE.exists():
        return []
    with REGISTRY_FILE.open("r", encoding="utf-8") as f:
        raw = json.load(f)
    return [ModelRegistryEntry(**item) for item in raw]


def _save_registry(entries: list[ModelRegistryEntry]) -> None:
    with REGISTRY_FILE.open("w", encoding="utf-8") as f:
        json.dump([e.model_dump() for e in entries], f, indent=2)


def list_registered_models() -> list[ModelRegistryEntry]:
    return _load_registry()


def get_registered_model(model_id: str) -> Optional[ModelRegistryEntry]:
    return next((m for m in _load_registry() if m.model_id == model_id), None)


def _extract_importances(pipe: Pipeline, features: list[str]) -> list[FeatureImportanceItem]:
    est = pipe.named_steps["model"]
    items: list[FeatureImportanceItem] = []
    if hasattr(est, "feature_importances_"):
        imps = est.feature_importances_
        for name, val in sorted(zip(features, imps), key=lambda x: x[1], reverse=True):
            items.append(FeatureImportanceItem(feature=name, importance=round(float(val), 4)))
    elif hasattr(est, "coef_"):
        coefs = np.abs(est.coef_)
        total = float(np.sum(coefs)) or 1.0
        for name, val in sorted(zip(features, coefs / total), key=lambda x: x[1], reverse=True):
            items.append(FeatureImportanceItem(feature=name, importance=round(float(val), 4)))
    return items[:10]


def train_and_register_model(req: TrainRequest) -> ModelRegistryEntry:
    df, meta = build_kolkata_feature_dataframe()
    features = list(SATELLITE_FEATURE_COLS)
    if req.include_sensor_features:
        features += SENSOR_FEATURE_COLS

    train_df, test_df, split_desc = split_geospatial_dataframe(df, req.validation_method)

    if len(train_df) < 20 or len(test_df) < 10:
        raise ValueError("Insufficient training or test samples for reliable validation.")

    X_train = train_df[features]
    y_train = train_df[req.target_variable]
    X_test = test_df[features]
    y_test = test_df[req.target_variable]

    pipe, hyperparams = _build_estimator(req.model_type)
    pipe.fit(X_train, y_train)
    preds = pipe.predict(X_test)

    mae = round(float(mean_absolute_error(y_test, preds)), 4)
    rmse = round(float(root_mean_squared_error(y_test, preds)), 4)
    r2 = round(float(r2_score(y_test, preds)), 4)

    model_id = f"pred-{req.target_variable}-{req.model_type}-{uuid.uuid4().hex[:6]}"
    model_path = REGISTRY_DIR / f"{model_id}.joblib"
    joblib.dump({"pipeline": pipe, "features": features, "target": req.target_variable}, model_path)

    warning = None
    if meta["physical_sensors_connected"] == 0 and req.include_sensor_features:
        warning = "No physical hardware sensors connected; sensor features rely on demo/null observations."

    entry = ModelRegistryEntry(
        model_id=model_id,
        model_type=req.model_type,
        target_variable=req.target_variable,
        feature_list=features,
        training_date_utc=datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        dataset_version=meta["dataset_version"],
        training_period="2026-03-15 to 2026-12-19",
        validation_strategy=req.validation_method,
        metrics=ValidationMetrics(
            mae=mae,
            rmse=rmse,
            r2=r2,
            train_samples=len(train_df),
            test_samples=len(test_df),
            validation_method=f"{req.validation_method} ({split_desc})",
            temporal_period="2026-03-15 to 2026-12-19",
            insufficient_data_warning=warning,
        ),
        feature_importances=_extract_importances(pipe, features),
        hyperparameters=hyperparams,
        model_file_path=str(model_path),
        status="experimental",
        data_classification=meta["data_classification"],
    )

    entries = _load_registry()
    entries.insert(0, entry)
    _save_registry(entries[:25])
    return entry


def _ensure_default_models() -> list[ModelRegistryEntry]:
    entries = _load_registry()
    if entries:
        return entries
    # Train initial baseline + Random Forest for both LST and Air Temp
    e1 = train_and_register_model(TrainRequest(target_variable="lst_c", model_type="random_forest", validation_method="spatial_block"))
    e2 = train_and_register_model(TrainRequest(target_variable="air_temp_c", model_type="random_forest", validation_method="spatial_block"))
    return [e2, e1]


def generate_prediction_map(req: PredictionRunRequest) -> PredictionMapResponse:
    entries = _ensure_default_models()
    entry: Optional[ModelRegistryEntry] = None
    if req.model_id:
        entry = next((e for e in entries if e.model_id == req.model_id), None)
    if entry is None:
        entry = next((e for e in entries if e.target_variable == req.target_variable), None)
    if entry is None or not Path(entry.model_file_path).exists():
        entry = train_and_register_model(
            TrainRequest(
                target_variable=req.target_variable,
                model_type="random_forest",
                include_sensor_features=req.include_sensor_features,
            )
        )

    bundle = joblib.load(entry.model_file_path)
    pipe: Pipeline = bundle["pipeline"]
    features: list[str] = bundle["features"]

    df, meta = build_kolkata_feature_dataframe()
    latest_df = df[df["window_idx"] == df["window_idx"].max()].copy().reset_index(drop=True)
    X = latest_df[features]
    preds = pipe.predict(X)

    # Estimate ensemble spread if RandomForestRegressor
    est = pipe.named_steps["model"]
    if isinstance(est, RandomForestRegressor):
        X_imp = pipe.named_steps["imputer"].transform(X)
        tree_preds = np.array([t.predict(X_imp) for t in est.estimators_])
        spreads = np.std(tree_preds, axis=0)
    else:
        spreads = np.full(len(preds), entry.metrics.rmse)

    cells: list[PredictionCellOut] = []
    low_cov = 0
    for idx, row in latest_df.iterrows():
        cov = float(row["data_coverage_score"])
        if cov >= 0.78:
            support = "SUPPORTED_OBSERVATION"
        elif cov >= 0.55:
            support = "INTERPOLATED"
        else:
            support = "EXTRAPOLATED_LOW_CONFIDENCE"
            low_cov += 1

        cells.append(
            PredictionCellOut(
                row=int(row["row"]),
                col=int(row["col"]),
                x_km=float(row["x_km"]),
                z_km=float(row["z_km"]),
                lat=float(row["lat"]),
                lon=float(row["lon"]),
                locality_id=str(row["locality_id"]),
                predicted_value=round(float(preds[idx]), 2),
                unit="°C (LST)" if entry.target_variable == "lst_c" else "°C (Air Temp)",
                uncertainty_spread=round(float(spreads[idx]), 3),
                data_coverage_score=cov,
                support_status=support,  # type: ignore[arg-type]
                nearest_sensor_id=None if pd.isna(row["nearest_sensor_id"]) else str(row["nearest_sensor_id"]),
                nearest_sensor_dist_km=None
                if pd.isna(row["nearest_sensor_dist_km"])
                else float(row["nearest_sensor_dist_km"]),
            )
        )

    return PredictionMapResponse(
        prediction_id=f"map-{uuid.uuid4().hex[:8]}",
        model_id=entry.model_id,
        model_type=entry.model_type,
        target_variable=entry.target_variable,
        unit="°C (LST)" if entry.target_variable == "lst_c" else "°C (Near-Surface Air)",
        input_data_date=str(latest_df["acquisition_date"].iloc[0]),
        prediction_timestamp_utc=datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        sensor_availability=(
            f"{meta['physical_sensors_connected']} physical, {meta['valid_sensor_observations']} valid readings"
        ),
        mean_predicted=round(float(np.mean(preds)), 2),
        mean_uncertainty_spread=round(float(np.mean(spreads)), 3),
        low_coverage_cell_count=low_cov,
        cells=cells,
        data_classification=meta["data_classification"],
        disclaimer=(
            "Spatial estimate of current thermal conditions using sample-calibrated features; "
            "not a multi-day future weather forecast."
        ),
    )


def compare_satellite_vs_sensor(
    target: TargetVariable = "air_temp_c",
    validation_method: ValidationMethod = "spatial_block",
) -> FusionComparisonResult:
    df, meta = build_kolkata_feature_dataframe()
    train_df, test_df, split_desc = split_geospatial_dataframe(df, validation_method)

    def _eval(cols: list[str]) -> ValidationMetrics:
        pipe, _ = _build_estimator("random_forest")
        pipe.fit(train_df[cols], train_df[target])
        preds = pipe.predict(test_df[cols])
        return ValidationMetrics(
            mae=round(float(mean_absolute_error(test_df[target], preds)), 4),
            rmse=round(float(root_mean_squared_error(test_df[target], preds)), 4),
            r2=round(float(r2_score(test_df[target], preds)), 4),
            train_samples=len(train_df),
            test_samples=len(test_df),
            validation_method=f"{validation_method} ({split_desc})",
            temporal_period="2026-03-15 to 2026-12-19",
        )

    sat_metrics = _eval(SATELLITE_FEATURE_COLS)
    valid_obs = int(meta["valid_sensor_observations"])
    phys_count = int(meta["physical_sensors_connected"])

    if valid_obs == 0:
        return FusionComparisonResult(
            target_variable=target,
            validation_method=validation_method,
            satellite_only_metrics=sat_metrics,
            satellite_plus_sensor_metrics=None,
            valid_sensor_observations=0,
            physical_sensors_connected=0,
            status_note="Sensor-fusion experiment pending: no valid ground sensor observations in database.",
        )

    fus_metrics = _eval(SATELLITE_FEATURE_COLS + SENSOR_FEATURE_COLS)
    return FusionComparisonResult(
        target_variable=target,
        validation_method=validation_method,
        satellite_only_metrics=sat_metrics,
        satellite_plus_sensor_metrics=fus_metrics,
        mae_delta=round(fus_metrics.mae - sat_metrics.mae, 4),
        rmse_delta=round(fus_metrics.rmse - sat_metrics.rmse, 4),
        r2_delta=round(fus_metrics.r2 - sat_metrics.r2, 4),
        valid_sensor_observations=valid_obs,
        physical_sensors_connected=phys_count,
        status_note=(
            "Evaluated on identical spatial splits. Physical sensors connected: "
            f"{phys_count} (includes demo/simulated nodes where applicable)."
        ),
    )


def run_research_experiments() -> list[ExperimentRecord]:
    df, meta = build_kolkata_feature_dataframe()
    now_iso = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")

    # E1: Sensor Fusion
    e1 = compare_satellite_vs_sensor("air_temp_c", "spatial_block")
    # E2: Urban Morphology Ablation (with vs without urban form)
    tr, te, _ = split_geospatial_dataframe(df, "spatial_block")
    no_morph_cols = [c for c in SATELLITE_FEATURE_COLS if c not in {"building_density", "impervious_pct", "road_density", "water_proximity_factor"}]
    p_full, _ = _build_estimator("random_forest")
    p_full.fit(tr[SATELLITE_FEATURE_COLS], tr["lst_c"])
    mae_full = float(mean_absolute_error(te["lst_c"], p_full.predict(te[SATELLITE_FEATURE_COLS])))

    p_nomorph, _ = _build_estimator("random_forest")
    p_nomorph.fit(tr[no_morph_cols], tr["lst_c"])
    mae_nomorph = float(mean_absolute_error(te["lst_c"], p_nomorph.predict(te[no_morph_cols])))

    # E3: Spatial Generalisation (leave-one-neighbourhood-out)
    e3_entry = train_and_register_model(TrainRequest(target_variable="lst_c", model_type="random_forest", validation_method="leave_one_neighbourhood_out"))
    # E4: Seasonal Generalisation (temporal split)
    e4_entry = train_and_register_model(TrainRequest(target_variable="lst_c", model_type="random_forest", validation_method="temporal_split"))

    records = [
        ExperimentRecord(
            experiment_id="E1-sensor-fusion",
            title="E1 — Satellite-Only vs Satellite+Sensor Fusion",
            hypothesis="Adding ground sensor observations reduces air-temperature prediction MAE compared with satellite/weather features alone.",
            dataset_version=meta["dataset_version"],
            feature_configuration=SATELLITE_FEATURE_COLS + SENSOR_FEATURE_COLS,
            model_configuration="RandomForestRegressor (n=80, max_depth=10)",
            validation_method="spatial_block",
            metrics={
                "sat_only_mae": e1.satellite_only_metrics.mae,
                "fusion_mae": e1.satellite_plus_sensor_metrics.mae if e1.satellite_plus_sensor_metrics else None,
                "mae_delta": e1.mae_delta,
            },
            result_summary=e1.status_note,
            limitations=["Currently includes demo sensor nodes unless physical ESP32 hardware is connected."],
            timestamp_utc=now_iso,
        ),
        ExperimentRecord(
            experiment_id="E2-urban-morphology",
            title="E2 — Urban Morphology Feature Ablation",
            hypothesis="Removing building density, imperviousness, road density, and water proximity degrades LST spatial prediction.",
            dataset_version=meta["dataset_version"],
            feature_configuration=no_morph_cols,
            model_configuration="RandomForestRegressor ablation",
            validation_method="spatial_block",
            metrics={"full_mae_c": round(mae_full, 4), "without_morphology_mae_c": round(mae_nomorph, 4)},
            result_summary=f"Full morphology MAE: {mae_full:.3f}°C vs without morphology: {mae_nomorph:.3f}°C.",
            limitations=["Evaluated on sample-calibrated Kolkata baseline grid."],
            timestamp_utc=now_iso,
        ),
        ExperimentRecord(
            experiment_id="E3-spatial-generalisation",
            title="E3 — Unseen Neighbourhood Spatial Generalisation",
            hypothesis="A model trained on central/eastern Kolkata localities can generalize to held-out localities.",
            dataset_version=meta["dataset_version"],
            feature_configuration=SATELLITE_FEATURE_COLS,
            model_configuration="RandomForestRegressor",
            validation_method="leave_one_neighbourhood_out",
            metrics=e3_entry.metrics.model_dump(),
            result_summary=f"Holdout MAE: {e3_entry.metrics.mae:.3f}°C, R²: {e3_entry.metrics.r2:.3f}.",
            limitations=["Approximate locality boundaries; requires ward-level ground truth."],
            timestamp_utc=now_iso,
        ),
        ExperimentRecord(
            experiment_id="E4-seasonal-generalisation",
            title="E4 — Temporal / Seasonal Generalisation",
            hypothesis="A model trained on March–September windows generalizes to December observations.",
            dataset_version=meta["dataset_version"],
            feature_configuration=SATELLITE_FEATURE_COLS,
            model_configuration="RandomForestRegressor",
            validation_method="temporal_split",
            metrics=e4_entry.metrics.model_dump(),
            result_summary=f"Temporal holdout MAE: {e4_entry.metrics.mae:.3f}°C, R²: {e4_entry.metrics.r2:.3f}.",
            limitations=["4 synthetic-calibrated seasonal windows; requires multi-year Landsat archive."],
            timestamp_utc=now_iso,
        ),
    ]

    with EXPERIMENTS_FILE.open("w", encoding="utf-8") as f:
        json.dump([r.model_dump() for r in records], f, indent=2)
    return records


def list_experiments() -> list[ExperimentRecord]:
    if not EXPERIMENTS_FILE.exists():
        return []
    with EXPERIMENTS_FILE.open("r", encoding="utf-8") as f:
        return [ExperimentRecord(**item) for item in json.load(f)]
