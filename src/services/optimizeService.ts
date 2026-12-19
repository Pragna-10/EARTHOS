import type {
  OptimizationObjective,
  OptimizationResult,
  SensitivityReport,
} from '../types/optimize';

const RAW_BASE =
  (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? 'http://localhost:8000/api/v1';
const API_OPT_ROOT = RAW_BASE.replace(/\/api\/v1\/?$/, '') + '/api/optimize';

async function fetchJson<T>(url: string, init?: RequestInit, timeoutMs = 15000): Promise<T> {
  const controller = new AbortController();
  const id = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...init, signal: controller.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return (await res.json()) as T;
  } finally {
    window.clearTimeout(id);
  }
}

export async function runOptimizationRemote(params: {
  budget_inr: number;
  objective: OptimizationObjective;
  min_localities_covered: number;
  require_intervention_diversity: boolean;
  target_shade_m2: number;
  excluded_candidate_ids: string[];
}): Promise<OptimizationResult> {
  return fetchJson<OptimizationResult>(`${API_OPT_ROOT}/run`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
}

export async function runSensitivityRemote(params: {
  budget_inr: number;
  objective: OptimizationObjective;
  min_localities_covered: number;
  require_intervention_diversity: boolean;
}): Promise<SensitivityReport> {
  return fetchJson<SensitivityReport>(`${API_OPT_ROOT}/sensitivity`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
}

export async function approveAndSaveOptResult(resultId: string): Promise<{ cool_scenario_id: string }> {
  return fetchJson(`${API_OPT_ROOT}/results/${resultId}/save`, { method: 'POST' });
}

export async function exportOptGeoJson(resultId: string): Promise<Blob> {
  const res = await fetch(`${API_OPT_ROOT}/results/${resultId}/export`, { method: 'POST' });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.blob();
}
