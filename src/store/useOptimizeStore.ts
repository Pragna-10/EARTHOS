import { create } from 'zustand';
import {
  approveAndSaveOptResult,
  exportOptGeoJson,
  runOptimizationRemote,
  runSensitivityRemote,
} from '../services/optimizeService';
import type {
  OptimizationObjective,
  OptimizationResult,
  SensitivityReport,
} from '../types/optimize';

interface OptimizeState {
  running: boolean;
  runningSensitivity: boolean;
  errorMsg: string | null;

  budgetInr: number;
  objective: OptimizationObjective;
  minLocalities: number;
  requireDiversity: boolean;
  targetShadeM2: number;
  excludedIds: string[];

  result: OptimizationResult | null;
  sensitivity: SensitivityReport | null;
  savedCoolId: string | null;

  setBudgetInr: (b: number) => void;
  setObjective: (o: OptimizationObjective) => void;
  setMinLocalities: (n: number) => void;
  setRequireDiversity: (v: boolean) => void;
  setTargetShadeM2: (v: number) => void;
  toggleExcludeCandidate: (cid: string) => void;
  runOptimization: () => Promise<void>;
  runSensitivity: () => Promise<void>;
  approveAndSave: () => Promise<void>;
  exportGeoJson: () => Promise<void>;
}

export const useOptimizeStore = create<OptimizeState>((set, get) => ({
  running: false,
  runningSensitivity: false,
  errorMsg: null,

  budgetInr: 500000,
  objective: 'balanced',
  minLocalities: 2,
  requireDiversity: true,
  targetShadeM2: 1500,
  excludedIds: [],

  result: null,
  sensitivity: null,
  savedCoolId: null,

  setBudgetInr: (budgetInr) => set({ budgetInr }),
  setObjective: (objective) => set({ objective }),
  setMinLocalities: (minLocalities) => set({ minLocalities }),
  setRequireDiversity: (requireDiversity) => set({ requireDiversity }),
  setTargetShadeM2: (targetShadeM2) => set({ targetShadeM2 }),

  toggleExcludeCandidate: (cid) =>
    set((s) => ({
      excludedIds: s.excludedIds.includes(cid)
        ? s.excludedIds.filter((x) => x !== cid)
        : [...s.excludedIds, cid],
    })),

  runOptimization: async () => {
    set({ running: true, errorMsg: null, savedCoolId: null });
    try {
      const res = await runOptimizationRemote({
        budget_inr: get().budgetInr,
        objective: get().objective,
        min_localities_covered: get().minLocalities,
        require_intervention_diversity: get().requireDiversity,
        target_shade_m2: get().targetShadeM2,
        excluded_candidate_ids: get().excludedIds,
      });
      set({ result: res, running: false });
    } catch {
      set({
        running: false,
        errorMsg:
          'EARTHOS OPTIMIZE requires the local FastAPI backend running on port 8000 (uvicorn main:app --port 8000).',
      });
    }
  },

  runSensitivity: async () => {
    set({ runningSensitivity: true });
    try {
      const sens = await runSensitivityRemote({
        budget_inr: get().budgetInr,
        objective: get().objective,
        min_localities_covered: get().minLocalities,
        require_intervention_diversity: get().requireDiversity,
      });
      set({ sensitivity: sens, runningSensitivity: false });
    } catch {
      set({ runningSensitivity: false });
    }
  },

  approveAndSave: async () => {
    const id = get().result?.result_id;
    if (!id) return;
    const out = await approveAndSaveOptResult(id);
    set((s) => ({
      savedCoolId: out.cool_scenario_id,
      result: s.result ? { ...s.result, approval_status: 'approved' } : null,
    }));
  },

  exportGeoJson: async () => {
    const id = get().result?.result_id;
    if (!id) return;
    const blob = await exportOptGeoJson(id);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${id}.geojson`;
    a.click();
    URL.revokeObjectURL(url);
  },
}));
