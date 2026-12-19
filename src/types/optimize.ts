export type OptimizationObjective =
  | 'thermal_adaptation'
  | 'environmental_cobenefits'
  | 'balanced'
  | 'minimum_cost'
  | 'equity_aware';

export interface SelectedAllocationItem {
  candidate_id: string;
  locality_id: string;
  locality_name: string;
  latitude: number;
  longitude: number;
  intervention_type: string;
  quantity: number;
  unit_name: string;
  initial_cost_inr: number;
  annual_maintenance_inr: number;
  lifecycle_cost_inr: number;
  shade_m2: number;
  stormwater_l: number;
  thermal_score: number;
  reason: string;
}

export interface StrategySummary {
  strategy_name: string;
  total_initial_cost_inr: number;
  annual_maintenance_inr: number;
  lifecycle_cost_inr: number;
  localities_covered: number;
  interventions_selected: number;
  total_shade_m2: number;
  total_stormwater_l: number;
  total_thermal_score: number;
  constraint_violations: string[];
}

export interface OptimizationResult {
  result_id: string;
  solver_name: string;
  solver_status: 'OPTIMAL' | 'FEASIBLE' | 'INFEASIBLE' | 'INVALID_INPUT';
  objective: OptimizationObjective;
  budget_inr: number;
  allocated_budget_inr: number;
  unallocated_budget_inr: number;
  annual_maintenance_inr: number;
  lifecycle_cost_inr: number;
  selected_allocations: SelectedAllocationItem[];
  rejected_count: number;
  summary: StrategySummary;
  baselines: StrategySummary[];
  binding_constraints: string[];
  infeasibility_reason?: string | null;
  explanation: string[];
  approval_status: 'pending_approval' | 'approved';
  created_utc: string;
}

export interface SensitivityReport {
  nominal_allocated_inr: number;
  cost_plus_20_pct_inr: number;
  remains_within_budget_at_plus_20_pct: boolean;
  monte_carlo_trials: number;
  budget_feasibility_rate_pct: number;
  budget_sweep: Array<{
    budget_inr: number;
    solver_status: string;
    allocated_inr: number;
    localities_covered: number;
    total_shade_m2: number;
    total_thermal_score: number;
  }>;
}
