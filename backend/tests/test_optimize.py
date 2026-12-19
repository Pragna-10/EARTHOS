from __future__ import annotations

import sys
from pathlib import Path

from fastapi.testclient import TestClient

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.agents.tool_executor import execute_registered_tool  # noqa: E402
from app.optimization.intervention_candidates import generate_optimization_candidates  # noqa: E402
from app.optimization.optimizer import solve_budget_optimization  # noqa: E402
from app.optimization.schemas import OptimizationRequest  # noqa: E402
from main import app  # noqa: E402


def test_candidates_and_feasible_optimization():
    cands = generate_optimization_candidates()
    assert len(cands) >= 20

    res = solve_budget_optimization(
        OptimizationRequest(budget_inr=500000.0, objective="balanced", min_localities_covered=2)
    )
    assert res.solver_status in ("OPTIMAL", "FEASIBLE")
    assert res.allocated_budget_inr <= 500000.0
    assert res.summary.localities_covered >= 2
    assert len(res.baselines) == 3


def test_infeasible_budget_detection():
    # Budget ₹1,000 cannot cover 3 localities with min_step >= 10 trees (₹25,000+)
    res = solve_budget_optimization(
        OptimizationRequest(budget_inr=1000.0, min_localities_covered=3)
    )
    assert res.solver_status == "INFEASIBLE"
    assert res.infeasibility_reason is not None


def test_minimum_cost_and_optimize_api_and_ai_tool():
    with TestClient(app) as client:
        r_run = client.post(
            "/api/optimize/run",
            json={"budget_inr": 1000000.0, "objective": "minimum_cost", "target_shade_m2": 1000.0},
        )
        assert r_run.status_code == 200
        rid = r_run.json()["result_id"]

        r_map = client.get(f"/api/optimize/results/{rid}/map")
        assert r_map.status_code == 200
        assert r_map.json()["type"] == "FeatureCollection"

        r_sens = client.post("/api/optimize/sensitivity", json={"budget_inr": 500000.0})
        assert r_sens.status_code == 200
        assert len(r_sens.json()["budget_sweep"]) == 4

        r_exp = client.post("/api/optimize/experiments/run")
        assert r_exp.status_code == 200
        assert len(r_exp.json()) == 7

    # Verify Autonomy AI tool integration
    rec, out = execute_registered_tool("optimize_climate_budget", {"budget_inr": 500000.0})
    assert rec.status == "success"
    assert out["solver_status"] in ("OPTIMAL", "FEASIBLE")
