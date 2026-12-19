export interface DecisionWeights {
  heat_exposure: number;
  vegetation_deficit: number;
  urban_morphology: number;
  data_confidence: number;
  cost_efficiency: number;
}

export interface ToolExecutionRecord {
  call_id: string;
  tool_name: string;
  arguments: Record<string, unknown>;
  status: 'success' | 'failed' | 'rejected';
  data_source: string;
  timestamp_utc: string;
  warnings: string[];
  summary: string;
}

export interface EvidenceClaim {
  claim_id: string;
  claim: string;
  supporting_data: string;
  data_source: string;
  acquisition_date: string;
  calculation_or_model: string;
  uncertainty_or_confidence: string;
  limitations: string;
}

export interface RecommendationItem {
  rank: number;
  locality_id: string;
  locality_name: string;
  composite_score: number;
  component_scores: Record<string, number>;
  recommended_intervention: string;
  estimated_cost_inr: number;
  expected_lst_delta_c: number;
  uncertainty_p10_p90: string;
  evidence_quality: string;
  reason: string;
}

export interface ApprovalRequest {
  approval_id: string;
  task_id: string;
  action_type: string;
  description: string;
  status: 'pending' | 'approved' | 'rejected';
  created_utc: string;
  resolved_utc?: string | null;
  resolution_note?: string | null;
}

export interface AgentTaskRecord {
  task_id: string;
  query: string;
  mode: string;
  status: 'queued' | 'running' | 'completed' | 'cancelled' | 'failed';
  current_stage: string;
  stages_completed: string[];
  plan_steps: string[];
  tool_calls: ToolExecutionRecord[];
  evidence: EvidenceClaim[];
  recommendations: RecommendationItem[];
  research_gaps: string[];
  pending_approvals: ApprovalRequest[];
  report_id?: string | null;
  created_utc: string;
  completed_utc?: string | null;
  error?: string | null;
}

export interface ProjectMemoryItem {
  memory_id: string;
  category: string;
  key: string;
  value: string;
  source_type: string;
  updated_utc: string;
}
