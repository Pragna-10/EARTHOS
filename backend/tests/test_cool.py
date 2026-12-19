from __future__ import annotations

import sys
from pathlib import Path

from fastapi.testclient import TestClient

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.climate_simulation.intervention_models import (  # noqa: E402
    InterventionConfig,
    detect_intervention_conflicts,
)
from app.climate_simulation.surface_energy import compute_cool_roof_energy_reduction_kw  # noqa: E402
from app.climate_simulation.urban_morphology import canopy_overlap_adjusted_area_m2  # noqa: E402
from app.climate_simulation.vegetation_models import compute_effective_tree_canopy_m2  # noqa: E402
from main import app  # noqa: E402


def test_canopy_overlap_and_growth_horizon():
    # Newly planted year_1 trees must have much less shade than mature trees
    _, raw_y1 = compute_effective_tree_canopy_m2(500, 7.5, 80.0, "year_1", "generic_broadleaf")
    _, raw_mat = compute_effective_tree_canopy_m2(500, 7.5, 80.0, "mature", "generic_broadleaf")
    assert raw_y1 < raw_mat * 0.25

    # Overlap adjustment must never exceed eligible open area
    adj = canopy_overlap_adjusted_area_m2(50000, 44.0, 100000.0)
    assert 0.0 < adj <= 100000.0


def test_cool_roof_energy_and_conflict_detection():
    res = compute_cool_roof_energy_reduction_kw(10000.0, 0.20, 0.70, 650.0)
    # 650 * 0.50 * 10000 = 3,250,000 W = 3250.0 kW
    assert res["shortwave_energy_rejected_kw"] == 3250.0

    warnings = detect_intervention_conflicts(
        [
            InterventionConfig(id="1", type="cool_roofs", label="CR", roof_area_m2=80000),
            InterventionConfig(id="2", type="green_roofs", label="GR", roof_area_m2=50000),
        ],
        eligible_roof_m2=100000.0,
        eligible_open_m2=200000.0,
    )
    assert len(warnings) == 1


def test_cool_api_end_to_end_and_persistence():
    with TestClient(app) as client:
        # 1. Create scenario
        created = client.post(
            "/api/cool/scenarios",
            json={
                "name": "Pytest Adaptation Scenario",
                "locality_id": "central-kolkata",
                "growth_horizon": "year_5",
                "interventions": [
                    {"id": "t1", "type": "tree_planting", "label": "500 Trees", "tree_count": 500},
                    {"id": "r1", "type": "cool_roofs", "label": "25k Cool Roofs", "roof_area_m2": 25000},
                ],
            },
        )
        assert created.status_code == 200
        sid = created.json()["scenario_id"]

        # 2. Simulate counterfactual & verify difference map + Monte Carlo + costs
        sim = client.post(f"/api/cool/scenarios/{sid}/simulate")
        assert sim.status_code == 200
        data = sim.json()
        assert data["classification"] == "MODELLED_COUNTERFACTUAL_ESTIMATE"
        assert len(data["cells"]) == 256
        assert data["uncertainty"]["n_monte_carlo_samples"] == 120
        assert data["financial_indicators"]["currency"] == "INR"

        # 3. Compare scenarios
        cmp = client.post("/api/cool/scenarios/compare", json={"scenario_ids": [sid, "cool-tree-first"]})
        assert cmp.status_code == 200
        assert len(cmp.json()["scenarios"]) == 2

        # 4. Run C1-C5 experiments
        exp = client.post("/api/cool/experiments/run")
        assert exp.status_code == 200
        assert len(exp.json()) == 5

        # 5. Cleanup created scenario
        deleted = client.delete(f"/api/cool/scenarios/{sid}")
        assert deleted.status_code == 200
