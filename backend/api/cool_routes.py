from __future__ import annotations

from typing import Any, Optional

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from app.climate_simulation.cost_models import get_cost_assumptions, update_cost_assumptions
from app.climate_simulation.intervention_models import (
    INTERVENTION_CATALOG,
    CoolScenarioCreate,
    CoolScenarioRecord,
    CoolScenarioUpdate,
    GrowthHorizon,
)
from app.climate_simulation.reporting import compare_cool_scenarios
from app.climate_simulation.scenario_engine import (
    create_cool_scenario,
    delete_cool_scenario,
    get_cached_cool_result,
    get_cool_scenario,
    list_cool_scenarios,
    simulate_cool_scenario,
    update_cool_scenario,
)
from app.climate_simulation.validation import run_cool_validation_experiments

cool_router = APIRouter(prefix="/api/cool", tags=["cool"])


class SimulateRequest(BaseModel):
    growth_horizon: Optional[GrowthHorizon] = None


class CompareScenariosRequest(BaseModel):
    scenario_ids: list[str]


@cool_router.get("/interventions")
def get_interventions_catalog() -> list[dict[str, Any]]:
    return [item.model_dump() for item in INTERVENTION_CATALOG]


@cool_router.get("/cost-assumptions")
def read_cost_assumptions() -> dict[str, Any]:
    return get_cost_assumptions()


@cool_router.patch("/cost-assumptions")
def patch_cost_assumptions(updates: dict[str, dict[str, Any]]) -> dict[str, Any]:
    return update_cost_assumptions(updates)


@cool_router.post("/scenarios", response_model=CoolScenarioRecord)
def create_scenario(req: CoolScenarioCreate) -> CoolScenarioRecord:
    return create_cool_scenario(req)


@cool_router.get("/scenarios", response_model=list[CoolScenarioRecord])
def list_scenarios() -> list[CoolScenarioRecord]:
    return list_cool_scenarios()


@cool_router.get("/scenarios/{scenario_id}", response_model=CoolScenarioRecord)
def get_scenario(scenario_id: str) -> CoolScenarioRecord:
    rec = get_cool_scenario(scenario_id)
    if not rec:
        raise HTTPException(status_code=404, detail=f"Scenario '{scenario_id}' not found")
    return rec


@cool_router.patch("/scenarios/{scenario_id}", response_model=CoolScenarioRecord)
def patch_scenario(scenario_id: str, req: CoolScenarioUpdate) -> CoolScenarioRecord:
    rec = update_cool_scenario(scenario_id, req)
    if not rec:
        raise HTTPException(status_code=404, detail=f"Scenario '{scenario_id}' not found")
    return rec


@cool_router.delete("/scenarios/{scenario_id}")
def remove_scenario(scenario_id: str) -> dict[str, str]:
    ok = delete_cool_scenario(scenario_id)
    if not ok:
        raise HTTPException(status_code=404, detail=f"Scenario '{scenario_id}' not found")
    return {"status": "deleted", "scenario_id": scenario_id}


@cool_router.post("/scenarios/{scenario_id}/simulate")
def run_scenario_simulation(
    scenario_id: str,
    body: Optional[SimulateRequest] = None,
) -> dict[str, Any]:
    rec = get_cool_scenario(scenario_id)
    if not rec:
        raise HTTPException(status_code=404, detail=f"Scenario '{scenario_id}' not found")
    return simulate_cool_scenario(rec, horizon_override=body.growth_horizon if body else None)


@cool_router.get("/scenarios/{scenario_id}/results")
def read_scenario_results(scenario_id: str) -> dict[str, Any]:
    cached = get_cached_cool_result(scenario_id)
    if cached:
        return cached
    rec = get_cool_scenario(scenario_id)
    if not rec:
        raise HTTPException(status_code=404, detail=f"Scenario '{scenario_id}' not found")
    return simulate_cool_scenario(rec)


@cool_router.get("/scenarios/{scenario_id}/uncertainty")
def read_scenario_uncertainty(scenario_id: str) -> dict[str, Any]:
    res = read_scenario_results(scenario_id)
    return res["uncertainty"]


@cool_router.post("/scenarios/compare")
def compare_scenarios_endpoint(req: CompareScenariosRequest) -> dict[str, Any]:
    return compare_cool_scenarios(req.scenario_ids)


@cool_router.post("/experiments/run")
def run_experiments_endpoint() -> list[dict[str, Any]]:
    return run_cool_validation_experiments()
