from __future__ import annotations

import sys
from pathlib import Path

from fastapi.testclient import TestClient

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.agents.agent_controller import create_task, run_autonomous_investigation  # noqa: E402
from app.agents.schemas import InvestigateRequest  # noqa: E402
from app.agents.tool_executor import execute_registered_tool  # noqa: E402
from main import app  # noqa: E402


def test_tool_allowlist_and_execution():
    rec_bad, _ = execute_registered_tool("arbitrary_shell_exec", {})
    assert rec_bad.status == "rejected"

    rec_ok, out = execute_registered_tool("inspect_sensor_network", {})
    assert rec_ok.status == "success"
    assert "total_devices" in out


def test_deterministic_investigation_and_approval_flow():
    req = InvestigateRequest(
        query="Investigate the hottest neighbourhoods in Kolkata under ₹50 lakh.",
        budget_inr=5_000_000,
    )
    task = create_task(req)
    completed = run_autonomous_investigation(task.task_id, req)

    assert completed.mode == "Rule-based investigation"
    assert completed.status == "completed"
    assert len(completed.tool_calls) >= 6
    assert len(completed.evidence) >= 3
    assert len(completed.recommendations) >= 1
    assert len(completed.pending_approvals) == 1
    assert completed.report_id is not None

    with TestClient(app) as client:
        # Export report in JSON, CSV, GeoJSON, HTML
        for fmt in ("json", "csv", "geojson", "html"):
            exp = client.post(f"/api/agent/reports/{completed.report_id}/export", json={"format": fmt})
            assert exp.status_code == 200

        # Approve pending scenario & verify cleanup
        apr_id = completed.pending_approvals[0].approval_id
        apr = client.post(f"/api/agent/approvals/{apr_id}/approve", json={"note": "Pytest approve"})
        assert apr.status_code == 200
        created_sid = apr.json()["created_scenario_id"]
        assert created_sid is not None
        client.delete(f"/api/cool/scenarios/{created_sid}")


def test_agent_api_endpoints_and_experiments():
    with TestClient(app) as client:
        tools = client.get("/api/agent/tools")
        assert tools.status_code == 200
        assert len(tools.json()) == 11

        unlisted = client.post("/api/agent/tools/nonexistent_tool/execute", json={})
        assert unlisted.status_code == 403

        mem = client.get("/api/agent/memory")
        assert mem.status_code == 200
        assert len(mem.json()) >= 1

        exps = client.post("/api/agent/experiments/run")
        assert exps.status_code == 200
        assert len(exps.json()) == 5
