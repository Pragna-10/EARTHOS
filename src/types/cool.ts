export type InterventionType =
  | 'tree_planting'
  | 'cool_roofs'
  | 'green_roofs'
  | 'shaded_corridors'
  | 'green_corridors'
  | 'permeable_surfaces';

export type GrowthHorizon = 'year_1' | 'year_3' | 'year_5' | 'year_10' | 'mature';

export interface InterventionConfig {
  id: string;
  type: InterventionType;
  label: string;
  tree_count: number;
  mature_canopy_diameter_m: number;
  survival_rate_pct: number;
  tree_species_class: 'generic_broadleaf' | 'native_shade_neem_banyan' | 'palm_low_shade';
  roof_area_m2: number;
  target_albedo: number;
  baseline_albedo: number;
  substrate_depth_cm: number;
  irrigated: boolean;
  corridor_length_km: number;
  corridor_width_m: number;
  surface_area_m2: number;
  surface_material: 'permeable_paver' | 'high_albedo_pavement' | 'vegetated_grid';
}

export interface CoolScenarioRecord {
  scenario_id: string;
  version: number;
  name: string;
  locality_id: string | null;
  growth_horizon: GrowthHorizon;
  interventions: InterventionConfig[];
  created_utc: string;
  updated_utc: string;
}

export interface CoolCellResult {
  row: number;
  col: number;
  lat: number;
  lon: number;
  locality_id: string;
  in_target_area: boolean;
  baseline_lst_c: number;
  scenario_lst_c: number;
  lst_delta_c: number;
}

export interface CoolSimulationResult {
  scenario_id: string;
  scenario_name: string;
  growth_horizon: GrowthHorizon;
  classification: string;
  baseline: {
    locality_id: string;
    total_area_km2: number;
    eligible_roof_m2: number;
    eligible_open_m2: number;
    baseline_lst_c: number;
    baseline_air_temp_c: number;
    existing_vegetation_pct: number;
    impervious_pct: number;
  };
  conflicts_and_warnings: string[];
  urban_environment: {
    area_selected_km2: number;
    existing_vegetation_pct: number;
    proposed_vegetation_pct: number;
    treated_cool_roof_m2: number;
    treated_green_roof_m2: number;
    new_shade_coverage_m2: number;
    permeable_surface_m2: number;
  };
  thermal_indicators: {
    baseline_lst_c: number;
    scenario_lst_c: number;
    lst_delta_c: number;
    baseline_air_temp_c: number;
    scenario_air_temp_c: number;
    air_temp_delta_c: number;
    air_temp_note: string;
  };
  environmental_indicators: {
    surviving_trees_at_horizon: number;
    green_connectivity_gain: number;
    shortwave_energy_rejected_kw: number;
    stormwater_retention_liters_25mm: number;
  };
  financial_indicators: {
    currency: string;
    initial_investment_inr: number;
    annual_maintenance_inr: number;
    lifecycle_cost_inr: number;
    cost_per_treated_m2_inr: number | null;
    cost_per_tree_inr: number | null;
    cost_note: string;
  };
  uncertainty: {
    n_monte_carlo_samples: number;
    lst_delta_median_c: number;
    lst_delta_p10_c: number;
    lst_delta_p90_c: number;
    energy_rejected_median_kw: number;
    cost_p10_inr: number;
    cost_p90_inr: number;
    uncertainty_source: string;
    major_contributors: string[];
  };
  research_integrity: {
    predict_lst_model_id: string;
    predict_air_model_id: string;
    validation_status: string;
    limitations: string[];
  };
  cells: CoolCellResult[];
}

export interface CostAssumptionItem {
  unit: string;
  install_cost_inr: number;
  annual_maintenance_inr: number;
  lifetime_years: number;
  note: string;
}

export interface ScenarioComparisonRow {
  scenario_id: string;
  scenario_name: string;
  locality_id: string;
  growth_horizon: string;
  lst_delta_c: number;
  air_temp_delta_c: number;
  uncertainty_p10_c: number;
  uncertainty_p90_c: number;
  new_shade_m2: number;
  treated_cool_roof_m2: number;
  treated_green_roof_m2: number;
  stormwater_retained_l: number;
  initial_investment_inr: number;
  annual_maintenance_inr: number;
  lifecycle_cost_inr: number;
}
