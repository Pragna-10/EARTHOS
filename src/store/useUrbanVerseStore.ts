import { create } from 'zustand';
import {
  FALLBACK_AQ_STATIONS,
  FALLBACK_CITIES,
  FALLBACK_LOCALITIES,
  FALLBACK_WEATHER,
  generateFallbackBuildings,
  generateFallbackThermalGrid,
  runFallbackSimulation,
} from '../data/kolkataFallback';
import {
  executeSimulation,
  loadUrbanVerseBootstrap,
  saveScenarioRemote,
} from '../services/urbanverseService';
import type {
  AirQualityStation,
  BuildingFeature,
  CitySummary,
  HeatmapDisplayMode,
  LocalityInfo,
  SimulationOutcome,
  SimulationParams,
  ThermalCell,
  UrbanLayers,
  WeatherSnapshot,
} from '../types/urbanverse';

const DEFAULT_PARAMS: SimulationParams = {
  name: 'Custom Urban Scenario',
  city_id: 'kolkata',
  target_locality_id: null,
  tree_cover_delta_pct: 0,
  planting_zone: 'all',
  cool_roof_pct: 0,
  building_density_mode: 'existing',
  green_corridors: false,
  water_restoration: false,
};

interface UrbanVerseState {
  initialized: boolean;
  loading: boolean;
  backendConnected: boolean;
  activeCityId: string;
  selectedDate: string;

  cities: CitySummary[];
  localities: LocalityInfo[];
  selectedLocalityId: string;
  buildings: BuildingFeature[];
  thermalCells: ThermalCell[];
  airQuality: AirQualityStation[];
  weather: WeatherSnapshot;

  layers: UrbanLayers;
  heatmapMode: HeatmapDisplayMode;
  simulationParams: SimulationParams;
  activeSimulation: SimulationOutcome | null;
  savedScenarios: SimulationOutcome[];
  comparisonOpen: boolean;

  bootstrap: () => Promise<void>;
  setActiveCity: (cityId: string) => void;
  setSelectedLocality: (localityId: string) => void;
  setSelectedDate: (date: string) => void;
  toggleUrbanLayer: (layer: keyof UrbanLayers) => void;
  setHeatmapMode: (mode: HeatmapDisplayMode) => void;
  updateSimulationParams: (partial: Partial<SimulationParams>) => void;
  runSimulation: () => Promise<void>;
  saveCurrentScenario: (customName?: string) => Promise<void>;
  loadScenario: (scenario: SimulationOutcome) => void;
  resetSimulation: () => void;
  setComparisonOpen: (open: boolean) => void;
}

const initialCells = generateFallbackThermalGrid(16);
const initialBuildings = generateFallbackBuildings();
const initialBaseline = runFallbackSimulation(
  { ...DEFAULT_PARAMS, name: 'Scenario A: Existing City Baseline' },
  initialCells
);
const initialTreeScenario = runFallbackSimulation(
  { ...DEFAULT_PARAMS, name: 'Scenario B: +20% Tree Canopy', tree_cover_delta_pct: 20 },
  initialCells
);
const initialCoolScenario = runFallbackSimulation(
  {
    ...DEFAULT_PARAMS,
    name: 'Scenario C: 50% Cool Roofs + Green Corridors',
    tree_cover_delta_pct: 10,
    cool_roof_pct: 50,
    green_corridors: true,
    water_restoration: true,
  },
  initialCells
);

export const useUrbanVerseStore = create<UrbanVerseState>((set, get) => ({
  initialized: false,
  loading: false,
  backendConnected: false,
  activeCityId: 'kolkata',
  selectedDate: '2026-12-19',

  cities: FALLBACK_CITIES,
  localities: FALLBACK_LOCALITIES,
  selectedLocalityId: 'central-kolkata',
  buildings: initialBuildings,
  thermalCells: initialCells,
  airQuality: FALLBACK_AQ_STATIONS,
  weather: FALLBACK_WEATHER,

  layers: {
    temperature: true,
    vegetation: true,
    airQuality: true,
    weather: true,
    buildings: true,
    roads: true,
    water: true,
    sensors: true,
    prediction: false,
  },

  heatmapMode: 'simulated',
  simulationParams: DEFAULT_PARAMS,
  activeSimulation: initialBaseline,
  savedScenarios: [initialBaseline, initialTreeScenario, initialCoolScenario],
  comparisonOpen: false,

  bootstrap: async () => {
    if (get().initialized || get().loading) return;
    set({ loading: true });
    const data = await loadUrbanVerseBootstrap();
    const sim = runFallbackSimulation(get().simulationParams, data.thermalCells);
    set({
      initialized: true,
      loading: false,
      backendConnected: data.backendConnected,
      cities: data.cities,
      localities: data.localities,
      buildings: data.buildings,
      thermalCells: data.thermalCells,
      airQuality: data.airQuality,
      weather: data.weather,
      activeSimulation: sim,
    });
  },

  setActiveCity: (cityId) => set({ activeCityId: cityId }),
  setSelectedLocality: (localityId) => set({ selectedLocalityId: localityId }),
  setSelectedDate: (date) => set({ selectedDate: date }),

  toggleUrbanLayer: (layer) =>
    set((s) => ({
      layers: { ...s.layers, [layer]: !s.layers[layer] },
    })),

  setHeatmapMode: (mode) => set({ heatmapMode: mode }),

  updateSimulationParams: (partial) =>
    set((s) => ({
      simulationParams: { ...s.simulationParams, ...partial },
    })),

  runSimulation: async () => {
    const { simulationParams, thermalCells } = get();
    const outcome = await executeSimulation(simulationParams, thermalCells);
    set({ activeSimulation: outcome, heatmapMode: 'simulated' });
  },

  saveCurrentScenario: async (customName) => {
    const { simulationParams, thermalCells } = get();
    const paramsToSave = {
      ...simulationParams,
      name: customName?.trim() || simulationParams.name || `Scenario ${Date.now().toString().slice(-4)}`,
    };
    const saved = await saveScenarioRemote(paramsToSave, thermalCells);
    set((s) => ({
      activeSimulation: saved,
      savedScenarios: [...s.savedScenarios, saved],
    }));
  },

  loadScenario: (scenario) =>
    set({
      simulationParams: scenario.params,
      activeSimulation: scenario,
      heatmapMode: 'simulated',
    }),

  resetSimulation: () => {
    const outcome = runFallbackSimulation(DEFAULT_PARAMS, get().thermalCells);
    set({
      simulationParams: DEFAULT_PARAMS,
      activeSimulation: outcome,
      heatmapMode: 'baseline',
    });
  },

  setComparisonOpen: (open) => set({ comparisonOpen: open }),
}));
