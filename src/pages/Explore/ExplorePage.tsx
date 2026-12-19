import { Compass, Crosshair } from 'lucide-react';
import { useState } from 'react';
import { DataModeBadge } from '../../components/ui/DataModeBadge';
import { useEarthOSStore } from '../../store/useEarthOSStore';
import { formatLatLon } from '../../utils/geo';

export function ExplorePage() {
  const markers = useEarthOSStore((s) => s.markers);
  const selectMarker = useEarthOSStore((s) => s.selectMarker);
  const setActiveSection = useEarthOSStore((s) => s.setActiveSection);
  const [regionFilter, setRegionFilter] = useState<string>('ALL');

  const regions = ['ALL', ...Array.from(new Set(markers.map((m) => m.region)))];
  const filtered =
    regionFilter === 'ALL' ? markers : markers.filter((m) => m.region === regionFilter);

  return (
    <div className="earthos-grid-bg h-full overflow-y-auto p-4 md:p-6">
      <div className="mx-auto max-w-6xl space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-sky-400/15 pb-4">
          <div>
            <div className="flex items-center gap-2 font-mono text-xs tracking-widest text-cyan-400 uppercase">
              <Compass className="h-4 w-4" />
              Geospatial Directory
            </div>
            <h1 className="mt-1 text-xl font-semibold text-white">Explore Earth</h1>
          </div>
          <DataModeBadge mode="DEMO_DATA" />
        </div>

        {/* Region Filter */}
        <div className="flex flex-wrap gap-1.5">
          {regions.map((region) => (
            <button
              key={region}
              onClick={() => setRegionFilter(region)}
              className={`rounded border px-2.5 py-1 font-mono text-[11px] transition-colors ${
                regionFilter === region
                  ? 'border-cyan-400/50 bg-cyan-500/15 text-cyan-200'
                  : 'border-sky-400/15 bg-[#070d19]/70 text-slate-400 hover:text-white'
              }`}
            >
              {region}
            </button>
          ))}
        </div>

        {/* Grid */}
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((marker) => (
            <div
              key={marker.id}
              className="flex flex-col justify-between rounded border border-sky-400/20 bg-[#070d19]/85 p-4"
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10px] uppercase tracking-wider text-cyan-400">
                    {marker.category} • {marker.region}
                  </span>
                  <span className="font-mono text-[10px] uppercase text-slate-400">
                    {marker.severity}
                  </span>
                </div>
                <h3 className="mt-1.5 text-sm font-semibold text-white">{marker.name}</h3>
                <div className="mt-1 font-mono text-[11px] text-slate-400">
                  {formatLatLon(marker.coordinates)}
                </div>
                <p className="mt-2 text-xs text-slate-300">{marker.summary}</p>
              </div>

              <button
                onClick={() => {
                  setActiveSection('command-center');
                  selectMarker(marker.id, true);
                }}
                className="mt-4 flex items-center justify-center gap-1.5 rounded border border-cyan-500/30 bg-cyan-500/10 px-3 py-1.5 font-mono text-[11px] text-cyan-200 hover:bg-cyan-500/20"
              >
                <Crosshair className="h-3.5 w-3.5" />
                Inspect on 3D Globe
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
