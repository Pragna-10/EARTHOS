from __future__ import annotations

from typing import Any, Literal, Optional
from pydantic import BaseModel, Field


class DecisionWeights(BaseModel):
    heat_exposure: float = Field(default=0.35, ge=0.0, le=1.0)
    vegetation_deficit: float = Field(default=0.25, ge=0.0, le=1.0)
    urban_morphology: float = Field(default=0.15, ge=0.0, le=1.0)
    data_confidence: float = Field(default=0.15, ge=0.0, le=1.0)
    cost_efficiency: float = Field(default=0.10, ge=0.0, le=1.0)


class InvestigateRequest(BaseModel):
    query: str = Field(..., min_length=4, max_length=1000)
    study_region: str = "kolkata"
    target_variable: Literal["lst_c", "air_temp_c"] = "lst_c"
    budget_inr: Optional[float] = Field(default=None, ge=0.0)
    weights: DecisionWeights = Field(default_factory=DecisionWeights)


class ToolExecutionRecord(BaseModel):
    call_id: str
    tool_name: str
    arguments: dict[str, Any]
    status: Literal["success", "failed", "rejected"]
    data_source: str
    timestamp_utc: str
    warnings: list[str] = Field(default_factory=list)
    summary: str = ""


class EvidenceClaim(BaseModel):
    claim_id: str
    claim: str
    supporting_data: str
    data_source: str
    acquisition_date: str
    calculation_or_model: str
    uncertainty_or_confidence: str
    limitations: str


class RecommendationItem(BaseModel):
    rank: int
    locality_id: str
    locality_name: str
    composite_score: float
    component_scores: dict[str, float]
    recommended_intervention: str
    estimated_cost_inr: float
    expected_lst_delta_c: float
    uncertainty_p10_p90: str
    evidence_quality: str
    reason: str
    cool_scenario_payload: dict[str, Any]


class ApprovalRequest(BaseModel):
    approval_id: str
    task_id: str
    action_type: Literal[
        "save_cool_scenario",
        "change_model_version",
        "modify_sensor_calibration",
        "export_external_report",
    ]
    description: str
    payload: dict[str, Any]
    status: Literal["pending", "approved", "rejected"] = "pending"
    created_utc: str
    resolved_utc: Optional[str] = None
    resolution_note: Optional[str] = None


class AgentTaskRecord(BaseModel):
    task_id: str
    query: str
    mode: Literal["Rule-based investigation", "Ollama LLM-assisted", "OpenAI-compatible LLM-assisted"]
    status: Literal["queued", "running", "completed", "cancelled", "failed"]
    current_stage: str
    stages_completed: list[str] = Field(default_factory=list)
    plan_steps: list[str] = Field(default_factory=list)
    tool_calls: list[ToolExecutionRecord] = Field(default_factory=list)
    evidence: list[EvidenceClaim] = Field(default_factory=list)
    recommendations: list[RecommendationItem] = Field(default_factory=list)
    research_gaps: list[str] = Field(default_factory=list)
    pending_approvals: list[ApprovalRequest] = Field(default_factory=list)
    report_id: Optional[str] = None
    created_utc: str
    completed_utc: Optional[str] = None
    error: Optional[str] = None


class ProjectMemoryItem(BaseModel):
    memory_id: str
    category: Literal["region", "assumption", "model_version", "report", "question"]
    key: str
    value: str
    source_type: Literal["stored_assumption", "agent_investigation", "user_confirmed"]
    updated_utc: str
