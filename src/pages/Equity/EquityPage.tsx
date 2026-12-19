import { Scale, ShieldAlert } from 'lucide-react';
import { useEffect, useState } from 'react';

const RAW_BASE =
  (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? 'http://localhost:8000/api/v1';
const API_EQUITY = RAW_BASE.replace(/\/api\/v1\/?$/, '') + '/api/equity';

export function EquityPage() {
  const [exposure, setExposure] = useState<Array<{
    locality_id: string;
    locality_name: string;
    baseline_lst_c: number;
    tree_cover_pct: number;
    straight_line_dist_to_green_km: number;
    exposure_category: string;
    data_coverage_score: number;
  }>>([]);
  const [inequality, setInequality] = useState<Record<string, string | number> | null>(null);
  const [investment, setInvestment] = useState<{
    unconstrained_thermal: { localities_covered: number; thermal_score: number };
    equity_aware: { localities_covered: number; thermal_score: number };
    tradeoff_note: string;
  } | null>(null);

  useEffect(() => {
    Promise.all([
      fetch(`${API_EQUITY}/exposure`).then((r) => r.json()),
      fetch(`${API_EQUITY}/inequality`).then((r) => r.json()),
      fetch(`${API_EQUITY}/investment-analysis`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ budget_inr: 500000 }),
      }).then((r) => r.json()),
    ])
      .then(([exp, ineq, inv]) => {
        setExposure(exp.localities ?? []);
        setInequality(ineq);
        setInvestment(inv);
      })
      .catch(() => {});
  }, []);

  return (
    <div className="earthos-grid-bg flex h-full w-full flex-col overflow-hidden bg-[#03060c]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-sky-400/15 bg-[#070d19]/92 px-4 py-2.5">
        <div className="flex items-center gap-2.5">
          <Scale className="h-4 w-4 text-cyan-400" />
          <div>
            <div className="font-mono text-xs font-semibold tracking-[0.18em] text-white">
              EARTHOS EQUITY INTELLIGENCE
            </div>
            <div className="font-mono text-[9px] text-slate-400">
              ENVIRONMENTAL EXPOSURE, GREEN-SPACE ACCESS & EQUITABLE ADAPTATION
            </div>
          </div>
        </div>
        <span className="flex items-center gap-1.5 rounded border border-amber-500/35 bg-amber-500/10 px-2 py-0.5 font-mono text-[9px] text-amber-200">
          <ShieldAlert className="h-3 w-3" />
          AGGREGATED GEOGRAPHIC PROXIES ONLY (NO PERSON-LEVEL PROFILING)
        </span>
      </div>

      <div className="flex-1 space-y-4 overflow-y-auto p-4">
        {inequality && (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded border border-sky-400/20 bg-[#070d19]/85 p-3 font-mono">
              <div className="text-[9px] text-slate-400 uppercase">LST Spread</div>
              <div className="mt-1 text-lg font-semibold text-amber-300">{inequality.lst_range_c} °C</div>
            </div>
            <div className="rounded border border-sky-400/20 bg-[#070d19]/85 p-3 font-mono">
              <div className="text-[9px] text-slate-400 uppercase">Tree Cover Gini</div>
              <div className="mt-1 text-lg font-semibold text-emerald-300">{inequality.tree_cover_gini}</div>
            </div>
            <div className="rounded border border-sky-400/20 bg-[#070d19]/85 p-3 font-mono">
              <div className="text-[9px] text-slate-400 uppercase">Green Dist Gini</div>
              <div className="mt-1 text-lg font-semibold text-cyan-300">{inequality.green_distance_gini}</div>
            </div>
            <div className="rounded border border-sky-400/20 bg-[#070d19]/85 p-3 font-mono">
              <div className="text-[9px] text-slate-400 uppercase">Tree P90/P10</div>
              <div className="mt-1 text-lg font-semibold text-white">{inequality.tree_cover_p90_p10_ratio}×</div>
            </div>
          </div>
        )}

        <section className="rounded border border-sky-400/20 bg-[#070d19]/85 p-4">
          <div className="mb-2 font-mono text-xs font-semibold text-cyan-300 uppercase">
            Neighbourhood Exposure & Green-Space Access
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left font-mono text-[11px]">
              <thead className="border-b border-sky-400/15 text-[10px] text-slate-400 uppercase">
                <tr>
                  <th className="py-2 pr-3">Locality</th>
                  <th className="py-2 pr-3">LST (°C)</th>
                  <th className="py-2 pr-3">Exposure</th>
                  <th className="py-2 pr-3">Tree Cover</th>
                  <th className="py-2 pr-3">Dist to Park</th>
                  <th className="py-2">Coverage</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sky-400/10">
                {exposure.map((r) => (
                  <tr key={r.locality_id}>
                    <td className="py-2 pr-3 text-white">{r.locality_name}</td>
                    <td className="py-2 pr-3 text-amber-300">{r.baseline_lst_c}</td>
                    <td className="py-2 pr-3 text-rose-300">{r.exposure_category}</td>
                    <td className="py-2 pr-3 text-emerald-300">{r.tree_cover_pct}%</td>
                    <td className="py-2 pr-3 text-cyan-200">{r.straight_line_dist_to_green_km} km</td>
                    <td className="py-2 text-slate-300">{(r.data_coverage_score * 100).toFixed(0)}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {investment && (
          <section className="rounded border border-sky-400/20 bg-[#070d19]/85 p-4">
            <div className="font-mono text-xs font-semibold text-cyan-300 uppercase">
              Unconstrained vs Equity-Aware Investment (₹5L Budget)
            </div>
            <div className="mt-2 grid grid-cols-1 gap-3 sm:grid-cols-2 font-mono text-xs">
              <div className="rounded border border-sky-400/10 bg-[#040811] p-3">
                <div className="text-slate-400">UNCONSTRAINED THERMAL</div>
                <div className="mt-1 text-white">
                  Localities: {investment.unconstrained_thermal.localities_covered} • Score:{' '}
                  {investment.unconstrained_thermal.thermal_score}
                </div>
              </div>
              <div className="rounded border border-emerald-500/25 bg-[#040811] p-3">
                <div className="text-emerald-300">EQUITY-AWARE</div>
                <div className="mt-1 text-white">
                  Localities: {investment.equity_aware.localities_covered} • Score:{' '}
                  {investment.equity_aware.thermal_score}
                </div>
              </div>
            </div>
            <p className="mt-2 font-mono text-[10px] text-slate-400">{investment.tradeoff_note}</p>
          </section>
        )}
      </div>
    </div>
  );
}
