from __future__ import annotations

from typing import Any, Literal, Optional
from pydantic import BaseModel, Field

OptimizationObjective = Literal[
    "thermal_adaptation",
    "environmental_cobenefits",
    "balanced",
    "minimum_cost",
    "equity_aware",
]


class OptimizationRequest(BaseModel):
    budget_inr: float = Field(default=500000.0, ge=0.0, le=500_000_000.0)
    annual_maintenance_budget_inr: Optional[float] = Field(default=None, ge=0.0)
    objective: OptimizationObjective = "balanced"
    study_locality_id: Optional[str] = None
    implementation_horizon: Literal["immediate", "year_1", "year_3", "year_5", "year_10"] = "year_5"
    min_localities_covered: int = Field(default=2, ge=1, le=9)
    max_interventions: int = Field(default=12, ge=1, le=60)
    require_intervention_diversity: bool = True
    target_shade_m2: float = Field(default=1500.0, ge=0.0)
    locked_candidate_ids: list[str] = Field(default_factory=list)
    excluded_candidate_ids: list[str] = Field(default_factory=list)
    # Multi-objective weights (used in 'balanced' mode)
    weight_thermal: float = Field(default=0.45, ge=0.0, le=1.0)
    weight_cobenefit: float = Field(default=0.35, ge=0.0, le=1.0)
    weight_equity: float = Field(default=0.20, ge=0.0, le=1.0)


class CandidateIntervention(BaseModel):
    candidate_id: str
    locality_id: str
    locality_name: str
    latitude: float
    longitude: float
    intervention_type: str
    unit_name: str
    min_step: float
    max_quantity: float
    eligible_area_m2: float
    unit_cost_inr: float
    annual_maintenance_inr: float
    lifetime_years: float
    # Normalized / physical impact per unit
    thermal_benefit_per_unit: float
    shade_m2_per_unit: float
    stormwater_l_per_unit: float
    equity_multiplier: float
    baseline_lst_c: float
    data_confidence: float
    feasibility_note: str


class SelectedAllocationItem(BaseModel):
    candidate_id: str
    locality_id: str
    locality_name: str
    latitude: float
    longitude: float
    intervention_type: str
    quantity: float
    unit_name: str
    initial_cost_inr: float
    annual_maintenance_inr: float
    lifecycle_cost_inr: float
    shade_m2: float
    stormwater_l: float
    thermal_score: float
    reason: str


class StrategySummary(BaseModel):
    strategy_name: str
    total_initial_cost_inr: float
    annual_maintenance_inr: float
    lifecycle_cost_inr: float
    localities_covered: int
    interventions_selected: int
    total_shade_m2: float
    total_stormwater_l: float
    total_thermal_score: float
    constraint_violations: list[str] = Field(default_factory=list)


class OptimizationResult(BaseModel):
    result_id: str
    solver_name: str
    solver_status: Literal["OPTIMAL", "FEASIBLE", "INFEASIBLE", "INVALID_INPUT"]
    objective: OptimizationObjective
    budget_inr: float
    allocated_budget_inr: float
    unallocated_budget_inr: float
    annual_maintenance_inr: float
    lifecycle_cost_inr: float
    selected_allocations: list[SelectedAllocationItem]
    rejected_count: int
    summary: StrategySummary
    baselines: list[StrategySummary]
    binding_constraints: list[str]
    infeasibility_reason: Optional[str] = None
    explanation: list[str]
    approval_status: Literal["pending_approval", "approved"] = "pending_approval"
    created_utc: str
    request_params: dict[str, Any]
