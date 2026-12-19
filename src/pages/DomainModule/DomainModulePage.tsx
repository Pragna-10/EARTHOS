import { Anchor, Globe, Plane, Users, Waves } from 'lucide-react';
import type { ComponentType } from 'react';
import { DataModeBadge } from '../../components/ui/DataModeBadge';
import { useEarthOSStore } from '../../store/useEarthOSStore';
import type { NavSectionId } from '../../types/earthos';

interface DomainSpec {
  title: string;
  subtitle: string;
  icon: ComponentType<{ className?: string }>;
  metrics: Array<{ label: string; value: string }>;
  plannedFeeds: string[];
}

const DOMAIN_SPECS: Record<
  Extract<NavSectionId, 'population' | 'oceans' | 'air-traffic' | 'maritime'>,
  DomainSpec
> = {
  population: {
    title: 'Global Population',
    subtitle: 'Demographic density & urban corridor intelligence',
    icon: Users,
    metrics: [
      { label: 'Global Estimate', value: '8.19B' },
      { label: 'Urbanization Rate', value: '57.4%' },
      { label: 'Tracked Megacities', value: '34' },
    ],
    plannedFeeds: ['UN World Population Prospects', 'LandScan Global Grid', 'WorldPop API'],
  },
  oceans: {
    title: 'Oceans & Hydrosphere',
    subtitle: 'Sea surface temperature, buoys, and current telemetry',
    icon: Waves,
    metrics: [
      { label: 'Argo / Mooring Buoys', value: '1,342' },
      { label: 'ENSO N3.4 Anomaly', value: '-0.3 °C' },
      { label: 'Mean Salinity', value: '34.8 PSU' },
    ],
    plannedFeeds: ['NOAA NDBC Buoys', 'Copernicus Marine Service', 'Argo Float Network'],
  },
  'air-traffic': {
    title: 'Air Traffic Intelligence',
    subtitle: 'Global commercial & high-altitude corridor monitoring',
    icon: Plane,
    metrics: [
      { label: 'Tracked Corridors', value: '128' },
      { label: 'Demo Flights', value: '11,420' },
      { label: 'Jet Stream Shear', value: 'Moderate' },
    ],
    plannedFeeds: ['OpenSky Network ADS-B', 'FAA SWIM', 'EUROCONTROL NM'],
  },
  maritime: {
    title: 'Maritime Domain',
    subtitle: 'AIS vessel routing, choke points, and port telemetry',
    icon: Anchor,
    metrics: [
      { label: 'Monitored Straits', value: '12' },
      { label: 'Demo Vessels', value: '48,900' },
      { label: 'Port Congestion', value: 'Nominal' },
    ],
    plannedFeeds: ['AISStream WebSocket', 'Global Fishing Watch', 'MarineTraffic API'],
  },
};

export function DomainModulePage({
  domain,
}: {
  domain: 'population' | 'oceans' | 'air-traffic' | 'maritime';
}) {
  const spec = DOMAIN_SPECS[domain];
  const Icon = spec.icon;
  const setActiveSection = useEarthOSStore((s) => s.setActiveSection);

  return (
    <div className="earthos-grid-bg h-full overflow-y-auto p-4 md:p-6">
      <div className="mx-auto max-w-5xl space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-sky-400/15 pb-4">
          <div>
            <div className="flex items-center gap-2 font-mono text-xs tracking-widest text-cyan-400 uppercase">
              <Icon className="h-4 w-4" />
              {spec.subtitle}
            </div>
            <h1 className="mt-1 text-xl font-semibold text-white">{spec.title}</h1>
          </div>
          <DataModeBadge mode="DEMO_DATA" />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {spec.metrics.map((m) => (
            <div key={m.label} className="rounded border border-sky-400/20 bg-[#070d19]/85 p-4">
              <div className="font-mono text-[10px] text-slate-400 uppercase">{m.label}</div>
              <div className="mt-1 font-mono text-2xl font-semibold text-white">{m.value}</div>
            </div>
          ))}
        </div>

        <div className="rounded border border-sky-400/20 bg-[#070d19]/85 p-5">
          <div className="font-mono text-xs font-semibold tracking-wider text-slate-200 uppercase">
            Modular Expansion Blueprint
          </div>
          <p className="mt-2 text-xs leading-relaxed text-slate-400">
            This module is wired into EARTHOS navigation and state architecture. Live data streams
            are scheduled for Phase 2 integration:
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {spec.plannedFeeds.map((feed) => (
              <span
                key={feed}
                className="rounded border border-sky-400/20 bg-[#040811] px-2.5 py-1 font-mono text-[11px] text-cyan-300"
              >
                {feed}
              </span>
            ))}
          </div>

          <button
            onClick={() => setActiveSection('command-center')}
            className="mt-5 inline-flex items-center gap-2 rounded border border-cyan-400/40 bg-cyan-500/15 px-3.5 py-2 font-mono text-xs text-cyan-200 hover:bg-cyan-500/25"
          >
            <Globe className="h-3.5 w-3.5" />
            Return to 3D Command Center
          </button>
        </div>
      </div>
    </div>
  );
}
