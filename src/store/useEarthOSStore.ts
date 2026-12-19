import { create } from 'zustand';
import { DEMO_MARKERS, DEMO_NOTIFICATIONS, DEMO_PLANETARY_STATS } from '../data/demoMarkers';
import { fetchPlanetaryMarkers } from '../services/planetaryService';
import type {
  AppSettings,
  CameraPreset,
  ClickedLocationInfo,
  EarthMarker,
  GeoCoordinates,
  GlobeVisualMode,
  LayerVisibility,
  MarkerCategory,
  NavSectionId,
  PlanetaryStats,
  QualityPreset,
  SystemNotification,
} from '../types/earthos';

interface CameraCommand {
  lat: number;
  lon: number;
  distance?: number;
  nonce: number;
}

interface EarthOSState {
  activeSection: NavSectionId;
  sidebarCollapsed: boolean;
  rightPanelOpen: boolean;
  searchOpen: boolean;
  notificationsOpen: boolean;

  markers: EarthMarker[];
  planetaryStats: PlanetaryStats;
  notifications: SystemNotification[];
  selectedMarkerId: string | null;
  clickedLocation: ClickedLocationInfo | null;
  categoryFilter: MarkerCategory | 'all';

  cursorCoords: GeoCoordinates;
  cameraAltitudeKm: number;
  cameraZoomPct: number;
  activeCameraPreset: CameraPreset;
  cameraCommand: CameraCommand | null;
  zoomDeltaRequest: { delta: number; nonce: number } | null;

  layers: LayerVisibility;
  globeMode: GlobeVisualMode;
  timelineHourOffset: number; // -24 to 0 hours (DEMO)
  timelinePlaying: boolean;
  sunAngleOffsetDeg: number;
  textureLoadProgress: number;
  settings: AppSettings;

  setActiveSection: (section: NavSectionId) => void;
  toggleSidebar: () => void;
  toggleRightPanel: () => void;
  setSearchOpen: (open: boolean) => void;
  setNotificationsOpen: (open: boolean) => void;

  selectMarker: (markerId: string | null, flyTo?: boolean) => void;
  setClickedLocation: (info: ClickedLocationInfo | null) => void;
  setCategoryFilter: (category: MarkerCategory | 'all') => void;
  flyToCoordinates: (lat: number, lon: number, distance?: number) => void;
  applyCameraPreset: (preset: CameraPreset) => void;
  requestZoomStep: (delta: number) => void;

  setCursorCoords: (coords: GeoCoordinates) => void;
  setCameraTelemetry: (altitudeKm: number, zoomPct: number) => void;
  toggleLayer: (layer: keyof LayerVisibility) => void;
  setGlobeMode: (mode: GlobeVisualMode) => void;
  setTimelineHourOffset: (offset: number) => void;
  setTimelinePlaying: (playing: boolean) => void;
  setSunAngleOffsetDeg: (deg: number) => void;
  setTextureLoadProgress: (progress: number) => void;
  setQualityPreset: (preset: QualityPreset) => void;
  updateSettings: (partial: Partial<AppSettings>) => void;
  resetView: () => void;
  loadLiveMarkers: () => Promise<void>;
}

const CAMERA_PRESET_DISTANCES: Record<CameraPreset, { lat: number; lon: number; distance: number }> = {
  orbit: { lat: 22, lon: 12, distance: 4.9 },
  continent: { lat: 38, lon: -96, distance: 3.65 },
  regional: { lat: 46, lon: 8, distance: 3.1 },
  'close-orbit': { lat: 35.6, lon: 139.6, distance: 2.68 },
  global: { lat: 12, lon: 0, distance: 6.4 },
};

export const useEarthOSStore = create<EarthOSState>((set, get) => ({
  activeSection: 'command-center',
  sidebarCollapsed: false,
  rightPanelOpen: true,
  searchOpen: false,
  notificationsOpen: false,

  markers: DEMO_MARKERS,
  planetaryStats: DEMO_PLANETARY_STATS,
  notifications: DEMO_NOTIFICATIONS,
  selectedMarkerId: DEMO_MARKERS[0].id,
  clickedLocation: null,
  categoryFilter: 'all',

  cursorCoords: { lat: 29.56, lon: -95.09 },
  cameraAltitudeKm: 9238,
  cameraZoomPct: 48,
  activeCameraPreset: 'orbit',
  cameraCommand: null,
  zoomDeltaRequest: null,

  layers: {
    surface: true,
    markers: true,
    clouds: true,
    atmosphere: true,
    cityLights: true,
    dayNightLighting: true,
    graticule: true,
    equator: true,
    primeMeridian: true,
    arcs: true,
    autoRotate: true,
  },

  globeMode: 'natural',
  timelineHourOffset: 0,
  timelinePlaying: false,
  sunAngleOffsetDeg: 0,
  textureLoadProgress: 100,

  settings: {
    qualityPreset: 'balanced',
    highQualityGlobe: true,
    showCoordinatesHud: true,
    showDemoWatermark: true,
    autoRotateSpeed: 0.25,
    atmosphereIntensity: 0.95,
    gridOpacity: 0.16,
    units: 'metric',
  },

  setActiveSection: (section) => set({ activeSection: section }),
  toggleSidebar: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
  toggleRightPanel: () => set((s) => ({ rightPanelOpen: !s.rightPanelOpen })),
  setSearchOpen: (open) => set({ searchOpen: open, notificationsOpen: false }),
  setNotificationsOpen: (open) => set({ notificationsOpen: open, searchOpen: false }),

  selectMarker: (markerId, flyTo = true) => {
    const marker = get().markers.find((m) => m.id === markerId) ?? null;
    set((s) => ({
      selectedMarkerId: markerId,
      clickedLocation: marker ? null : s.clickedLocation,
      rightPanelOpen: markerId ? true : s.rightPanelOpen,
      cameraCommand:
        marker && flyTo
          ? {
              lat: marker.coordinates.lat,
              lon: marker.coordinates.lon,
              distance: 3.85,
              nonce: Date.now(),
            }
          : s.cameraCommand,
    }));
  },

  setClickedLocation: (info) =>
    set((s) => ({
      clickedLocation: info,
      selectedMarkerId: info ? null : s.selectedMarkerId,
      rightPanelOpen: info ? true : s.rightPanelOpen,
    })),

  setCategoryFilter: (category) => set({ categoryFilter: category }),

  flyToCoordinates: (lat, lon, distance = 3.9) =>
    set({
      cameraCommand: { lat, lon, distance, nonce: Date.now() },
    }),

  applyCameraPreset: (preset) => {
    const cfg = CAMERA_PRESET_DISTANCES[preset];
    const selected = get().markers.find((m) => m.id === get().selectedMarkerId);
    const lat = preset === 'regional' && selected ? selected.coordinates.lat : cfg.lat;
    const lon = preset === 'regional' && selected ? selected.coordinates.lon : cfg.lon;
    set({
      activeCameraPreset: preset,
      cameraCommand: { lat, lon, distance: cfg.distance, nonce: Date.now() },
    });
  },

  requestZoomStep: (delta) =>
    set({
      zoomDeltaRequest: { delta, nonce: Date.now() },
    }),

  setGlobeMode: (mode) => set({ globeMode: mode }),

  setCursorCoords: (coords) => set({ cursorCoords: coords }),

  setCameraTelemetry: (altitudeKm, zoomPct) =>
    set({ cameraAltitudeKm: altitudeKm, cameraZoomPct: zoomPct }),

  toggleLayer: (layer) =>
    set((s) => ({
      layers: {
        ...s.layers,
        [layer]: !s.layers[layer],
      },
    })),

  setTimelineHourOffset: (offset) => set({ timelineHourOffset: offset }),
  setTimelinePlaying: (playing) => set({ timelinePlaying: playing }),
  setSunAngleOffsetDeg: (deg) => set({ sunAngleOffsetDeg: deg }),
  setTextureLoadProgress: (progress) => set({ textureLoadProgress: progress }),

  setQualityPreset: (preset) =>
    set((s) => ({
      settings: {
        ...s.settings,
        qualityPreset: preset,
        highQualityGlobe: preset !== 'performance',
      },
    })),

  updateSettings: (partial) =>
    set((s) => ({
      settings: { ...s.settings, ...partial },
    })),

  resetView: () =>
    set({
      activeCameraPreset: 'orbit',
      cameraCommand: { lat: 22, lon: 12, distance: 4.9, nonce: Date.now() },
    }),

  loadLiveMarkers: async () => {
    const markers = await fetchPlanetaryMarkers();
    set((s) => ({
      markers,
      planetaryStats: {
        ...s.planetaryStats,
        monitoredSeismicEvents: markers.filter((m) => m.category === 'earthquake').length,
      },
    }));
  },
}));
