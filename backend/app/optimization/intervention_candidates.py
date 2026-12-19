from __future__ import annotations

from typing import Optional

from app.climate_simulation.cost_models import get_cost_assumptions
from app.climate_simulation.urban_morphology import compute_study_area_baseline
from app.optimization.schemas import CandidateIntervention
from services.kolkata_data import KOLKATA_LOCALITIES


def generate_optimization_candidates(
    study_locality_id: Optional[str] = None,
) -> list[CandidateIntervention]:
    """
    Generates deterministic, geographically anchored intervention candidates
    from actual Kolkata locality morphology and editable EARTHOS COOL cost assumptions.
    """
    costs = get_cost_assumptions()
    localities = (
        [l for l in KOLKATA_LOCALITIES if l.id == study_locality_id]
        if study_locality_id
        else KOLKATA_LOCALITIES
    )

    candidates: list[CandidateIntervention] = []
    for loc in localities:
        base = compute_study_area_baseline(loc.id)
        elig_roof = float(base["eligible_roof_m2"])
        elig_open = float(base["eligible_open_m2"])
        cov = float(base["data_coverage_score"])

        # Equity multiplier: higher priority for high-LST & low-vegetation localities
        veg_def = max(0.0, 1.0 - (loc.estimated_tree_cover_pct / 35.0))
        heat_excess = max(0.0, (loc.baseline_lst_c - 33.5) / 5.0)
        equity_mult = round(1.0 + 0.5 * veg_def + 0.5 * heat_excess, 3)

        # 1. Urban Tree Planting (1 unit = 1 tree)
        tree_cost = costs["tree_planting"]
        max_trees = float(min(1500, int(elig_open / 45.0)))
        if max_trees >= 25:
            candidates.append(
                CandidateIntervention(
                    candidate_id=f"cand-{loc.id}-trees",
                    locality_id=loc.id,
                    locality_name=loc.name,
                    latitude=loc.center_lat,
                    longitude=loc.center_lon,
                    intervention_type="tree_planting",
                    unit_name="trees",
                    min_step=10.0,
                    max_quantity=max_trees,
                    eligible_area_m2=elig_open,
                    unit_cost_inr=float(tree_cost["install_cost_inr"]),
                    annual_maintenance_inr=float(tree_cost["annual_maintenance_inr"]),
                    lifetime_years=float(tree_cost["lifetime_years"]),
                    thermal_benefit_per_unit=0.012 * (1.0 + heat_excess),
                    shade_m2_per_unit=22.0,
                    stormwater_l_per_unit=45.0,
                    equity_multiplier=equity_mult,
                    baseline_lst_c=loc.baseline_lst_c,
                    data_confidence=cov,
                    feasibility_note="Eligible open/roadside space; subject to 78% survival assumption.",
                )
            )

        # 2. Cool Roofs (1 unit = 1 m^2)
        cr_cost = costs["cool_roofs"]
        max_roof = float(min(120000.0, elig_roof * 0.6))
        if max_roof >= 500.0:
            candidates.append(
                CandidateIntervention(
                    candidate_id=f"cand-{loc.id}-coolroof",
                    locality_id=loc.id,
                    locality_name=loc.name,
                    latitude=loc.center_lat,
                    longitude=loc.center_lon,
                    intervention_type="cool_roofs",
                    unit_name="m2",
                    min_step=250.0,
                    max_quantity=max_roof,
                    eligible_area_m2=elig_roof,
                    unit_cost_inr=float(cr_cost["install_cost_inr"]),
                    annual_maintenance_inr=float(cr_cost["annual_maintenance_inr"]),
                    lifetime_years=float(cr_cost["lifetime_years"]),
                    thermal_benefit_per_unit=0.0011 * (1.0 + heat_excess),
                    shade_m2_per_unit=0.0,
                    stormwater_l_per_unit=0.0,
                    equity_multiplier=equity_mult,
                    baseline_lst_c=loc.baseline_lst_c,
                    data_confidence=cov,
                    feasibility_note="Building-scale solar reflectance upgrade; shares rooftop cap with green roofs.",
                )
            )

        # 3. Green Roofs (1 unit = 1 m^2)
        gr_cost = costs["green_roofs"]
        max_gr = float(min(40000.0, elig_roof * 0.35))
        if max_gr >= 200.0:
            candidates.append(
                CandidateIntervention(
                    candidate_id=f"cand-{loc.id}-greenroof",
                    locality_id=loc.id,
                    locality_name=loc.name,
                    latitude=loc.center_lat,
                    longitude=loc.center_lon,
                    intervention_type="green_roofs",
                    unit_name="m2",
                    min_step=100.0,
                    max_quantity=max_gr,
                    eligible_area_m2=elig_roof,
                    unit_cost_inr=float(gr_cost["install_cost_inr"]),
                    annual_maintenance_inr=float(gr_cost["annual_maintenance_inr"]),
                    lifetime_years=float(gr_cost["lifetime_years"]),
                    thermal_benefit_per_unit=0.0016 * (1.0 + heat_excess),
                    shade_m2_per_unit=0.4,
                    stormwater_l_per_unit=11.0,
                    equity_multiplier=equity_mult,
                    baseline_lst_c=loc.baseline_lst_c,
                    data_confidence=cov,
                    feasibility_note="Structural roof load suitability unverified without building audit.",
                )
            )

        # 4. Shaded Pedestrian Corridors (1 unit = 1 m^2)
        sc_cost = costs["shaded_corridors"]
        max_sc = float(min(36000.0, elig_open * 0.25))
        if max_sc >= 200.0:
            candidates.append(
                CandidateIntervention(
                    candidate_id=f"cand-{loc.id}-shadecorr",
                    locality_id=loc.id,
                    locality_name=loc.name,
                    latitude=loc.center_lat,
                    longitude=loc.center_lon,
                    intervention_type="shaded_corridors",
                    unit_name="m2",
                    min_step=200.0,
                    max_quantity=max_sc,
                    eligible_area_m2=elig_open,
                    unit_cost_inr=float(sc_cost["install_cost_inr"]),
                    annual_maintenance_inr=float(sc_cost["annual_maintenance_inr"]),
                    lifetime_years=float(sc_cost["lifetime_years"]),
                    thermal_benefit_per_unit=0.0014 * (1.0 + heat_excess),
                    shade_m2_per_unit=0.85,
                    stormwater_l_per_unit=2.5,
                    equity_multiplier=equity_mult,
                    baseline_lst_c=loc.baseline_lst_c,
                    data_confidence=cov,
                    feasibility_note="Street-level shade; pedestrian counts not yet ingested.",
                )
            )

        # 5. Permeable Surfaces (1 unit = 1 m^2)
        ps_cost = costs["permeable_surfaces"]
        max_ps = float(min(50000.0, elig_open * 0.35))
        if max_ps >= 250.0:
            candidates.append(
                CandidateIntervention(
                    candidate_id=f"cand-{loc.id}-permeable",
                    locality_id=loc.id,
                    locality_name=loc.name,
                    latitude=loc.center_lat,
                    longitude=loc.center_lon,
                    intervention_type="permeable_surfaces",
                    unit_name="m2",
                    min_step=250.0,
                    max_quantity=max_ps,
                    eligible_area_m2=elig_open,
                    unit_cost_inr=float(ps_cost["install_cost_inr"]),
                    annual_maintenance_inr=float(ps_cost["annual_maintenance_inr"]),
                    lifetime_years=float(ps_cost["lifetime_years"]),
                    thermal_benefit_per_unit=0.0007 * (1.0 + heat_excess),
                    shade_m2_per_unit=0.0,
                    stormwater_l_per_unit=20.0,
                    equity_multiplier=equity_mult,
                    baseline_lst_c=loc.baseline_lst_c,
                    data_confidence=cov,
                    feasibility_note="Material/surface-level stormwater & albedo indicator.",
                )
            )

    return candidates
