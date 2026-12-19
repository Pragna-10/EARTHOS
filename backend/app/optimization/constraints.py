from __future__ import annotations

ACTIVE_CONSTRAINTS_CATALOG = [
    {
        "id": "budget_cap",
        "name": "Capital Budget Constraint",
        "formula": "sum(unit_cost_inr[c] * q[c]) <= budget_inr",
        "description": "Total initial investment cannot exceed the configured INR budget.",
    },
    {
        "id": "maintenance_cap",
        "name": "Annual Maintenance Constraint",
        "formula": "sum(annual_maintenance_inr[c] * q[c]) <= annual_maintenance_budget_inr",
        "description": "Optional cap on recurring annual maintenance cost.",
    },
    {
        "id": "roof_mutual_cap",
        "name": "Eligible Rooftop Cap",
        "formula": "q_cool_roof[loc] + q_green_roof[loc] <= eligible_roof_m2[loc]",
        "description": "Prevents assigning cool roofs and green roofs beyond available rooftop area.",
    },
    {
        "id": "open_land_cap",
        "name": "Eligible Open Space Cap",
        "formula": "45 * q_trees[loc] + q_shaded[loc] + q_permeable[loc] <= eligible_open_m2[loc]",
        "description": "Ensures ground-level interventions fit within eligible open/roadside area.",
    },
    {
        "id": "geographic_coverage",
        "name": "Minimum Geographic Coverage",
        "formula": "sum(loc_selected[loc]) >= min_localities_covered",
        "description": "Requires funding to reach at least N distinct Kolkata localities.",
    },
    {
        "id": "intervention_diversity",
        "name": "Intervention Diversity",
        "formula": "sum(type_selected[t]) >= 2",
        "description": "When enabled, requires at least 2 distinct intervention categories.",
    },
]
