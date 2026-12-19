from __future__ import annotations

import sys
from pathlib import Path

from fastapi.testclient import TestClient

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.agents.tool_executor import execute_registered_tool  # noqa: E402
from main import app  # noqa: E402


def test_explain_module_endpoints():
    with TestClient(app) as client:
        r_loc = client.get("/api/explain/location/central-kolkata?target_variable=lst_c")
        assert r_loc.status_code == 200
        data = r_loc.json()
        assert len(data["contributions"]) > 0
        model_id = data["model_id"]

        r_glob = client.get(f"/api/explain/models/{model_id}/global")
        assert r_glob.status_code == 200
        assert len(r_glob.json()["permutation_importances"]) > 0

        r_cf = client.post(
            "/api/explain/counterfactual",
            json={"locality_id": "central-kolkata", "delta_tree_cover_pct": 20.0},
        )
        assert r_cf.status_code == 200
        assert r_cf.json()["classification"] == "MODEL_BASED_HYPOTHETICAL_COUNTERFACTUAL"

        r_sens = client.post(
            "/api/explain/sensitivity",
            json={"locality_id": "central-kolkata", "feature": "tree_cover_pct"},
        )
        assert r_sens.status_code == 200
        assert len(r_sens.json()["curve"]) == 8


def test_living_city_endpoints():
    with TestClient(app) as client:
        r_state = client.get("/api/digital-twin/state")
        assert r_state.status_code == 200
        assert r_state.json()["city"] == "Kolkata, India"

        r_snap = client.post("/api/digital-twin/snapshot", json={"date": "2026-12-19"})
        assert r_snap.status_code == 200
        sid = r_snap.json()["snapshot_id"]

        r_get = client.get(f"/api/digital-twin/snapshot/{sid}")
        assert r_get.status_code == 200


def test_research_lab_benchmark_ablation_and_reproduce():
    with TestClient(app) as client:
        r_bench = client.post("/api/research/benchmark", json={"target_variable": "lst_c"})
        assert r_bench.status_code == 200
        assert len(r_bench.json()) == 4

        r_abl = client.post("/api/research/ablation", json={"target_variable": "lst_c"})
        assert r_abl.status_code == 200
        assert len(r_abl.json()) == 4

        r_exp = client.post(
            "/api/research/experiments",
            json={"title": "Pytest Repro", "target_variable": "lst_c", "model_type": "random_forest"},
        )
        assert r_exp.status_code == 200
        eid = r_exp.json()["experiment_id"]

        r_rep = client.post(f"/api/research/experiments/{eid}/reproduce")
        assert r_rep.status_code == 200
        assert r_rep.json()["exact_reproduction"] is True


def test_equity_endpoints_and_ai_tool():
    with TestClient(app) as client:
        r_exp = client.get("/api/equity/exposure")
        assert r_exp.status_code == 200
        assert all(
            l["population_data_status"] == "DEMOGRAPHIC_WARD_CENSUS_NOT_INGESTED"
            for l in r_exp.json()["localities"]
        )

        r_ineq = client.get("/api/equity/inequality")
        assert r_ineq.status_code == 200
        assert "tree_cover_gini" in r_ineq.json()

        r_inv = client.post("/api/equity/investment-analysis", json={"budget_inr": 500000})
        assert r_inv.status_code == 200
        assert "equity_aware" in r_inv.json()

    rec, out = execute_registered_tool("inspect_equity_disparity", {})
    assert rec.status == "success"
    assert "tree_cover_gini" in out
