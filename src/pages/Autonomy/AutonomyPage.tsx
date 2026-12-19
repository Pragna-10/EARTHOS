import {
  Bot,
  Check,
  Database,
  Download,
  FileCheck2,
  Send,
  ShieldCheck,
  Snowflake,
  Trash2,
  Wrench,
  X,
} from 'lucide-react';
import { useEffect } from 'react';
import { useAutonomyStore } from '../../store/useAutonomyStore';
import { useEarthOSStore } from '../../store/useEarthOSStore';
import type { DecisionWeights } from '../../types/autonomy';

const SAMPLE_PROMPTS = [
  'Find the five highest-priority heat hotspots in Kolkata.',
  'Investigate Salt Lake and New Town.',
  'Develop a mixed intervention strategy under ₹50 lakh.',
  'Find areas where we need more temperature sensors.',
];

export function AutonomyPage() {
  const setActiveSection = useEarthOSStore((s) => s.setActiveSection);

  const query = useAutonomyStore((s) => s.query);
  const setQuery = useAutonomyStore((s) => s.setQuery);
  const running = useAutonomyStore((s) => s.running);
  const errorMsg = useAutonomyStore((s) => s.errorMsg);
  const weights = useAutonomyStore((s) => s.weights);
  const updateWeight = useAutonomyStore((s) => s.updateWeight);
  const activeTask = useAutonomyStore((s) => s.activeTask);
  const approvals = useAutonomyStore((s) => s.approvals);
  const memory = useAutonomyStore((s) => s.memory);
  const loadWorkspace = useAutonomyStore((s) => s.loadWorkspace);
  const runInvestigation = useAutonomyStore((s) => s.runInvestigation);
  const approve = useAutonomyStore((s) => s.approve);
  const reject = useAutonomyStore((s) => s.reject);
  const deleteMemory = useAutonomyStore((s) => s.deleteMemory);
  const downloadReport = useAutonomyStore((s) => s.downloadReport);

  useEffect(() => {
    loadWorkspace();
  }, [loadWorkspace]);

  const pendingApprovals = approvals.filter((a) => a.status === 'pending');

  return (
    <div className="earthos-grid-bg flex h-full w-full flex-col overflow-hidden bg-[#03060c]">
      {/* TOP BAR */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-sky-400/15 bg-[#070d19]/92 px-4 py-2.5">
        <div className="flex items-center gap-2.5">
          <Bot className="h-4 w-4 text-cyan-400" />
          <div>
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs font-semibold tracking-[0.18em] text-white">
                EARTHOS AI COMMAND
              </span>
              <span className="rounded border border-cyan-500/35 bg-cyan-500/10 px-1.5 py-0.5 font-mono text-[9px] text-cyan-200">
                {activeTask?.mode ?? 'Rule-based investigation'}
              </span>
            </div>
            <div className="font-mono text-[9px] text-slate-400">
              AUTONOMOUS CLIMATE RESEARCH & TOOL-USING DECISION AGENT
            </div>
          </div>
        </div>

        {activeTask?.report_id && (
          <div className="flex items-center gap-1.5">
            {(['html', 'json', 'csv', 'geojson'] as const).map((fmt) => (
              <button
                key={fmt}
                onClick={() => downloadReport(fmt)}
                className="flex items-center gap-1 rounded border border-sky-400/25 bg-[#040811] px-2 py-1 font-mono text-[10px] text-cyan-200 uppercase hover:border-cyan-400/50"
              >
                <Download className="h-3 w-3" />
                {fmt}
              </button>
            ))}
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
        {/* LEFT & CENTER: Prompt Bar, Timeline, Recommendations & Evidence */}
        <div className="flex-1 space-y-4 overflow-y-auto p-4">
          {/* Prompt Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              runInvestigation();
            }}
            className="rounded border border-cyan-500/30 bg-[#070d19]/90 p-3"
          >
            <div className="flex gap-2">
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Ask EARTHOS AI to investigate Kolkata heat hotspots, sensors, or cooling strategies..."
                className="flex-1 rounded border border-sky-400/20 bg-[#040811] px-3 py-2 text-xs text-white placeholder-slate-500 outline-none focus:border-cyan-400"
              />
              <button
                type="submit"
                disabled={running}
                className="flex items-center gap-1.5 rounded border border-cyan-400/50 bg-cyan-500/20 px-4 py-2 font-mono text-xs font-semibold text-cyan-100 hover:bg-cyan-500/30 disabled:opacity-50"
              >
                <Send className="h-3.5 w-3.5" />
                {running ? 'Investigating...' : 'Investigate'}
              </button>
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {SAMPLE_PROMPTS.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => runInvestigation(p)}
                  className="rounded border border-sky-400/15 bg-[#040811] px-2 py-1 font-mono text-[10px] text-slate-300 hover:border-cyan-400/40 hover:text-cyan-200"
                >
                  {p}
                </button>
              ))}
            </div>
          </form>

          {activeTask && (
            <>
              {/* Stage Timeline & Tool Calls */}
              <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                <section className="rounded border border-sky-400/20 bg-[#070d19]/85 p-3">
                  <div className="mb-2 flex items-center justify-between font-mono text-[10px] text-cyan-400 uppercase">
                    <span>Investigation Timeline</span>
                    <span className="text-emerald-300">{activeTask.status}</span>
                  </div>
                  <div className="space-y-1 font-mono text-[10px]">
                    {activeTask.stages_completed.map((st) => (
                      <div key={st} className="flex items-center gap-2 text-slate-200">
                        <Check className="h-3 w-3 text-emerald-400" />
                        <span>{st}</span>
                      </div>
                    ))}
                  </div>
                </section>

                <section className="rounded border border-sky-400/20 bg-[#070d19]/85 p-3">
                  <div className="mb-2 flex items-center gap-1.5 font-mono text-[10px] text-cyan-400 uppercase">
                    <Wrench className="h-3.5 w-3.5" />
                    Tool Activity Log ({activeTask.tool_calls.length})
                  </div>
                  <div className="max-h-40 space-y-1 overflow-y-auto pr-1 font-mono text-[10px]">
                    {activeTask.tool_calls.map((tc) => (
                      <div
                        key={tc.call_id}
                        className="flex items-center justify-between rounded border border-sky-400/10 bg-[#040811] px-2 py-1"
                      >
                        <span className="truncate text-cyan-200">{tc.tool_name}</span>
                        <span className="text-emerald-300">{tc.status}</span>
                      </div>
                    ))}
                  </div>
                </section>
              </div>

              {/* Recommendations */}
              {activeTask.recommendations.length > 0 && (
                <section className="rounded border border-sky-400/20 bg-[#070d19]/85 p-4">
                  <div className="mb-2 font-mono text-xs font-semibold text-cyan-300 uppercase">
                    Explainable Adaptation Recommendations
                  </div>
                  <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                    {activeTask.recommendations.map((rec) => (
                      <div
                        key={rec.locality_id}
                        className="rounded border border-sky-400/15 bg-[#040811] p-3"
                      >
                        <div className="flex items-center justify-between font-mono text-[11px]">
                          <span className="font-semibold text-white">
                            #{rec.rank} {rec.locality_name}
                          </span>
                          <span className="text-cyan-300">Score {rec.composite_score}</span>
                        </div>
                        <div className="mt-1 text-xs text-emerald-300">
                          {rec.recommended_intervention}
                        </div>
                        <div className="mt-1.5 font-mono text-[10px] text-slate-300">
                          ΔLST: {rec.expected_lst_delta_c} °C ({rec.uncertainty_p10_p90}) • Cost: ₹
                          {rec.estimated_cost_inr.toLocaleString()}
                        </div>
                        <p className="mt-1.5 text-[11px] text-slate-400">{rec.reason}</p>
                        <button
                          onClick={() => setActiveSection('cool')}
                          className="mt-2.5 flex items-center gap-1.5 rounded border border-cyan-400/35 bg-cyan-500/10 px-2.5 py-1 font-mono text-[10px] text-cyan-200 hover:bg-cyan-500/20"
                        >
                          <Snowflake className="h-3 w-3" />
                          Open in EARTHOS COOL
                        </button>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {/* Evidence & Research Gaps */}
              <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                <section className="rounded border border-sky-400/20 bg-[#070d19]/85 p-3">
                  <div className="mb-2 flex items-center gap-1.5 font-mono text-[10px] text-emerald-300 uppercase">
                    <FileCheck2 className="h-3.5 w-3.5" />
                    Traceable Evidence ({activeTask.evidence.length})
                  </div>
                  <div className="space-y-2">
                    {activeTask.evidence.map((ev) => (
                      <div
                        key={ev.claim_id}
                        className="rounded border border-sky-400/10 bg-[#040811] p-2.5 text-[11px]"
                      >
                        <div className="font-medium text-white">{ev.claim}</div>
                        <div className="mt-1 font-mono text-[9px] text-cyan-300">
                          Source: {ev.data_source} ({ev.acquisition_date})
                        </div>
                        <div className="mt-0.5 font-mono text-[9px] text-slate-400">
                          Limit: {ev.limitations}
                        </div>
                      </div>
                    ))}
                  </div>
                </section>

                <section className="rounded border border-amber-500/25 bg-[#070d19]/85 p-3">
                  <div className="mb-2 font-mono text-[10px] text-amber-300 uppercase">
                    Detected Research Gaps & Missing Data
                  </div>
                  <ul className="space-y-1.5 text-xs text-slate-300">
                    {activeTask.research_gaps.map((g, i) => (
                      <li key={i} className="rounded border border-amber-500/15 bg-[#040811] p-2">
                        {g}
                      </li>
                    ))}
                  </ul>
                </section>
              </div>
            </>
          )}
        </div>

        {/* RIGHT PANEL: Human Approvals, Decision Weights, Project Memory */}
        <aside className="w-80 shrink-0 space-y-3 overflow-y-auto border-l border-sky-400/15 bg-[#070d19]/92 p-3 lg:w-88">
          {/* Human Approval Gate */}
          <section className="rounded border border-amber-500/35 bg-[#040811]/90 p-3">
            <div className="flex items-center justify-between font-mono text-[10px] text-amber-300 uppercase">
              <span className="flex items-center gap-1.5">
                <ShieldCheck className="h-3.5 w-3.5" />
                Human Approval Queue
              </span>
              <span>{pendingApprovals.length} pending</span>
            </div>
            {pendingApprovals.length === 0 ? (
              <p className="mt-1.5 text-[11px] text-slate-400">
                No pending persistent actions. Read-only investigations run autonomously.
              </p>
            ) : (
              <div className="mt-2 space-y-2">
                {pendingApprovals.map((apr) => (
                  <div
                    key={apr.approval_id}
                    className="rounded border border-amber-400/30 bg-[#070d19] p-2.5 text-[11px]"
                  >
                    <div className="font-semibold text-white">{apr.description}</div>
                    <div className="mt-2 flex gap-1.5">
                      <button
                        onClick={() => approve(apr.approval_id)}
                        className="flex flex-1 items-center justify-center gap-1 rounded border border-emerald-400/50 bg-emerald-500/20 py-1 font-mono text-[10px] text-emerald-200 hover:bg-emerald-500/30"
                      >
                        <Check className="h-3 w-3" />
                        Approve
                      </button>
                      <button
                        onClick={() => reject(apr.approval_id)}
                        className="flex flex-1 items-center justify-center gap-1 rounded border border-rose-400/50 bg-rose-500/20 py-1 font-mono text-[10px] text-rose-200 hover:bg-rose-500/30"
                      >
                        <X className="h-3 w-3" />
                        Reject
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Configurable Decision Weights */}
          <section className="rounded border border-sky-400/20 bg-[#040811]/85 p-3">
            <div className="font-mono text-[10px] text-cyan-400 uppercase">
              Prioritisation Criteria Weights
            </div>
            <div className="mt-2 space-y-2">
              {(Object.keys(weights) as Array<keyof DecisionWeights>).map((k) => (
                <div key={k} className="font-mono text-[10px]">
                  <div className="flex justify-between text-slate-300">
                    <span>{k.replace('_', ' ')}</span>
                    <span className="text-cyan-300">{weights[k].toFixed(2)}</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={weights[k]}
                    onChange={(e) => updateWeight(k, Number(e.target.value))}
                    className="h-1 w-full accent-cyan-400"
                  />
                </div>
              ))}
            </div>
          </section>

          {/* Project Memory */}
          <section className="rounded border border-sky-400/20 bg-[#040811]/85 p-3">
            <div className="mb-2 flex items-center gap-1.5 font-mono text-[10px] text-slate-300 uppercase">
              <Database className="h-3.5 w-3.5 text-cyan-400" />
              Project Memory ({memory.length})
            </div>
            <div className="max-h-52 space-y-1.5 overflow-y-auto pr-1">
              {memory.map((m) => (
                <div
                  key={m.memory_id}
                  className="rounded border border-sky-400/10 bg-[#070d19] p-2 text-[10px]"
                >
                  <div className="flex items-center justify-between font-mono text-cyan-300">
                    <span>{m.key}</span>
                    <button
                      onClick={() => deleteMemory(m.memory_id)}
                      className="text-slate-500 hover:text-rose-400"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                  <div className="mt-0.5 text-slate-300">{m.value}</div>
                </div>
              ))}
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}
