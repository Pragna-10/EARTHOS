from __future__ import annotations

import json
from pathlib import Path
from typing import Any

from app.climate_simulation.intervention_models import InterventionConfig

COST_FILE = Path(__file__).resolve().parent.parent.parent / "models_registry" / "cool_cost_assumptions.json"

# Illustrative Indian Rupee (INR) parameters — editable by the user
DEFAULT_COST_ASSUMPTIONS: dict[str, dict[str, float | str]] = {
    "tree_planting": {
        "unit": "per_tree",
        "install_cost_inr": 2500.0,
        "annual_maintenance_inr": 450.0,
        "lifetime_years": 25.0,
        "note": "Illustrative urban sapling + tree guard + 3-yr watering estimate",
    },
    "cool_roofs": {
        "unit": "per_m2",
        "install_cost_inr": 240.0,
        "annual_maintenance_inr": 18.0,
        "lifetime_years": 10.0,
        "note": "Illustrative high-SRI elastomeric roof coating",
    },
    "green_roofs": {
        "unit": "per_m2",
        "install_cost_inr": 2800.0,
        "annual_maintenance_inr": 220.0,
        "lifetime_years": 20.0,
        "note": "Illustrative extensive green roof substrate + drainage + irrigation",
    },
    "shaded_corridors": {
        "unit": "per_m2",
        "install_cost_inr": 1400.0,
        "annual_maintenance_inr": 95.0,
        "lifetime_years": 15.0,
        "note": "Illustrative tensile shade + street tree pit integration",
    },
    "green_corridors": {
        "unit": "per_m2",
        "install_cost_inr": 950.0,
        "annual_maintenance_inr": 80.0,
        "lifetime_years": 20.0,
        "note": "Illustrative vegetated median + bioswale corridor",
    },
    "permeable_surfaces": {
        "unit": "per_m2",
        "install_cost_inr": 1150.0,
        "annual_maintenance_inr": 45.0,
        "lifetime_years": 15.0,
        "note": "Illustrative permeable interlocking paver retrofit",
    },
}


def get_cost_assumptions() -> dict[str, dict[str, float | str]]:
    if not COST_FILE.exists():
        return {k: dict(v) for k, v in DEFAULT_COST_ASSUMPTIONS.items()}
    with COST_FILE.open("r", encoding="utf-8") as f:
        return json.load(f)


def update_cost_assumptions(updates: dict[str, dict[str, Any]]) -> dict[str, dict[str, float | str]]:
    current = get_cost_assumptions()
    for key, vals in updates.items():
        if key in current and isinstance(vals, dict):
            for field in ("install_cost_inr", "annual_maintenance_inr", "lifetime_years"):
                if field in vals and isinstance(vals[field], (int, float)):
                    current[key][field] = float(vals[field])
    COST_FILE.parent.mkdir(parents=True, exist_ok=True)
    with COST_FILE.open("w", encoding="utf-8") as f:
        json.dump(current, f, indent=2)
    return current


def compute_scenario_costs(
    interventions: list[InterventionConfig],
    clamped_roof_ratio: float = 1.0,
) -> dict[str, Any]:
    assumptions = get_cost_assumptions()
    initial_inr = 0.0
    annual_maint_inr = 0.0
    lifecycle_inr = 0.0
    total_treated_m2 = 0.0
    total_trees = 0

    for item in interventions:
        cfg = assumptions.get(item.type, {})
        inst = float(cfg.get("install_cost_inr", 0.0))
        maint = float(cfg.get("annual_maintenance_inr", 0.0))
        life = float(cfg.get("lifetime_years", 15.0))

        if item.type == "tree_planting":
            qty = float(item.tree_count)
            total_trees += item.tree_count
        elif item.type in ("cool_roofs", "green_roofs"):
            qty = float(item.roof_area_m2) * clamped_roof_ratio
            total_treated_m2 += qty
        elif item.type in ("shaded_corridors", "green_corridors"):
            qty = float(item.corridor_length_km * 1000.0 * item.corridor_width_m)
            total_treated_m2 += qty
        else:
            qty = float(item.surface_area_m2)
            total_treated_m2 += qty

        cap = qty * inst
        ann = qty * maint
        initial_inr += cap
        annual_maint_inr += ann
        lifecycle_inr += cap + ann * life

    return {
        "currency": "INR",
        "initial_investment_inr": round(initial_inr, 0),
        "annual_maintenance_inr": round(annual_maint_inr, 0),
        "lifecycle_cost_inr": round(lifecycle_inr, 0),
        "cost_per_treated_m2_inr": round(initial_inr / total_treated_m2, 1) if total_treated_m2 > 0 else None,
        "cost_per_tree_inr": float(assumptions["tree_planting"]["install_cost_inr"]) if total_trees > 0 else None,
        "cost_note": "Illustrative INR parameters (editable via /api/cool/cost-assumptions); not a procurement quote.",
    }
