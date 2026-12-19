from __future__ import annotations

from typing import Any

from fastapi import APIRouter, HTTPException

from app.explainability.schemas import (
    CounterfactualRequest,
    ExplainPredictionRequest,
    SensitivityRequest,
)
from app.explainability.shap_engine import (
    explain_global_model,
    explain_local_prediction,
    get_explanation_history,
)
from app.explainability.uncertainty_decomposition import (
    decompose_uncertainty,
    explain_optimization_decision,
    generate_feasible_counterfactual,
    run_feature_sensitivity_curve,
)

explain_router = APIRouter(prefix="/api/explain", tags=["explain"])


@explain_router.post("/prediction")
def explain_prediction(req: ExplainPredictionRequest) -> dict[str, Any]:
    return explain_local_prediction(req.locality_id, req.target_variable, req.model_id).model_dump()


@explain_router.get("/models/{model_id}/global")
def explain_model_global(model_id: str) -> dict[str, Any]:
    try:
        return explain_global_model(model_id)
    except KeyError:
        raise HTTPException(status_code=404, detail=f"Model '{model_id}' not found")


@explain_router.get("/location/{location_id}")
def explain_location(location_id: str, target_variable: str = "lst_c") -> dict[str, Any]:
    return explain_local_prediction(location_id, target_variable).model_dump()


@explain_router.post("/counterfactual")
def run_counterfactual(req: CounterfactualRequest) -> dict[str, Any]:
    return generate_feasible_counterfactual(req)


@explain_router.post("/sensitivity")
def run_sensitivity(req: SensitivityRequest) -> dict[str, Any]:
    return run_feature_sensitivity_curve(req)


@explain_router.get("/uncertainty/{result_id}")
def get_uncertainty(result_id: str) -> dict[str, Any]:
    return decompose_uncertainty(result_id)


@explain_router.get("/optimization/{result_id}")
def get_opt_explanation(result_id: str) -> dict[str, Any]:
    try:
        return explain_optimization_decision(result_id)
    except KeyError:
        raise HTTPException(status_code=404, detail=f"Optimization result '{result_id}' not found")


@explain_router.get("/history")
def read_history() -> list[dict[str, Any]]:
    return get_explanation_history()
