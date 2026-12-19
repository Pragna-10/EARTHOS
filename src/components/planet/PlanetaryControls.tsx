import {
  Camera,
  Cloud,
  Compass,
  Flame,
  Globe2,
  Grid,
  Layers,
  Lightbulb,
  MapPin,
  Moon,
  Mountain,
  Pause,
  Play,
  Radar,
  RotateCcw,
  Sliders,
  SunMedium,
  Trees,
  Waves,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useState } from 'react';
import { useEarthOSStore } from '../../store/useEarthOSStore';
import type {
  CameraPreset,
  GlobeVisualMode,
  LayerVisibility,
  QualityPreset,
} from '../../types/earthos';

const GLOBE_MODES: Array<{
  id: GlobeVisualMode;
  label: string;
  desc: string;
  icon: typeof Globe2;
}> = [
  { id: 'natural', label: 'NATURAL', desc: 'True Color Blue Marble', icon: Globe2 },
  { id: 'thermal', label: 'THERMAL', desc: 'Infrared Surface Heat', icon: Flame },
  { id: 'topographic', label: 'TOPO', desc: 'Elevation & Bathymetry', icon: Mountain },
  { id: 'vegetation', label: 'NDVI', desc: 'Biosphere Greenness', icon: Trees },
  { id: 'night', label: 'NIGHT', desc: 'Black Marble City Lights', icon: Moon },
  { id: 'hydrology', label: 'HYDRO', desc: 'Ocean & Moisture Basins', icon: Waves },
  { id: 'tactical', label: 'TACTICAL', desc: 'Contour Radar HUD', icon: Radar },
];

const CAMERA_PRESETS: Array<{ id: CameraPreset; label: string }> = [
  { id: 'orbit', label: 'ORBIT' },
  { id: 'continent', label: 'CONTINENT' },
  { id: 'regional', label: 'REGIONAL' },
  { id: 'close-orbit', label: 'CLOSE' },
  { id: 'global', label: 'GLOBAL' },
];

const LAYER_ITEMS: Array<{ key: keyof LayerVisibility; label: string }> = [
  { key: 'surface', label: 'Earth Surface' },
  { key: 'atmosphere', label: 'Atmosphere Rim' },
  { key: 'clouds', label: 'Cloud Sphere' },
  { key: 'cityLights', label: 'Night City Lights' },
  { key: 'dayNightLighting', label: 'Day/Night Cycle' },
  { key: 'graticule', label: 'Lat/Lon Grid' },
  { key: 'equator', label: 'Equator Line' },
  { key: 'primeMeridian', label: 'Prime Meridian' },
  { key: 'markers', label: 'Geo Markers' },
  { key: 'arcs', label: 'Telemetry Arcs' },
];

const QUALITY_MODES: Array<{ id: QualityPreset; label: string }> = [
  { id: 'high', label: 'HIGH' },
  { id: 'balanced', label: 'BALANCED' },
  { id: 'performance', label: 'PERF' },
];

export function PlanetaryControls() {
  const [drawerOpen, setDrawerOpen] = useState(false);

  const layers = useEarthOSStore((s) => s.layers);
  const toggleLayer = useEarthOSStore((s) => s.toggleLayer);
  const globeMode = useEarthOSStore((s) => s.globeMode);
  const setGlobeMode = useEarthOSStore((s) => s.setGlobeMode);
  const activeCameraPreset = useEarthOSStore((s) => s.activeCameraPreset);
  const applyCameraPreset = useEarthOSStore((s) => s.applyCameraPreset);
  const requestZoomStep = useEarthOSStore((s) => s.requestZoomStep);
  const resetView = useEarthOSStore((s) => s.resetView);
  const settings = useEarthOSStore((s) => s.settings);
  const setQualityPreset = useEarthOSStore((s) => s.setQualityPreset);
  const updateSettings = useEarthOSStore((s) => s.updateSettings);
  const sunAngleOffsetDeg = useEarthOSStore((s) => s.sunAngleOffsetDeg);
  const setSunAngleOffsetDeg = useEarthOSStore((s) => s.setSunAngleOffsetDeg);

  return (
    <div className="pointer-events-none absolute right-3 bottom-3 z-20 flex flex-col items-end gap-2">
      {/* Expandable Layer & Render Drawer */}
      {drawerOpen && (
        <div className="pointer-events-auto w-72 rounded border border-sky-400/25 bg-[#070d19]/92 p-3 shadow-2xl backdrop-blur-xl">
          <div className="mb-2 flex items-center justify-between border-b border-sky-400/15 pb-2">
            <span className="flex items-center gap-1.5 font-mono text-[10px] font-semibold tracking-wider text-cyan-300 uppercase">
              <Sliders className="h-3.5 w-3.5" />
              Planetary Layers & Engine
            </span>
            <button
              onClick={() => setDrawerOpen(false)}
              className="font-mono text-[10px] text-slate-400 hover:text-white"
            >
              ESC
            </button>
          </div>

          {/* Layer Toggles */}
          <div className="grid grid-cols-2 gap-1">
            {LAYER_ITEMS.map(({ key, label }) => {
              const active = layers[key];
              return (
                <button
                  key={key}
                  onClick={() => toggleLayer(key)}
                  className={`flex items-center justify-between rounded border px-2 py-1 text-left font-mono text-[10px] transition-colors ${
                    active
                      ? 'border-cyan-400/40 bg-cyan-500/12 text-cyan-100'
                      : 'border-sky-400/10 bg-[#040811]/70 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <span className="truncate">{label}</span>
                  <span
                    className={`ml-1 h-1.5 w-1.5 shrink-0 rounded-full ${
                      active ? 'bg-cyan-400' : 'bg-slate-600'
                    }`}
                  />
                </button>
              );
            })}
          </div>

          {/* Sliders */}
          <div className="mt-3 space-y-2 border-t border-sky-400/15 pt-2.5">
            <div>
              <div className="flex justify-between font-mono text-[9px] text-slate-400">
                <span>ATMOSPHERE INTENSITY</span>
                <span className="text-cyan-300">{settings.atmosphereIntensity.toFixed(2)}</span>
              </div>
              <input
                type="range"
                min={0.2}
                max={1.6}
                step={0.05}
                value={settings.atmosphereIntensity}
                onChange={(e) => updateSettings({ atmosphereIntensity: Number(e.target.value) })}
                className="mt-1 h-1 w-full cursor-pointer accent-cyan-400"
              />
            </div>

            <div>
              <div className="flex justify-between font-mono text-[9px] text-slate-400">
                <span>GRID OPACITY</span>
                <span className="text-cyan-300">{Math.round(settings.gridOpacity * 100)}%</span>
              </div>
              <input
                type="range"
                min={0.05}
                max={0.5}
                step={0.02}
                value={settings.gridOpacity}
                onChange={(e) => updateSettings({ gridOpacity: Number(e.target.value) })}
                className="mt-1 h-1 w-full cursor-pointer accent-cyan-400"
              />
            </div>

            <div>
              <div className="flex justify-between font-mono text-[9px] text-slate-400">
                <span>SUNLIGHT AZIMUTH</span>
                <span className="text-cyan-300">{sunAngleOffsetDeg}°</span>
              </div>
              <input
                type="range"
                min={-180}
                max={180}
                step={5}
                value={sunAngleOffsetDeg}
                onChange={(e) => setSunAngleOffsetDeg(Number(e.target.value))}
                className="mt-1 h-1 w-full cursor-pointer accent-cyan-400"
              />
            </div>
          </div>

          {/* Quality Mode */}
          <div className="mt-3 border-t border-sky-400/15 pt-2.5">
            <div className="mb-1.5 font-mono text-[9px] text-slate-400 uppercase">
              Render Quality Preset
            </div>
            <div className="grid grid-cols-3 gap-1">
              {QUALITY_MODES.map((q) => (
                <button
                  key={q.id}
                  onClick={() => setQualityPreset(q.id)}
                  className={`rounded border py-1 font-mono text-[10px] transition-colors ${
                    settings.qualityPreset === q.id
                      ? 'border-cyan-400/50 bg-cyan-500/20 text-cyan-200'
                      : 'border-sky-400/15 bg-[#040811] text-slate-400 hover:text-white'
                  }`}
                >
                  {q.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Globe Spectrum / Rendering Modes Bar */}
      <div className="pointer-events-auto flex flex-wrap items-center gap-1 rounded border border-sky-400/20 bg-[#070d19]/88 p-1 backdrop-blur-md">
        {GLOBE_MODES.map((mode) => {
          const Icon = mode.icon;
          const active = globeMode === mode.id;
          return (
            <button
              key={mode.id}
              onClick={() => setGlobeMode(mode.id)}
              title={mode.desc}
              className={`flex items-center gap-1 rounded px-2 py-1 font-mono text-[10px] tracking-wider transition-colors ${
                active
                  ? 'border border-cyan-400/45 bg-cyan-500/20 text-cyan-200'
                  : 'text-slate-400 hover:bg-sky-500/10 hover:text-slate-200'
              }`}
            >
              <Icon className="h-3 w-3" />
              {mode.label}
            </button>
          );
        })}
      </div>

      {/* Camera Presets Bar */}
      <div className="pointer-events-auto flex flex-wrap items-center gap-1 rounded border border-sky-400/20 bg-[#070d19]/85 p-1 backdrop-blur-md">
        <Camera className="mx-1 h-3.5 w-3.5 text-cyan-400" />
        {CAMERA_PRESETS.map((preset) => (
          <button
            key={preset.id}
            onClick={() => applyCameraPreset(preset.id)}
            className={`rounded px-2 py-1 font-mono text-[10px] tracking-wider transition-colors ${
              activeCameraPreset === preset.id
                ? 'bg-cyan-500/20 text-cyan-200'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            {preset.label}
          </button>
        ))}
      </div>

      {/* Quick Action Pill */}
      <div className="pointer-events-auto flex items-center gap-1 rounded border border-sky-400/20 bg-[#070d19]/85 p-1 backdrop-blur-md">
        <button
          onClick={() => requestZoomStep(-0.65)}
          title="Zoom In"
          className="flex h-7 w-7 items-center justify-center rounded text-slate-300 hover:bg-cyan-500/15 hover:text-cyan-200"
        >
          <ZoomIn className="h-3.5 w-3.5" />
        </button>
        <button
          onClick={() => requestZoomStep(0.65)}
          title="Zoom Out"
          className="flex h-7 w-7 items-center justify-center rounded text-slate-300 hover:bg-cyan-500/15 hover:text-cyan-200"
        >
          <ZoomOut className="h-3.5 w-3.5" />
        </button>
        <button
          onClick={resetView}
          title="Reset Camera"
          className="flex h-7 w-7 items-center justify-center rounded text-slate-300 hover:bg-cyan-500/15 hover:text-cyan-200"
        >
          <RotateCcw className="h-3.5 w-3.5" />
        </button>
        <button
          onClick={() => toggleLayer('autoRotate')}
          title={layers.autoRotate ? 'Pause Rotation' : 'Auto Rotate'}
          className={`flex h-7 w-7 items-center justify-center rounded ${
            layers.autoRotate ? 'bg-cyan-500/15 text-cyan-200' : 'text-slate-400 hover:text-white'
          }`}
        >
          {layers.autoRotate ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
        </button>

        <span className="mx-0.5 h-4 w-px bg-sky-400/20" />

        <button
          onClick={() => toggleLayer('atmosphere')}
          title="Toggle Atmosphere"
          className={`flex h-7 w-7 items-center justify-center rounded ${
            layers.atmosphere ? 'bg-cyan-500/15 text-cyan-200' : 'text-slate-400 hover:text-white'
          }`}
        >
          <Compass className="h-3.5 w-3.5" />
        </button>
        <button
          onClick={() => toggleLayer('clouds')}
          title="Toggle Clouds"
          className={`flex h-7 w-7 items-center justify-center rounded ${
            layers.clouds ? 'bg-cyan-500/15 text-cyan-200' : 'text-slate-400 hover:text-white'
          }`}
        >
          <Cloud className="h-3.5 w-3.5" />
        </button>
        <button
          onClick={() => toggleLayer('cityLights')}
          title="Toggle City Lights"
          className={`flex h-7 w-7 items-center justify-center rounded ${
            layers.cityLights ? 'bg-cyan-500/15 text-amber-300' : 'text-slate-400 hover:text-white'
          }`}
        >
          <Lightbulb className="h-3.5 w-3.5" />
        </button>
        <button
          onClick={() => toggleLayer('dayNightLighting')}
          title="Toggle Day/Night"
          className={`flex h-7 w-7 items-center justify-center rounded ${
            layers.dayNightLighting
              ? 'bg-cyan-500/15 text-cyan-200'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          <SunMedium className="h-3.5 w-3.5" />
        </button>
        <button
          onClick={() => toggleLayer('graticule')}
          title="Toggle Geographic Grid"
          className={`flex h-7 w-7 items-center justify-center rounded ${
            layers.graticule ? 'bg-cyan-500/15 text-cyan-200' : 'text-slate-400 hover:text-white'
          }`}
        >
          <Grid className="h-3.5 w-3.5" />
        </button>
        <button
          onClick={() => toggleLayer('markers')}
          title="Toggle Markers"
          className={`flex h-7 w-7 items-center justify-center rounded ${
            layers.markers ? 'bg-cyan-500/15 text-cyan-200' : 'text-slate-400 hover:text-white'
          }`}
        >
          <MapPin className="h-3.5 w-3.5" />
        </button>

        <button
          onClick={() => setDrawerOpen(!drawerOpen)}
          title="Open Layer & Quality Panel"
          className={`ml-0.5 flex items-center gap-1 rounded border px-2 py-1 font-mono text-[10px] ${
            drawerOpen
              ? 'border-cyan-400/50 bg-cyan-500/20 text-cyan-200'
              : 'border-sky-400/20 text-slate-300 hover:border-cyan-400/40'
          }`}
        >
          <Layers className="h-3 w-3" />
          LAYERS
        </button>
      </div>
    </div>
  );
}
