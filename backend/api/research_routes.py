from __future__ import annotations

from typing import Any

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from app.research.research_service import (
    R1_TO_R10_TEMPLATES,
    create_and_run_experiment,
    create_project,
    get_dataset_lineage,
    get_project,
    list_datasets,
    list_projects,
    list_research_experiments,
    register_dataset,
    reproduce_experiment,
    run_ablation_suite,
    run_benchmark_suite,
)
from models.predict import TargetVariable, ValidationMethod

research_router = APIRouter(prefix="/api/research", tags=["research-lab"])


class BenchmarkBody(BaseModel):
    target_variable: TargetVariable = "lst_c"
    validation_method: ValidationMethod = "spatial_block"


@research_router.get("/templates")
def get_templates() -> list[dict[str, Any]]:
    return R1_TO_R10_TEMPLATES


@research_router.post("/projects")
def post_project(payload: dict[str, Any]) -> dict[str, Any]:
    return create_project(payload)


@research_router.get("/projects")
def get_projects() -> list[dict[str, Any]]:
    return list_projects()


@research_router.get("/projects/{project_id}")
def get_project_detail(project_id: str) -> dict[str, Any]:
    proj = get_project(project_id)
    if not proj:
        raise HTTPException(status_code=404, detail=f"Project '{project_id}' not found")
    return proj


@research_router.post("/datasets/register")
def post_dataset(payload: dict[str, Any]) -> dict[str, Any]:
    return register_dataset(payload)


@research_router.get("/datasets")
def get_datasets() -> list[dict[str, Any]]:
    return list_datasets()


@research_router.get("/datasets/{dataset_id}/lineage")
def read_lineage(dataset_id: str) -> list[dict[str, Any]]:
    return get_dataset_lineage(dataset_id)


@research_router.post("/experiments")
def post_experiment(payload: dict[str, Any]) -> dict[str, Any]:
    return create_and_run_experiment(payload)


@research_router.get("/experiments")
def get_experiments() -> list[dict[str, Any]]:
    return list_research_experiments()


@research_router.post("/experiments/{experiment_id}/run")
def run_exp(experiment_id: str) -> dict[str, Any]:
    res = reproduce_experiment(experiment_id)
    if not res:
        raise HTTPException(status_code=404, detail=f"Experiment '{experiment_id}' not found")
    return res


@research_router.post("/experiments/{experiment_id}/reproduce")
def reproduce_exp(experiment_id: str) -> dict[str, Any]:
    res = reproduce_experiment(experiment_id)
    if not res:
        raise HTTPException(status_code=404, detail=f"Experiment '{experiment_id}' not found")
    return res


@research_router.post("/benchmark")
def post_benchmark(body: BenchmarkBody) -> list[dict[str, Any]]:
    return run_benchmark_suite(body.target_variable, body.validation_method)


@research_router.post("/ablation")
def post_ablation(body: BenchmarkBody) -> list[dict[str, Any]]:
    return run_ablation_suite(body.target_variable, body.validation_method)
