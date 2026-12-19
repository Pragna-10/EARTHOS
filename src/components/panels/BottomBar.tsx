import {
  Cloud,
  Grid,
  Layers,
  MapPin,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  SunMedium,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useEffect } from 'react';
import { useEarthOSStore } from '../../store/useEarthOSStore';
import type { LayerVisibility } from '../../types/earthos';
import { formatLatLon } from '../../utils/geo';

const LAYER_CONTROLS: Array<{
  key: keyof LayerVisibility;
  label: string;
  icon: typeof Layers;
}> = [
  { key: 'markers', label: 'Nodes', icon: MapPin },
  { key: 'clouds', label: 'Clouds', icon: Cloud },
  { key: 'atmosphere', label: 'Atmos', icon: Layers },
  { key: 'dayNightLighting', label: 'Solar', icon: SunMedium },
  { key: 'graticule', label: 'Grid', icon: Grid },
  { key: 'autoRotate', label: 'Orbit', icon: RotateCw },
];

export function BottomBar() {
  const cursorCoords = useEarthOSStore((s) => s.cursorCoords);
  const cameraAltitudeKm = useEarthOSStore((s) => s.cameraAltitudeKm);
  const cameraZoomPct = useEarthOSStore((s) => s.cameraZoomPct);
  const layers = useEarthOSStore((s) => s.layers);
  const toggleLayer = useEarthOSStore((s) => s.toggleLayer);
  const timelineHourOffset = useEarthOSStore((s) => s.timelineHourOffset);
  const setTimelineHourOffset = useEarthOSStore((s) => s.setTimelineHourOffset);
  const timelinePlaying = useEarthOSStore((s) => s.timelinePlaying);
  const setTimelinePlaying = useEarthOSStore((s) => s.setTimelinePlaying);
  const requestZoomStep = useEarthOSStore((s) => s.requestZoomStep);
  const resetView = useEarthOSStore((s) => s.resetView);
  const settings = useEarthOSStore((s) => s.settings);

  useEffect(() => {
    if (!timelinePlaying) return;
    const id = window.setInterval(() => {
      const current = useEarthOSStore.getState().timelineHourOffset;
      const next = current >= 0 ? -24 : current + 1;
      setTimelineHourOffset(next);
    }, 600);
    return () => window.clearInterval(id);
  }, [timelinePlaying, setTimelineHourOffset]);

  return (
    <footer className="relative z-20 flex flex-wrap items-center justify-between gap-2 border-t border-sky-400/15 bg-[#070d19]/92 px-3 py-2 backdrop-blur-md">
      {/* Left: Coordinates & Altitude */}
      {settings.showCoordinatesHud ? (
        <div className="flex items-center gap-3 font-mono text-[11px]">
          <div className="rounded border border-sky-400/15 bg-[#040811]/80 px-2.5 py-1 text-cyan-200">
            {formatLatLon(cursorCoords)}
          </div>
          <div className="hidden text-slate-400 sm:block">
            ALT <span className="text-slate-200">{cameraAltitudeKm.toLocaleString()} km</span>
          </div>
          <div className="hidden text-slate-400 md:block">
            ZOOM <span className="text-cyan-300">{cameraZoomPct}%</span>
          </div>
        </div>
      ) : (
        <div />
      )}

      {/* Center: Timeline Scrubber */}
      <div className="flex min-w-[210px] flex-1 max-w-md items-center gap-2.5 px-2">
        <button
          onClick={() => setTimelinePlaying(!timelinePlaying)}
          aria-label={timelinePlaying ? 'Pause timeline' : 'Play timeline'}
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded border border-sky-400/20 bg-[#040811] text-cyan-300 hover:border-cyan-400/50"
        >
          {timelinePlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
        </button>

        <div className="flex flex-1 flex-col">
          <div className="flex items-center justify-between font-mono text-[9px] text-slate-400">
            <span>SOLAR / DEMO TIMELINE</span>
            <span className="text-cyan-300">
              {timelineHourOffset === 0 ? 'T-00h (NOW)' : `T${timelineHourOffset}h`}
            </span>
          </div>
          <input
            type="range"
            min={-24}
            max={0}
            step={1}
            value={timelineHourOffset}
            onChange={(e) => setTimelineHourOffset(Number(e.target.value))}
            aria-label="Timeline hour offset"
            className="mt-1 h-1 w-full cursor-pointer accent-cyan-400"
          />
        </div>
      </div>

      {/* Right: Layer Toggles + Zoom Controls */}
      <div className="flex flex-wrap items-center gap-1.5">
        <div className="flex items-center gap-1 rounded border border-sky-400/15 bg-[#040811]/70 p-0.5">
          {LAYER_CONTROLS.map(({ key, label, icon: Icon }) => {
            const active = layers[key];
            return (
              <button
                key={key}
                onClick={() => toggleLayer(key)}
                title={`Toggle ${label}`}
                className={`flex items-center gap-1 rounded px-2 py-1 font-mono text-[10px] transition-colors ${
                  active
                    ? 'bg-cyan-500/18 text-cyan-200'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Icon className="h-3 w-3" />
                <span className="hidden lg:inline">{label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1 rounded border border-sky-400/15 bg-[#040811]/70 p-0.5">
          <button
            onClick={() => requestZoomStep(-0.7)}
            aria-label="Zoom in"
            title="Zoom In"
            className="flex h-6 w-6 items-center justify-center rounded text-slate-300 hover:bg-cyan-500/15 hover:text-cyan-200"
          >
            <ZoomIn className="h-3.5 w-3.5" />
          </button>
          <button
            onClick={() => requestZoomStep(0.7)}
            aria-label="Zoom out"
            title="Zoom Out"
            className="flex h-6 w-6 items-center justify-center rounded text-slate-300 hover:bg-cyan-500/15 hover:text-cyan-200"
          >
            <ZoomOut className="h-3.5 w-3.5" />
          </button>
          <button
            onClick={resetView}
            aria-label="Reset globe view"
            title="Reset View"
            className="flex h-6 w-6 items-center justify-center rounded text-slate-300 hover:bg-cyan-500/15 hover:text-cyan-200"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </footer>
  );
}
