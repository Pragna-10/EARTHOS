import type {
  CoolScenarioRecord,
  CoolSimulationResult,
  CostAssumptionItem,
  GrowthHorizon,
  InterventionConfig,
  ScenarioComparisonRow,
} from '../types/cool';

const RAW_BASE =
  (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? 'http://localhost:8000/api/v1';
const API_COOL_ROOT = RAW_BASE.replace(/\/api\/v1\/?$/, '') + '/api/cool';

async function fetchJson<T>(url: string, init?: RequestInit, timeoutMs = 12000): Promise<T> {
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

export async function fetchCoolScenarios(): Promise<CoolScenarioRecord[]> {
  return fetchJson<CoolScenarioRecord[]>(`${API_COOL_ROOT}/scenarios`);
}

export async function createCoolScenarioRemote(payload: {
  name: string;
  locality_id: string | null;
  growth_horizon: GrowthHorizon;
  interventions: InterventionConfig[];
}): Promise<CoolScenarioRecord> {
  return fetchJson<CoolScenarioRecord>(`${API_COOL_ROOT}/scenarios`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

export async function updateCoolScenarioRemote(
  scenarioId: string,
  payload: Partial<CoolScenarioRecord>
): Promise<CoolScenarioRecord> {
  return fetchJson<CoolScenarioRecord>(`${API_COOL_ROOT}/scenarios/${scenarioId}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

export async function simulateCoolScenarioRemote(
  scenarioId: string,
  growthHorizon?: GrowthHorizon
): Promise<CoolSimulationResult> {
  return fetchJson<CoolSimulationResult>(`${API_COOL_ROOT}/scenarios/${scenarioId}/simulate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(growthHorizon ? { growth_horizon: growthHorizon } : {}),
  });
}

export async function compareCoolScenariosRemote(scenarioIds: string[]): Promise<{
  scenarios: ScenarioComparisonRow[];
  tradeoff_note: string;
}> {
  return fetchJson(`${API_COOL_ROOT}/scenarios/compare`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ scenario_ids: scenarioIds }),
  });
}

export async function fetchCostAssumptionsRemote(): Promise<Record<string, CostAssumptionItem>> {
  return fetchJson(`${API_COOL_ROOT}/cost-assumptions`);
}

export async function updateCostAssumptionsRemote(
  updates: Record<string, Partial<CostAssumptionItem>>
): Promise<Record<string, CostAssumptionItem>> {
  return fetchJson(`${API_COOL_ROOT}/cost-assumptions`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(updates),
  });
}
