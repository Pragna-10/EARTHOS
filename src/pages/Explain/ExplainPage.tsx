import { Download, Eye, GitCommitHorizontal, ShieldAlert, Sliders } from 'lucide-react';
import { useEffect, useState } from 'react';
import { FALLBACK_LOCALITIES } from '../../data/kolkataFallback';

const RAW_BASE =
  (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? 'http://localhost:8000/api/v1';
const API_EXPLAIN = RAW_BASE.replace(/\/api\/v1\/?$/, '') + '/api/explain';

interface Contribution {
  feature: string;
  actual_value: number;
  contribution: number;
  direction: string;
}

interface LocalExp {
  explanation_id: string;
  locality_id: string;
  model_id: string;
  target_variable: string;
  method: string;
  baseline_expectation: number;
  model_prediction: number;
  contributions: Contribution[];
  note: string;
}

export function ExplainPage() {
  const [localityId, setLocalityId] = useState('central-kolkata');
  const [target, setTarget] = useState<'lst_c' | 'air_temp_c'>('lst_c');
  const [localExp, setLocalExp] = useState<LocalExp | null>(null);
  const [counterfactual, setCounterfactual] = useState<{
    baseline_prediction_c: number;
    counterfactual_prediction_c: number;
    delta_c: number;
    disclaimer: string;
  } | null>(null);
  const [uncertainty, setUncertainty] = useState<{
    components: Array<{ source: string; status: string; detail: string }>;
    correlation_note: string;
  } | null>(null);
  const [deltaTree, setDeltaTree] = useState(15);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadExplanation = async (loc: string, tgt: 'lst_c' | 'air_temp_c') => {
    try {
      const [expRes, cfRes, uncRes] = await Promise.all([
        fetch(`${API_EXPLAIN}/location/${loc}?target_variable=${tgt}`).then((r) => r.json()),
        fetch(`${API_EXPLAIN}/counterfactual`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ locality_id: loc, target_variable: tgt, delta_tree_cover_pct: deltaTree }),
        }).then((r) => r.json()),
        fetch(`${API_EXPLAIN}/uncertainty/latest`).then((r) => r.json()),
      ]);
      setErrorMsg(null);
      setLocalExp(expRes);
      setCounterfactual(cfRes);
      setUncertainty(uncRes);
    } catch {
      setErrorMsg('EARTHOS EXPLAIN requires the FastAPI backend running on port 8000.');
    }
  };

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch(`${API_EXPLAIN}/location/${localityId}?target_variable=${target}`).then((r) => r.json()),
      fetch(`${API_EXPLAIN}/counterfactual`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ locality_id: localityId, target_variable: target, delta_tree_cover_pct: deltaTree }),
      }).then((r) => r.json()),
      fetch(`${API_EXPLAIN}/uncertainty/latest`).then((r) => r.json()),
    ])
      .then(([expRes, cfRes, uncRes]) => {
        if (!active) return;
        setErrorMsg(null);
        setLocalExp(expRes);
        setCounterfactual(cfRes);
        setUncertainty(uncRes);
      })
      .catch(() => {
        if (active) setErrorMsg('EARTHOS EXPLAIN requires the FastAPI backend running on port 8000.');
      });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [localityId, target]);

  const exportJson = () => {
    if (!localExp) return;
    const blob = new Blob([JSON.stringify({ localExp, counterfactual, uncertainty }, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `earthos-explain-${localityId}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="earthos-grid-bg flex h-full w-full flex-col overflow-hidden bg-[#03060c]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-sky-400/15 bg-[#070d19]/92 px-4 py-2.5">
        <div className="flex items-center gap-2.5">
          <Eye className="h-4 w-4 text-cyan-400" />
          <div>
            <div className="font-mono text-xs font-semibold tracking-[0.18em] text-white">
              EARTHOS EXPLAIN
            </div>
            <div className="font-mono text-[9px] text-slate-400">
              FEATURE ATTRIBUTION, COUNTERFACTUALS & UNCERTAINTY DECOMPOSITION
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={localityId}
            onChange={(e) => setLocalityId(e.target.value)}
            className="rounded border border-sky-400/20 bg-[#040811] px-2 py-1 font-mono text-[11px] text-white"
          >
            {FALLBACK_LOCALITIES.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name}
              </option>
            ))}
          </select>
          <select
            value={target}
            onChange={(e) => setTarget(e.target.value as 'lst_c' | 'air_temp_c')}
            className="rounded border border-sky-400/20 bg-[#040811] px-2 py-1 font-mono text-[11px] text-cyan-200"
          >
            <option value="lst_c">Target: LST (°C)</option>
            <option value="air_temp_c">Target: Air Temp (°C)</option>
          </select>
          <button
            onClick={exportJson}
            className="flex items-center gap-1 rounded border border-sky-400/25 bg-[#040811] px-2.5 py-1 font-mono text-[10px] text-cyan-200"
          >
            <Download className="h-3 w-3" />
            Export JSON
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="border-b border-amber-500/30 bg-amber-500/10 px-4 py-2 font-mono text-xs text-amber-200">
          {errorMsg}
        </div>
      )}

      <div className="grid flex-1 grid-cols-1 gap-4 overflow-y-auto p-4 lg:grid-cols-3">
        {/* Local Attribution Waterfall */}
        <section className="rounded border border-sky-400/20 bg-[#070d19]/85 p-4 lg:col-span-2">
          <div className="flex items-center justify-between font-mono text-xs font-semibold text-cyan-300 uppercase">
            <span className="flex items-center gap-1.5">
              <GitCommitHorizontal className="h-4 w-4" />
              Local Feature Attribution ({localExp?.method ?? 'Loading'})
            </span>
            {localExp && (
              <span className="text-white">
                Base {localExp.baseline_expectation}°C → Pred {localExp.model_prediction}°C
              </span>
            )}
          </div>
          {localExp && (
            <div className="mt-3 space-y-2">
              {localExp.contributions.map((c) => (
                <div key={c.feature} className="rounded border border-sky-400/10 bg-[#040811] p-2 font-mono text-[11px]">
                  <div className="flex justify-between">
                    <span className="text-slate-200">
                      {c.feature} <span className="text-slate-500">({c.actual_value})</span>
                    </span>
                    <span
                      className={
                        c.contribution > 0
                          ? 'text-rose-300'
                          : c.contribution < 0
                            ? 'text-emerald-300'
                            : 'text-slate-400'
                      }
                    >
                      {c.contribution > 0 ? '+' : ''}
                      {c.contribution} °C
                    </span>
                  </div>
                </div>
              ))}
              <p className="pt-1 font-mono text-[10px] text-slate-400">{localExp.note}</p>
            </div>
          )}
        </section>

        {/* Counterfactual & Uncertainty Decomposition */}
        <div className="space-y-4">
          <section className="rounded border border-cyan-500/25 bg-[#070d19]/85 p-4">
            <div className="flex items-center gap-1.5 font-mono text-xs font-semibold text-emerald-300 uppercase">
              <Sliders className="h-4 w-4" />
              Feasible Counterfactual
            </div>
            <div className="mt-2 font-mono text-[10px] text-slate-300">
              Increase Tree Cover: +{deltaTree}%
            </div>
            <input
              type="range"
              min={5}
              max={40}
              step={5}
              value={deltaTree}
              onChange={(e) => setDeltaTree(Number(e.target.value))}
              className="mt-1 h-1 w-full accent-emerald-400"
            />
            <button
              onClick={() => loadExplanation(localityId, target)}
              className="mt-2 w-full rounded border border-emerald-400/45 bg-emerald-500/15 py-1.5 font-mono text-[10px] text-emerald-200"
            >
              Evaluate Counterfactual
            </button>
            {counterfactual && (
              <div className="mt-2.5 rounded border border-sky-400/15 bg-[#040811] p-2.5 font-mono text-xs">
                <div className="text-slate-300">
                  {counterfactual.baseline_prediction_c}°C →{' '}
                  <span className="text-emerald-300">{counterfactual.counterfactual_prediction_c}°C</span>{' '}
                  (Δ {counterfactual.delta_c}°C)
                </div>
                <div className="mt-1 text-[9px] text-slate-400">{counterfactual.disclaimer}</div>
              </div>
            )}
          </section>

          {uncertainty && (
            <section className="rounded border border-amber-500/25 bg-[#070d19]/85 p-4">
              <div className="flex items-center gap-1.5 font-mono text-xs font-semibold text-amber-300 uppercase">
                <ShieldAlert className="h-4 w-4" />
                Uncertainty Decomposition
              </div>
              <div className="mt-2 space-y-1.5">
                {uncertainty.components.map((u) => (
                  <div key={u.source} className="rounded border border-sky-400/10 bg-[#040811] p-2 text-[10px]">
                    <div className="font-mono font-semibold text-slate-200">{u.source}</div>
                    <div className="text-slate-400">{u.detail}</div>
                  </div>
                ))}
              </div>
              <p className="mt-2 font-mono text-[9px] text-amber-200">{uncertainty.correlation_note}</p>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
