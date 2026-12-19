from __future__ import annotations

import json
import time
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Optional

from sklearn.metrics import mean_absolute_error, r2_score, root_mean_squared_error

from models.predict import ModelAlgorithm, TargetVariable, TrainRequest, ValidationMethod
from services.predict_engine import (
    _build_estimator,
    split_geospatial_dataframe,
    train_and_register_model,
)
from services.predict_features import (
    SATELLITE_FEATURE_COLS,
    SENSOR_FEATURE_COLS,
    build_kolkata_feature_dataframe,
)

RESEARCH_FILE = Path(__file__).resolve().parent.parent.parent / "models_registry" / "research_lab.json"

R1_TO_R10_TEMPLATES = [
    {"template_id": "R1", "title": "R1 — Satellite-only vs sensor-fusion heat estimation", "target": "air_temp_c", "validation": "spatial_block"},
    {"template_id": "R2", "title": "R2 — Spatial generalisation across unseen Kolkata neighbourhoods", "target": "lst_c", "validation": "leave_one_neighbourhood_out"},
    {"template_id": "R3", "title": "R3 — Temporal generalisation across seasons", "target": "lst_c", "validation": "temporal_split"},
    {"template_id": "R4", "title": "R4 — Vegetation and urban morphology feature ablation", "target": "lst_c", "validation": "spatial_block"},
    {"template_id": "R5", "title": "R5 — Intervention simulation sensitivity", "target": "lst_c", "validation": "spatial_block"},
    {"template_id": "R6", "title": "R6 — Optimised vs baseline climate investment allocation", "target": "lst_c", "validation": "spatial_block"},
    {"template_id": "R7", "title": "R7 — Equity-constrained vs unconstrained allocation", "target": "lst_c", "validation": "spatial_block"},
    {"template_id": "R8", "title": "R8 — Prediction uncertainty and calibration evaluation", "target": "lst_c", "validation": "spatial_block"},
    {"template_id": "R9", "title": "R9 — Sensor density vs prediction accuracy", "target": "air_temp_c", "validation": "spatial_block"},
    {"template_id": "R10", "title": "R10 — Cross-neighbourhood model transferability", "target": "lst_c", "validation": "leave_one_neighbourhood_out"},
]


def _load_state() -> dict[str, Any]:
    if not RESEARCH_FILE.exists():
        now = "2026-12-19T06:00:00Z"
        return {
            "projects": [
                {
                    "project_id": "proj-kolkata-uhi",
                    "title": "Kolkata Urban Heat Island & Adaptation Resilience",
                    "research_question": "How effectively do urban morphology and sensor fusion explain neighbourhood heat disparities in Kolkata?",
                    "hypothesis": "Combining Sentinel-2 vegetation, urban morphology, and quality-controlled ground sensors improves spatial air-temperature estimation.",
                    "study_area": "Kolkata, West Bengal, India (EPSG:32645)",
                    "created_utc": now,
                }
            ],
            "datasets": [
                {
                    "dataset_id": "ds-kolkata-stac-s2",
                    "name": "Element84 Sentinel-2 L2A STAC Catalog (Kolkata)",
                    "provider": "Element84 Earth Search STAC",
                    "crs": "EPSG:32645",
                    "resolution": "10 m native / 64x64 preview",
                    "version": "v1.0",
                    "parent_id": None,
                    "registered_utc": now,
                },
                {
                    "dataset_id": "ds-kolkata-features-v01",
                    "name": "Kolkata Spatiotemporal Feature Matrix",
                    "provider": "EARTHOS PREDICT Pipeline",
                    "crs": "EPSG:32645",
                    "resolution": "~1.2 km (16x16 grid)",
                    "version": "kolkata-predict-v0.1",
                    "parent_id": "ds-kolkata-stac-s2",
                    "registered_utc": now,
                },
            ],
            "experiments": [],
        }
    with RESEARCH_FILE.open("r", encoding="utf-8") as f:
        return json.load(f)


def _save_state(state: dict[str, Any]) -> None:
    RESEARCH_FILE.parent.mkdir(parents=True, exist_ok=True)
    with RESEARCH_FILE.open("w", encoding="utf-8") as f:
        json.dump(state, f, indent=2)


def list_projects() -> list[dict[str, Any]]:
    return _load_state()["projects"]


def create_project(payload: dict[str, Any]) -> dict[str, Any]:
    state = _load_state()
    proj = {
        "project_id": f"proj-{uuid.uuid4().hex[:8]}",
        "title": payload.get("title", "Untitled Research Project"),
        "research_question": payload.get("research_question", ""),
        "hypothesis": payload.get("hypothesis", ""),
        "study_area": payload.get("study_area", "Kolkata"),
        "created_utc": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
    }
    state["projects"].insert(0, proj)
    _save_state(state)
    return proj


def get_project(project_id: str) -> Optional[dict[str, Any]]:
    return next((p for p in list_projects() if p["project_id"] == project_id), None)


def list_datasets() -> list[dict[str, Any]]:
    return _load_state()["datasets"]


def register_dataset(payload: dict[str, Any]) -> dict[str, Any]:
    state = _load_state()
    ds = {
        "dataset_id": f"ds-{uuid.uuid4().hex[:8]}",
        "name": payload.get("name", "Custom Dataset"),
        "provider": payload.get("provider", "EARTHOS"),
        "crs": payload.get("crs", "EPSG:32645"),
        "resolution": payload.get("resolution", "~1.2 km"),
        "version": payload.get("version", "v1.0"),
        "parent_id": payload.get("parent_id"),
        "registered_utc": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
    }
    state["datasets"].insert(0, ds)
    _save_state(state)
    return ds


def get_dataset_lineage(dataset_id: str) -> list[dict[str, Any]]:
    datasets = {d["dataset_id"]: d for d in list_datasets()}
    lineage: list[dict[str, Any]] = []
    curr = datasets.get(dataset_id)
    while curr:
        lineage.append(curr)
        pid = curr.get("parent_id")
        curr = datasets.get(pid) if pid else None
    return list(reversed(lineage))


def run_benchmark_suite(
    target_variable: TargetVariable = "lst_c",
    validation_method: ValidationMethod = "spatial_block",
) -> list[dict[str, Any]]:
    df, _ = build_kolkata_feature_dataframe()
    tr, te, _ = split_geospatial_dataframe(df, validation_method)
    results = []
    for algo in ("mean_baseline", "ridge_regression", "random_forest", "gradient_boosting"):
        t0 = time.perf_counter()
        pipe, _ = _build_estimator(algo)  # type: ignore[arg-type]
        pipe.fit(tr[SATELLITE_FEATURE_COLS], tr[target_variable])
        train_ms = round((time.perf_counter() - t0) * 1000.0, 1)

        t1 = time.perf_counter()
        preds = pipe.predict(te[SATELLITE_FEATURE_COLS])
        inf_ms = round((time.perf_counter() - t1) * 1000.0, 2)

        results.append({
            "model_type": algo,
            "target_variable": target_variable,
            "validation_method": validation_method,
            "mae": round(float(mean_absolute_error(te[target_variable], preds)), 4),
            "rmse": round(float(root_mean_squared_error(te[target_variable], preds)), 4),
            "r2": round(float(r2_score(te[target_variable], preds)), 4),
            "train_ms": train_ms,
            "inference_ms": inf_ms,
            "train_samples": len(tr),
            "test_samples": len(te),
        })
    return results


def run_ablation_suite(
    target_variable: TargetVariable = "lst_c",
    validation_method: ValidationMethod = "spatial_block",
) -> list[dict[str, Any]]:
    df, _ = build_kolkata_feature_dataframe()
    tr, te, _ = split_geospatial_dataframe(df, validation_method)

    configs = {
        "A_full_satellite_weather_morph": SATELLITE_FEATURE_COLS,
        "B_without_vegetation": [c for c in SATELLITE_FEATURE_COLS if c not in {"ndvi", "tree_cover_pct", "dist_to_green_km"}],
        "C_without_urban_morphology": [c for c in SATELLITE_FEATURE_COLS if c not in {"building_density", "impervious_pct", "road_density", "water_proximity_factor"}],
        "D_with_sensor_features": SATELLITE_FEATURE_COLS + SENSOR_FEATURE_COLS,
    }
    out = []
    for name, cols in configs.items():
        pipe, _ = _build_estimator("random_forest")
        pipe.fit(tr[cols], tr[target_variable])
        preds = pipe.predict(te[cols])
        out.append({
            "ablation_group": name,
            "feature_count": len(cols),
            "mae": round(float(mean_absolute_error(te[target_variable], preds)), 4),
            "rmse": round(float(root_mean_squared_error(te[target_variable], preds)), 4),
            "r2": round(float(r2_score(te[target_variable], preds)), 4),
        })
    return out


def create_and_run_experiment(payload: dict[str, Any]) -> dict[str, Any]:
    state = _load_state()
    target: TargetVariable = payload.get("target_variable", "lst_c")
    algo: ModelAlgorithm = payload.get("model_type", "random_forest")
    val: ValidationMethod = payload.get("validation_method", "spatial_block")

    entry = train_and_register_model(
        TrainRequest(target_variable=target, model_type=algo, validation_method=val)
    )
    exp = {
        "experiment_id": f"exp-{uuid.uuid4().hex[:8]}",
        "title": payload.get("title", f"{algo} on {target} ({val})"),
        "target_variable": target,
        "model_type": algo,
        "validation_method": val,
        "model_id": entry.model_id,
        "metrics": entry.metrics.model_dump(),
        "seed": 42,
        "created_utc": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
    }
    state["experiments"].insert(0, exp)
    _save_state(state)
    return exp


def list_research_experiments() -> list[dict[str, Any]]:
    return _load_state()["experiments"]


def reproduce_experiment(experiment_id: str) -> Optional[dict[str, Any]]:
    exps = list_research_experiments()
    orig = next((e for e in exps if e["experiment_id"] == experiment_id), None)
    if not orig:
        return None
    repro = train_and_register_model(
        TrainRequest(
            target_variable=orig["target_variable"],
            model_type=orig["model_type"],
            validation_method=orig["validation_method"],
        )
    )
    mae_diff = round(abs(repro.metrics.mae - orig["metrics"]["mae"]), 6)
    return {
        "original_experiment_id": experiment_id,
        "reproduced_model_id": repro.model_id,
        "original_mae": orig["metrics"]["mae"],
        "reproduced_mae": repro.metrics.mae,
        "mae_difference": mae_diff,
        "exact_reproduction": mae_diff == 0.0,
    }
