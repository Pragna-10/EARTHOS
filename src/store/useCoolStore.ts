import { create } from 'zustand';
import {
  compareCoolScenariosRemote,
  createCoolScenarioRemote,
  fetchCoolScenarios,
  fetchCostAssumptionsRemote,
  simulateCoolScenarioRemote,
  updateCoolScenarioRemote,
  updateCostAssumptionsRemote,
} from '../services/coolService';
import type {
  CoolScenarioRecord,
  CoolSimulationResult,
  CostAssumptionItem,
  GrowthHorizon,
  InterventionConfig,
  InterventionType,
  ScenarioComparisonRow,
} from '../types/cool';

interface CoolState {
  loading: boolean;
  simulating: boolean;
  errorMsg: string | null;

  scenarios: CoolScenarioRecord[];
  activeScenarioId: string | null;
  activeResult: CoolSimulationResult | null;
  costAssumptions: Record<string, CostAssumptionItem>;

  viewMode: 'difference' | 'split' | 'swipe';
  swipePercent: number;
  compareModalOpen: boolean;
  costModalOpen: boolean;
  comparisonRows: ScenarioComparisonRow[];
  comparisonNote: string;

  loadCoolLab: () => Promise<void>;
  selectScenario: (scenarioId: string) => Promise<void>;
  setGrowthHorizon: (horizon: GrowthHorizon) => Promise<void>;
  setLocality: (localityId: string | null) => Promise<void>;
  addIntervention: (type: InterventionType) => Promise<void>;
  updateIntervention: (id: string, partial: Partial<InterventionConfig>) => Promise<void>;
  removeIntervention: (id: string) => Promise<void>;
  duplicateActiveScenario: () => Promise<void>;
  runSimulation: () => Promise<void>;
  setViewMode: (mode: 'difference' | 'split' | 'swipe') => void;
  setSwipePercent: (pct: number) => void;
  openComparison: () => Promise<void>;
  setCompareModalOpen: (open: boolean) => void;
  setCostModalOpen: (open: boolean) => void;
  saveCostAssumptions: (updates: Record<string, Partial<CostAssumptionItem>>) => Promise<void>;
}

function makeDefaultIntervention(type: InterventionType): InterventionConfig {
  const id = `int-${Date.now().toString(36)}`;
  const labels: Record<InterventionType, string> = {
    tree_planting: 'Urban Tree Planting (300 trees)',
    cool_roofs: 'Reflective Cool Roofs (20,000 m²)',
    green_roofs: 'Green Roofs (10,000 m²)',
    shaded_corridors: 'Shaded Pedestrian Corridor (2 km)',
    green_corridors: 'Urban Green Corridor (2.5 km)',
    permeable_surfaces: 'Permeable Pavement (15,000 m²)',
  };
  return {
    id,
    type,
    label: labels[type],
    tree_count: 300,
    mature_canopy_diameter_m: 7.5,
    survival_rate_pct: 78,
    tree_species_class: 'generic_broadleaf',
    roof_area_m2: type === 'green_roofs' ? 10000 : 20000,
    target_albedo: 0.72,
    baseline_albedo: 0.2,
    substrate_depth_cm: 15,
    irrigated: true,
    corridor_length_km: type === 'green_corridors' ? 2.5 : 2.0,
    corridor_width_m: 12,
    surface_area_m2: 15000,
    surface_material: 'permeable_paver',
  };
}

export const useCoolStore = create<CoolState>((set, get) => ({
  loading: false,
  simulating: false,
  errorMsg: null,

  scenarios: [],
  activeScenarioId: null,
  activeResult: null,
  costAssumptions: {},

  viewMode: 'difference',
  swipePercent: 50,
  compareModalOpen: false,
  costModalOpen: false,
  comparisonRows: [],
  comparisonNote: '',

  loadCoolLab: async () => {
    set({ loading: true, errorMsg: null });
    try {
      const [scenarios, costs] = await Promise.all([
        fetchCoolScenarios(),
        fetchCostAssumptionsRemote(),
      ]);
      const firstId = get().activeScenarioId ?? scenarios[0]?.scenario_id ?? null;
      set({ scenarios, costAssumptions: costs, activeScenarioId: firstId, loading: false });
      if (firstId) {
        await get().selectScenario(firstId);
      }
    } catch {
      set({
        loading: false,
        errorMsg:
          'EARTHOS COOL requires the local FastAPI backend running on port 8000 (uvicorn main:app --port 8000).',
      });
    }
  },

  selectScenario: async (scenarioId) => {
    set({ activeScenarioId: scenarioId, simulating: true, errorMsg: null });
    try {
      const res = await simulateCoolScenarioRemote(scenarioId);
      set({ activeResult: res, simulating: false });
    } catch {
      set({ simulating: false, errorMsg: 'Failed to simulate scenario.' });
    }
  },

  setGrowthHorizon: async (horizon) => {
    const id = get().activeScenarioId;
    if (!id) return;
    const updated = await updateCoolScenarioRemote(id, { growth_horizon: horizon });
    set((s) => ({
      scenarios: s.scenarios.map((sc) => (sc.scenario_id === id ? updated : sc)),
    }));
    await get().runSimulation();
  },

  setLocality: async (localityId) => {
    const id = get().activeScenarioId;
    if (!id) return;
    const updated = await updateCoolScenarioRemote(id, { locality_id: localityId });
    set((s) => ({
      scenarios: s.scenarios.map((sc) => (sc.scenario_id === id ? updated : sc)),
    }));
    await get().runSimulation();
  },

  addIntervention: async (type) => {
    const id = get().activeScenarioId;
    const active = get().scenarios.find((s) => s.scenario_id === id);
    if (!id || !active) return;
    const next = [...active.interventions, makeDefaultIntervention(type)];
    const updated = await updateCoolScenarioRemote(id, { interventions: next });
    set((s) => ({
      scenarios: s.scenarios.map((sc) => (sc.scenario_id === id ? updated : sc)),
    }));
    await get().runSimulation();
  },

  updateIntervention: async (intId, partial) => {
    const id = get().activeScenarioId;
    const active = get().scenarios.find((s) => s.scenario_id === id);
    if (!id || !active) return;
    const next = active.interventions.map((i) => (i.id === intId ? { ...i, ...partial } : i));
    const updated = await updateCoolScenarioRemote(id, { interventions: next });
    set((s) => ({
      scenarios: s.scenarios.map((sc) => (sc.scenario_id === id ? updated : sc)),
    }));
    await get().runSimulation();
  },

  removeIntervention: async (intId) => {
    const id = get().activeScenarioId;
    const active = get().scenarios.find((s) => s.scenario_id === id);
    if (!id || !active) return;
    const next = active.interventions.filter((i) => i.id !== intId);
    const updated = await updateCoolScenarioRemote(id, { interventions: next });
    set((s) => ({
      scenarios: s.scenarios.map((sc) => (sc.scenario_id === id ? updated : sc)),
    }));
    await get().runSimulation();
  },

  duplicateActiveScenario: async () => {
    const active = get().scenarios.find((s) => s.scenario_id === get().activeScenarioId);
    if (!active) return;
    const created = await createCoolScenarioRemote({
      name: `${active.name} (Copy)`,
      locality_id: active.locality_id,
      growth_horizon: active.growth_horizon,
      interventions: active.interventions,
    });
    set((s) => ({ scenarios: [created, ...s.scenarios], activeScenarioId: created.scenario_id }));
    await get().selectScenario(created.scenario_id);
  },

  runSimulation: async () => {
    const id = get().activeScenarioId;
    if (!id) return;
    set({ simulating: true });
    try {
      const res = await simulateCoolScenarioRemote(id);
      set({ activeResult: res, simulating: false });
    } catch {
      set({ simulating: false });
    }
  },

  setViewMode: (viewMode) => set({ viewMode }),
  setSwipePercent: (swipePercent) => set({ swipePercent }),

  openComparison: async () => {
    set({ compareModalOpen: true });
    const ids = get()
      .scenarios.slice(0, 5)
      .map((s) => s.scenario_id);
    if (ids.length === 0) return;
    try {
      const cmp = await compareCoolScenariosRemote(ids);
      set({ comparisonRows: cmp.scenarios, comparisonNote: cmp.tradeoff_note });
    } catch {
      // ignore
    }
  },

  setCompareModalOpen: (compareModalOpen) => set({ compareModalOpen }),
  setCostModalOpen: (costModalOpen) => set({ costModalOpen }),

  saveCostAssumptions: async (updates) => {
    const saved = await updateCostAssumptionsRemote(updates);
    set({ costAssumptions: saved, costModalOpen: false });
    await get().runSimulation();
  },
}));
