import { Database, FlaskConical, Play, RotateCcw } from 'lucide-react';
import { useEffect, useState } from 'react';

const RAW_BASE =
  (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? 'http://localhost:8000/api/v1';
const API_RESEARCH = RAW_BASE.replace(/\/api\/v1\/?$/, '') + '/api/research';

export function ResearchLabPage() {
  const [projects, setProjects] = useState<Array<{ project_id: string; title: string; research_question: string }>>([]);
  const [datasets, setDatasets] = useState<Array<{ dataset_id: string; name: string; provider: string; crs: string; version: string }>>([]);
  const [benchmarks, setBenchmarks] = useState<Array<{ model_type: string; mae: number; rmse: number; r2: number; train_ms: number }>>([]);
  const [ablations, setAblations] = useState<Array<{ ablation_group: string; feature_count: number; mae: number; r2: number }>>([]);
  const [templates, setTemplates] = useState<Array<{ template_id: string; title: string }>>([]);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    Promise.all([
      fetch(`${API_RESEARCH}/projects`).then((r) => r.json()),
      fetch(`${API_RESEARCH}/datasets`).then((r) => r.json()),
      fetch(`${API_RESEARCH}/templates`).then((r) => r.json()),
    ])
      .then(([p, d, t]) => {
        setProjects(p);
        setDatasets(d);
        setTemplates(t);
      })
      .catch(() => {});
  }, []);

  const runBenchmarks = async () => {
    setRunning(true);
    try {
      const [b, a] = await Promise.all([
        fetch(`${API_RESEARCH}/benchmark`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ target_variable: 'lst_c', validation_method: 'spatial_block' }),
        }).then((r) => r.json()),
        fetch(`${API_RESEARCH}/ablation`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ target_variable: 'lst_c', validation_method: 'spatial_block' }),
        }).then((r) => r.json()),
      ]);
      setBenchmarks(b);
      setAblations(a);
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="earthos-grid-bg flex h-full w-full flex-col overflow-hidden bg-[#03060c]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-sky-400/15 bg-[#070d19]/92 px-4 py-2.5">
        <div className="flex items-center gap-2.5">
          <FlaskConical className="h-4 w-4 text-cyan-400" />
          <div>
            <div className="font-mono text-xs font-semibold tracking-[0.18em] text-white">
              EARTHOS RESEARCH LAB
            </div>
            <div className="font-mono text-[9px] text-slate-400">
              BENCHMARKING, ABLATION STUDIES, DATASET LINEAGE & REPRODUCIBILITY
            </div>
          </div>
        </div>
        <button
          onClick={runBenchmarks}
          disabled={running}
          className="flex items-center gap-1.5 rounded border border-cyan-400/50 bg-cyan-500/20 px-3 py-1 font-mono text-[11px] text-cyan-100 hover:bg-cyan-500/30"
        >
          <Play className="h-3.5 w-3.5" />
          {running ? 'Running Benchmark & Ablation...' : 'Run Benchmark & Ablation'}
        </button>
      </div>

      <div className="grid flex-1 grid-cols-1 gap-4 overflow-y-auto p-4 lg:grid-cols-2">
        <section className="rounded border border-sky-400/20 bg-[#070d19]/85 p-4">
          <div className="mb-2 font-mono text-xs font-semibold text-cyan-300 uppercase">
            Model Benchmarking (Spatial Block CV)
          </div>
          {benchmarks.length === 0 ? (
            <div className="font-mono text-xs text-slate-400">
              Click &ldquo;Run Benchmark &amp; Ablation&rdquo; to evaluate Mean, Ridge, RF, and Gradient Boosting.
            </div>
          ) : (
            <table className="w-full text-left font-mono text-[11px]">
              <thead className="border-b border-sky-400/15 text-[10px] text-slate-400">
                <tr>
                  <th className="py-1.5">Model</th>
                  <th className="py-1.5">MAE</th>
                  <th className="py-1.5">RMSE</th>
                  <th className="py-1.5">R²</th>
                  <th className="py-1.5">Train ms</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sky-400/10">
                {benchmarks.map((b) => (
                  <tr key={b.model_type}>
                    <td className="py-1.5 text-white">{b.model_type}</td>
                    <td className="py-1.5 text-cyan-300">{b.mae}</td>
                    <td className="py-1.5 text-slate-200">{b.rmse}</td>
                    <td className="py-1.5 text-emerald-300">{b.r2}</td>
                    <td className="py-1.5 text-slate-400">{b.train_ms}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>

        <section className="rounded border border-sky-400/20 bg-[#070d19]/85 p-4">
          <div className="mb-2 font-mono text-xs font-semibold text-emerald-300 uppercase">
            Feature Group Ablation Studies
          </div>
          {ablations.length === 0 ? (
            <div className="font-mono text-xs text-slate-400">Run suite to inspect ablation deltas.</div>
          ) : (
            <table className="w-full text-left font-mono text-[11px]">
              <thead className="border-b border-sky-400/15 text-[10px] text-slate-400">
                <tr>
                  <th className="py-1.5">Ablation Group</th>
                  <th className="py-1.5">Features</th>
                  <th className="py-1.5">MAE</th>
                  <th className="py-1.5">R²</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sky-400/10">
                {ablations.map((a) => (
                  <tr key={a.ablation_group}>
                    <td className="py-1.5 text-white">{a.ablation_group}</td>
                    <td className="py-1.5 text-slate-300">{a.feature_count}</td>
                    <td className="py-1.5 text-cyan-300">{a.mae}</td>
                    <td className="py-1.5 text-emerald-300">{a.r2}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>

        <section className="rounded border border-sky-400/20 bg-[#070d19]/85 p-4">
          <div className="mb-2 flex items-center gap-1.5 font-mono text-xs font-semibold text-cyan-300 uppercase">
            <Database className="h-4 w-4" />
            Dataset Registry ({datasets.length})
          </div>
          <div className="space-y-2">
            {datasets.map((d) => (
              <div key={d.dataset_id} className="rounded border border-sky-400/10 bg-[#040811] p-2.5 font-mono text-[10px]">
                <div className="font-semibold text-white">{d.name}</div>
                <div className="text-slate-400">{d.provider} • {d.crs} • {d.version}</div>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded border border-sky-400/20 bg-[#070d19]/85 p-4">
          <div className="mb-2 flex items-center gap-1.5 font-mono text-xs font-semibold text-amber-300 uppercase">
            <RotateCcw className="h-4 w-4" />
            Projects & R1–R10 Experiment Templates
          </div>
          <div className="space-y-1.5 text-xs text-slate-300">
            {projects.map((p) => (
              <div key={p.project_id} className="rounded border border-sky-400/10 bg-[#040811] p-2">
                <div className="font-semibold text-white">{p.title}</div>
                <div className="text-[11px] text-slate-400">{p.research_question}</div>
              </div>
            ))}
            <div className="grid grid-cols-2 gap-1 pt-2 font-mono text-[10px]">
              {templates.slice(0, 6).map((t) => (
                <div key={t.template_id} className="truncate rounded border border-sky-400/10 bg-[#040811] px-2 py-1 text-cyan-200">
                  {t.title}
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
