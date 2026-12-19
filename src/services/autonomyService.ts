import type {
  AgentTaskRecord,
  ApprovalRequest,
  DecisionWeights,
  ProjectMemoryItem,
} from '../types/autonomy';

const RAW_BASE =
  (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? 'http://localhost:8000/api/v1';
const API_AGENT_ROOT = RAW_BASE.replace(/\/api\/v1\/?$/, '') + '/api/agent';

async function fetchJson<T>(url: string, init?: RequestInit, timeoutMs = 10000): Promise<T> {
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

export async function startAgentInvestigation(payload: {
  query: string;
  target_variable: 'lst_c' | 'air_temp_c';
  budget_inr: number | null;
  weights: DecisionWeights;
}): Promise<AgentTaskRecord> {
  return fetchJson<AgentTaskRecord>(`${API_AGENT_ROOT}/investigate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

export async function fetchAgentTask(taskId: string): Promise<AgentTaskRecord> {
  return fetchJson<AgentTaskRecord>(`${API_AGENT_ROOT}/tasks/${taskId}`);
}

export async function fetchAllAgentTasks(): Promise<AgentTaskRecord[]> {
  return fetchJson<AgentTaskRecord[]>(`${API_AGENT_ROOT}/tasks`);
}

export async function fetchApprovals(): Promise<ApprovalRequest[]> {
  return fetchJson<ApprovalRequest[]>(`${API_AGENT_ROOT}/approvals`);
}

export async function approveActionRemote(approvalId: string): Promise<void> {
  await fetchJson(`${API_AGENT_ROOT}/approvals/${approvalId}/approve`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ note: 'Approved in EARTHOS AI Command' }),
  });
}

export async function rejectActionRemote(approvalId: string): Promise<void> {
  await fetchJson(`${API_AGENT_ROOT}/approvals/${approvalId}/reject`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ note: 'Rejected in EARTHOS AI Command' }),
  });
}

export async function fetchProjectMemory(): Promise<ProjectMemoryItem[]> {
  return fetchJson<ProjectMemoryItem[]>(`${API_AGENT_ROOT}/memory`);
}

export async function deleteProjectMemoryRemote(memoryId: string): Promise<void> {
  await fetchJson(`${API_AGENT_ROOT}/memory/${memoryId}`, { method: 'DELETE' });
}

export async function exportAgentReportBlob(reportId: string, format: string): Promise<Blob> {
  const res = await fetch(`${API_AGENT_ROOT}/reports/${reportId}/export`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ format }),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.blob();
}
