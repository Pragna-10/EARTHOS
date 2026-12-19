from __future__ import annotations

from typing import Any, Literal, Optional
from pydantic import BaseModel, Field

InterventionType = Literal[
    "tree_planting",
    "cool_roofs",
    "green_roofs",
    "shaded_corridors",
    "green_corridors",
    "permeable_surfaces",
]

GrowthHorizon = Literal["year_1", "year_3", "year_5", "year_10", "mature"]
ImpactScale = Literal[
    "material_surface",
    "building",
    "street_corridor",
    "neighbourhood",
    "city",
]


class InterventionConfig(BaseModel):
    id: str
    type: InterventionType
    label: str
    # Tree planting
    tree_count: int = Field(default=300, ge=0, le=50000)
    mature_canopy_diameter_m: float = Field(default=7.5, ge=2.0, le=18.0)
    survival_rate_pct: float = Field(default=78.0, ge=10.0, le=100.0)
    tree_species_class: Literal["generic_broadleaf", "native_shade_neem_banyan", "palm_low_shade"] = "generic_broadleaf"
    # Cool roofs & green roofs
    roof_area_m2: float = Field(default=25000.0, ge=0.0, le=5_000_000.0)
    target_albedo: float = Field(default=0.72, ge=0.15, le=0.90)
    baseline_albedo: float = Field(default=0.20, ge=0.05, le=0.45)
    substrate_depth_cm: float = Field(default=15.0, ge=5.0, le=60.0)
    irrigated: bool = True
    # Corridors & permeable surfaces
    corridor_length_km: float = Field(default=2.0, ge=0.0, le=50.0)
    corridor_width_m: float = Field(default=12.0, ge=2.0, le=60.0)
    surface_area_m2: float = Field(default=15000.0, ge=0.0, le=5_000_000.0)
    surface_material: Literal["permeable_paver", "high_albedo_pavement", "vegetated_grid"] = "permeable_paver"


class CoolScenarioCreate(BaseModel):
    name: str = "Kolkata Mixed Adaptation Strategy"
    locality_id: Optional[str] = "central-kolkata"
    growth_horizon: GrowthHorizon = "year_5"
    interventions: list[InterventionConfig] = Field(default_factory=list)


class CoolScenarioUpdate(BaseModel):
    name: Optional[str] = None
    locality_id: Optional[str] = None
    growth_horizon: Optional[GrowthHorizon] = None
    interventions: Optional[list[InterventionConfig]] = None


class CoolScenarioRecord(BaseModel):
    scenario_id: str
    version: int = 1
    name: str
    locality_id: Optional[str]
    growth_horizon: GrowthHorizon
    interventions: list[InterventionConfig]
    created_utc: str
    updated_utc: str


class InterventionCatalogItem(BaseModel):
    type: InterventionType
    name: str
    scale: ImpactScale
    description: str
    default_params: dict[str, Any]
    limitations: str


INTERVENTION_CATALOG: list[InterventionCatalogItem] = [
    InterventionCatalogItem(
        type="tree_planting",
        name="Urban Tree Planting",
        scale="street_corridor",
        description="Distributes trees across eligible open/roadside space with survival and growth-stage canopy curves.",
        default_params={"tree_count": 500, "mature_canopy_diameter_m": 7.5, "survival_rate_pct": 78.0},
        limitations="Generic broadleaf parameters unless species-specific local allometry is supplied.",
    ),
    InterventionCatalogItem(
        type="cool_roofs",
        name="Reflective Cool Roofs",
        scale="building",
        description="Increases rooftop solar reflectance (albedo) to reduce absorbed shortwave solar energy.",
        default_params={"roof_area_m2": 25000, "baseline_albedo": 0.20, "target_albedo": 0.72},
        limitations="Building-level solar energy reduction does not equate directly to neighbourhood air-temp cooling.",
    ),
    InterventionCatalogItem(
        type="green_roofs",
        name="Vegetated Green Roofs",
        scale="building",
        description="Adds vegetated roof substrate for evapotranspiration and stormwater retention.",
        default_params={"roof_area_m2": 10000, "substrate_depth_cm": 15.0, "irrigated": True},
        limitations="Competes for the same eligible rooftop footprint as Cool Roofs.",
    ),
    InterventionCatalogItem(
        type="shaded_corridors",
        name="Shaded Pedestrian Corridors",
        scale="street_corridor",
        description="Combines street canopy & shade structures along pedestrian/road corridors.",
        default_params={"corridor_length_km": 2.0, "corridor_width_m": 12.0},
        limitations="Reports shade area and exposure indicators; does not invent pedestrian counts.",
    ),
    InterventionCatalogItem(
        type="green_corridors",
        name="Urban Green Corridors",
        scale="neighbourhood",
        description="Connects parks and open spaces to improve landscape vegetation connectivity.",
        default_params={"corridor_length_km": 3.0, "corridor_width_m": 18.0},
        limitations="Connectivity index is an ecological/spatial proxy.",
    ),
    InterventionCatalogItem(
        type="permeable_surfaces",
        name="Permeable & Cool Surfaces",
        scale="material_surface",
        description="Replaces conventional asphalt/concrete with permeable or high-reflectance paving.",
        default_params={"surface_area_m2": 15000, "surface_material": "permeable_paver"},
        limitations="Surface energy & stormwater indicators are not validated 2m air-temp predictions.",
    ),
]


def detect_intervention_conflicts(
    interventions: list[InterventionConfig],
    eligible_roof_m2: float,
    eligible_open_m2: float,
) -> list[str]:
    warnings: list[str] = []
    cool_roof_m2 = sum(i.roof_area_m2 for i in interventions if i.type == "cool_roofs")
    green_roof_m2 = sum(i.roof_area_m2 for i in interventions if i.type == "green_roofs")
    if cool_roof_m2 + green_roof_m2 > eligible_roof_m2:
        warnings.append(
            f"Combined Cool Roofs ({cool_roof_m2:,.0f} m²) + Green Roofs ({green_roof_m2:,.0f} m²) "
            f"exceed eligible rooftop area ({eligible_roof_m2:,.0f} m²). Clamped to avoid double-counting."
        )

    perm_m2 = sum(i.surface_area_m2 for i in interventions if i.type == "permeable_surfaces")
    if perm_m2 > eligible_open_m2:
        warnings.append(
            f"Permeable surface area ({perm_m2:,.0f} m²) exceeds eligible open/road area ({eligible_open_m2:,.0f} m²)."
        )
    return warnings
