from __future__ import annotations

import uuid
from datetime import datetime, timezone
from typing import Any

from fastapi import APIRouter, BackgroundTasks, HTTPException, Query

from models.predict import (
    ExperimentRecord,
    FusionComparisonResult,
    ModelRegistryEntry,
    PredictionMapResponse,
    PredictionRunRequest,
    TargetVariable,
    TrainRequest,
    ValidationMethod,
)
from services.predict_engine import (
    compare_satellite_vs_sensor,
    generate_prediction_map,
    get_registered_model,
    list_experiments,
    list_registered_models,
    run_research_experiments,
    train_and_register_model,
)
from services.predict_features import build_kolkata_feature_dataframe

predict_router = APIRouter(prefix="/api/prediction", tags=["predict"])

_TRAINING_JOBS: dict[str, dict[str, Any]] = {}
_ACTIVE_TRAINING_LOCK: bool = False


def _run_training_job(job_id: str, req: TrainRequest) -> None:
    global _ACTIVE_TRAINING_LOCK
    try:
        _TRAINING_JOBS[job_id]["status"] = "running"
        entry = train_and_register_model(req)
        _TRAINING_JOBS[job_id]["status"] = "completed"
        _TRAINING_JOBS[job_id]["model_id"] = entry.model_id
        _TRAINING_JOBS[job_id]["completed_utc"] = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    except Exception as exc:
        _TRAINING_JOBS[job_id]["status"] = "failed"
        _TRAINING_JOBS[job_id]["error"] = str(exc)
    finally:
        _ACTIVE_TRAINING_LOCK = False


@predict_router.post("/train")
def start_training_job(req: TrainRequest, background_tasks: BackgroundTasks) -> dict[str, Any]:
    global _ACTIVE_TRAINING_LOCK
    if _ACTIVE_TRAINING_LOCK:
        raise HTTPException(status_code=409, detail="A training job is already in progress.")

    _ACTIVE_TRAINING_LOCK = True
    job_id = f"job-{uuid.uuid4().hex[:8]}"
    _TRAINING_JOBS[job_id] = {
        "job_id": job_id,
        "status": "queued",
        "request": req.model_dump(),
        "created_utc": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "model_id": None,
        "error": None,
    }
    background_tasks.add_task(_run_training_job, job_id, req)
    return _TRAINING_JOBS[job_id]


@predict_router.get("/status")
def list_training_status() -> list[dict[str, Any]]:
    return list(_TRAINING_JOBS.values())


@predict_router.get("/status/{job_id}")
def get_training_status(job_id: str) -> dict[str, Any]:
    job = _TRAINING_JOBS.get(job_id)
    if not job:
        raise HTTPException(status_code=404, detail=f"Job '{job_id}' not found")
    return job


@predict_router.post("/run", response_model=PredictionMapResponse)
def run_prediction(req: PredictionRunRequest) -> PredictionMapResponse:
    return generate_prediction_map(req)


@predict_router.get("/models", response_model=list[ModelRegistryEntry])
def get_models() -> list[ModelRegistryEntry]:
    return list_registered_models()


@predict_router.get("/models/{model_id}", response_model=ModelRegistryEntry)
def get_model_detail(model_id: str) -> ModelRegistryEntry:
    entry = get_registered_model(model_id)
    if not entry:
        raise HTTPException(status_code=404, detail=f"Model '{model_id}' not found")
    return entry


@predict_router.get("/metrics")
def get_latest_metrics(target_variable: TargetVariable = Query(default="lst_c")) -> dict[str, Any]:
    models = [m for m in list_registered_models() if m.target_variable == target_variable]
    if not models:
        entry = train_and_register_model(TrainRequest(target_variable=target_variable))
        models = [entry]
    return {
        "target_variable": target_variable,
        "latest_model": models[0],
        "all_models_count": len(models),
    }


@predict_router.get("/map", response_model=PredictionMapResponse)
def get_prediction_map(
    target_variable: TargetVariable = Query(default="lst_c"),
    model_id: str | None = Query(default=None),
) -> PredictionMapResponse:
    return generate_prediction_map(PredictionRunRequest(target_variable=target_variable, model_id=model_id))


@predict_router.get("/uncertainty")
def get_uncertainty_layer(target_variable: TargetVariable = Query(default="lst_c")) -> dict[str, Any]:
    pred_map = generate_prediction_map(PredictionRunRequest(target_variable=target_variable))
    return {
        "prediction_id": pred_map.prediction_id,
        "target_variable": pred_map.target_variable,
        "mean_uncertainty_spread": pred_map.mean_uncertainty_spread,
        "low_coverage_cell_count": pred_map.low_coverage_cell_count,
        "note": "Random Forest tree-spread diagnostic (not a calibrated confidence interval).",
        "cells": [
            {
                "row": c.row,
                "col": c.col,
                "lat": c.lat,
                "lon": c.lon,
                "uncertainty_spread": c.uncertainty_spread,
                "data_coverage_score": c.data_coverage_score,
                "support_status": c.support_status,
            }
            for c in pred_map.cells
        ],
    }


@predict_router.get("/compare", response_model=FusionComparisonResult)
def compare_fusion(
    target_variable: TargetVariable = Query(default="air_temp_c"),
    validation_method: ValidationMethod = Query(default="spatial_block"),
) -> FusionComparisonResult:
    return compare_satellite_vs_sensor(target=target_variable, validation_method=validation_method)


@predict_router.get("/data-quality")
def get_data_quality_summary() -> dict[str, Any]:
    _, meta = build_kolkata_feature_dataframe()
    return meta


@predict_router.post("/experiments/run", response_model=list[ExperimentRecord])
def execute_experiments() -> list[ExperimentRecord]:
    return run_research_experiments()


@predict_router.get("/experiments", response_model=list[ExperimentRecord])
def get_experiments() -> list[ExperimentRecord]:
    return list_experiments()
