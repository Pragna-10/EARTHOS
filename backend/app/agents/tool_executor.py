from __future__ import annotations

import uuid
from datetime import datetime, timezone
from typing import Any

from app.agents.safety_guard import MAX_RETRIES_PER_TOOL, is_tool_allowed
from app.agents.schemas import ToolExecutionRecord
from app.agents.tool_registry import TOOL_REGISTRY


def execute_registered_tool(
    tool_name: str,
    arguments: dict[str, Any],
) -> tuple[ToolExecutionRecord, dict[str, Any]]:
    """
    Validates tool allowlisting and executes with bounded retries.
    Never permits arbitrary shell, SQL, or filesystem access.
    """
    call_id = f"call-{uuid.uuid4().hex[:8]}"
    now = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")

    if not is_tool_allowed(tool_name) or tool_name not in TOOL_REGISTRY:
        rec = ToolExecutionRecord(
            call_id=call_id,
            tool_name=tool_name,
            arguments=arguments,
            status="rejected",
            data_source="safety_guard",
            timestamp_utc=now,
            warnings=[f"Tool '{tool_name}' is not in the allowlist."],
            summary="Rejected by Safety Guard",
        )
        return rec, {"error": rec.warnings[0]}

    fn = TOOL_REGISTRY[tool_name]["fn"]
    last_err = ""
    for attempt in range(MAX_RETRIES_PER_TOOL + 1):
        try:
            output = fn(arguments)
            src = str(output.get("data_source", "EARTHOS Engine"))
            rec = ToolExecutionRecord(
                call_id=call_id,
                tool_name=tool_name,
                arguments=arguments,
                status="success",
                data_source=src,
                timestamp_utc=datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
                warnings=[f"Retried {attempt}x"] if attempt > 0 else [],
                summary=f"Executed {tool_name} successfully",
            )
            return rec, output
        except Exception as exc:
            last_err = str(exc)

    rec = ToolExecutionRecord(
        call_id=call_id,
        tool_name=tool_name,
        arguments=arguments,
        status="failed",
        data_source="tool_executor",
        timestamp_utc=datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        warnings=[last_err],
        summary=f"Failed after {MAX_RETRIES_PER_TOOL + 1} attempts",
    )
    return rec, {"error": last_err}
