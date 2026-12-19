from __future__ import annotations

import json
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Optional

from app.agents.schemas import ApprovalRequest

APPROVALS_FILE = Path(__file__).resolve().parent.parent.parent / "models_registry" / "agent_approvals.json"

MAX_EXECUTION_STEPS = 12
MAX_TOOL_CALLS = 16
MAX_RETRIES_PER_TOOL = 2

ALLOWED_READONLY_TOOLS = {
    "investigate_heat_hotspots",
    "analyse_neighbourhood",
    "inspect_sensor_network",
    "predict_neighbourhood_heat",
    "simulate_climate_intervention",
    "estimate_intervention_cost",
    "rank_climate_hotspots",
    "compare_adaptation_scenarios",
    "identify_research_gaps",
    "retrieve_climate_evidence",
    "optimize_climate_budget",
    "inspect_equity_disparity",
}

CONSEQUENTIAL_ACTIONS = {
    "save_cool_scenario",
    "change_model_version",
    "modify_sensor_calibration",
    "export_external_report",
}


def is_tool_allowed(tool_name: str) -> bool:
    return tool_name in ALLOWED_READONLY_TOOLS


def sanitize_untrusted_text(text: str) -> str:
    """Strips control chars and limits length to defend against prompt/evidence injection."""
    cleaned = "".join(ch for ch in text if ch.isprintable() or ch in "\n\t")
    return cleaned[:1000].strip()


def _load_approvals() -> list[ApprovalRequest]:
    if not APPROVALS_FILE.exists():
        return []
    with APPROVALS_FILE.open("r", encoding="utf-8") as f:
        return [ApprovalRequest(**item) for item in json.load(f)]


def _save_approvals(items: list[ApprovalRequest]) -> None:
    APPROVALS_FILE.parent.mkdir(parents=True, exist_ok=True)
    with APPROVALS_FILE.open("w", encoding="utf-8") as f:
        json.dump([i.model_dump() for i in items], f, indent=2)


def create_approval_request(
    task_id: str,
    action_type: str,
    description: str,
    payload: dict[str, Any],
) -> ApprovalRequest:
    if action_type not in CONSEQUENTIAL_ACTIONS:
        raise ValueError(f"Unsupported approval action_type: {action_type}")
    req = ApprovalRequest(
        approval_id=f"apr-{uuid.uuid4().hex[:8]}",
        task_id=task_id,
        action_type=action_type,  # type: ignore[arg-type]
        description=description,
        payload=payload,
        status="pending",
        created_utc=datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
    )
    items = _load_approvals()
    items.insert(0, req)
    _save_approvals(items[:50])
    return req


def list_approvals(task_id: Optional[str] = None) -> list[ApprovalRequest]:
    items = _load_approvals()
    if task_id:
        return [i for i in items if i.task_id == task_id]
    return items


def resolve_approval(
    approval_id: str,
    approved: bool,
    note: str = "",
) -> Optional[ApprovalRequest]:
    items = _load_approvals()
    for idx, item in enumerate(items):
        if item.approval_id == approval_id:
            if item.status != "pending":
                return item
            updated = item.model_copy(
                update={
                    "status": "approved" if approved else "rejected",
                    "resolved_utc": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
                    "resolution_note": note or ("Approved by operator" if approved else "Rejected by operator"),
                }
            )
            items[idx] = updated
            _save_approvals(items)
            return updated
    return None
