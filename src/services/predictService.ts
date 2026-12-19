import type {
  ExperimentRecord,
  FusionComparisonResult,
  ModelAlgorithm,
  ModelRegistryEntry,
  PredictionMapResponse,
  TargetVariable,
  ValidationMethod,
} from '../types/predict';

const RAW_BASE =
  (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? 'http://localhost:8000/api/v1';
const API_PREDICT_ROOT = RAW_BASE.replace(/\/api\/v1\/?$/, '') + '/api/prediction';

async function fetchJson<T>(url: string, init?: RequestInit, timeoutMs = 8000): Promise<T> {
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

export async function fetchPredictionMap(
  target: TargetVariable,
  modelId?: string | null
): Promise<PredictionMapResponse> {
  const qs = new URLSearchParams({ target_variable: target });
  if (modelId) qs.set('model_id', modelId);
  return fetchJson<PredictionMapResponse>(`${API_PREDICT_ROOT}/map?${qs.toString()}`);
}

export async function fetchRegisteredModels(): Promise<ModelRegistryEntry[]> {
  return fetchJson<ModelRegistryEntry[]>(`${API_PREDICT_ROOT}/models`);
}

export async function fetchFusionComparison(
  target: TargetVariable,
  validation: ValidationMethod
): Promise<FusionComparisonResult> {
  return fetchJson<FusionComparisonResult>(
    `${API_PREDICT_ROOT}/compare?target_variable=${target}&validation_method=${validation}`
  );
}

export async function startTrainingJobRemote(params: {
  target_variable: TargetVariable;
  model_type: ModelAlgorithm;
  validation_method: ValidationMethod;
  include_sensor_features: boolean;
}): Promise<{ job_id: string; status: string }> {
  return fetchJson(`${API_PREDICT_ROOT}/train`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
}

export async function fetchTrainingStatus(jobId: string): Promise<{
  job_id: string;
  status: string;
  model_id?: string | null;
  error?: string | null;
}> {
  return fetchJson(`${API_PREDICT_ROOT}/status/${jobId}`);
}

export async function runResearchExperimentsRemote(): Promise<ExperimentRecord[]> {
  return fetchJson<ExperimentRecord[]>(`${API_PREDICT_ROOT}/experiments/run`, {
    method: 'POST',
  }, 20000);
}

export async function fetchExperimentsRemote(): Promise<ExperimentRecord[]> {
  return fetchJson<ExperimentRecord[]>(`${API_PREDICT_ROOT}/experiments`);
}
