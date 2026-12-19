import { create } from 'zustand';
import {
  compareSatelliteScenes,
  processSatelliteScene,
  searchSatelliteCatalog,
} from '../services/satelliteService';
import type {
  ChangeDetectionResponse,
  RasterAnalysisResponse,
  SatelliteMission,
  SatelliteSceneMetadata,
  SatelliteSearchRequest,
  SpectralProduct,
} from '../types/satellite';

export const STUDY_REGIONS: Array<{
  id: string;
  name: string;
  bbox: [number, number, number, number];
}> = [
  { id: 'kolkata', name: 'Kolkata, West Bengal, India', bbox: [88.28, 22.46, 88.48, 22.65] },
  { id: 'delhi', name: 'Delhi NCR, India', bbox: [77.05, 28.45, 77.35, 28.75] },
  { id: 'mumbai', name: 'Mumbai, India', bbox: [72.77, 18.89, 72.99, 19.25] },
  { id: 'sundarbans', name: 'Sundarbans Delta, India', bbox: [88.65, 21.85, 89.05, 22.15] },
];

interface SatelliteState {
  searchParams: SatelliteSearchRequest;
  searching: boolean;
  processing: boolean;
  comparing: boolean;
  errorMsg: string | null;

  providerName: string;
  connectionStatus: 'CONNECTED_LIVE_STAC' | 'OFFLINE_NO_LIVE_CATALOG';
  searchNote: string;
  scenes: SatelliteSceneMetadata[];
  selectedSceneId: string | null;
  activeProduct: SpectralProduct;
  activeAnalysis: RasterAnalysisResponse | null;

  timeMachineOpen: boolean;
  earlierSceneId: string | null;
  laterSceneId: string | null;
  comparisonResult: ChangeDetectionResponse | null;
  swipePercent: number;

  // Pixel inspector
  inspectedPixel: { row: number; col: number; lat: number; lon: number; value: number | null } | null;

  // Shared bridge to UrbanVerse
  urbanVerseImportedAnalysis: RasterAnalysisResponse | null;

  updateSearchParams: (partial: Partial<SatelliteSearchRequest>) => void;
  runSearch: () => Promise<void>;
  selectScene: (sceneId: string) => Promise<void>;
  setActiveProduct: (product: SpectralProduct) => Promise<void>;
  setInspectedPixel: (
    px: { row: number; col: number; lat: number; lon: number; value: number | null } | null
  ) => void;
  setTimeMachineOpen: (open: boolean) => void;
  setEarlierSceneId: (id: string) => void;
  setLaterSceneId: (id: string) => void;
  setSwipePercent: (pct: number) => void;
  runTimeMachineComparison: () => Promise<void>;
  pushAnalysisToUrbanVerse: () => void;
}

export const useSatelliteStore = create<SatelliteState>((set, get) => ({
  searchParams: {
    city_id: 'kolkata',
    bbox: [88.28, 22.46, 88.48, 22.65],
    start_date: '2024-01-01',
    end_date: '2026-12-19',
    mission: 'sentinel-2-l2a',
    max_cloud_cover: 25,
    limit: 12,
  },
  searching: false,
  processing: false,
  comparing: false,
  errorMsg: null,

  providerName: 'Not queried yet',
  connectionStatus: 'OFFLINE_NO_LIVE_CATALOG',
  searchNote: 'Click "Search STAC Catalog" to query live Sentinel-2 or Landsat acquisitions.',
  scenes: [],
  selectedSceneId: null,
  activeProduct: 'ndvi',
  activeAnalysis: null,

  timeMachineOpen: false,
  earlierSceneId: null,
  laterSceneId: null,
  comparisonResult: null,
  swipePercent: 50,

  inspectedPixel: null,
  urbanVerseImportedAnalysis: null,

  updateSearchParams: (partial) =>
    set((s) => ({
      searchParams: { ...s.searchParams, ...partial },
    })),

  runSearch: async () => {
    set({ searching: true, errorMsg: null });
    const res = await searchSatelliteCatalog(get().searchParams);
    const firstId = res.scenes[0]?.scene_id ?? null;
    const lastId = res.scenes[res.scenes.length - 1]?.scene_id ?? firstId;

    set({
      searching: false,
      providerName: res.provider,
      connectionStatus: res.connection_status,
      searchNote: res.note,
      scenes: res.scenes,
      selectedSceneId: firstId,
      laterSceneId: firstId,
      earlierSceneId: lastId,
    });

    if (firstId) {
      await get().selectScene(firstId);
    }
  },

  selectScene: async (sceneId) => {
    const scene = get().scenes.find((s) => s.scene_id === sceneId);
    if (!scene) return;
    set({ selectedSceneId: sceneId, processing: true, errorMsg: null, inspectedPixel: null });
    try {
      const analysis = await processSatelliteScene({
        scene_id: scene.scene_id,
        mission: scene.mission,
        acquisition_date: scene.acquisition_date,
        cloud_cover_pct: scene.cloud_cover_pct,
        product: get().activeProduct,
        bbox: get().searchParams.bbox,
      });
      set({ activeAnalysis: analysis, processing: false });
    } catch {
      set({
        processing: false,
        errorMsg:
          'Raster processing requires the local FastAPI backend running on port 8000 (uvicorn main:app --port 8000).',
      });
    }
  },

  setActiveProduct: async (product) => {
    const nextMission: SatelliteMission =
      product === 'lst' ? 'landsat-c2-l2' : get().searchParams.mission;
    set((s) => ({
      activeProduct: product,
      searchParams: { ...s.searchParams, mission: nextMission },
    }));

    const selected = get().scenes.find((s) => s.scene_id === get().selectedSceneId);
    if (selected) {
      set({ processing: true, errorMsg: null, inspectedPixel: null });
      try {
        const analysis = await processSatelliteScene({
          scene_id: selected.scene_id,
          mission: product === 'lst' ? 'landsat-c2-l2' : selected.mission,
          acquisition_date: selected.acquisition_date,
          cloud_cover_pct: selected.cloud_cover_pct,
          product,
          bbox: get().searchParams.bbox,
        });
        set({ activeAnalysis: analysis, processing: false });
      } catch {
        set({
          processing: false,
          errorMsg: 'Raster processing requires the local FastAPI backend running on port 8000.',
        });
      }
    }
  },

  setInspectedPixel: (px) => set({ inspectedPixel: px }),
  setTimeMachineOpen: (open) => set({ timeMachineOpen: open }),
  setEarlierSceneId: (id) => set({ earlierSceneId: id }),
  setLaterSceneId: (id) => set({ laterSceneId: id }),
  setSwipePercent: (pct) => set({ swipePercent: pct }),

  runTimeMachineComparison: async () => {
    const { scenes, earlierSceneId, laterSceneId, searchParams } = get();
    const s1 = scenes.find((s) => s.scene_id === earlierSceneId) ?? scenes[scenes.length - 1];
    const s2 = scenes.find((s) => s.scene_id === laterSceneId) ?? scenes[0];
    if (!s1 || !s2) return;

    set({ comparing: true, errorMsg: null });
    try {
      const result = await compareSatelliteScenes({
        earlier_scene_id: s1.scene_id,
        earlier_date: s1.acquisition_date,
        later_scene_id: s2.scene_id,
        later_date: s2.acquisition_date,
        mission: searchParams.mission,
        index_type: 'ndvi',
        bbox: searchParams.bbox,
      });
      set({ comparisonResult: result, comparing: false });
    } catch {
      set({
        comparing: false,
        errorMsg: 'Change detection requires the local FastAPI backend running on port 8000.',
      });
    }
  },

  pushAnalysisToUrbanVerse: () => {
    const analysis = get().activeAnalysis;
    if (analysis) {
      set({ urbanVerseImportedAnalysis: analysis });
    }
  },
}));
