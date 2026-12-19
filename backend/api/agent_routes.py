from __future__ import annotations

from typing import Any, Optional

from fastapi import APIRouter, BackgroundTasks, HTTPException, Response
from pydantic import BaseModel

from app.agents.agent_controller import (
    cancel_task,
    create_task,
    export_report_format,
    get_report,
    get_task,
    list_tasks,
    run_autonomy_experiments,
    run_autonomous_investigation,
)
from app.agents.memory_manager import (
    delete_project_memory,
    list_project_memory,
    patch_project_memory,
)
from app.agents.safety_guard import list_approvals, resolve_approval
from app.agents.schemas import AgentTaskRecord, InvestigateRequest
from app.agents.tool_executor import execute_registered_tool
from app.agents.tool_registry import list_registered_tools
from app.climate_simulation.intervention_models import CoolScenarioCreate, InterventionConfig
from app.climate_simulation.scenario_engine import create_cool_scenario

agent_router = APIRouter(prefix="/api/agent", tags=["autonomy"])


class ApprovalDecisionBody(BaseModel):
    note: str = ""


class MemoryPatchBody(BaseModel):
    value: str


class ExportReportBody(BaseModel):
    format: str = "html"


@agent_router.post("/investigate", response_model=AgentTaskRecord)
def start_investigation(
    req: InvestigateRequest,
    background_tasks: BackgroundTasks,
) -> AgentTaskRecord:
    task = create_task(req)
    background_tasks.add_task(run_autonomous_investigation, task.task_id, req)
    return task


@agent_router.get("/tasks", response_model=list[AgentTaskRecord])
def get_all_tasks() -> list[AgentTaskRecord]:
    return list_tasks()


@agent_router.get("/tasks/{task_id}", response_model=AgentTaskRecord)
def get_task_detail(task_id: str) -> AgentTaskRecord:
    task = get_task(task_id)
    if not task:
        raise HTTPException(status_code=404, detail=f"Task '{task_id}' not found")
    return task


@agent_router.post("/tasks/{task_id}/cancel", response_model=AgentTaskRecord)
def cancel_agent_task(task_id: str) -> AgentTaskRecord:
    task = cancel_task(task_id)
    if not task:
        raise HTTPException(status_code=404, detail=f"Task '{task_id}' not found")
    return task


@agent_router.get("/tasks/{task_id}/events")
def get_task_events(task_id: str) -> dict[str, Any]:
    task = get_task(task_id)
    if not task:
        raise HTTPException(status_code=404, detail=f"Task '{task_id}' not found")
    return {
        "task_id": task_id,
        "status": task.status,
        "current_stage": task.current_stage,
        "stages_completed": task.stages_completed,
        "tool_calls": [t.model_dump() for t in task.tool_calls],
    }


@agent_router.get("/tools")
def get_tools() -> list[dict[str, str]]:
    return list_registered_tools()


@agent_router.post("/tools/{tool_name}/execute")
def execute_tool(tool_name: str, arguments: dict[str, Any]) -> dict[str, Any]:
    rec, output = execute_registered_tool(tool_name, arguments)
    if rec.status == "rejected":
        raise HTTPException(status_code=403, detail=rec.warnings[0])
    return {"execution": rec.model_dump(), "output": output}


@agent_router.get("/recommendations/{task_id}")
def get_task_recommendations(task_id: str) -> dict[str, Any]:
    task = get_task(task_id)
    if not task:
        raise HTTPException(status_code=404, detail=f"Task '{task_id}' not found")
    return {
        "task_id": task_id,
        "recommendations": [r.model_dump() for r in task.recommendations],
        "evidence": [e.model_dump() for e in task.evidence],
        "research_gaps": task.research_gaps,
    }


@agent_router.get("/approvals")
def get_pending_approvals(task_id: Optional[str] = None) -> list[dict[str, Any]]:
    return [a.model_dump() for a in list_approvals(task_id)]


@agent_router.post("/approvals/{approval_id}/approve")
def approve_action(approval_id: str, body: Optional[ApprovalDecisionBody] = None) -> dict[str, Any]:
    resolved = resolve_approval(approval_id, True, body.note if body else "")
    if not resolved:
        raise HTTPException(status_code=404, detail=f"Approval '{approval_id}' not found")

    created_scenario_id = None
    if resolved.action_type == "save_cool_scenario" and resolved.status == "approved":
        p = resolved.payload
        rec = create_cool_scenario(
            CoolScenarioCreate(
                name=p.get("name", "Agent Approved Scenario"),
                locality_id=p.get("locality_id"),
                growth_horizon=p.get("growth_horizon", "year_5"),
                interventions=[InterventionConfig(**i) for i in p.get("interventions", [])],
            )
        )
        created_scenario_id = rec.scenario_id

    return {
        "approval": resolved.model_dump(),
        "created_scenario_id": created_scenario_id,
    }


@agent_router.post("/approvals/{approval_id}/reject")
def reject_action(approval_id: str, body: Optional[ApprovalDecisionBody] = None) -> dict[str, Any]:
    resolved = resolve_approval(approval_id, False, body.note if body else "")
    if not resolved:
        raise HTTPException(status_code=404, detail=f"Approval '{approval_id}' not found")
    return {"approval": resolved.model_dump()}


@agent_router.get("/memory")
def get_memory() -> list[dict[str, Any]]:
    return [m.model_dump() for m in list_project_memory()]


@agent_router.patch("/memory/{memory_id}")
def update_memory(memory_id: str, body: MemoryPatchBody) -> dict[str, Any]:
    updated = patch_project_memory(memory_id, body.value)
    if not updated:
        raise HTTPException(status_code=404, detail=f"Memory '{memory_id}' not found")
    return updated.model_dump()


@agent_router.delete("/memory/{memory_id}")
def remove_memory(memory_id: str) -> dict[str, str]:
    ok = delete_project_memory(memory_id)
    if not ok:
        raise HTTPException(status_code=404, detail=f"Memory '{memory_id}' not found")
    return {"status": "deleted", "memory_id": memory_id}


@agent_router.get("/reports/{report_id}")
def read_report(report_id: str) -> dict[str, Any]:
    rep = get_report(report_id)
    if not rep:
        raise HTTPException(status_code=404, detail=f"Report '{report_id}' not found")
    return rep


@agent_router.post("/reports/{report_id}/export")
def export_report(report_id: str, body: ExportReportBody) -> Response:
    try:
        content, media_type = export_report_format(report_id, body.format)
    except KeyError:
        raise HTTPException(status_code=404, detail=f"Report '{report_id}' not found")
    return Response(content=content, media_type=media_type)


@agent_router.post("/experiments/run")
def run_experiments() -> list[dict[str, Any]]:
    return run_autonomy_experiments()
