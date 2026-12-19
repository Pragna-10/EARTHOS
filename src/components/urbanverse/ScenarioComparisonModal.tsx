import { Download, GitCompare, X } from 'lucide-react';
import { useState } from 'react';
import { useUrbanVerseStore } from '../../store/useUrbanVerseStore';
import type { SimulationOutcome } from '../../types/urbanverse';

function MiniThermalGrid({
  values,
  isDiff = false,
}: {
  values: number[];
  isDiff?: boolean;
}) {
  return (
    <div className="grid grid-cols-16 gap-0.5 rounded border border-sky-400/20 bg-[#03060c] p-1">
      {values.map((v, i) => {
        let bg = '#1e3a8a';
        if (isDiff) {
          bg = v <= -1.0 ? '#10b981' : v <= -0.3 ? '#22d3ee' : v > 0.2 ? '#f97316' : '#1e293b';
        } else {
          bg =
            v >= 38
              ? '#ef4444'
              : v >= 36.5
                ? '#f97316'
                : v >= 35
                  ? '#eab308'
                  : v >= 33.5
                    ? '#06b6d4'
                    : '#1e3a8a';
        }
        return (
          <div
            key={i}
            className="aspect-square w-full rounded-[1px]"
            style={{ backgroundColor: bg }}
            title={`${v.toFixed(2)} °C`}
          />
        );
      })}
    </div>
  );
}

export function ScenarioComparisonModal() {
  const open = useUrbanVerseStore((s) => s.comparisonOpen);
  const setOpen = useUrbanVerseStore((s) => s.setComparisonOpen);
  const savedScenarios = useUrbanVerseStore((s) => s.savedScenarios);
  const loadScenario = useUrbanVerseStore((s) => s.loadScenario);

  const [idA, setIdA] = useState<string>(savedScenarios[0]?.simulation_id ?? '');
  const [idB, setIdB] = useState<string>(
    savedScenarios[savedScenarios.length - 1]?.simulation_id ?? ''
  );

  if (!open) return null;

  const scenA: SimulationOutcome | undefined =
    savedScenarios.find((s) => s.simulation_id === idA) ?? savedScenarios[0];
  const scenB: SimulationOutcome | undefined =
    savedScenarios.find((s) => s.simulation_id === idB) ??
    savedScenarios[savedScenarios.length - 1];

  if (!scenA || !scenB) return null;

  const lstDiff = Number((scenB.simulated_mean_lst_c - scenA.simulated_mean_lst_c).toFixed(2));
  const airDiff = Number((scenB.simulated_mean_air_c - scenA.simulated_mean_air_c).toFixed(2));
  const ndviDiff = Number((scenB.simulated_mean_ndvi - scenA.simulated_mean_ndvi).toFixed(3));
  const diffCells = scenB.simulated_cell_lst_c.map((v, i) =>
    Number((v - (scenA.simulated_cell_lst_c[i] ?? v)).toFixed(2))
  );

  const downloadReport = () => {
    const report = [
      '# EARTHOS URBANVERSE — Simulation Comparison Report',
      `Generated: ${new Date().toISOString()}`,
      `City: Kolkata, India`,
      `Classification: EXPERIMENTAL_SIMULATION (Uncertainty ±${scenB.uncertainty_c.toFixed(2)} °C)`,
      '',
      `## Scenario A: ${scenA.params.name}`,
      `- Mean LST: ${scenA.simulated_mean_lst_c} °C`,
      `- Modelled Air Temp: ${scenA.simulated_mean_air_c} °C`,
      `- Mean NDVI: ${scenA.simulated_mean_ndvi}`,
      '',
      `## Scenario B: ${scenB.params.name}`,
      `- Mean LST: ${scenB.simulated_mean_lst_c} °C`,
      `- Modelled Air Temp: ${scenB.simulated_mean_air_c} °C`,
      `- Mean NDVI: ${scenB.simulated_mean_ndvi}`,
      `- Affected Area: ${scenB.affected_area_km2} km²`,
      '',
      '## Comparison Delta (B - A)',
      `- LST Difference: ${lstDiff > 0 ? '+' : ''}${lstDiff} °C`,
      `- Modelled Air Temp Difference: ${airDiff > 0 ? '+' : ''}${airDiff} °C`,
      `- NDVI Difference: ${ndviDiff > 0 ? '+' : ''}${ndviDiff}`,
      '',
      '## Model Assumptions & Limitations',
      ...scenB.assumptions.map((a) => `- ${a}`),
    ].join('\n');

    const blob = new Blob([report], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `earthos-urbanverse-report-${Date.now()}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      onClick={() => setOpen(false)}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded border border-cyan-500/35 bg-[#070d19] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-sky-400/15 px-4 py-3">
          <div className="flex items-center gap-2">
            <GitCompare className="h-4 w-4 text-cyan-400" />
            <span className="font-mono text-xs font-semibold tracking-wider text-white uppercase">
              Before & After Scenario Comparison Engine
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={downloadReport}
              className="flex items-center gap-1.5 rounded border border-cyan-400/40 bg-cyan-500/15 px-2.5 py-1 font-mono text-[11px] text-cyan-200 hover:bg-cyan-500/25"
            >
              <Download className="h-3.5 w-3.5" />
              Export Report (.md)
            </button>
            <button
              onClick={() => setOpen(false)}
              className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="space-y-4 overflow-y-auto p-4">
          {/* Scenario Selectors */}
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <div className="rounded border border-sky-400/15 bg-[#040811] p-3">
              <label className="font-mono text-[10px] text-slate-400 uppercase">Scenario A</label>
              <select
                value={scenA.simulation_id}
                onChange={(e) => setIdA(e.target.value)}
                className="mt-1 w-full rounded border border-sky-400/20 bg-[#070d19] px-2.5 py-1.5 font-mono text-xs text-white"
              >
                {savedScenarios.map((s) => (
                  <option key={s.simulation_id} value={s.simulation_id}>
                    {s.params.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="rounded border border-sky-400/15 bg-[#040811] p-3">
              <label className="font-mono text-[10px] text-slate-400 uppercase">Scenario B</label>
              <select
                value={scenB.simulation_id}
                onChange={(e) => setIdB(e.target.value)}
                className="mt-1 w-full rounded border border-sky-400/20 bg-[#070d19] px-2.5 py-1.5 font-mono text-xs text-white"
              >
                {savedScenarios.map((s) => (
                  <option key={s.simulation_id} value={s.simulation_id}>
                    {s.params.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Delta KPIs */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded border border-sky-400/15 bg-[#040811] p-3">
              <div className="font-mono text-[9px] text-slate-400 uppercase">LST Difference</div>
              <div className="mt-1 font-mono text-lg font-semibold text-cyan-300">
                {lstDiff > 0 ? '+' : ''}
                {lstDiff.toFixed(2)} °C
              </div>
            </div>
            <div className="rounded border border-sky-400/15 bg-[#040811] p-3">
              <div className="font-mono text-[9px] text-slate-400 uppercase">Modelled Air Diff</div>
              <div className="mt-1 font-mono text-lg font-semibold text-emerald-300">
                {airDiff > 0 ? '+' : ''}
                {airDiff.toFixed(2)} °C
              </div>
            </div>
            <div className="rounded border border-sky-400/15 bg-[#040811] p-3">
              <div className="font-mono text-[9px] text-slate-400 uppercase">NDVI Gain</div>
              <div className="mt-1 font-mono text-lg font-semibold text-emerald-300">
                {ndviDiff > 0 ? '+' : ''}
                {ndviDiff.toFixed(3)}
              </div>
            </div>
            <div className="rounded border border-amber-500/25 bg-[#040811] p-3">
              <div className="font-mono text-[9px] text-amber-300 uppercase">Model Uncertainty</div>
              <div className="mt-1 font-mono text-lg font-semibold text-amber-200">
                ±{scenB.uncertainty_c.toFixed(2)} °C
              </div>
            </div>
          </div>

          {/* Side-by-side & Difference Heatmaps */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div>
              <div className="mb-1.5 font-mono text-[10px] text-slate-300">
                A: {scenA.simulated_mean_lst_c} °C LST
              </div>
              <MiniThermalGrid values={scenA.simulated_cell_lst_c} />
            </div>
            <div>
              <div className="mb-1.5 font-mono text-[10px] text-slate-300">
                B: {scenB.simulated_mean_lst_c} °C LST
              </div>
              <MiniThermalGrid values={scenB.simulated_cell_lst_c} />
            </div>
            <div>
              <div className="mb-1.5 font-mono text-[10px] text-cyan-300">
                DIFFERENCE MAP (B − A)
              </div>
              <MiniThermalGrid values={diffCells} isDiff />
            </div>
          </div>

          {/* Assumptions & Load action */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded border border-sky-400/15 bg-[#040811] p-3">
            <div className="text-xs text-slate-400">
              <span className="font-mono text-[10px] text-amber-300 uppercase">
                Experimental Model:{' '}
              </span>
              {scenB.assumptions[0]}
            </div>
            <button
              onClick={() => {
                loadScenario(scenB);
                setOpen(false);
              }}
              className="rounded border border-cyan-400/40 bg-cyan-500/15 px-3 py-1.5 font-mono text-[11px] text-cyan-200 hover:bg-cyan-500/25"
            >
              Load Scenario B into 3D Twin
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
