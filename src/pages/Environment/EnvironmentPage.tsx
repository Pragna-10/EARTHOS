import { Leaf } from 'lucide-react';
import { DataModeBadge } from '../../components/ui/DataModeBadge';
import { useEarthOSStore } from '../../store/useEarthOSStore';

export function EnvironmentPage() {
  const stats = useEarthOSStore((s) => s.planetaryStats);

  const indicators = [
    { label: 'Atmospheric CO2', value: `${stats.co2Ppm.toFixed(1)} ppm`, note: 'Demo baseline' },
    {
      label: 'Global Mean Surface Temp',
      value: `${stats.globalMeanTempC.toFixed(2)} °C`,
      note: 'Demo baseline',
    },
    { label: 'Active Wildfire Clusters', value: `${stats.activeWildfireClusters}`, note: 'Thermal IR' },
    { label: 'Ocean Buoys Reporting', value: `${stats.oceanBuoysOnline}`, note: 'Mooring array' },
  ];

  return (
    <div className="earthos-grid-bg h-full overflow-y-auto p-4 md:p-6">
      <div className="mx-auto max-w-5xl space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-sky-400/15 pb-4">
          <div>
            <div className="flex items-center gap-2 font-mono text-xs tracking-widest text-emerald-400 uppercase">
              <Leaf className="h-4 w-4" />
              Biosphere & Climate Diagnostics
            </div>
            <h1 className="mt-1 text-xl font-semibold text-white">Environment</h1>
          </div>
          <DataModeBadge mode="DEMO_DATA" />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {indicators.map((item) => (
            <div key={item.label} className="rounded border border-sky-400/20 bg-[#070d19]/85 p-4">
              <div className="font-mono text-[10px] text-slate-400 uppercase">{item.label}</div>
              <div className="mt-1 font-mono text-xl font-semibold text-white">{item.value}</div>
              <div className="mt-1 font-mono text-[10px] text-emerald-300">{item.note}</div>
            </div>
          ))}
        </div>

        <div className="rounded border border-sky-400/20 bg-[#070d19]/85 p-5">
          <h2 className="font-mono text-xs font-semibold tracking-wider text-slate-200 uppercase">
            Phase 2 Integration Architecture
          </h2>
          <p className="mt-2 text-xs leading-relaxed text-slate-400">
            This module is structured to ingest Copernicus Atmosphere Monitoring Service (CAMS),
            NASA FIRMS, and NOAA Mauna Loa CO2 feeds via the FastAPI{' '}
            <code className="text-cyan-300">/api/v1/environment</code> service layer.
          </p>
        </div>
      </div>
    </div>
  );
}
