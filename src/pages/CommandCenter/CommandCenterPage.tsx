import { EarthGlobe } from '../../components/globe/EarthGlobe';
import { PlanetaryControls } from '../../components/planet/PlanetaryControls';
import { DataModeBadge } from '../../components/ui/DataModeBadge';
import { useEarthOSStore } from '../../store/useEarthOSStore';
import type { MarkerCategory } from '../../types/earthos';

const FILTER_CHIPS: Array<{ id: MarkerCategory | 'all'; label: string }> = [
  { id: 'all', label: 'ALL NODES' },
  { id: 'station', label: 'STATIONS' },
  { id: 'weather', label: 'WEATHER' },
  { id: 'earthquake', label: 'SEISMIC' },
  { id: 'wildfire', label: 'THERMAL' },
  { id: 'ocean', label: 'OCEANS' },
  { id: 'city', label: 'CITIES' },
];

export function CommandCenterPage() {
  const categoryFilter = useEarthOSStore((s) => s.categoryFilter);
  const setCategoryFilter = useEarthOSStore((s) => s.setCategoryFilter);
  const showDemoWatermark = useEarthOSStore((s) => s.settings.showDemoWatermark);
  const textureLoadProgress = useEarthOSStore((s) => s.textureLoadProgress);

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#03060c]">
      {/* 3D Planetary Engine Viewport */}
      <EarthGlobe />

      {/* Top-Left HUD Filter Bar */}
      <div className="pointer-events-none absolute top-3 right-3 left-3 z-10 flex flex-wrap items-center justify-between gap-2">
        <div className="pointer-events-auto flex flex-wrap items-center gap-1 rounded border border-sky-400/20 bg-[#070d19]/80 p-1 backdrop-blur-md">
          {FILTER_CHIPS.map((chip) => {
            const active = categoryFilter === chip.id;
            return (
              <button
                key={chip.id}
                onClick={() => setCategoryFilter(chip.id)}
                className={`rounded border px-2 py-1 font-mono text-[10px] tracking-wider transition-colors ${
                  active
                    ? 'border-cyan-400/40 bg-cyan-500/20 text-cyan-200'
                    : 'border-transparent text-slate-400 hover:text-slate-200'
                }`}
              >
                {chip.label}
              </button>
            );
          })}
        </div>

        {showDemoWatermark && (
          <div className="pointer-events-auto flex items-center gap-2 rounded border border-sky-400/15 bg-[#070d19]/80 px-2.5 py-1 backdrop-blur-md">
            <DataModeBadge mode="DEMO_DATA" />
            <span className="hidden font-mono text-[10px] text-slate-400 sm:inline">
              Click globe to sample • Double-click to focus
            </span>
          </div>
        )}
      </div>

      {/* Texture Loading Progress Indicator (if < 100%) */}
      {textureLoadProgress < 100 && (
        <div className="pointer-events-none absolute top-14 left-3 z-20 rounded border border-cyan-500/30 bg-[#070d19]/90 px-3 py-1.5 font-mono text-[10px] text-cyan-300">
          GENERATING PLANETARY TEXTURES: {textureLoadProgress}%
        </div>
      )}

      {/* Floating Planetary HUD Controls */}
      <PlanetaryControls />

      {/* Subtle corner reticle accent */}
      <div className="pointer-events-none absolute bottom-3 left-3 z-10 hidden font-mono text-[10px] text-slate-500 sm:block">
        WGS84 // PLANETARY RENDERING ENGINE
      </div>
    </div>
  );
}
