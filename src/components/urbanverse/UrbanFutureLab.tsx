import { Building2, GitCompare, Play, RotateCcw, Save, Trees, Waves } from 'lucide-react';
import { useState } from 'react';
import { useUrbanVerseStore } from '../../store/useUrbanVerseStore';
import type { BuildingDensityMode, PlantingZone } from '../../types/urbanverse';

const TREE_PRESETS = [0, 5, 10, 20];
const ROOF_PRESETS = [0, 10, 25, 50, 75];
const DENSITY_OPTIONS: Array<{ id: BuildingDensityMode; label: string }> = [
  { id: 'low', label: 'LOW' },
  { id: 'existing', label: 'EXISTING' },
  { id: 'medium', label: 'MEDIUM' },
  { id: 'high', label: 'HIGH' },
];
const ZONE_OPTIONS: Array<{ id: PlantingZone; label: string }> = [
  { id: 'all', label: 'All City' },
  { id: 'parks', label: 'Parks' },
  { id: 'roadsides', label: 'Roadsides' },
  { id: 'urban_blocks', label: 'Urban Blocks' },
];

export function UrbanFutureLab() {
  const localities = useUrbanVerseStore((s) => s.localities);
  const params = useUrbanVerseStore((s) => s.simulationParams);
  const activeSimulation = useUrbanVerseStore((s) => s.activeSimulation);
  const updateParams = useUrbanVerseStore((s) => s.updateSimulationParams);
  const runSimulation = useUrbanVerseStore((s) => s.runSimulation);
  const saveCurrentScenario = useUrbanVerseStore((s) => s.saveCurrentScenario);
  const resetSimulation = useUrbanVerseStore((s) => s.resetSimulation);
  const setComparisonOpen = useUrbanVerseStore((s) => s.setComparisonOpen);

  const [savedNotice, setSavedNotice] = useState(false);

  const handleSave = async () => {
    await saveCurrentScenario();
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 1800);
  };

  return (
    <div className="space-y-3 rounded border border-cyan-500/25 bg-[#040811]/85 p-3">
      <div className="flex items-center justify-between border-b border-sky-400/15 pb-2">
        <div>
          <div className="font-mono text-[10px] tracking-widest text-cyan-400 uppercase">
            Urban Future Lab
          </div>
          <div className="text-xs font-semibold text-white">Scenario Intervention Engine</div>
        </div>
        <button
          onClick={resetSimulation}
          title="Reset to Baseline"
          className="flex items-center gap-1 rounded border border-sky-400/20 px-2 py-1 font-mono text-[10px] text-slate-400 hover:text-white"
        >
          <RotateCcw className="h-3 w-3" />
          Reset
        </button>
      </div>

      {/* Target Scope */}
      <div>
        <label className="font-mono text-[9px] text-slate-400 uppercase">Target Locality</label>
        <select
          value={params.target_locality_id ?? 'citywide'}
          onChange={(e) =>
            updateParams({
              target_locality_id: e.target.value === 'citywide' ? null : e.target.value,
            })
          }
          className="mt-1 w-full rounded border border-sky-400/20 bg-[#070d19] px-2 py-1.5 font-mono text-[11px] text-slate-100 outline-none focus:border-cyan-400/50"
        >
          <option value="citywide">Kolkata Metro (Citywide)</option>
          {localities.map((loc) => (
            <option key={loc.id} value={loc.id}>
              {loc.name}
            </option>
          ))}
        </select>
      </div>

      {/* A. Tree Cover Simulation */}
      <div className="rounded border border-sky-400/10 bg-[#070d19]/75 p-2.5">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-1.5 font-mono text-[10px] text-emerald-300 uppercase">
            <Trees className="h-3.5 w-3.5" />
            Tree Cover Delta
          </span>
          <span className="font-mono text-xs font-semibold text-emerald-300">
            +{params.tree_cover_delta_pct}%
          </span>
        </div>
        <div className="mt-2 grid grid-cols-4 gap-1">
          {TREE_PRESETS.map((val) => (
            <button
              key={val}
              onClick={() => updateParams({ tree_cover_delta_pct: val })}
              className={`rounded border py-1 font-mono text-[10px] ${
                params.tree_cover_delta_pct === val
                  ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-200'
                  : 'border-sky-400/15 bg-[#040811] text-slate-400 hover:text-white'
              }`}
            >
              +{val}%
            </button>
          ))}
        </div>
        <input
          type="range"
          min={0}
          max={40}
          step={1}
          value={params.tree_cover_delta_pct}
          onChange={(e) => updateParams({ tree_cover_delta_pct: Number(e.target.value) })}
          className="mt-2 h-1 w-full cursor-pointer accent-emerald-400"
        />
        <div className="mt-2 grid grid-cols-2 gap-1">
          {ZONE_OPTIONS.map((z) => (
            <button
              key={z.id}
              onClick={() => updateParams({ planting_zone: z.id })}
              className={`rounded border px-1.5 py-1 font-mono text-[9px] ${
                params.planting_zone === z.id
                  ? 'border-emerald-400/45 bg-emerald-500/15 text-emerald-200'
                  : 'border-sky-400/10 text-slate-400 hover:text-slate-200'
              }`}
            >
              {z.label}
            </button>
          ))}
        </div>
      </div>

      {/* B. Cool Roof Simulation */}
      <div className="rounded border border-sky-400/10 bg-[#070d19]/75 p-2.5">
        <div className="flex items-center justify-between">
          <span className="font-mono text-[10px] text-sky-300 uppercase">Cool Roof Adoption</span>
          <span className="font-mono text-xs font-semibold text-sky-200">
            {params.cool_roof_pct}%
          </span>
        </div>
        <div className="mt-2 grid grid-cols-5 gap-1">
          {ROOF_PRESETS.map((val) => (
            <button
              key={val}
              onClick={() => updateParams({ cool_roof_pct: val })}
              className={`rounded border py-1 font-mono text-[10px] ${
                params.cool_roof_pct === val
                  ? 'border-cyan-400/60 bg-cyan-500/20 text-cyan-200'
                  : 'border-sky-400/15 bg-[#040811] text-slate-400 hover:text-white'
              }`}
            >
              {val}%
            </button>
          ))}
        </div>
        <input
          type="range"
          min={0}
          max={100}
          step={5}
          value={params.cool_roof_pct}
          onChange={(e) => updateParams({ cool_roof_pct: Number(e.target.value) })}
          className="mt-2 h-1 w-full cursor-pointer accent-cyan-400"
        />
      </div>

      {/* C. Building Density */}
      <div className="rounded border border-sky-400/10 bg-[#070d19]/75 p-2.5">
        <div className="mb-1.5 flex items-center gap-1.5 font-mono text-[10px] text-slate-300 uppercase">
          <Building2 className="h-3.5 w-3.5 text-amber-300" />
          Building Density
        </div>
        <div className="grid grid-cols-4 gap-1">
          {DENSITY_OPTIONS.map((d) => (
            <button
              key={d.id}
              onClick={() => updateParams({ building_density_mode: d.id })}
              className={`rounded border py-1 font-mono text-[9px] ${
                params.building_density_mode === d.id
                  ? 'border-amber-400/55 bg-amber-500/15 text-amber-200'
                  : 'border-sky-400/15 bg-[#040811] text-slate-400 hover:text-white'
              }`}
            >
              {d.label}
            </button>
          ))}
        </div>
      </div>

      {/* D & E: Green Corridors & Water Restoration */}
      <div className="grid grid-cols-2 gap-1.5">
        <button
          onClick={() => updateParams({ green_corridors: !params.green_corridors })}
          className={`flex items-center justify-center gap-1.5 rounded border px-2 py-2 font-mono text-[10px] transition-colors ${
            params.green_corridors
              ? 'border-emerald-400/55 bg-emerald-500/15 text-emerald-200'
              : 'border-sky-400/15 bg-[#070d19] text-slate-400 hover:text-white'
          }`}
        >
          <Trees className="h-3.5 w-3.5" />
          Corridors
        </button>
        <button
          onClick={() => updateParams({ water_restoration: !params.water_restoration })}
          className={`flex items-center justify-center gap-1.5 rounded border px-2 py-2 font-mono text-[10px] transition-colors ${
            params.water_restoration
              ? 'border-sky-400/55 bg-sky-500/15 text-sky-200'
              : 'border-sky-400/15 bg-[#070d19] text-slate-400 hover:text-white'
          }`}
        >
          <Waves className="h-3.5 w-3.5" />
          Water Restore
        </button>
      </div>

      {/* Outcome Readout */}
      {activeSimulation && (
        <div className="rounded border border-amber-500/30 bg-[#070d19]/90 p-2.5">
          <div className="flex items-center justify-between font-mono text-[9px] text-amber-300 uppercase">
            <span>Experimental Simulation</span>
            <span>±{activeSimulation.uncertainty_c.toFixed(2)} °C</span>
          </div>
          <div className="mt-1.5 grid grid-cols-2 gap-2">
            <div>
              <div className="font-mono text-[9px] text-slate-400">LST DELTA</div>
              <div className="font-mono text-sm font-semibold text-cyan-200">
                {activeSimulation.lst_delta_c > 0 ? '+' : ''}
                {activeSimulation.lst_delta_c.toFixed(2)} °C
              </div>
            </div>
            <div>
              <div className="font-mono text-[9px] text-slate-400">MODELLED AIR DELTA</div>
              <div className="font-mono text-sm font-semibold text-emerald-300">
                {activeSimulation.air_temp_delta_c > 0 ? '+' : ''}
                {activeSimulation.air_temp_delta_c.toFixed(2)} °C
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Action Buttons */}
      <div className="space-y-1.5">
        <button
          onClick={runSimulation}
          className="flex w-full items-center justify-center gap-2 rounded border border-cyan-400/50 bg-cyan-500/20 py-2 font-mono text-xs font-semibold text-cyan-100 hover:bg-cyan-500/30"
        >
          <Play className="h-3.5 w-3.5" />
          Run Simulation
        </button>
        <div className="grid grid-cols-2 gap-1.5">
          <button
            onClick={handleSave}
            className="flex items-center justify-center gap-1.5 rounded border border-sky-400/25 bg-[#070d19] py-1.5 font-mono text-[10px] text-slate-200 hover:border-cyan-400/40"
          >
            <Save className="h-3 w-3" />
            {savedNotice ? 'Saved!' : 'Save Scenario'}
          </button>
          <button
            onClick={() => setComparisonOpen(true)}
            className="flex items-center justify-center gap-1.5 rounded border border-sky-400/25 bg-[#070d19] py-1.5 font-mono text-[10px] text-cyan-300 hover:border-cyan-400/40"
          >
            <GitCompare className="h-3 w-3" />
            Compare
          </button>
        </div>
      </div>
    </div>
  );
}
