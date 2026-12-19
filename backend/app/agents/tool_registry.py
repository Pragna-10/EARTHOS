from __future__ import annotations

from datetime import datetime, timezone
from typing import Any, Callable

from app.agents.evidence_manager import query_curated_evidence
from app.agents.schemas import DecisionWeights
from app.equity.equity_service import compute_inequality_metrics
from app.optimization.optimizer import solve_budget_optimization
from app.optimization.schemas import OptimizationRequest
from app.climate_simulation.cost_models import compute_scenario_costs, get_cost_assumptions
from app.climate_simulation.intervention_models import CoolScenarioRecord, InterventionConfig
from app.climate_simulation.reporting import compare_cool_scenarios
from app.climate_simulation.scenario_engine import simulate_cool_scenario
from app.climate_simulation.urban_morphology import compute_study_area_baseline
from db.sensor_db import SensorDeviceORM, SensorMeasurementORM, SessionLocal
from models.predict import PredictionRunRequest
from services.kolkata_data import KOLKATA_LOCALITIES
from services.predict_engine import generate_prediction_map
from services.predict_features import build_kolkata_feature_dataframe
from services.sensor_quality import refresh_device_statuses


def tool_investigate_heat_hotspots(args: dict[str, Any]) -> dict[str, Any]:
    target = args.get("target_variable", "lst_c")
    df, meta = build_kolkata_feature_dataframe()
    latest = df[df["window_idx"] == df["window_idx"].max()].copy()
    col = "lst_c" if target == "lst_c" else "air_temp_c"

    grouped = (
        latest.groupby("locality_id")
        .agg(
            mean_val=(col, "mean"),
            max_val=(col, "max"),
            mean_ndvi=("ndvi", "mean"),
            mean_cov=("data_coverage_score", "mean"),
            cells=("row", "count"),
        )
        .reset_index()
        .sort_values("mean_val", ascending=False)
    )
    hotspots = []
    for _, r in grouped.iterrows():
        hotspots.append(
            {
                "locality_id": str(r["locality_id"]),
                "mean_temp_c": round(float(r["mean_val"]), 2),
                "max_temp_c": round(float(r["max_val"]), 2),
                "mean_ndvi": round(float(r["mean_ndvi"]), 3),
                "data_coverage_score": round(float(r["mean_cov"]), 3),
                "hotspot_area_km2": round(float(r["cells"]) * 1.48, 2),
                "evidence_type": "MODELLED_BASELINE" if target == "air_temp_c" else "SATELLITE_PROXY_LST",
            }
        )
    return {
        "target_variable": target,
        "data_source": f"EARTHOS Kolkata Feature Matrix ({meta['dataset_version']})",
        "hotspots": hotspots,
        "insufficient_evidence_localities": [
            h["locality_id"] for h in hotspots if h["data_coverage_score"] < 0.65
        ],
    }


def tool_analyse_neighbourhood(args: dict[str, Any]) -> dict[str, Any]:
    locality_id = args.get("locality_id", "central-kolkata")
    loc = next((l for l in KOLKATA_LOCALITIES if l.id == locality_id), None)
    if not loc:
        return {"error": f"Locality '{locality_id}' not found", "data_source": "KOLKATA_LOCALITIES"}
    baseline = compute_study_area_baseline(locality_id)
    return {
        "locality": loc.model_dump(),
        "baseline_morphology": baseline,
        "data_source": "EARTHOS UrbanVerse + Kolkata Baseline Morphology",
    }


def tool_inspect_sensor_network(_args: dict[str, Any]) -> dict[str, Any]:
    db = SessionLocal()
    try:
        refresh_device_statuses(db)
        devices = db.query(SensorDeviceORM).all()
        physical = [d for d in devices if not d.is_demo_device]
        demo = [d for d in devices if d.is_demo_device]
        online = [d for d in devices if d.status == "online"]
        offline = [d for d in devices if d.status != "online"]
        total_readings = db.query(SensorMeasurementORM).count()
        return {
            "total_devices": len(devices),
            "online_count": len(online),
            "offline_count": len(offline),
            "physical_hardware_count": len(physical),
            "demo_device_count": len(demo),
            "total_stored_readings": total_readings,
            "missing_physical_coverage_note": (
                "Zero physical ESP32 nodes connected; only virtual DEMO devices are present."
                if len(physical) == 0
                else f"{len(physical)} physical ESP32 node(s) registered."
            ),
            "data_source": "EARTHOS SENSORGRID SQLAlchemy DB",
        }
    finally:
        db.close()


def tool_predict_neighbourhood_heat(args: dict[str, Any]) -> dict[str, Any]:
    target = args.get("target_variable", "lst_c")
    pred = generate_prediction_map(PredictionRunRequest(target_variable=target))
    return {
        "prediction_id": pred.prediction_id,
        "model_id": pred.model_id,
        "model_type": pred.model_type,
        "target_variable": pred.target_variable,
        "unit": pred.unit,
        "mean_predicted": pred.mean_predicted,
        "mean_uncertainty_spread": pred.mean_uncertainty_spread,
        "low_coverage_cell_count": pred.low_coverage_cell_count,
        "data_source": f"EARTHOS PREDICT ({pred.model_id})",
    }


def tool_simulate_climate_intervention(args: dict[str, Any]) -> dict[str, Any]:
    locality_id = args.get("locality_id", "central-kolkata")
    horizon = args.get("growth_horizon", "year_5")
    tree_count = int(args.get("tree_count", 400))
    cool_roof_m2 = float(args.get("cool_roof_m2", 25000.0))
    green_corridor_km = float(args.get("green_corridor_km", 0.0))

    interventions: list[InterventionConfig] = []
    if tree_count > 0:
        interventions.append(
            InterventionConfig(
                id="agent-tree",
                type="tree_planting",
                label=f"{tree_count} Urban Trees",
                tree_count=tree_count,
            )
        )
    if cool_roof_m2 > 0:
        interventions.append(
            InterventionConfig(
                id="agent-roof",
                type="cool_roofs",
                label=f"{cool_roof_m2:,.0f} m² Cool Roofs",
                roof_area_m2=cool_roof_m2,
            )
        )
    if green_corridor_km > 0:
        interventions.append(
            InterventionConfig(
                id="agent-corr",
                type="green_corridors",
                label=f"{green_corridor_km} km Green Corridor",
                corridor_length_km=green_corridor_km,
            )
        )

    now = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    temp_rec = CoolScenarioRecord(
        scenario_id="agent-eval-tmp",
        name=f"Agent Counterfactual ({locality_id})",
        locality_id=locality_id,
        growth_horizon=horizon,
        interventions=interventions,
        created_utc=now,
        updated_utc=now,
    )
    res = simulate_cool_scenario(temp_rec)
    return {
        "scenario_id": res["scenario_id"],
        "locality_id": locality_id,
        "growth_horizon": horizon,
        "thermal_indicators": res["thermal_indicators"],
        "urban_environment": res["urban_environment"],
        "financial_indicators": res["financial_indicators"],
        "uncertainty": res["uncertainty"],
        "limitations": res["research_integrity"]["limitations"],
        "data_source": "EARTHOS COOL Counterfactual Engine",
        "cool_scenario_payload": {
            "name": f"Agent Recommended — {locality_id}",
            "locality_id": locality_id,
            "growth_horizon": horizon,
            "interventions": [i.model_dump() for i in interventions],
        },
    }


def tool_estimate_intervention_cost(args: dict[str, Any]) -> dict[str, Any]:
    tree_count = int(args.get("tree_count", 400))
    cool_roof_m2 = float(args.get("cool_roof_m2", 25000.0))
    interventions = []
    if tree_count > 0:
        interventions.append(InterventionConfig(id="c1", type="tree_planting", label="Trees", tree_count=tree_count))
    if cool_roof_m2 > 0:
        interventions.append(InterventionConfig(id="c2", type="cool_roofs", label="Roofs", roof_area_m2=cool_roof_m2))
    costs = compute_scenario_costs(interventions)
    return {
        "costs": costs,
        "cost_assumptions": get_cost_assumptions(),
        "data_source": "EARTHOS COOL Cost Model (INR ₹)",
    }


def tool_rank_climate_hotspots(args: dict[str, Any]) -> dict[str, Any]:
    weights = DecisionWeights(**(args.get("weights") or {}))
    budget_inr = args.get("budget_inr")
    df, _ = build_kolkata_feature_dataframe()
    latest = df[df["window_idx"] == df["window_idx"].max()]

    ranked = []
    for loc in KOLKATA_LOCALITIES:
        sub = latest[latest["locality_id"] == loc.id]
        cov = float(sub["data_coverage_score"].mean()) if not sub.empty else 0.5
        heat_norm = max(0.0, min(1.0, (loc.baseline_lst_c - 33.5) / 5.0))
        veg_def = max(0.0, min(1.0, 1.0 - (loc.estimated_tree_cover_pct / 35.0)))
        morph = max(0.0, min(1.0, loc.building_density_index))
        cost_eff = 0.85 if (budget_inr is None or budget_inr >= 500000) else 0.65

        w_sum = (
            weights.heat_exposure
            + weights.vegetation_deficit
            + weights.urban_morphology
            + weights.data_confidence
            + weights.cost_efficiency
        ) or 1.0
        comp = {
            "heat_exposure": round(heat_norm, 3),
            "vegetation_deficit": round(veg_def, 3),
            "urban_morphology": round(morph, 3),
            "data_confidence": round(cov, 3),
            "cost_efficiency": round(cost_eff, 3),
        }
        score = (
            heat_norm * weights.heat_exposure
            + veg_def * weights.vegetation_deficit
            + morph * weights.urban_morphology
            + cov * weights.data_confidence
            + cost_eff * weights.cost_efficiency
        ) / w_sum

        ranked.append(
            {
                "locality_id": loc.id,
                "locality_name": loc.name,
                "composite_score": round(score, 4),
                "component_scores": comp,
                "baseline_lst_c": loc.baseline_lst_c,
                "tree_cover_pct": loc.estimated_tree_cover_pct,
                "data_coverage_score": round(cov, 3),
            }
        )

    ranked.sort(key=lambda x: x["composite_score"], reverse=True)
    return {
        "weights_used": weights.model_dump(),
        "ranked_localities": ranked,
        "data_source": "EARTHOS Multi-Criteria Prioritisation Engine",
    }


def tool_compare_adaptation_scenarios(args: dict[str, Any]) -> dict[str, Any]:
    ids = args.get("scenario_ids", ["cool-tree-first", "cool-roof-first", "cool-mixed"])
    cmp = compare_cool_scenarios(ids)
    return {**cmp, "data_source": "EARTHOS COOL Scenario Comparison"}


def tool_identify_research_gaps(_args: dict[str, Any]) -> dict[str, Any]:
    sensor_info = tool_inspect_sensor_network({})
    df, _ = build_kolkata_feature_dataframe()
    latest = df[df["window_idx"] == df["window_idx"].max()]
    low_cov_locs = (
        latest.groupby("locality_id")["data_coverage_score"]
        .mean()
        .reset_index()
    )
    weak = [
        str(r["locality_id"])
        for _, r in low_cov_locs.iterrows()
        if float(r["data_coverage_score"]) < 0.65
    ]
    gaps = [
        f"Low sensor/data coverage (<0.65) in localities: {weak}" if weak else "Spatial coverage >= 0.65 across localities.",
        sensor_info["missing_physical_coverage_note"],
        "Satellite raster processing currently uses calibrated 64x64 sample arrays rather than raw 10m/30m COG windows.",
        "Ward-level official KMC boundaries and pedestrian counts are not yet ingested.",
    ]
    return {"research_gaps": gaps, "data_source": "EARTHOS Research Gap Detector"}


def tool_retrieve_climate_evidence(args: dict[str, Any]) -> dict[str, Any]:
    query = args.get("query", "cool_roofs tree_planting lst")
    res = query_curated_evidence(query)
    return {**res, "data_source": "EARTHOS Curated Scientific Evidence Library"}


def tool_inspect_equity_disparity(_args: dict[str, Any]) -> dict[str, Any]:
    return {
        **compute_inequality_metrics(),
        "data_source": "EARTHOS EQUITY Environmental Inequality Engine",
    }


def tool_optimize_climate_budget(args: dict[str, Any]) -> dict[str, Any]:
    req = OptimizationRequest(
        budget_inr=float(args.get("budget_inr", 500000.0)),
        objective=args.get("objective", "balanced"),
        min_localities_covered=int(args.get("min_localities_covered", 2)),
    )
    res = solve_budget_optimization(req)
    return {
        "result_id": res.result_id,
        "solver_status": res.solver_status,
        "allocated_budget_inr": res.allocated_budget_inr,
        "selected_count": len(res.selected_allocations),
        "summary": res.summary.model_dump(),
        "baselines": [b.model_dump() for b in res.baselines],
        "explanation": res.explanation,
        "data_source": "EARTHOS OPTIMIZE (OR-Tools MIP)",
    }


TOOL_REGISTRY: dict[str, dict[str, Any]] = {
    "investigate_heat_hotspots": {
        "description": "Identify high-heat Kolkata localities and data coverage.",
        "fn": tool_investigate_heat_hotspots,
    },
    "analyse_neighbourhood": {
        "description": "Retrieve urban morphology, vegetation, and thermal profile of a locality.",
        "fn": tool_analyse_neighbourhood,
    },
    "inspect_sensor_network": {
        "description": "Inspect SENSORGRID online/offline devices, physical vs demo count, and readings.",
        "fn": tool_inspect_sensor_network,
    },
    "predict_neighbourhood_heat": {
        "description": "Run EARTHOS PREDICT spatial heat estimation and RF ensemble uncertainty.",
        "fn": tool_predict_neighbourhood_heat,
    },
    "simulate_climate_intervention": {
        "description": "Run EARTHOS COOL counterfactual intervention simulation.",
        "fn": tool_simulate_climate_intervention,
    },
    "estimate_intervention_cost": {
        "description": "Calculate INR capital, maintenance, and lifecycle costs from COOL cost model.",
        "fn": tool_estimate_intervention_cost,
    },
    "rank_climate_hotspots": {
        "description": "Multi-criteria spatial prioritisation with configurable weights.",
        "fn": tool_rank_climate_hotspots,
    },
    "compare_adaptation_scenarios": {
        "description": "Compare saved EARTHOS COOL adaptation strategies.",
        "fn": tool_compare_adaptation_scenarios,
    },
    "identify_research_gaps": {
        "description": "Detect missing physical sensors, low-coverage localities, and model limitations.",
        "fn": tool_identify_research_gaps,
    },
    "retrieve_climate_evidence": {
        "description": "Retrieve verified citations from the local curated climate evidence library.",
        "fn": tool_retrieve_climate_evidence,
    },
    "optimize_climate_budget": {
        "description": "Run Google OR-Tools MIP budget optimization across Kolkata localities and compare baselines.",
        "fn": tool_optimize_climate_budget,
    },
    "inspect_equity_disparity": {
        "description": "Inspect environmental inequality (Gini, P90/P10) and green-space access gaps.",
        "fn": tool_inspect_equity_disparity,
    },
}


def list_registered_tools() -> list[dict[str, str]]:
    return [{"name": k, "description": v["description"]} for k, v in TOOL_REGISTRY.items()]
