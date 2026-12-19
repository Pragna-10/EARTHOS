import {
  Activity,
  AlertTriangle,
  Check,
  Download,
  IndianRupee,
  Play,
  SlidersHorizontal,
  XCircle,
} from 'lucide-react';
import { useEffect } from 'react';
import { useOptimizeStore } from '../../store/useOptimizeStore';
import type { OptimizationObjective } from '../../types/optimize';

const BUDGET_PRESETS = [
  { label: '₹1L', value: 100000 },
  { label: '₹5L', value: 500000 },
  { label: '₹10L', value: 1000000 },
  { label: '₹25L', value: 2500000 },
  { label: '₹50L', value: 5000000 },
];

const OBJECTIVES: Array<{ id: OptimizationObjective; label: string }> = [
  { id: 'balanced', label: 'Balanced Multi-Objective' },
  { id: 'thermal_adaptation', label: 'Max Thermal Adaptation' },
  { id: 'environmental_cobenefits', label: 'Max Co-Benefits (Shade/Stormwater)' },
  { id: 'equity_aware', label: 'Equity-Aware Strategy' },
  { id: 'minimum_cost', label: 'Minimum Cost for Shade Target' },
];

export function OptimizePage() {
  const budgetInr = useOptimizeStore((s) => s.budgetInr);
  const setBudgetInr = useOptimizeStore((s) => s.setBudgetInr);
  const objective = useOptimizeStore((s) => s.objective);
  const setObjective = useOptimizeStore((s) => s.setObjective);
  const minLocalities = useOptimizeStore((s) => s.minLocalities);
  const setMinLocalities = useOptimizeStore((s) => s.setMinLocalities);
  const requireDiversity = useOptimizeStore((s) => s.requireDiversity);
  const setRequireDiversity = useOptimizeStore((s) => s.setRequireDiversity);
  const targetShadeM2 = useOptimizeStore((s) => s.targetShadeM2);
  const setTargetShadeM2 = useOptimizeStore((s) => s.setTargetShadeM2);
  const toggleExcludeCandidate = useOptimizeStore((s) => s.toggleExcludeCandidate);
  const excludedIds = useOptimizeStore((s) => s.excludedIds);

  const running = useOptimizeStore((s) => s.running);
  const runningSensitivity = useOptimizeStore((s) => s.runningSensitivity);
  const errorMsg = useOptimizeStore((s) => s.errorMsg);
  const result = useOptimizeStore((s) => s.result);
  const sensitivity = useOptimizeStore((s) => s.sensitivity);
  const savedCoolId = useOptimizeStore((s) => s.savedCoolId);

  const runOptimization = useOptimizeStore((s) => s.runOptimization);
  const runSensitivity = useOptimizeStore((s) => s.runSensitivity);
  const approveAndSave = useOptimizeStore((s) => s.approveAndSave);
  const exportGeoJson = useOptimizeStore((s) => s.exportGeoJson);

  useEffect(() => {
    if (!result) {
      runOptimization();
    }
  }, [result, runOptimization]);

  return (
    <div className="earthos-grid-bg flex h-full w-full flex-col overflow-hidden bg-[#03060c]">
      {/* TOP BAR */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-sky-400/15 bg-[#070d19]/92 px-4 py-2.5">
        <div className="flex items-center gap-2.5">
          <SlidersHorizontal className="h-4 w-4 text-cyan-400" />
          <div>
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs font-semibold tracking-[0.18em] text-white">
                EARTHOS OPTIMIZE LAB
              </span>
              <span className="rounded border border-cyan-500/35 bg-cyan-500/10 px-1.5 py-0.5 font-mono text-[9px] text-cyan-200">
                OR-TOOLS MIP SOLVER
              </span>
            </div>
            <div className="font-mono text-[9px] text-slate-400">
              MATHEMATICAL CLIMATE ADAPTATION BUDGET & RESOURCE ALLOCATION
            </div>
          </div>
        </div>

        {result && result.solver_status !== 'INFEASIBLE' && (
          <div className="flex items-center gap-2">
            <button
              onClick={runSensitivity}
              disabled={runningSensitivity}
              className="flex items-center gap-1.5 rounded border border-sky-400/30 bg-[#040811] px-2.5 py-1 font-mono text-[10px] text-amber-300 hover:border-amber-400/50"
            >
              <Activity className="h-3.5 w-3.5" />
              {runningSensitivity ? 'Stress Testing...' : 'Run Sensitivity'}
            </button>
            <button
              onClick={exportGeoJson}
              className="flex items-center gap-1 rounded border border-sky-400/30 bg-[#040811] px-2.5 py-1 font-mono text-[10px] text-cyan-200 hover:border-cyan-400/50"
            >
              <Download className="h-3.5 w-3.5" />
              GeoJSON
            </button>
            <button
              onClick={approveAndSave}
              disabled={result.approval_status === 'approved'}
              className="flex items-center gap-1 rounded border border-emerald-400/50 bg-emerald-500/20 px-3 py-1 font-mono text-[10px] font-semibold text-emerald-100 hover:bg-emerald-500/30 disabled:opacity-60"
            >
              <Check className="h-3.5 w-3.5" />
              {result.approval_status === 'approved'
                ? `Saved (${savedCoolId ?? 'COOL'})`
                : 'Approve & Save to COOL'}
            </button>
          </div>
        )}
      </div>

      {errorMsg && (
        <div className="border-b border-amber-500/30 bg-amber-500/10 px-4 py-2 font-mono text-xs text-amber-200">
          {errorMsg}
        </div>
      )}

      {/* MAIN WORKSPACE */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        {/* LEFT PANEL: Budget, Objective & Constraints */}
        <aside className="flex w-72 shrink-0 flex-col gap-3 overflow-y-auto border-r border-sky-400/15 bg-[#070d19]/90 p-3">
          <div>
            <div className="flex items-center justify-between font-mono text-[10px] text-cyan-400 uppercase">
              <span className="flex items-center gap-1">
                <IndianRupee className="h-3 w-3" />
                Capital Budget (INR)
              </span>
              <span className="text-white">₹{budgetInr.toLocaleString()}</span>
            </div>
            <div className="mt-2 grid grid-cols-5 gap-1">
              {BUDGET_PRESETS.map((b) => (
                <button
                  key={b.value}
                  onClick={() => setBudgetInr(b.value)}
                  className={`rounded border py-1 font-mono text-[10px] ${
                    budgetInr === b.value
                      ? 'border-cyan-400/60 bg-cyan-500/20 text-cyan-100'
                      : 'border-sky-400/15 bg-[#040811] text-slate-400 hover:text-white'
                  }`}
                >
                  {b.label}
                </button>
              ))}
            </div>
            <input
              type="number"
              step={50000}
              value={budgetInr}
              onChange={(e) => setBudgetInr(Math.max(0, Number(e.target.value)))}
              className="mt-2 w-full rounded border border-sky-400/20 bg-[#040811] px-2.5 py-1.5 font-mono text-xs text-white"
            />
          </div>

          <div>
            <label className="font-mono text-[10px] text-slate-300 uppercase">
              Optimisation Objective
            </label>
            <select
              value={objective}
              onChange={(e) => setObjective(e.target.value as OptimizationObjective)}
              className="mt-1 w-full rounded border border-sky-400/20 bg-[#040811] px-2 py-1.5 font-mono text-[11px] text-white"
            >
              {OBJECTIVES.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>

          {objective === 'minimum_cost' && (
            <div>
              <label className="font-mono text-[10px] text-slate-300 uppercase">
                Target Shade Coverage (m²)
              </label>
              <input
                type="number"
                step={250}
                value={targetShadeM2}
                onChange={(e) => setTargetShadeM2(Number(e.target.value))}
                className="mt-1 w-full rounded border border-sky-400/20 bg-[#040811] px-2 py-1.5 font-mono text-xs text-white"
              />
            </div>
          )}

          <div className="space-y-2 border-t border-sky-400/15 pt-2.5">
            <div className="font-mono text-[10px] text-slate-300 uppercase">
              Operational Constraints
            </div>
            <div>
              <div className="flex justify-between font-mono text-[10px] text-slate-400">
                <span>Min Localities Covered</span>
                <span className="text-cyan-300">{minLocalities}</span>
              </div>
              <input
                type="range"
                min={1}
                max={9}
                value={minLocalities}
                onChange={(e) => setMinLocalities(Number(e.target.value))}
                className="mt-1 h-1 w-full accent-cyan-400"
              />
            </div>

            <label className="flex items-center gap-2 font-mono text-[10px] text-slate-300">
              <input
                type="checkbox"
                checked={requireDiversity}
                onChange={(e) => setRequireDiversity(e.target.checked)}
                className="accent-cyan-400"
              />
              Require Intervention Diversity (≥2 types)
            </label>
          </div>

          <button
            onClick={runOptimization}
            disabled={running}
            className="flex w-full items-center justify-center gap-1.5 rounded border border-cyan-400/50 bg-cyan-500/20 py-2 font-mono text-xs font-semibold text-cyan-100 hover:bg-cyan-500/30 disabled:opacity-50"
          >
            <Play className="h-3.5 w-3.5" />
            {running ? 'Solving MIP...' : 'Run OR-Tools Optimiser'}
          </button>

          {excludedIds.length > 0 && (
            <div className="font-mono text-[10px] text-amber-300">
              Excluded candidates: {excludedIds.length}
            </div>
          )}
        </aside>

        {/* CENTER & RIGHT: Results Dashboard, Allocations & Baselines */}
        <main className="flex-1 space-y-4 overflow-y-auto p-4">
          {result && (
            <>
              {result.solver_status === 'INFEASIBLE' ? (
                <div className="rounded border border-rose-500/45 bg-rose-500/10 p-4 font-mono text-xs text-rose-200">
                  <div className="flex items-center gap-2 font-semibold">
                    <AlertTriangle className="h-4 w-4" />
                    SOLVER STATUS: INFEASIBLE
                  </div>
                  <p className="mt-1.5 text-[11px]">{result.infeasibility_reason}</p>
                </div>
              ) : (
                <>
                  {/* Budget KPIs */}
                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                    <div className="rounded border border-sky-400/20 bg-[#070d19]/85 p-3">
                      <div className="font-mono text-[9px] text-slate-400 uppercase">
                        Allocated Capital
                      </div>
                      <div className="mt-1 font-mono text-lg font-semibold text-cyan-300">
                        ₹{result.allocated_budget_inr.toLocaleString()}
                      </div>
                    </div>
                    <div className="rounded border border-sky-400/20 bg-[#070d19]/85 p-3">
                      <div className="font-mono text-[9px] text-slate-400 uppercase">
                        Localities Covered
                      </div>
                      <div className="mt-1 font-mono text-lg font-semibold text-white">
                        {result.summary.localities_covered} / 9
                      </div>
                    </div>
                    <div className="rounded border border-sky-400/20 bg-[#070d19]/85 p-3">
                      <div className="font-mono text-[9px] text-slate-400 uppercase">
                        New Shade Area
                      </div>
                      <div className="mt-1 font-mono text-lg font-semibold text-emerald-300">
                        {result.summary.total_shade_m2.toLocaleString()} m²
                      </div>
                    </div>
                    <div className="rounded border border-sky-400/20 bg-[#070d19]/85 p-3">
                      <div className="font-mono text-[9px] text-slate-400 uppercase">
                        Annual Maintenance
                      </div>
                      <div className="mt-1 font-mono text-lg font-semibold text-amber-300">
                        ₹{result.annual_maintenance_inr.toLocaleString()}/yr
                      </div>
                    </div>
                  </div>

                  {/* Selected Allocations Table */}
                  <section className="rounded border border-sky-400/20 bg-[#070d19]/85 p-4">
                    <div className="mb-2 flex items-center justify-between font-mono text-xs font-semibold text-cyan-300 uppercase">
                      <span>
                        Selected Allocations ({result.selected_allocations.length}) • Rejected:{' '}
                        {result.rejected_count}
                      </span>
                      <span className="text-emerald-300">{result.solver_status}</span>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left font-mono text-[11px]">
                        <thead className="border-b border-sky-400/15 text-[10px] text-slate-400 uppercase">
                          <tr>
                            <th className="py-2 pr-3">Locality</th>
                            <th className="py-2 pr-3">Intervention</th>
                            <th className="py-2 pr-3">Quantity</th>
                            <th className="py-2 pr-3">Capital (₹)</th>
                            <th className="py-2 pr-3">Shade (m²)</th>
                            <th className="py-2">Exclude</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-sky-400/10">
                          {result.selected_allocations.map((a) => (
                            <tr key={a.candidate_id}>
                              <td className="py-2 pr-3 text-white">{a.locality_name}</td>
                              <td className="py-2 pr-3 text-cyan-200">{a.intervention_type}</td>
                              <td className="py-2 pr-3 text-slate-200">
                                {a.quantity.toLocaleString()} {a.unit_name}
                              </td>
                              <td className="py-2 pr-3 text-amber-300">
                                ₹{a.initial_cost_inr.toLocaleString()}
                              </td>
                              <td className="py-2 pr-3 text-emerald-300">
                                {a.shade_m2.toLocaleString()}
                              </td>
                              <td className="py-2">
                                <button
                                  onClick={() => toggleExcludeCandidate(a.candidate_id)}
                                  title="Exclude candidate and rerun"
                                  className="text-slate-400 hover:text-rose-400"
                                >
                                  <XCircle className="h-3.5 w-3.5" />
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </section>

                  {/* Baseline Comparison */}
                  <section className="rounded border border-sky-400/20 bg-[#070d19]/85 p-4">
                    <div className="mb-2 font-mono text-xs font-semibold text-cyan-300 uppercase">
                      Optimised Solution vs Baseline Strategies
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left font-mono text-[11px]">
                        <thead className="border-b border-sky-400/15 text-[10px] text-slate-400 uppercase">
                          <tr>
                            <th className="py-2 pr-3">Strategy</th>
                            <th className="py-2 pr-3">Cost (₹)</th>
                            <th className="py-2 pr-3">Localities</th>
                            <th className="py-2 pr-3">Shade (m²)</th>
                            <th className="py-2 pr-3">Thermal Score</th>
                            <th className="py-2">Violations</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-sky-400/10">
                          {[result.summary, ...result.baselines].map((s, idx) => (
                            <tr
                              key={s.strategy_name}
                              className={idx === 0 ? 'bg-cyan-500/10 font-semibold' : ''}
                            >
                              <td className="py-2 pr-3 text-white">{s.strategy_name}</td>
                              <td className="py-2 pr-3 text-amber-300">
                                ₹{s.total_initial_cost_inr.toLocaleString()}
                              </td>
                              <td className="py-2 pr-3 text-slate-200">{s.localities_covered}</td>
                              <td className="py-2 pr-3 text-emerald-300">
                                {s.total_shade_m2.toLocaleString()}
                              </td>
                              <td className="py-2 pr-3 text-cyan-300">{s.total_thermal_score}</td>
                              <td className="py-2 text-[10px] text-rose-300">
                                {s.constraint_violations.length > 0
                                  ? s.constraint_violations.join('; ')
                                  : 'None'}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </section>

                  {/* Sensitivity & Decision Explanation */}
                  <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                    <section className="rounded border border-sky-400/20 bg-[#070d19]/85 p-3">
                      <div className="font-mono text-[10px] text-cyan-400 uppercase">
                        Solver Decision Explanation
                      </div>
                      <ul className="mt-2 space-y-1 text-xs text-slate-300">
                        {result.explanation.map((e, i) => (
                          <li key={i}>• {e}</li>
                        ))}
                        {result.binding_constraints.map((b, i) => (
                          <li key={`b-${i}`} className="text-amber-300">
                            • Binding: {b}
                          </li>
                        ))}
                      </ul>
                    </section>

                    {sensitivity && (
                      <section className="rounded border border-amber-500/25 bg-[#070d19]/85 p-3">
                        <div className="font-mono text-[10px] text-amber-300 uppercase">
                          Cost & Robustness Sensitivity
                        </div>
                        <div className="mt-2 font-mono text-[11px] text-slate-200">
                          Cost +20%: ₹{sensitivity.cost_plus_20_pct_inr.toLocaleString()} (Within
                          budget: {sensitivity.remains_within_budget_at_plus_20_pct ? 'Yes' : 'No'})
                        </div>
                        <div className="mt-1 font-mono text-[11px] text-emerald-300">
                          Monte Carlo Budget Feasibility: {sensitivity.budget_feasibility_rate_pct}
                          % ({sensitivity.monte_carlo_trials} trials)
                        </div>
                      </section>
                    )}
                  </div>
                </>
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}
