import { SlidersHorizontal } from 'lucide-react';
import { DataModeBadge } from '../../components/ui/DataModeBadge';
import { useEarthOSStore } from '../../store/useEarthOSStore';

import type { QualityPreset } from '../../types/earthos';

export function SettingsPage() {
  const settings = useEarthOSStore((s) => s.settings);
  const setQualityPreset = useEarthOSStore((s) => s.setQualityPreset);
  const updateSettings = useEarthOSStore((s) => s.updateSettings);

  return (
    <div className="earthos-grid-bg h-full overflow-y-auto p-4 md:p-6">
      <div className="mx-auto max-w-3xl space-y-5">
        <div className="flex items-center justify-between border-b border-sky-400/15 pb-4">
          <div>
            <div className="flex items-center gap-2 font-mono text-xs tracking-widest text-cyan-400 uppercase">
              <SlidersHorizontal className="h-4 w-4" />
              System Configuration
            </div>
            <h1 className="mt-1 text-xl font-semibold text-white">EARTHOS Settings</h1>
          </div>
          <DataModeBadge mode="DEMO_DATA" />
        </div>

        {/* Rendering & Performance */}
        <section className="rounded border border-sky-400/20 bg-[#070d19]/85 p-4">
          <h2 className="font-mono text-xs font-semibold tracking-wider text-slate-200 uppercase">
            3D Globe & Performance
          </h2>
          <div className="mt-3 space-y-3">
            <div className="rounded border border-sky-400/10 bg-[#040811]/70 p-3">
              <div className="text-sm font-medium text-slate-100">Planetary Render Quality</div>
              <div className="mt-0.5 text-xs text-slate-400">
                Controls texture resolution (2048×1024, 1024×512, 512×256), sphere subdivisions,
                and starfield density.
              </div>
              <div className="mt-2.5 grid grid-cols-3 gap-2">
                {(['high', 'balanced', 'performance'] as QualityPreset[]).map((preset) => (
                  <button
                    key={preset}
                    onClick={() => setQualityPreset(preset)}
                    className={`rounded border py-1.5 font-mono text-xs uppercase transition-colors ${
                      settings.qualityPreset === preset
                        ? 'border-cyan-400/50 bg-cyan-500/20 text-cyan-200'
                        : 'border-sky-400/15 bg-[#070d19] text-slate-400 hover:text-white'
                    }`}
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>

            <label className="flex items-center justify-between rounded border border-sky-400/10 bg-[#040811]/70 p-3">
              <div>
                <div className="text-sm font-medium text-slate-100">Show Coordinates & Altitude HUD</div>
                <div className="text-xs text-slate-400">
                  Display live lat/lon cursor readout and orbital altitude in the bottom bar.
                </div>
              </div>
              <input
                type="checkbox"
                checked={settings.showCoordinatesHud}
                onChange={(e) => updateSettings({ showCoordinatesHud: e.target.checked })}
                className="h-4 w-4 accent-cyan-400"
              />
            </label>

            <label className="flex items-center justify-between rounded border border-sky-400/10 bg-[#040811]/70 p-3">
              <div>
                <div className="text-sm font-medium text-slate-100">Show DEMO DATA Watermark</div>
                <div className="text-xs text-slate-400">
                  Keep clear data provenance indicator visible on the 3D viewport.
                </div>
              </div>
              <input
                type="checkbox"
                checked={settings.showDemoWatermark}
                onChange={(e) => updateSettings({ showDemoWatermark: e.target.checked })}
                className="h-4 w-4 accent-cyan-400"
              />
            </label>

            <div className="rounded border border-sky-400/10 bg-[#040811]/70 p-3">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-slate-100">Auto-Rotation Speed</span>
                <span className="font-mono text-xs text-cyan-300">
                  {settings.autoRotateSpeed.toFixed(2)}×
                </span>
              </div>
              <input
                type="range"
                min={0.05}
                max={1.0}
                step={0.05}
                value={settings.autoRotateSpeed}
                onChange={(e) => updateSettings({ autoRotateSpeed: Number(e.target.value) })}
                className="mt-2 h-1.5 w-full cursor-pointer accent-cyan-400"
              />
            </div>
          </div>
        </section>

        {/* Data Pipeline Info */}
        <section className="rounded border border-sky-400/20 bg-[#070d19]/85 p-4">
          <h2 className="font-mono text-xs font-semibold tracking-wider text-slate-200 uppercase">
            Telemetry & API Architecture
          </h2>
          <p className="mt-2 text-xs leading-relaxed text-slate-400">
            EARTHOS is running in <span className="text-amber-300">DEMO DATA</span> mode. Configure{' '}
            <code className="text-cyan-300">VITE_API_BASE_URL</code> and external provider keys in{' '}
            <code className="text-cyan-300">.env</code> to connect the FastAPI backend and live
            geospatial feeds in Phase 2.
          </p>
        </section>
      </div>
    </div>
  );
}
