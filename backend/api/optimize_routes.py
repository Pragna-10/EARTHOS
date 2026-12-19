from __future__ import annotations

import json
import uuid
from datetime import datetime, timezone
from typing import Any, Optional

from fastapi import APIRouter, BackgroundTasks, HTTPException, Query, Response

from app.climate_simulation.cost_models import update_cost_assumptions
from app.optimization.baseline_strategies import compute_baseline_strategies
from app.optimization.constraints import ACTIVE_CONSTRAINTS_CATALOG
from app.optimization.intervention_candidates import generate_optimization_candidates
from app.optimization.optimizer import solve_budget_optimization
from app.optimization.results import (
    approve_and_save_to_cool,
    get_optimization_result,
    result_to_geojson,
    run_optimization_experiments,
    store_optimization_result,
)
from app.optimization.schemas import OptimizationRequest, OptimizationResult
from app.optimization.sensitivity_analysis import run_cost_and_robustness_sensitivity

optimize_router = APIRouter(prefix="/api/optimize", tags=["optimize"])

_OPT_JOBS: dict[str, dict[str, Any]] = {}
_CANCELLED_OPT_JOBS: set[str] = set()


def _run_opt_job(job_id: str, req: OptimizationRequest) -> None:
    if job_id in _CANCELLED_OPT_JOBS:
        _OPT_JOBS[job_id]["status"] = "cancelled"
        return
    try:
        _OPT_JOBS[job_id]["status"] = "running"
        res = solve_budget_optimization(req)
        store_optimization_result(res)
        _OPT_JOBS[job_id]["status"] = "completed"
        _OPT_JOBS[job_id]["result_id"] = res.result_id
    except Exception as exc:
        _OPT_JOBS[job_id]["status"] = "failed"
        _OPT_JOBS[job_id]["error"] = str(exc)


@optimize_router.post("/run", response_model=OptimizationResult)
def run_optimization_sync(req: OptimizationRequest) -> OptimizationResult:
    res = solve_budget_optimization(req)
    return store_optimization_result(res)


@optimize_router.post("/jobs")
def start_optimization_job(req: OptimizationRequest, background_tasks: BackgroundTasks) -> dict[str, Any]:
    job_id = f"optjob-{uuid.uuid4().hex[:8]}"
    _OPT_JOBS[job_id] = {
        "job_id": job_id,
        "status": "queued",
        "result_id": None,
        "created_utc": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
    }
    background_tasks.add_task(_run_opt_job, job_id, req)
    return _OPT_JOBS[job_id]


@optimize_router.get("/jobs")
def list_opt_jobs() -> list[dict[str, Any]]:
    return list(_OPT_JOBS.values())


@optimize_router.get("/jobs/{job_id}")
def get_opt_job(job_id: str) -> dict[str, Any]:
    job = _OPT_JOBS.get(job_id)
    if not job:
        raise HTTPException(status_code=404, detail=f"Job '{job_id}' not found")
    return job


@optimize_router.post("/jobs/{job_id}/cancel")
def cancel_opt_job(job_id: str) -> dict[str, Any]:
    _CANCELLED_OPT_JOBS.add(job_id)
    if job_id in _OPT_JOBS:
        _OPT_JOBS[job_id]["status"] = "cancelled"
        return _OPT_JOBS[job_id]
    raise HTTPException(status_code=404, detail=f"Job '{job_id}' not found")


@optimize_router.get("/candidates")
def get_candidates(study_locality_id: Optional[str] = Query(default=None)) -> list[dict[str, Any]]:
    return [c.model_dump() for c in generate_optimization_candidates(study_locality_id)]


@optimize_router.get("/constraints")
def get_constraints() -> list[dict[str, str]]:
    return ACTIVE_CONSTRAINTS_CATALOG


@optimize_router.post("/compare-baselines")
def compare_baselines(req: OptimizationRequest) -> list[dict[str, Any]]:
    cands = generate_optimization_candidates(req.study_locality_id)
    return [b.model_dump() for b in compute_baseline_strategies(cands, req)]


@optimize_router.post("/sensitivity")
def run_sensitivity(req: OptimizationRequest) -> dict[str, Any]:
    return run_cost_and_robustness_sensitivity(req)


@optimize_router.get("/results/{result_id}", response_model=OptimizationResult)
def read_result(result_id: str) -> OptimizationResult:
    res = get_optimization_result(result_id)
    if not res:
        raise HTTPException(status_code=404, detail=f"Result '{result_id}' not found")
    return res


@optimize_router.get("/results/{result_id}/map")
def read_result_map(result_id: str) -> dict[str, Any]:
    res = get_optimization_result(result_id)
    if not res:
        raise HTTPException(status_code=404, detail=f"Result '{result_id}' not found")
    return result_to_geojson(res)


@optimize_router.post("/results/{result_id}/save")
def approve_and_save_result(result_id: str) -> dict[str, Any]:
    out = approve_and_save_to_cool(result_id)
    if not out:
        raise HTTPException(status_code=404, detail=f"Result '{result_id}' not found")
    return out


@optimize_router.post("/results/{result_id}/export")
def export_result(result_id: str) -> Response:
    res = get_optimization_result(result_id)
    if not res:
        raise HTTPException(status_code=404, detail=f"Result '{result_id}' not found")
    return Response(content=json.dumps(result_to_geojson(res), indent=2), media_type="application/geo+json")


@optimize_router.patch("/results/{result_id}/assumptions")
def patch_result_assumptions(result_id: str, cost_updates: dict[str, dict[str, Any]]) -> OptimizationResult:
    old = get_optimization_result(result_id)
    if not old:
        raise HTTPException(status_code=404, detail=f"Result '{result_id}' not found")
    update_cost_assumptions(cost_updates)
    new_req = OptimizationRequest(**old.request_params)
    new_res = solve_budget_optimization(new_req)
    return store_optimization_result(new_res)


@optimize_router.post("/experiments/run")
def run_experiments() -> list[dict[str, Any]]:
    return run_optimization_experiments()
