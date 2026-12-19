from __future__ import annotations

import json
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Optional

import joblib
import numpy as np

from app.climate_simulation.cost_models import compute_scenario_costs
from app.climate_simulation.intervention_models import (
    CoolScenarioCreate,
    CoolScenarioRecord,
    CoolScenarioUpdate,
    GrowthHorizon,
    InterventionConfig,
    detect_intervention_conflicts,
)
from app.climate_simulation.surface_energy import (
    compute_cool_roof_energy_reduction_kw,
    compute_green_roof_indicators,
    compute_permeable_surface_indicators,
)
from app.climate_simulation.uncertainty import run_monte_carlo_uncertainty
from app.climate_simulation.urban_morphology import (
    canopy_overlap_adjusted_area_m2,
    compute_study_area_baseline,
)
from app.climate_simulation.vegetation_models import (
    compute_effective_tree_canopy_m2,
    compute_green_connectivity_gain,
)
from models.predict import TrainRequest
from services.predict_engine import list_registered_models, train_and_register_model
from services.predict_features import build_kolkata_feature_dataframe

SCENARIOS_FILE = Path(__file__).resolve().parent.parent.parent / "models_registry" / "cool_scenarios.json"
_RESULTS_CACHE: dict[str, dict[str, Any]] = {}


def _load_scenarios() -> list[CoolScenarioRecord]:
    if not SCENARIOS_FILE.exists():
        return []
    with SCENARIOS_FILE.open("r", encoding="utf-8") as f:
        return [CoolScenarioRecord(**item) for item in json.load(f)]


def _save_scenarios(records: list[CoolScenarioRecord]) -> None:
    SCENARIOS_FILE.parent.mkdir(parents=True, exist_ok=True)
    with SCENARIOS_FILE.open("w", encoding="utf-8") as f:
        json.dump([r.model_dump() for r in records], f, indent=2)


def _seed_default_cool_scenarios() -> list[CoolScenarioRecord]:
    existing = _load_scenarios()
    if existing:
        return existing
    now = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    defaults = [
        CoolScenarioRecord(
            scenario_id="cool-tree-first",
            name="Scenario A — Tree-First Strategy (Central Kolkata)",
            locality_id="central-kolkata",
            growth_horizon="year_5",
            interventions=[
                InterventionConfig(id="int-1", type="tree_planting", label="500 Urban Trees", tree_count=500),
                InterventionConfig(id="int-2", type="shaded_corridors", label="2 km Shaded Corridor", corridor_length_km=2.0),
            ],
            created_utc=now,
            updated_utc=now,
        ),
        CoolScenarioRecord(
            scenario_id="cool-roof-first",
            name="Scenario B — Cool-Roof Strategy (Central Kolkata)",
            locality_id="central-kolkata",
            growth_horizon="year_5",
            interventions=[
                InterventionConfig(id="int-3", type="cool_roofs", label="45,000 m² Cool Roofs", roof_area_m2=45000, target_albedo=0.75),
            ],
            created_utc=now,
            updated_utc=now,
        ),
        CoolScenarioRecord(
            scenario_id="cool-green-roof",
            name="Scenario C — Green-Roof Strategy (Salt Lake)",
            locality_id="salt-lake",
            growth_horizon="year_5",
            interventions=[
                InterventionConfig(id="int-4", type="green_roofs", label="20,000 m² Green Roofs", roof_area_m2=20000, substrate_depth_cm=18.0),
            ],
            created_utc=now,
            updated_utc=now,
        ),
        CoolScenarioRecord(
            scenario_id="cool-mixed",
            name="Scenario D — Mixed Adaptation Strategy",
            locality_id="central-kolkata",
            growth_horizon="year_10",
            interventions=[
                InterventionConfig(id="int-5", type="tree_planting", label="400 Street Trees", tree_count=400),
                InterventionConfig(id="int-6", type="cool_roofs", label="25,000 m² Cool Roofs", roof_area_m2=25000),
                InterventionConfig(id="int-7", type="green_roofs", label="10,000 m² Green Roofs", roof_area_m2=10000),
                InterventionConfig(id="int-8", type="green_corridors", label="2.5 km Green Corridor", corridor_length_km=2.5),
                InterventionConfig(id="int-9", type="permeable_surfaces", label="15,000 m² Permeable Pavers", surface_area_m2=15000),
            ],
            created_utc=now,
            updated_utc=now,
        ),
    ]
    _save_scenarios(defaults)
    return defaults


def list_cool_scenarios() -> list[CoolScenarioRecord]:
    return _seed_default_cool_scenarios()


def get_cool_scenario(scenario_id: str) -> Optional[CoolScenarioRecord]:
    return next((s for s in _seed_default_cool_scenarios() if s.scenario_id == scenario_id), None)


def create_cool_scenario(req: CoolScenarioCreate) -> CoolScenarioRecord:
    now = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    rec = CoolScenarioRecord(
        scenario_id=f"cool-{uuid.uuid4().hex[:8]}",
        version=1,
        name=req.name,
        locality_id=req.locality_id,
        growth_horizon=req.growth_horizon,
        interventions=req.interventions,
        created_utc=now,
        updated_utc=now,
    )
    all_recs = _seed_default_cool_scenarios()
    all_recs.insert(0, rec)
    _save_scenarios(all_recs)
    return rec


def update_cool_scenario(scenario_id: str, req: CoolScenarioUpdate) -> Optional[CoolScenarioRecord]:
    all_recs = _seed_default_cool_scenarios()
    for i, rec in enumerate(all_recs):
        if rec.scenario_id == scenario_id:
            updated = rec.model_copy(
                update={
                    "name": req.name if req.name is not None else rec.name,
                    "locality_id": req.locality_id if req.locality_id is not None else rec.locality_id,
                    "growth_horizon": req.growth_horizon if req.growth_horizon is not None else rec.growth_horizon,
                    "interventions": req.interventions if req.interventions is not None else rec.interventions,
                    "version": rec.version + 1,
                    "updated_utc": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
                }
            )
            all_recs[i] = updated
            _save_scenarios(all_recs)
            return updated
    return None


def delete_cool_scenario(scenario_id: str) -> bool:
    all_recs = _seed_default_cool_scenarios()
    filtered = [r for r in all_recs if r.scenario_id != scenario_id]
    if len(filtered) == len(all_recs):
        return False
    _save_scenarios(filtered)
    return True


def _get_or_train_predict_model(target: str) -> dict[str, Any]:
    models = [m for m in list_registered_models() if m.target_variable == target]
    if not models:
        entry = train_and_register_model(TrainRequest(target_variable=target, model_type="random_forest"))  # type: ignore[arg-type]
    else:
        entry = models[0]
    bundle = joblib.load(entry.model_file_path)
    return {"entry": entry, "pipeline": bundle["pipeline"], "features": bundle["features"]}


def simulate_cool_scenario(
    scenario: CoolScenarioRecord,
    horizon_override: Optional[GrowthHorizon] = None,
) -> dict[str, Any]:
    horizon = horizon_override or scenario.growth_horizon
    baseline = compute_study_area_baseline(scenario.locality_id)
    conflicts = detect_intervention_conflicts(
        scenario.interventions, baseline["eligible_roof_m2"], baseline["eligible_open_m2"]
    )

    # Physical indicators aggregated at proper scales
    surviving_trees = 0.0
    raw_canopy_m2 = 0.0
    cool_roof_m2_raw = 0.0
    green_roof_m2_raw = 0.0
    shaded_corridor_m2 = 0.0
    green_corridor_km = 0.0
    green_corridor_m2 = 0.0
    permeable_m2 = 0.0
    shortwave_rejected_kw = 0.0
    stormwater_retained_l = 0.0

    for item in scenario.interventions:
        if item.type == "tree_planting":
            s_t, c_m2 = compute_effective_tree_canopy_m2(
                item.tree_count,
                item.mature_canopy_diameter_m,
                item.survival_rate_pct,
                horizon,
                item.tree_species_class,
            )
            surviving_trees += s_t
            raw_canopy_m2 += c_m2
        elif item.type == "cool_roofs":
            cool_roof_m2_raw += item.roof_area_m2
        elif item.type == "green_roofs":
            green_roof_m2_raw += item.roof_area_m2
        elif item.type == "shaded_corridors":
            shaded_corridor_m2 += item.corridor_length_km * 1000.0 * item.corridor_width_m
        elif item.type == "green_corridors":
            green_corridor_km += item.corridor_length_km
            green_corridor_m2 += item.corridor_length_km * 1000.0 * item.corridor_width_m
        elif item.type == "permeable_surfaces":
            permeable_m2 += item.surface_area_m2
            perm_ind = compute_permeable_surface_indicators(item.surface_area_m2, item.surface_material)
            stormwater_retained_l += float(perm_ind["stormwater_infiltration_liters_25mm"])

    # Clamp overlapping roofs to eligible rooftop area
    total_roof_req = cool_roof_m2_raw + green_roof_m2_raw
    roof_ratio = (
        min(1.0, baseline["eligible_roof_m2"] / total_roof_req) if total_roof_req > 0 else 1.0
    )
    treated_cool_roof_m2 = round(cool_roof_m2_raw * roof_ratio, 1)
    treated_green_roof_m2 = round(green_roof_m2_raw * roof_ratio, 1)

    for item in scenario.interventions:
        if item.type == "cool_roofs":
            e = compute_cool_roof_energy_reduction_kw(
                item.roof_area_m2 * roof_ratio, item.baseline_albedo, item.target_albedo
            )
            shortwave_rejected_kw += float(e["shortwave_energy_rejected_kw"])
        elif item.type == "green_roofs":
            gr = compute_green_roof_indicators(
                item.roof_area_m2 * roof_ratio, item.substrate_depth_cm, item.irrigated
            )
            stormwater_retained_l += float(gr["stormwater_retention_liters_25mm"])

    # Overlap-adjusted canopy shade
    avg_crown = raw_canopy_m2 / surviving_trees if surviving_trees > 0 else 0.0
    overlap_adjusted_canopy_m2 = canopy_overlap_adjusted_area_m2(
        int(round(surviving_trees)), avg_crown, baseline["eligible_open_m2"]
    )

    total_area_m2 = baseline["total_area_km2"] * 1_000_000.0
    new_veg_m2 = overlap_adjusted_canopy_m2 + treated_green_roof_m2 + green_corridor_m2
    veg_pct_gain = (new_veg_m2 / total_area_m2) * 100.0 if total_area_m2 > 0 else 0.0
    ndvi_gain = min(0.28, (veg_pct_gain / 100.0) * 0.65)
    impervious_reduction_pct = min(
        baseline["impervious_pct"] * 0.6,
        ((permeable_m2 + green_corridor_m2) / total_area_m2) * 100.0 if total_area_m2 > 0 else 0.0,
    )

    # Connect to EARTHOS PREDICT without retraining
    df, _ = build_kolkata_feature_dataframe()
    latest_df = df[df["window_idx"] == df["window_idx"].max()].copy().reset_index(drop=True)
    target_mask = (
        latest_df["locality_id"] == scenario.locality_id
        if scenario.locality_id
        else np.ones(len(latest_df), dtype=bool)
    )

    lst_bundle = _get_or_train_predict_model("lst_c")
    air_bundle = _get_or_train_predict_model("air_temp_c")

    base_lst_preds = lst_bundle["pipeline"].predict(latest_df[lst_bundle["features"]])
    base_air_preds = air_bundle["pipeline"].predict(latest_df[air_bundle["features"]])

    # Modify ONLY eligible counterfactual features
    cf_df = latest_df.copy()
    cf_df.loc[target_mask, "ndvi"] = np.clip(cf_df.loc[target_mask, "ndvi"] + ndvi_gain, 0.05, 0.85)
    cf_df.loc[target_mask, "tree_cover_pct"] = np.clip(
        cf_df.loc[target_mask, "tree_cover_pct"] + veg_pct_gain, 1.0, 90.0
    )
    cf_df.loc[target_mask, "impervious_pct"] = np.clip(
        cf_df.loc[target_mask, "impervious_pct"] - impervious_reduction_pct, 5.0, 95.0
    )
    if green_corridor_km > 0:
        cf_df.loc[target_mask, "dist_to_green_km"] = np.maximum(
            0.1, cf_df.loc[target_mask, "dist_to_green_km"] * 0.72
        )

    cf_lst_preds = lst_bundle["pipeline"].predict(cf_df[lst_bundle["features"]])
    cf_air_preds = air_bundle["pipeline"].predict(cf_df[air_bundle["features"]])

    # Surface energy radiative adjustment (explicitly marked as counterfactual surface indicator)
    roof_area_frac = treated_cool_roof_m2 / total_area_m2 if total_area_m2 > 0 else 0.0
    radiative_lst_adj = -roof_area_frac * 5.5

    area_idx = np.where(target_mask)[0]
    base_lst_mean = float(np.mean(base_lst_preds[area_idx]))
    cf_lst_mean = float(np.mean(cf_lst_preds[area_idx])) + radiative_lst_adj
    lst_delta = round(cf_lst_mean - base_lst_mean, 3)

    base_air_mean = float(np.mean(base_air_preds[area_idx]))
    cf_air_mean = float(np.mean(cf_air_preds[area_idx]))
    air_delta = round(cf_air_mean - base_air_mean, 3)

    # Financial costs
    costs = compute_scenario_costs(scenario.interventions, roof_ratio)
    uncertainty = run_monte_carlo_uncertainty(
        scenario.interventions,
        horizon,
        lst_delta,
        costs["initial_investment_inr"],
    )

    cells_out = []
    for i, row in latest_df.iterrows():
        is_target = bool(target_mask.iloc[i]) if hasattr(target_mask, "iloc") else bool(target_mask[i])
        b_v = float(base_lst_preds[i])
        s_v = float(cf_lst_preds[i]) + (radiative_lst_adj if is_target else 0.0)
        cells_out.append(
            {
                "row": int(row["row"]),
                "col": int(row["col"]),
                "lat": float(row["lat"]),
                "lon": float(row["lon"]),
                "locality_id": str(row["locality_id"]),
                "in_target_area": is_target,
                "baseline_lst_c": round(b_v, 2),
                "scenario_lst_c": round(s_v, 2),
                "lst_delta_c": round(s_v - b_v, 2),
            }
        )

    result = {
        "scenario_id": scenario.scenario_id,
        "scenario_name": scenario.name,
        "growth_horizon": horizon,
        "classification": "MODELLED_COUNTERFACTUAL_ESTIMATE",
        "baseline": baseline,
        "conflicts_and_warnings": conflicts,
        "urban_environment": {
            "area_selected_km2": baseline["total_area_km2"],
            "existing_vegetation_pct": baseline["existing_vegetation_pct"],
            "proposed_vegetation_pct": round(baseline["existing_vegetation_pct"] + veg_pct_gain, 2),
            "treated_cool_roof_m2": treated_cool_roof_m2,
            "treated_green_roof_m2": treated_green_roof_m2,
            "new_shade_coverage_m2": round(overlap_adjusted_canopy_m2 + shaded_corridor_m2, 1),
            "permeable_surface_m2": round(permeable_m2, 1),
        },
        "thermal_indicators": {
            "baseline_lst_c": round(base_lst_mean, 2),
            "scenario_lst_c": round(cf_lst_mean, 2),
            "lst_delta_c": lst_delta,
            "baseline_air_temp_c": round(base_air_mean, 2),
            "scenario_air_temp_c": round(cf_air_mean, 2),
            "air_temp_delta_c": air_delta,
            "air_temp_note": "Exploratory ML counterfactual; PREDICT RF model was not trained on cool-roof interventions directly.",
        },
        "environmental_indicators": {
            "surviving_trees_at_horizon": surviving_trees,
            "green_connectivity_gain": compute_green_connectivity_gain(green_corridor_km, baseline["total_area_km2"]),
            "shortwave_energy_rejected_kw": round(shortwave_rejected_kw, 1),
            "stormwater_retention_liters_25mm": round(stormwater_retained_l, 0),
        },
        "financial_indicators": costs,
        "uncertainty": uncertainty,
        "research_integrity": {
            "predict_lst_model_id": lst_bundle["entry"].model_id,
            "predict_air_model_id": air_bundle["entry"].model_id,
            "validation_status": "Exploratory counterfactual — not field-validated",
            "limitations": [
                "Cool-roof radiative adjustment is a simplified surface energy term; neighbourhood 2m air temp cooling requires WRF/CFD validation.",
                "Tree canopy assumes generic broadleaf allometry unless local species parameters are provided.",
                "Cost model uses illustrative INR defaults editable by the user.",
            ],
        },
        "cells": cells_out,
    }
    _RESULTS_CACHE[scenario.scenario_id] = result
    return result


def get_cached_cool_result(scenario_id: str) -> Optional[dict[str, Any]]:
    return _RESULTS_CACHE.get(scenario_id)
