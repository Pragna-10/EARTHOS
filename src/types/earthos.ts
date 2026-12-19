export type NavSectionId =
  | 'command-center'
  | 'explore'
  | 'urbanverse'
  | 'satellite'
  | 'sensorgrid'
  | 'predict'
  | 'cool'
  | 'autonomy'
  | 'optimize'
  | 'explain'
  | 'living-city'
  | 'research-lab'
  | 'equity'
  | 'weather'
  | 'disasters'
  | 'environment'
  | 'population'
  | 'oceans'
  | 'air-traffic'
  | 'maritime'
  | 'intelligence'
  | 'settings';

export type MarkerCategory =
  | 'city'
  | 'earthquake'
  | 'wildfire'
  | 'weather'
  | 'ocean'
  | 'station';

export type SeverityLevel = 'nominal' | 'advisory' | 'elevated' | 'critical';

export type DataSourceMode = 'DEMO_DATA' | 'VERIFIED_LIVE';

export type QualityPreset = 'high' | 'balanced' | 'performance';

export type GlobeVisualMode =
  | 'natural'
  | 'thermal'
  | 'topographic'
  | 'vegetation'
  | 'night'
  | 'hydrology'
  | 'tactical';

export type CameraPreset = 'orbit' | 'continent' | 'regional' | 'close-orbit' | 'global';

export interface GeoCoordinates {
  lat: number;
  lon: number;
}

export interface ClickedLocationInfo {
  coordinates: GeoCoordinates;
  region: string;
  timestampUtc: string;
}

export interface EarthMarker {
  id: string;
  name: string;
  category: MarkerCategory;
  region: string;
  countryCode?: string;
  coordinates: GeoCoordinates;
  severity: SeverityLevel;
  summary: string;
  metrics: Record<string, string>;
  sourceMode: DataSourceMode;
  timestampUtc: string;
}

export interface PlanetaryStats {
  globalMeanTempC: number;
  co2Ppm: number;
  activeWeatherSystems: number;
  monitoredSeismicEvents: number;
  activeWildfireClusters: number;
  oceanBuoysOnline: number;
  sourceMode: DataSourceMode;
  updatedUtc: string;
}

export interface LayerVisibility {
  surface: boolean;
  markers: boolean;
  clouds: boolean;
  atmosphere: boolean;
  cityLights: boolean;
  dayNightLighting: boolean;
  graticule: boolean;
  equator: boolean;
  primeMeridian: boolean;
  arcs: boolean;
  autoRotate: boolean;
}

export interface SystemNotification {
  id: string;
  title: string;
  detail: string;
  severity: SeverityLevel;
  timestampUtc: string;
  markerId?: string;
  sourceMode: DataSourceMode;
}

export interface AppSettings {
  qualityPreset: QualityPreset;
  highQualityGlobe: boolean;
  showCoordinatesHud: boolean;
  showDemoWatermark: boolean;
  autoRotateSpeed: number;
  atmosphereIntensity: number;
  gridOpacity: number;
  units: 'metric' | 'imperial';
}
