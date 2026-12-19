import { create } from 'zustand';
import {
  fetchExperimentsRemote,
  fetchFusionComparison,
  fetchPredictionMap,
  fetchRegisteredModels,
  fetchTrainingStatus,
  runResearchExperimentsRemote,
  startTrainingJobRemote,
} from '../services/predictService';
import type {
  ExperimentRecord,
  FusionComparisonResult,
  ModelAlgorithm,
  ModelRegistryEntry,
  PredictionCellOut,
  PredictionMapResponse,
  TargetVariable,
  ValidationMethod,
} from '../types/predict';

interface PredictState {
  loading: boolean;
  trainingJobStatus: string | null;
  trainingInProgress: boolean;
  runningExperiments: boolean;
  backendOnline: boolean;
  errorMsg: string | null;

  targetVariable: TargetVariable;
  selectedModelType: ModelAlgorithm;
  selectedValidation: ValidationMethod;
  includeSensorFeatures: boolean;
  selectedModelId: string | null;
  mapLayerMode: 'prediction' | 'uncertainty' | 'coverage';

  models: ModelRegistryEntry[];
  predictionMap: PredictionMapResponse | null;
  fusionComparison: FusionComparisonResult | null;
  experiments: ExperimentRecord[];
  inspectedCell: PredictionCellOut | null;

  loadPredictWorkspace: () => Promise<void>;
  setTargetVariable: (target: TargetVariable) => Promise<void>;
  setSelectedModelType: (m: ModelAlgorithm) => void;
  setSelectedValidation: (v: ValidationMethod) => void;
  setIncludeSensorFeatures: (v: boolean) => void;
  setSelectedModelId: (id: string | null) => Promise<void>;
  setMapLayerMode: (mode: 'prediction' | 'uncertainty' | 'coverage') => void;
  setInspectedCell: (cell: PredictionCellOut | null) => void;
  startTraining: () => Promise<void>;
  runExperiments: () => Promise<void>;
}

export const usePredictStore = create<PredictState>((set, get) => ({
  loading: false,
  trainingJobStatus: null,
  trainingInProgress: false,
  runningExperiments: false,
  backendOnline: false,
  errorMsg: null,

  targetVariable: 'lst_c',
  selectedModelType: 'random_forest',
  selectedValidation: 'spatial_block',
  includeSensorFeatures: true,
  selectedModelId: null,
  mapLayerMode: 'prediction',

  models: [],
  predictionMap: null,
  fusionComparison: null,
  experiments: [],
  inspectedCell: null,

  loadPredictWorkspace: async () => {
    set({ loading: true, errorMsg: null });
    try {
      const target = get().targetVariable;
      const [predMap, models, fusion, exps] = await Promise.all([
        fetchPredictionMap(target, get().selectedModelId),
        fetchRegisteredModels(),
        fetchFusionComparison('air_temp_c', get().selectedValidation),
        fetchExperimentsRemote(),
      ]);
      set({
        loading: false,
        backendOnline: true,
        predictionMap: predMap,
        models,
        selectedModelId: predMap.model_id,
        fusionComparison: fusion,
        experiments: exps,
        inspectedCell: predMap.cells[136] ?? predMap.cells[0] ?? null,
      });
    } catch {
      set({
        loading: false,
        backendOnline: false,
        errorMsg:
          'EARTHOS PREDICT requires the local FastAPI ML backend running on port 8000 (uvicorn main:app --port 8000).',
      });
    }
  },

  setTargetVariable: async (target) => {
    set({ targetVariable: target, selectedModelId: null });
    await get().loadPredictWorkspace();
  },

  setSelectedModelType: (selectedModelType) => set({ selectedModelType }),
  setSelectedValidation: (selectedValidation) => set({ selectedValidation }),
  setIncludeSensorFeatures: (includeSensorFeatures) => set({ includeSensorFeatures }),

  setSelectedModelId: async (id) => {
    set({ selectedModelId: id });
    try {
      const predMap = await fetchPredictionMap(get().targetVariable, id);
      set({ predictionMap: predMap });
    } catch {
      // ignore
    }
  },

  setMapLayerMode: (mapLayerMode) => set({ mapLayerMode }),
  setInspectedCell: (inspectedCell) => set({ inspectedCell }),

  startTraining: async () => {
    if (get().trainingInProgress) return;
    set({ trainingInProgress: true, trainingJobStatus: 'queued', errorMsg: null });
    try {
      const job = await startTrainingJobRemote({
        target_variable: get().targetVariable,
        model_type: get().selectedModelType,
        validation_method: get().selectedValidation,
        include_sensor_features: get().includeSensorFeatures,
      });

      const poll = async () => {
        const st = await fetchTrainingStatus(job.job_id);
        set({ trainingJobStatus: st.status });
        if (st.status === 'completed') {
          set({ trainingInProgress: false, selectedModelId: st.model_id ?? null });
          await get().loadPredictWorkspace();
          return;
        }
        if (st.status === 'failed') {
          set({ trainingInProgress: false, errorMsg: st.error ?? 'Training failed' });
          return;
        }
        window.setTimeout(poll, 500);
      };
      window.setTimeout(poll, 400);
    } catch {
      set({ trainingInProgress: false, trainingJobStatus: 'failed' });
    }
  },

  runExperiments: async () => {
    set({ runningExperiments: true, errorMsg: null });
    try {
      const exps = await runResearchExperimentsRemote();
      set({ experiments: exps, runningExperiments: false });
    } catch {
      set({ runningExperiments: false });
    }
  },
}));
