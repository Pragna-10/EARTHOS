import {
  BrainCircuit,
  Building2,
  CloudSun,
  GitCompare,
  Layers,
  MapPin,
  Radio,
  Route,
  Thermometer,
  Trees,
  Waves,
  Wind,
} from 'lucide-react';
import { useEffect } from 'react';
import { DataModeBadge } from '../../components/ui/DataModeBadge';
import { KolkataCity3D } from '../../components/urbanverse/KolkataCity3D';
import { ScenarioComparisonModal } from '../../components/urbanverse/ScenarioComparisonModal';
import { UrbanFutureLab } from '../../components/urbanverse/UrbanFutureLab';
import { useEarthOSStore } from '../../store/useEarthOSStore';
import { usePredictStore } from '../../store/usePredictStore';
import { useSatelliteStore } from '../../store/useSatelliteStore';
import { useSensorGridStore } from '../../store/useSensorGridStore';
import { useUrbanVerseStore } from '../../store/useUrbanVerseStore';
import type { HeatmapDisplayMode, UrbanLayers } from '../../types/urbanverse';

const LAYER_CONTROLS: Array<{ key: keyof UrbanLayers; label: string; icon: typeof Layers }> = [
  { key: 'temperature', label: 'Heat Island (LST)', icon: Thermometer },
  { key: 'vegetation', label: 'Vegetation / NDVI', icon: Trees },
  { key: 'airQuality', label: 'Air Quality (AQ)', icon: Wind },
  { key: 'weather', label: 'Weather Overlay', icon: CloudSun },
  { key: 'buildings', label: '3D Buildings', icon: Building2 },
  { key: 'roads', label: 'Road Network', icon: Route },
  { key: 'water', label: 'Water Bodies', icon: Waves },
  { key: 'sensors', label: 'SensorGrid Nodes', icon: Radio },
  { key: 'prediction', label: 'ML Heat Prediction', icon: BrainCircuit },
];

export function UrbanVersePage() {
  const bootstrap = useUrbanVerseStore((s) => s.bootstrap);
  const cities = useUrbanVerseStore((s) => s.cities);
  const activeCityId = useUrbanVerseStore((s) => s.activeCityId);
  const setActiveCity = useUrbanVerseStore((s) => s.setActiveCity);
  const localities = useUrbanVerseStore((s) => s.localities);
  const selectedLocalityId = useUrbanVerseStore((s) => s.selectedLocalityId);
  const setSelectedLocality = useUrbanVerseStore((s) => s.setSelectedLocality);
  const layers = useUrbanVerseStore((s) => s.layers);
  const toggleUrbanLayer = useUrbanVerseStore((s) => s.toggleUrbanLayer);
  const heatmapMode = useUrbanVerseStore((s) => s.heatmapMode);
  const setHeatmapMode = useUrbanVerseStore((s) => s.setHeatmapMode);
  const weather = useUrbanVerseStore((s) => s.weather);
  const airQuality = useUrbanVerseStore((s) => s.airQuality);
  const backendConnected = useUrbanVerseStore((s) => s.backendConnected);
  const selectedDate = useUrbanVerseStore((s) => s.selectedDate);
  const setSelectedDate = useUrbanVerseStore((s) => s.setSelectedDate);
  const setComparisonOpen = useUrbanVerseStore((s) => s.setComparisonOpen);
  const loadSensors = useSensorGridStore((s) => s.loadSensors);
  const loadPredictWorkspace = usePredictStore((s) => s.loadPredictWorkspace);
  const predictionMap = usePredictStore((s) => s.predictionMap);
  const importedSat = useSatelliteStore((s) => s.urbanVerseImportedAnalysis);
  const setActiveSection = useEarthOSStore((s) => s.setActiveSection);

  useEffect(() => {
    bootstrap();
    loadSensors();
    loadPredictWorkspace();
  }, [bootstrap, loadSensors, loadPredictWorkspace]);

  const selectedLocality =
    localities.find((l) => l.id === selectedLocalityId) ?? localities[0];

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-[#03060c]">
      {/* UrbanVerse Sub-Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-sky-400/15 bg-[#070d19]/90 px-4 py-2">
        <div className="flex items-center gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs font-semibold tracking-[0.18em] text-cyan-300">
                EARTHOS URBANVERSE
              </span>
              <span className="hidden font-mono text-[10px] text-slate-400 md:inline">
                SIMULATE THE CITY. DESIGN THE FUTURE.
              </span>
            </div>
          </div>

          {/* City Selector */}
          <select
            value={activeCityId}
            onChange={(e) => setActiveCity(e.target.value)}
            className="rounded border border-sky-400/25 bg-[#040811] px-2.5 py-1 font-mono text-xs text-white outline-none focus:border-cyan-400"
          >
            {cities.map((c) => (
              <option key={c.id} value={c.id} disabled={c.status !== 'operational'}>
                {c.name}, {c.country} {c.status === 'planned' ? '(Phase 2)' : ''}
              </option>
            ))}
          </select>

          <input
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            className="hidden rounded border border-sky-400/20 bg-[#040811] px-2 py-1 font-mono text-[11px] text-slate-200 sm:block"
          />
        </div>

        <div className="flex items-center gap-2">
          <span className="hidden rounded border border-sky-400/15 bg-[#040811] px-2 py-1 font-mono text-[10px] text-slate-300 lg:inline">
            API: {backendConnected ? 'FASTAPI CONNECTED' : 'CLIENT ENGINE'}
          </span>
          <DataModeBadge
            mode={weather.provenance.data_classification === 'OBSERVED' ? 'VERIFIED_LIVE' : 'DEMO_DATA'}
          />
          <button
            onClick={() => setComparisonOpen(true)}
            className="flex items-center gap-1.5 rounded border border-cyan-400/40 bg-cyan-500/15 px-2.5 py-1 font-mono text-[11px] text-cyan-200 hover:bg-cyan-500/25"
          >
            <GitCompare className="h-3.5 w-3.5" />
            Compare Scenarios
          </button>
        </div>
      </div>

      {/* Main 3-Column Workspace */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        {/* Left: Urban Geographic Layers */}
        <aside className="hidden w-52 shrink-0 flex-col border-r border-sky-400/15 bg-[#070d19]/85 p-3 md:flex">
          <div className="mb-2 font-mono text-[10px] tracking-wider text-slate-400 uppercase">
            City Layers
          </div>
          <div className="space-y-1">
            {LAYER_CONTROLS.map(({ key, label, icon: Icon }) => {
              const active = layers[key];
              return (
                <button
                  key={key}
                  onClick={() => toggleUrbanLayer(key)}
                  className={`flex w-full items-center justify-between rounded border px-2.5 py-1.5 text-left font-mono text-[11px] transition-colors ${
                    active
                      ? 'border-cyan-400/40 bg-cyan-500/12 text-cyan-100'
                      : 'border-sky-400/10 bg-[#040811]/60 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <span className="flex items-center gap-2 truncate">
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{label}</span>
                  </span>
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${active ? 'bg-cyan-400' : 'bg-slate-600'}`}
                  />
                </button>
              );
            })}
          </div>

          <div className="mt-4 border-t border-sky-400/15 pt-3">
            <div className="mb-1.5 font-mono text-[10px] text-slate-400 uppercase">
              Thermal Display
            </div>
            <div className="space-y-1">
              {(['baseline', 'simulated', 'difference'] as HeatmapDisplayMode[]).map((mode) => (
                <button
                  key={mode}
                  onClick={() => setHeatmapMode(mode)}
                  className={`w-full rounded border px-2.5 py-1 text-left font-mono text-[10px] uppercase ${
                    heatmapMode === mode
                      ? 'border-amber-400/50 bg-amber-500/15 text-amber-200'
                      : 'border-sky-400/10 text-slate-400 hover:text-white'
                  }`}
                >
                  {mode} Heatmap
                </button>
              ))}
            </div>
          </div>

          {/* Localities Quick Jump */}
          <div className="mt-4 flex-1 overflow-y-auto border-t border-sky-400/15 pt-3">
            <div className="mb-1.5 font-mono text-[10px] text-slate-400 uppercase">
              Kolkata Localities
            </div>
            <div className="space-y-1">
              {localities.map((loc) => (
                <button
                  key={loc.id}
                  onClick={() => setSelectedLocality(loc.id)}
                  className={`flex w-full items-center justify-between rounded px-2 py-1 text-left font-mono text-[10px] ${
                    loc.id === selectedLocalityId
                      ? 'bg-cyan-500/15 text-cyan-200'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <span className="truncate">{loc.name}</span>
                  <span className="text-amber-300">{loc.baseline_lst_c.toFixed(1)}°</span>
                </button>
              ))}
            </div>
          </div>
        </aside>

        {/* Center: 3D City Digital Twin Viewport */}
        <div className="relative min-w-0 flex-1 overflow-hidden">
          <KolkataCity3D />

          {/* Weather HUD Overlay */}
          {layers.weather && (
            <div className="pointer-events-none absolute top-3 left-3 z-10 rounded border border-sky-400/20 bg-[#070d19]/85 px-3 py-2 backdrop-blur-md">
              <div className="flex items-center gap-2 font-mono text-[9px] text-cyan-300 uppercase">
                <CloudSun className="h-3.5 w-3.5" />
                <span>Kolkata Weather ({weather.provenance.data_classification})</span>
              </div>
              <div className="mt-1 flex items-center gap-3 font-mono text-xs text-white">
                <span>{weather.temperature_2m_c.toFixed(1)} °C</span>
                <span className="text-slate-400">RH {weather.relative_humidity_pct}%</span>
                <span className="text-slate-400">Wind {weather.wind_speed_kmh} km/h</span>
              </div>
            </div>
          )}

          {/* Continuous GIS Heat Legend */}
          {layers.temperature && (
            <div className="pointer-events-none absolute bottom-3 left-3 z-10 rounded border border-sky-400/20 bg-[#070d19]/88 px-3 py-2 backdrop-blur-md">
              <div className="font-mono text-[9px] text-slate-300 uppercase">
                Land Surface Temp (LST, °C) — {heatmapMode.toUpperCase()}
              </div>
              <div className="mt-1.5 flex items-center gap-1.5">
                <span className="font-mono text-[9px] text-sky-300">31.5°</span>
                <div
                  className="h-2 w-36 rounded-sm"
                  style={{
                    background:
                      'linear-gradient(to right, #1e3a8a, #06b6d4, #eab308, #f97316, #ef4444)',
                  }}
                />
                <span className="font-mono text-[9px] text-rose-400">39.0°</span>
              </div>
            </div>
          )}
        </div>

        {/* Right: Locality Inspector + Urban Future Lab */}
        <aside className="w-80 shrink-0 space-y-3 overflow-y-auto border-l border-sky-400/15 bg-[#070d19]/90 p-3 lg:w-88">
          {selectedLocality && (
            <div className="rounded border border-sky-400/20 bg-[#040811]/80 p-3">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 font-mono text-[10px] text-cyan-400 uppercase">
                  <MapPin className="h-3.5 w-3.5" />
                  Selected Locality
                </span>
                <span className="font-mono text-[9px] text-amber-300">DEMO BASELINE</span>
              </div>
              <h3 className="mt-1 text-sm font-semibold text-white">{selectedLocality.name}</h3>
              <p className="mt-0.5 font-mono text-[10px] text-slate-400">
                {selectedLocality.boundary_note}
              </p>

              <div className="mt-2.5 grid grid-cols-2 gap-1.5">
                <div className="rounded border border-sky-400/10 bg-[#070d19] p-2">
                  <div className="font-mono text-[9px] text-slate-400">SURFACE TEMP (LST)</div>
                  <div className="font-mono text-sm font-semibold text-amber-300">
                    {selectedLocality.baseline_lst_c.toFixed(1)} °C
                  </div>
                </div>
                <div className="rounded border border-sky-400/10 bg-[#070d19] p-2">
                  <div className="font-mono text-[9px] text-slate-400">MODELLED AIR TEMP</div>
                  <div className="font-mono text-sm font-semibold text-cyan-200">
                    {selectedLocality.modelled_air_temp_c.toFixed(1)} °C
                  </div>
                </div>
                <div className="rounded border border-sky-400/10 bg-[#070d19] p-2">
                  <div className="font-mono text-[9px] text-slate-400">EST. NDVI</div>
                  <div className="font-mono text-sm font-semibold text-emerald-300">
                    {selectedLocality.estimated_ndvi.toFixed(2)}
                  </div>
                </div>
                <div className="rounded border border-sky-400/10 bg-[#070d19] p-2">
                  <div className="font-mono text-[9px] text-slate-400">TREE COVER</div>
                  <div className="font-mono text-sm font-semibold text-emerald-300">
                    {selectedLocality.estimated_tree_cover_pct.toFixed(0)}%
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Urban Future Lab Simulation Controls */}
          <UrbanFutureLab />

          {layers.prediction && predictionMap && (
            <div className="rounded border border-cyan-500/35 bg-cyan-500/10 p-3">
              <div className="flex items-center justify-between font-mono text-[10px] text-cyan-300 uppercase">
                <span>EARTHOS PREDICT Layer</span>
                <span>{predictionMap.model_type}</span>
              </div>
              <div className="mt-1 font-mono text-xs font-semibold text-white">
                Mean {predictionMap.mean_predicted} {predictionMap.unit} (±
                {predictionMap.mean_uncertainty_spread} °C spread)
              </div>
              <div className="mt-0.5 font-mono text-[9px] text-slate-300">
                {predictionMap.sensor_availability} • {predictionMap.input_data_date}
              </div>
            </div>
          )}

          {importedSat && (
            <div className="rounded border border-emerald-500/35 bg-emerald-500/10 p-3">
              <div className="flex items-center justify-between font-mono text-[10px] text-emerald-300 uppercase">
                <span>Imported Satellite Layer</span>
                <span>{importedSat.acquisition_date}</span>
              </div>
              <div className="mt-1 font-mono text-xs font-semibold text-white">
                {importedSat.product.toUpperCase()} — Mean {importedSat.mean_value}{' '}
                {importedSat.unit}
              </div>
              <div className="mt-0.5 truncate font-mono text-[9px] text-slate-300">
                {importedSat.scene_id}
              </div>
              <button
                onClick={() => setActiveSection('satellite')}
                className="mt-2 w-full rounded border border-emerald-400/40 bg-[#040811] py-1 font-mono text-[10px] text-emerald-200 hover:bg-emerald-500/20"
              >
                Return to Satellite Intelligence
              </button>
            </div>
          )}

          {/* Air Quality Station Summary */}
          <div className="rounded border border-sky-400/15 bg-[#040811]/75 p-3">
            <div className="mb-2 flex items-center justify-between">
              <span className="font-mono text-[10px] text-slate-300 uppercase">
                AQ Stations (Demo Reference)
              </span>
            </div>
            <div className="space-y-1.5">
              {airQuality.map((st) => (
                <div
                  key={st.id}
                  className="flex items-center justify-between rounded border border-sky-400/10 bg-[#070d19] px-2.5 py-1.5 font-mono text-[10px]"
                >
                  <span className="truncate text-slate-200">{st.name}</span>
                  <span className="text-amber-300">
                    AQI {st.aqi} • PM2.5 {st.pm25}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </aside>
      </div>

      <ScenarioComparisonModal />
    </div>
  );
}
