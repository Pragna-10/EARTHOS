import { Crosshair, Flame } from 'lucide-react';
import { DataModeBadge } from '../../components/ui/DataModeBadge';
import { useEarthOSStore } from '../../store/useEarthOSStore';

export function DisastersPage() {
  const markers = useEarthOSStore((s) => s.markers).filter(
    (m) => m.category === 'earthquake' || m.category === 'wildfire'
  );
  const selectMarker = useEarthOSStore((s) => s.selectMarker);
  const setActiveSection = useEarthOSStore((s) => s.setActiveSection);

  return (
    <div className="earthos-grid-bg h-full overflow-y-auto p-4 md:p-6">
      <div className="mx-auto max-w-5xl space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-sky-400/15 pb-4">
          <div>
            <div className="flex items-center gap-2 font-mono text-xs tracking-widest text-amber-400 uppercase">
              <Flame className="h-4 w-4" />
              Hazard & Seismic Monitoring
            </div>
            <h1 className="mt-1 text-xl font-semibold text-white">Natural Disasters</h1>
          </div>
          <DataModeBadge mode="DEMO_DATA" />
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {markers.map((m) => (
            <div key={m.id} className="rounded border border-sky-400/20 bg-[#070d19]/85 p-4">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[10px] uppercase text-amber-300">
                  {m.category} • {m.region}
                </span>
                <span className="font-mono text-[10px] uppercase text-slate-300">{m.severity}</span>
              </div>
              <h3 className="mt-1 text-base font-semibold text-white">{m.name}</h3>
              <p className="mt-1.5 text-xs text-slate-300">{m.summary}</p>
              <div className="mt-3 grid grid-cols-2 gap-2">
                {Object.entries(m.metrics).map(([k, v]) => (
                  <div key={k} className="rounded border border-sky-400/10 bg-[#040811] p-2">
                    <div className="font-mono text-[9px] text-slate-400 uppercase">{k}</div>
                    <div className="mt-0.5 font-mono text-xs text-slate-100">{v}</div>
                  </div>
                ))}
              </div>
              <button
                onClick={() => {
                  setActiveSection('command-center');
                  selectMarker(m.id, true);
                }}
                className="mt-3 flex items-center gap-1.5 rounded border border-cyan-500/30 bg-cyan-500/10 px-3 py-1.5 font-mono text-[11px] text-cyan-200 hover:bg-cyan-500/20"
              >
                <Crosshair className="h-3.5 w-3.5" />
                Track on Globe
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
