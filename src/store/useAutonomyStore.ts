import { create } from 'zustand';
import {
  approveActionRemote,
  deleteProjectMemoryRemote,
  exportAgentReportBlob,
  fetchAgentTask,
  fetchAllAgentTasks,
  fetchApprovals,
  fetchProjectMemory,
  rejectActionRemote,
  startAgentInvestigation,
} from '../services/autonomyService';
import type {
  AgentTaskRecord,
  ApprovalRequest,
  DecisionWeights,
  ProjectMemoryItem,
} from '../types/autonomy';

interface AutonomyState {
  loading: boolean;
  running: boolean;
  errorMsg: string | null;

  query: string;
  targetVariable: 'lst_c' | 'air_temp_c';
  budgetInr: number | null;
  weights: DecisionWeights;

  tasks: AgentTaskRecord[];
  activeTask: AgentTaskRecord | null;
  approvals: ApprovalRequest[];
  memory: ProjectMemoryItem[];

  setQuery: (q: string) => void;
  setTargetVariable: (t: 'lst_c' | 'air_temp_c') => void;
  setBudgetInr: (b: number | null) => void;
  updateWeight: (key: keyof DecisionWeights, val: number) => void;
  loadWorkspace: () => Promise<void>;
  runInvestigation: (customQuery?: string) => Promise<void>;
  approve: (approvalId: string) => Promise<void>;
  reject: (approvalId: string) => Promise<void>;
  deleteMemory: (memoryId: string) => Promise<void>;
  downloadReport: (format: 'html' | 'json' | 'csv' | 'geojson') => Promise<void>;
}

export const useAutonomyStore = create<AutonomyState>((set, get) => ({
  loading: false,
  running: false,
  errorMsg: null,

  query: 'Investigate the hottest neighbourhoods in Kolkata and recommend an affordable cooling strategy.',
  targetVariable: 'lst_c',
  budgetInr: 5000000,
  weights: {
    heat_exposure: 0.35,
    vegetation_deficit: 0.25,
    urban_morphology: 0.15,
    data_confidence: 0.15,
    cost_efficiency: 0.1,
  },

  tasks: [],
  activeTask: null,
  approvals: [],
  memory: [],

  setQuery: (query) => set({ query }),
  setTargetVariable: (targetVariable) => set({ targetVariable }),
  setBudgetInr: (budgetInr) => set({ budgetInr }),
  updateWeight: (key, val) =>
    set((s) => ({ weights: { ...s.weights, [key]: val } })),

  loadWorkspace: async () => {
    set({ loading: true, errorMsg: null });
    try {
      const [tasks, approvals, memory] = await Promise.all([
        fetchAllAgentTasks(),
        fetchApprovals(),
        fetchProjectMemory(),
      ]);
      set({
        loading: false,
        tasks,
        activeTask: get().activeTask ?? tasks[0] ?? null,
        approvals,
        memory,
      });
    } catch {
      set({
        loading: false,
        errorMsg:
          'EARTHOS AI COMMAND requires the local FastAPI backend running on port 8000 (uvicorn main:app --port 8000).',
      });
    }
  },

  runInvestigation: async (customQuery) => {
    const q = (customQuery ?? get().query).trim();
    if (!q || get().running) return;
    set({ query: q, running: true, errorMsg: null });
    try {
      const task = await startAgentInvestigation({
        query: q,
        target_variable: get().targetVariable,
        budget_inr: get().budgetInr,
        weights: get().weights,
      });
      set({ activeTask: task });

      const poll = async () => {
        const updated = await fetchAgentTask(task.task_id);
        set({ activeTask: updated });
        if (updated.status === 'completed' || updated.status === 'failed' || updated.status === 'cancelled') {
          set({ running: false });
          await get().loadWorkspace();
          return;
        }
        window.setTimeout(poll, 400);
      };
      window.setTimeout(poll, 350);
    } catch {
      set({ running: false, errorMsg: 'Failed to start autonomous investigation.' });
    }
  },

  approve: async (approvalId) => {
    await approveActionRemote(approvalId);
    await get().loadWorkspace();
  },

  reject: async (approvalId) => {
    await rejectActionRemote(approvalId);
    await get().loadWorkspace();
  },

  deleteMemory: async (memoryId) => {
    await deleteProjectMemoryRemote(memoryId);
    await get().loadWorkspace();
  },

  downloadReport: async (format) => {
    const reportId = get().activeTask?.report_id;
    if (!reportId) return;
    const blob = await exportAgentReportBlob(reportId, format);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${reportId}.${format}`;
    a.click();
    URL.revokeObjectURL(url);
  },
}));
