from __future__ import annotations

from typing import Any, Literal, Optional
from pydantic import BaseModel, Field


class LocalFeatureContribution(BaseModel):
    feature: str
    actual_value: float
    contribution: float
    direction: Literal["increases_heat", "decreases_heat", "neutral"]


class LocalExplanationResponse(BaseModel):
    explanation_id: str
    locality_id: str
    model_id: str
    target_variable: str
    method: str
    baseline_expectation: float
    model_prediction: float
    contributions: list[LocalFeatureContribution]
    note: str


class CounterfactualRequest(BaseModel):
    locality_id: str = "central-kolkata"
    target_variable: Literal["lst_c", "air_temp_c"] = "lst_c"
    delta_tree_cover_pct: float = Field(default=15.0, ge=0.0, le=50.0)
    delta_impervious_pct: float = Field(default=-10.0, ge=-50.0, le=0.0)


class SensitivityRequest(BaseModel):
    locality_id: str = "central-kolkata"
    target_variable: Literal["lst_c", "air_temp_c"] = "lst_c"
    feature: Literal["ndvi", "tree_cover_pct", "impervious_pct", "building_density"] = "tree_cover_pct"


class ExplainPredictionRequest(BaseModel):
    locality_id: str = "central-kolkata"
    target_variable: Literal["lst_c", "air_temp_c"] = "lst_c"
    model_id: Optional[str] = None
