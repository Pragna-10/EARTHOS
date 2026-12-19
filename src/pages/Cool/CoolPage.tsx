import {
  AlertTriangle,
  Copy,
  GitCompare,
  IndianRupee,
  Layers,
  Plus,
  Snowflake,
  Trash2,
  Trees,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { FALLBACK_LOCALITIES } from '../../data/kolkataFallback';
import { useCoolStore } from '../../store/useCoolStore';
import type { CoolCellResult, GrowthHorizon, InterventionType } from '../../types/cool';

const HORIZONS: Array<{ id: GrowthHorizon; label: string }> = [
  { id: 'year_1', label: 'Year 1' },
  { id: 'year_3', label: 'Year 3' },
  { id: 'year_5', label: 'Year 5' },
  { id: 'year_10', label: 'Year 10' },
  { id: 'mature', label: 'Mature' },
];

const INTERVENTION_OPTIONS: Array<{ type: InterventionType; label: string }> = [
  { type: 'tree_planting', label: 'Urban Tree Planting' },
  { type: 'cool_roofs', label: 'Reflective Cool Roofs' },
  { type: 'green_roofs', label: 'Vegetated Green Roofs' },
  { type: 'shaded_corridors', label: 'Shaded Pedestrian Corridor' },
  { type: 'green_corridors', label: 'Urban Green Corridor' },
  { type: 'permeable_surfaces', label: 'Permeable Surfaces' },
];

function tempColor(lst: number): string {
  const t = Math.max(0, Math.min(1, (lst - 32.0) / 7.0));
  if (t > 0.75) return '#ef4444';
  if (t > 0.55) return '#f97316';
  if (t > 0.35) return '#eab308';
  if (t > 0.15) return '#06b6d4';
  return '#1e3a8a';
}

function deltaColor(d: number): string {
  if (d <= -1.2) return '#10b981';
  if (d <= -0.5) return '#22d3ee';
  if (d <= -0.1) return '#38bdf8';
  if (d > 0.15) return '#f97316';
  return '#1e293b';
}

function GridPanel({
  cells,
  mode,
  onSelectCell,
}: {
  cells: CoolCellResult[];
  mode: 'baseline' | 'scenario' | 'difference';
  onSelectCell: (c: CoolCellResult) => void;
}) {
  return (
    <div className="grid grid-cols-16 gap-1 rounded border border-sky-400/20 bg-[#03060c] p-2">
      {cells.map((c) => {
        const bg =
          mode === 'difference'
            ? deltaColor(c.lst_delta_c)
            : tempColor(mode === 'baseline' ? c.baseline_lst_c : c.scenario_lst_c);
        return (
          <button
            key={`${c.row}-${c.col}`}
            onMouseEnter={() => onSelectCell(c)}
            onClick={() => onSelectCell(c)}
            className={`aspect-square w-full rounded-[2px] ${
              c.in_target_area ? 'ring-1 ring-white/45' : 'opacity-65'
            }`}
            style={{ backgroundColor: bg }}
            title={`${c.locality_id}: Base ${c.baseline_lst_c}°C → Scen ${c.scenario_lst_c}°C (${c.lst_delta_c}°C)`}
          />
        );
      })}
    </div>
  );
}

export function CoolPage() {
  const loadCoolLab = useCoolStore((s) => s.loadCoolLab);
  const simulating = useCoolStore((s) => s.simulating);
  const errorMsg = useCoolStore((s) => s.errorMsg);

  const scenarios = useCoolStore((s) => s.scenarios);
  const activeScenarioId = useCoolStore((s) => s.activeScenarioId);
  const activeResult = useCoolStore((s) => s.activeResult);
  const selectScenario = useCoolStore((s) => s.selectScenario);
  const setGrowthHorizon = useCoolStore((s) => s.setGrowthHorizon);
  const setLocality = useCoolStore((s) => s.setLocality);
  const addIntervention = useCoolStore((s) => s.addIntervention);
  const updateIntervention = useCoolStore((s) => s.updateIntervention);
  const removeIntervention = useCoolStore((s) => s.removeIntervention);
  const duplicateActiveScenario = useCoolStore((s) => s.duplicateActiveScenario);

  const viewMode = useCoolStore((s) => s.viewMode);
  const setViewMode = useCoolStore((s) => s.setViewMode);
  const swipePercent = useCoolStore((s) => s.swipePercent);
  const setSwipePercent = useCoolStore((s) => s.setSwipePercent);

  const compareModalOpen = useCoolStore((s) => s.compareModalOpen);
  const setCompareModalOpen = useCoolStore((s) => s.setCompareModalOpen);
  const openComparison = useCoolStore((s) => s.openComparison);
  const comparisonRows = useCoolStore((s) => s.comparisonRows);
  const comparisonNote = useCoolStore((s) => s.comparisonNote);

  const costAssumptions = useCoolStore((s) => s.costAssumptions);
  const costModalOpen = useCoolStore((s) => s.costModalOpen);
  const setCostModalOpen = useCoolStore((s) => s.setCostModalOpen);
  const saveCostAssumptions = useCoolStore((s) => s.saveCostAssumptions);

  const [hoveredCell, setHoveredCell] = useState<CoolCellResult | null>(null);
  const [addType, setAddType] = useState<InterventionType>('tree_planting');
  const [treeCostEdit, setTreeCostEdit] = useState(2500);
  const [roofCostEdit, setRoofCostEdit] = useState(240);

  useEffect(() => {
    loadCoolLab();
  }, [loadCoolLab]);

  const activeScenario = scenarios.find((s) => s.scenario_id === activeScenarioId) ?? null;

  return (
    <div className="earthos-grid-bg flex h-full w-full flex-col overflow-hidden bg-[#03060c]">
      {/* TOP BAR */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-sky-400/15 bg-[#070d19]/92 px-4 py-2.5">
        <div className="flex items-center gap-2.5">
          <Snowflake className="h-4 w-4 text-cyan-400" />
          <div>
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs font-semibold tracking-[0.18em] text-white">
                EARTHOS COOL
              </span>
              <span className="rounded border border-amber-500/35 bg-amber-500/10 px-1.5 py-0.5 font-mono text-[9px] text-amber-300">
                COUNTERFACTUAL LAB
              </span>
            </div>
            <div className="font-mono text-[9px] text-slate-400">
              SCIENTIFIC URBAN COOLING INTERVENTION SIMULATOR
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={activeScenarioId ?? ''}
            onChange={(e) => selectScenario(e.target.value)}
            className="max-w-[260px] rounded border border-sky-400/25 bg-[#040811] px-2.5 py-1 font-mono text-[11px] text-white"
          >
            {scenarios.map((sc) => (
              <option key={sc.scenario_id} value={sc.scenario_id}>
                {sc.name}
              </option>
            ))}
          </select>

          <button
            onClick={duplicateActiveScenario}
            title="Duplicate scenario"
            className="flex items-center gap-1 rounded border border-sky-400/25 bg-[#040811] px-2 py-1 font-mono text-[10px] text-slate-200 hover:border-cyan-400/40"
          >
            <Copy className="h-3 w-3" />
            Duplicate
          </button>

          <button
            onClick={() => {
              setTreeCostEdit(Number(costAssumptions.tree_planting?.install_cost_inr ?? 2500));
              setRoofCostEdit(Number(costAssumptions.cool_roofs?.install_cost_inr ?? 240));
              setCostModalOpen(true);
            }}
            className="flex items-center gap-1 rounded border border-sky-400/25 bg-[#040811] px-2 py-1 font-mono text-[10px] text-amber-300 hover:border-amber-400/50"
          >
            <IndianRupee className="h-3 w-3" />
            Costs (₹)
          </button>

          <button
            onClick={openComparison}
            className="flex items-center gap-1 rounded border border-cyan-400/45 bg-cyan-500/15 px-2.5 py-1 font-mono text-[10px] text-cyan-100 hover:bg-cyan-500/25"
          >
            <GitCompare className="h-3.5 w-3.5" />
            Compare Strategies
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="border-b border-amber-500/30 bg-amber-500/10 px-4 py-2 font-mono text-xs text-amber-200">
          {errorMsg}
        </div>
      )}

      {/* MAIN 3-COLUMN WORKSPACE */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        {/* LEFT PANEL: Area Selector + Intervention Builder */}
        <aside className="flex w-72 shrink-0 flex-col gap-3 overflow-y-auto border-r border-sky-400/15 bg-[#070d19]/90 p-3">
          {/* Study Area */}
          <div>
            <label className="font-mono text-[10px] text-cyan-400 uppercase">
              Target Kolkata Area
            </label>
            <select
              value={activeScenario?.locality_id ?? 'citywide'}
              onChange={(e) =>
                setLocality(e.target.value === 'citywide' ? null : e.target.value)
              }
              className="mt-1 w-full rounded border border-sky-400/20 bg-[#040811] px-2 py-1.5 font-mono text-[11px] text-white"
            >
              <option value="citywide">Kolkata Metro (Citywide)</option>
              {FALLBACK_LOCALITIES.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </select>
            {activeResult && (
              <div className="mt-1.5 grid grid-cols-2 gap-1 font-mono text-[9px] text-slate-400">
                <div>Area: {activeResult.baseline.total_area_km2} km²</div>
                <div>Roof: {(activeResult.baseline.eligible_roof_m2 / 1000).toFixed(0)}k m²</div>
                <div>Veg: {activeResult.baseline.existing_vegetation_pct}%</div>
                <div>Imperv: {activeResult.baseline.impervious_pct}%</div>
              </div>
            )}
          </div>

          {/* Growth Horizon */}
          <div className="border-t border-sky-400/15 pt-2.5">
            <div className="mb-1.5 font-mono text-[10px] text-slate-300 uppercase">
              Tree Growth Horizon
            </div>
            <div className="grid grid-cols-5 gap-1">
              {HORIZONS.map((h) => (
                <button
                  key={h.id}
                  onClick={() => setGrowthHorizon(h.id)}
                  className={`rounded border py-1 font-mono text-[9px] ${
                    activeScenario?.growth_horizon === h.id
                      ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-200'
                      : 'border-sky-400/15 bg-[#040811] text-slate-400 hover:text-white'
                  }`}
                >
                  {h.label}
                </button>
              ))}
            </div>
          </div>

          {/* Add Intervention */}
          <div className="border-t border-sky-400/15 pt-2.5">
            <div className="mb-1.5 font-mono text-[10px] text-cyan-400 uppercase">
              Intervention Library
            </div>
            <div className="flex gap-1">
              <select
                value={addType}
                onChange={(e) => setAddType(e.target.value as InterventionType)}
                className="flex-1 rounded border border-sky-400/20 bg-[#040811] px-2 py-1 font-mono text-[10px] text-white"
              >
                {INTERVENTION_OPTIONS.map((o) => (
                  <option key={o.type} value={o.type}>
                    {o.label}
                  </option>
                ))}
              </select>
              <button
                onClick={() => addIntervention(addType)}
                className="flex items-center gap-1 rounded border border-cyan-400/50 bg-cyan-500/20 px-2 py-1 font-mono text-[10px] text-cyan-100 hover:bg-cyan-500/30"
              >
                <Plus className="h-3 w-3" />
                Add
              </button>
            </div>
          </div>

          {/* Active Interventions */}
          <div className="space-y-2">
            {activeScenario?.interventions.map((item) => (
              <div
                key={item.id}
                className="rounded border border-sky-400/20 bg-[#040811]/85 p-2.5 font-mono text-[10px]"
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="truncate font-semibold text-cyan-200">{item.label}</span>
                  <button
                    onClick={() => removeIntervention(item.id)}
                    className="text-slate-500 hover:text-rose-400"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>

                {item.type === 'tree_planting' && (
                  <div className="mt-2 space-y-1">
                    <div className="flex justify-between text-slate-400">
                      <span>Trees: {item.tree_count}</span>
                      <span>Survival: {item.survival_rate_pct}%</span>
                    </div>
                    <input
                      type="range"
                      min={50}
                      max={2500}
                      step={50}
                      value={item.tree_count}
                      onChange={(e) =>
                        updateIntervention(item.id, {
                          tree_count: Number(e.target.value),
                          label: `Urban Tree Planting (${e.target.value} trees)`,
                        })
                      }
                      className="h-1 w-full accent-emerald-400"
                    />
                  </div>
                )}

                {(item.type === 'cool_roofs' || item.type === 'green_roofs') && (
                  <div className="mt-2 space-y-1">
                    <div className="flex justify-between text-slate-400">
                      <span>Area: {(item.roof_area_m2 / 1000).toFixed(0)}k m²</span>
                      {item.type === 'cool_roofs' && <span>Albedo: {item.target_albedo}</span>}
                    </div>
                    <input
                      type="range"
                      min={5000}
                      max={150000}
                      step={5000}
                      value={item.roof_area_m2}
                      onChange={(e) =>
                        updateIntervention(item.id, { roof_area_m2: Number(e.target.value) })
                      }
                      className="h-1 w-full accent-cyan-400"
                    />
                  </div>
                )}

                {(item.type === 'shaded_corridors' || item.type === 'green_corridors') && (
                  <div className="mt-2 space-y-1">
                    <div className="text-slate-400">Length: {item.corridor_length_km} km</div>
                    <input
                      type="range"
                      min={0.5}
                      max={10}
                      step={0.5}
                      value={item.corridor_length_km}
                      onChange={(e) =>
                        updateIntervention(item.id, {
                          corridor_length_km: Number(e.target.value),
                        })
                      }
                      className="h-1 w-full accent-emerald-400"
                    />
                  </div>
                )}

                {item.type === 'permeable_surfaces' && (
                  <div className="mt-2 space-y-1">
                    <div className="text-slate-400">
                      Area: {(item.surface_area_m2 / 1000).toFixed(0)}k m²
                    </div>
                    <input
                      type="range"
                      min={5000}
                      max={100000}
                      step={5000}
                      value={item.surface_area_m2}
                      onChange={(e) =>
                        updateIntervention(item.id, { surface_area_m2: Number(e.target.value) })
                      }
                      className="h-1 w-full accent-sky-400"
                    />
                  </div>
                )}
              </div>
            ))}
          </div>
        </aside>

        {/* CENTER: Before-and-After Map Visualisation */}
        <main className="flex min-w-0 flex-1 flex-col gap-3 overflow-y-auto p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1 rounded border border-sky-400/20 bg-[#070d19] p-1 font-mono text-[10px]">
              <Layers className="mx-1 h-3.5 w-3.5 text-cyan-400" />
              {(
                [
                  ['difference', 'Difference Map'],
                  ['split', 'Side-by-Side Split'],
                  ['swipe', 'Swipe Comparison'],
                ] as const
              ).map(([m, lbl]) => (
                <button
                  key={m}
                  onClick={() => setViewMode(m)}
                  className={`rounded px-2.5 py-1 ${
                    viewMode === m
                      ? 'bg-cyan-500/20 text-cyan-100'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
            {simulating && (
              <span className="font-mono text-[10px] text-cyan-300">
                RUNNING COUNTERFACTUAL SIMULATION...
              </span>
            )}
          </div>

          {/* Conflict Warnings */}
          {activeResult && activeResult.conflicts_and_warnings.length > 0 && (
            <div className="rounded border border-amber-500/40 bg-amber-500/10 p-2.5 font-mono text-[10px] text-amber-200">
              {activeResult.conflicts_and_warnings.map((w, idx) => (
                <div key={idx} className="flex items-center gap-1.5">
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                  <span>{w}</span>
                </div>
              ))}
            </div>
          )}

          {activeResult && (
            <div className="space-y-3">
              {viewMode === 'difference' && (
                <div className="mx-auto w-full max-w-lg">
                  <div className="mb-1.5 flex justify-between font-mono text-[10px] text-slate-300">
                    <span>LST DIFFERENCE MAP (SCENARIO − BASELINE)</span>
                    <span className="text-emerald-300">
                      Target Δ: {activeResult.thermal_indicators.lst_delta_c} °C
                    </span>
                  </div>
                  <GridPanel
                    cells={activeResult.cells}
                    mode="difference"
                    onSelectCell={setHoveredCell}
                  />
                </div>
              )}

              {viewMode === 'split' && (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <div>
                    <div className="mb-1.5 font-mono text-[10px] text-slate-300">
                      BASELINE LST ({activeResult.thermal_indicators.baseline_lst_c} °C)
                    </div>
                    <GridPanel
                      cells={activeResult.cells}
                      mode="baseline"
                      onSelectCell={setHoveredCell}
                    />
                  </div>
                  <div>
                    <div className="mb-1.5 font-mono text-[10px] text-cyan-300">
                      COUNTERFACTUAL LST ({activeResult.thermal_indicators.scenario_lst_c} °C)
                    </div>
                    <GridPanel
                      cells={activeResult.cells}
                      mode="scenario"
                      onSelectCell={setHoveredCell}
                    />
                  </div>
                </div>
              )}

              {viewMode === 'swipe' && (
                <div className="mx-auto w-full max-w-lg space-y-2">
                  <div className="relative overflow-hidden">
                    <GridPanel
                      cells={activeResult.cells}
                      mode="scenario"
                      onSelectCell={setHoveredCell}
                    />
                    <div
                      className="pointer-events-none absolute inset-y-0 left-0 overflow-hidden border-r-2 border-cyan-400"
                      style={{ width: `${swipePercent}%` }}
                    >
                      <div className="w-[512px] max-w-none">
                        <GridPanel
                          cells={activeResult.cells}
                          mode="baseline"
                          onSelectCell={setHoveredCell}
                        />
                      </div>
                    </div>
                  </div>
                  <div>
                    <div className="flex justify-between font-mono text-[10px] text-slate-400">
                      <span>BASELINE ({swipePercent}%)</span>
                      <span>COUNTERFACTUAL SCENARIO</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={swipePercent}
                      onChange={(e) => setSwipePercent(Number(e.target.value))}
                      className="mt-1 h-1 w-full accent-cyan-400"
                    />
                  </div>
                </div>
              )}

              {/* Hovered Cell Readout */}
              <div className="rounded border border-sky-400/20 bg-[#070d19]/90 px-3 py-2 font-mono text-[11px]">
                {hoveredCell ? (
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-slate-200 uppercase">
                      {hoveredCell.locality_id} ({hoveredCell.lat.toFixed(3)}°N,{' '}
                      {hoveredCell.lon.toFixed(3)}°E)
                    </span>
                    <span className="text-cyan-300">
                      Base {hoveredCell.baseline_lst_c}°C → Scenario {hoveredCell.scenario_lst_c}
                      °C (Δ {hoveredCell.lst_delta_c}°C)
                    </span>
                  </div>
                ) : (
                  <span className="text-slate-400">
                    Hover over any grid cell to inspect Baseline vs Counterfactual LST
                  </span>
                )}
              </div>
            </div>
          )}
        </main>

        {/* RIGHT PANEL: Scientific Results Dashboard */}
        <aside className="w-80 shrink-0 space-y-3 overflow-y-auto border-l border-sky-400/15 bg-[#070d19]/92 p-3 lg:w-88">
          {activeResult && (
            <>
              {/* Thermal Indicators */}
              <section className="rounded border border-sky-400/20 bg-[#040811]/85 p-3">
                <div className="font-mono text-[10px] text-cyan-400 uppercase">
                  Thermal Indicators ({activeResult.growth_horizon})
                </div>
                <div className="mt-2 grid grid-cols-2 gap-1.5 font-mono">
                  <div className="rounded border border-sky-400/10 bg-[#070d19] p-2">
                    <div className="text-[9px] text-slate-400">SURFACE (LST) Δ</div>
                    <div className="text-sm font-semibold text-cyan-300">
                      {activeResult.thermal_indicators.lst_delta_c} °C
                    </div>
                  </div>
                  <div className="rounded border border-sky-400/10 bg-[#070d19] p-2">
                    <div className="text-[9px] text-slate-400">AIR TEMP Δ (EXPL.)</div>
                    <div className="text-sm font-semibold text-emerald-300">
                      {activeResult.thermal_indicators.air_temp_delta_c} °C
                    </div>
                  </div>
                </div>
                <p className="mt-1.5 text-[10px] text-slate-400">
                  {activeResult.thermal_indicators.air_temp_note}
                </p>
              </section>

              {/* Urban Environment & Co-benefits */}
              <section className="rounded border border-sky-400/20 bg-[#040811]/85 p-3">
                <div className="flex items-center gap-1.5 font-mono text-[10px] text-emerald-300 uppercase">
                  <Trees className="h-3.5 w-3.5" />
                  Physical & Co-Benefit Indicators
                </div>
                <div className="mt-2 space-y-1 font-mono text-[10px] text-slate-300">
                  <div className="flex justify-between">
                    <span>Vegetation %:</span>
                    <span className="text-emerald-300">
                      {activeResult.urban_environment.existing_vegetation_pct}% →{' '}
                      {activeResult.urban_environment.proposed_vegetation_pct}%
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>New Shade Coverage:</span>
                    <span>
                      {activeResult.urban_environment.new_shade_coverage_m2.toLocaleString()} m²
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>Solar Rejected (Building):</span>
                    <span>
                      {activeResult.environmental_indicators.shortwave_energy_rejected_kw.toLocaleString()}{' '}
                      kW
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>Stormwater Retained (25mm):</span>
                    <span>
                      {activeResult.environmental_indicators.stormwater_retention_liters_25mm.toLocaleString()}{' '}
                      L
                    </span>
                  </div>
                </div>
              </section>

              {/* Financial Indicators (INR) */}
              <section className="rounded border border-sky-400/20 bg-[#040811]/85 p-3">
                <div className="font-mono text-[10px] text-amber-300 uppercase">
                  Financial Indicators (INR ₹)
                </div>
                <div className="mt-2 space-y-1 font-mono text-[10px] text-slate-300">
                  <div className="flex justify-between">
                    <span>Initial Investment:</span>
                    <span className="text-white">
                      ₹{activeResult.financial_indicators.initial_investment_inr.toLocaleString()}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>Annual Maintenance:</span>
                    <span>
                      ₹{activeResult.financial_indicators.annual_maintenance_inr.toLocaleString()}/yr
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>Lifecycle Cost:</span>
                    <span className="text-amber-300">
                      ₹{activeResult.financial_indicators.lifecycle_cost_inr.toLocaleString()}
                    </span>
                  </div>
                </div>
              </section>

              {/* Monte Carlo Uncertainty */}
              <section className="rounded border border-amber-500/25 bg-[#040811]/85 p-3">
                <div className="font-mono text-[10px] text-amber-300 uppercase">
                  Monte Carlo Uncertainty ({activeResult.uncertainty.n_monte_carlo_samples} runs)
                </div>
                <div className="mt-1.5 font-mono text-xs text-white">
                  LST Δ P10–P90: {activeResult.uncertainty.lst_delta_p10_c} to{' '}
                  {activeResult.uncertainty.lst_delta_p90_c} °C
                </div>
                <p className="mt-1 text-[10px] text-slate-400">
                  {activeResult.uncertainty.uncertainty_source}
                </p>
              </section>
            </>
          )}
        </aside>
      </div>

      {/* Multi-Scenario Comparison Modal */}
      {compareModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          onClick={() => setCompareModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-h-[85vh] w-full max-w-5xl overflow-y-auto rounded border border-cyan-500/35 bg-[#070d19] p-4 shadow-2xl"
          >
            <div className="mb-3 flex items-center justify-between border-b border-sky-400/15 pb-2">
              <span className="font-mono text-xs font-semibold text-white uppercase">
                Multi-Strategy Adaptation Trade-Off Comparison
              </span>
              <button
                onClick={() => setCompareModalOpen(false)}
                className="font-mono text-xs text-slate-400 hover:text-white"
              >
                CLOSE
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left font-mono text-[11px]">
                <thead className="border-b border-sky-400/15 text-[10px] text-slate-400 uppercase">
                  <tr>
                    <th className="py-2 pr-3">Scenario</th>
                    <th className="py-2 pr-3">LST Δ</th>
                    <th className="py-2 pr-3">P10..P90</th>
                    <th className="py-2 pr-3">Shade (m²)</th>
                    <th className="py-2 pr-3">Stormwater (L)</th>
                    <th className="py-2">Lifecycle Cost (₹)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-sky-400/10">
                  {comparisonRows.map((r) => (
                    <tr key={r.scenario_id}>
                      <td className="py-2 pr-3 text-white">{r.scenario_name}</td>
                      <td className="py-2 pr-3 text-cyan-300">{r.lst_delta_c} °C</td>
                      <td className="py-2 pr-3 text-slate-300">
                        {r.uncertainty_p10_c}..{r.uncertainty_p90_c}
                      </td>
                      <td className="py-2 pr-3 text-emerald-300">
                        {r.new_shade_m2.toLocaleString()}
                      </td>
                      <td className="py-2 pr-3 text-sky-300">
                        {r.stormwater_retained_l.toLocaleString()}
                      </td>
                      <td className="py-2 text-amber-300">
                        ₹{r.lifecycle_cost_inr.toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-3 font-mono text-[10px] text-slate-400">{comparisonNote}</p>
          </div>
        </div>
      )}

      {/* Editable Cost Assumptions Modal */}
      {costModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          onClick={() => setCostModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md space-y-3 rounded border border-amber-500/35 bg-[#070d19] p-4 shadow-2xl"
          >
            <div className="font-mono text-xs font-semibold text-amber-300 uppercase">
              Edit Cost Assumptions (₹ INR)
            </div>
            <div>
              <label className="font-mono text-[10px] text-slate-300">
                Tree Planting Install Cost (₹ / tree)
              </label>
              <input
                type="number"
                value={treeCostEdit}
                onChange={(e) => setTreeCostEdit(Number(e.target.value))}
                className="mt-1 w-full rounded border border-sky-400/20 bg-[#040811] px-2 py-1.5 font-mono text-xs text-white"
              />
            </div>
            <div>
              <label className="font-mono text-[10px] text-slate-300">
                Cool Roof Coating Cost (₹ / m²)
              </label>
              <input
                type="number"
                value={roofCostEdit}
                onChange={(e) => setRoofCostEdit(Number(e.target.value))}
                className="mt-1 w-full rounded border border-sky-400/20 bg-[#040811] px-2 py-1.5 font-mono text-xs text-white"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setCostModalOpen(false)}
                className="rounded border border-sky-400/20 px-3 py-1 font-mono text-xs text-slate-300"
              >
                Cancel
              </button>
              <button
                onClick={() =>
                  saveCostAssumptions({
                    tree_planting: { install_cost_inr: treeCostEdit },
                    cool_roofs: { install_cost_inr: roofCostEdit },
                  })
                }
                className="rounded border border-amber-400/50 bg-amber-500/20 px-3 py-1 font-mono text-xs text-amber-200"
              >
                Save & Recalculate
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
