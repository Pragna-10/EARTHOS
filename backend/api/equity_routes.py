from __future__ import annotations

from typing import Any

from fastapi import APIRouter
from pydantic import BaseModel

from app.equity.equity_service import (
    EquityWeightsBody,
    calculate_configurable_equity_index,
    compare_investment_equity,
    compute_exposure_and_green_access,
    compute_inequality_metrics,
)

equity_router = APIRouter(prefix="/api/equity", tags=["equity"])


class CompareNeighbourhoodsBody(BaseModel):
    locality_ids: list[str]


class InvestmentAnalysisBody(BaseModel):
    budget_inr: float = 500000.0


@equity_router.get("/exposure")
def get_exposure() -> dict[str, Any]:
    return {
        "city": "Kolkata",
        "source": "EARTHOS Kolkata Exposure Overlay (LST & Air Temp separated)",
        "acquisition_date": "2026-12-19",
        "localities": compute_exposure_and_green_access(),
    }


@equity_router.get("/vulnerability")
def get_vulnerability() -> dict[str, Any]:
    return calculate_configurable_equity_index(EquityWeightsBody())


@equity_router.get("/green-access")
def get_green_access() -> dict[str, Any]:
    rows = compute_exposure_and_green_access()
    return {
        "city": "Kolkata",
        "note": "Straight-line distance to major parks; public access status is unverified where pedestrian network data is absent.",
        "localities": [
            {
                "locality_id": r["locality_id"],
                "locality_name": r["locality_name"],
                "tree_cover_pct": r["tree_cover_pct"],
                "straight_line_dist_to_green_km": r["straight_line_dist_to_green_km"],
                "green_access_status": r["green_access_status"],
            }
            for r in rows
        ],
    }


@equity_router.get("/indicators")
def get_indicators() -> list[dict[str, Any]]:
    return compute_exposure_and_green_access()


@equity_router.post("/index/calculate")
def post_calculate_index(body: EquityWeightsBody) -> dict[str, Any]:
    return calculate_configurable_equity_index(body)


@equity_router.get("/inequality")
def get_inequality() -> dict[str, Any]:
    return compute_inequality_metrics()


@equity_router.post("/compare-neighbourhoods")
def post_compare_neighbourhoods(body: CompareNeighbourhoodsBody) -> list[dict[str, Any]]:
    all_rows = compute_exposure_and_green_access()
    return [r for r in all_rows if r["locality_id"] in body.locality_ids]


@equity_router.post("/investment-analysis")
def post_investment_analysis(body: InvestmentAnalysisBody) -> dict[str, Any]:
    return compare_investment_equity(body.budget_inr)


@equity_router.get("/data-quality")
def get_equity_data_quality() -> dict[str, Any]:
    return {
        "environmental_layers": "Sample-calibrated Kolkata baseline (16x16 EPSG:32645)",
        "demographic_census": "NOT INGESTED — privacy safeguard prevents inferring sensitive personal attributes",
        "green_access_network": "Straight-line Euclidean proxy; pedestrian network routing pending",
    }
