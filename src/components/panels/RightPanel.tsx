import {
  ChevronRight,
  Crosshair,
  Gauge,
  MapPin,
  PanelRightOpen,
  Thermometer,
  Wind,
} from 'lucide-react';
import { useEarthOSStore } from '../../store/useEarthOSStore';
import { formatLatLon } from '../../utils/geo';
import { DataModeBadge } from '../ui/DataModeBadge';

export function RightPanel() {
  const rightPanelOpen = useEarthOSStore((s) => s.rightPanelOpen);
  const toggleRightPanel = useEarthOSStore((s) => s.toggleRightPanel);
  const markers = useEarthOSStore((s) => s.markers);
  const selectedMarkerId = useEarthOSStore((s) => s.selectedMarkerId);
  const clickedLocation = useEarthOSStore((s) => s.clickedLocation);
  const setClickedLocation = useEarthOSStore((s) => s.setClickedLocation);
  const selectMarker = useEarthOSStore((s) => s.selectMarker);
  const setActiveSection = useEarthOSStore((s) => s.setActiveSection);
  const flyToCoordinates = useEarthOSStore((s) => s.flyToCoordinates);
  const planetaryStats = useEarthOSStore((s) => s.planetaryStats);

  const selectedMarker = markers.find((m) => m.id === selectedMarkerId) ?? null;

  if (!rightPanelOpen) {
    return (
      <div className="relative z-20 flex flex-col items-center border-l border-sky-400/15 bg-[#070d19]/88 p-1.5 backdrop-blur-md">
        <button
          onClick={toggleRightPanel}
          aria-label="Open telemetry panel"
          className="flex h-8 w-8 items-center justify-center rounded border border-sky-400/20 text-slate-300 hover:border-cyan-400/45 hover:text-cyan-200"
          title="Expand Telemetry Panel"
        >
          <PanelRightOpen className="h-4 w-4" />
        </button>
      </div>
    );
  }

  return (
    <aside className="relative z-20 flex w-76 shrink-0 flex-col border-l border-sky-400/15 bg-[#070d19]/88 backdrop-blur-md lg:w-80">
      {/* Header */}
      <div className="flex h-10 items-center justify-between border-b border-sky-400/10 px-3">
        <div className="flex items-center gap-2">
          <span className="font-mono text-[10px] tracking-[0.16em] text-slate-300 uppercase">
            Telemetry Inspector
          </span>
          <DataModeBadge mode="DEMO_DATA" compact />
        </div>
        <button
          onClick={toggleRightPanel}
          aria-label="Collapse telemetry panel"
          className="flex h-6 w-6 items-center justify-center rounded border border-sky-400/15 text-slate-400 hover:border-cyan-400/40 hover:text-cyan-200"
        >
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="flex-1 space-y-3 overflow-y-auto p-3">
        {/* Selected Location Card */}
        <section className="rounded border border-sky-400/20 bg-[#040811]/75 p-3">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 font-mono text-[10px] tracking-wider text-cyan-400 uppercase">
              <MapPin className="h-3.5 w-3.5" />
              Selected Node
            </span>
            {selectedMarker && (
              <button
                onClick={() =>
                  flyToCoordinates(
                    selectedMarker.coordinates.lat,
                    selectedMarker.coordinates.lon,
                    3.6
                  )
                }
                className="flex items-center gap-1 rounded border border-cyan-500/30 bg-cyan-500/10 px-2 py-0.5 font-mono text-[10px] text-cyan-300 hover:bg-cyan-500/20"
              >
                <Crosshair className="h-3 w-3" />
                Focus
              </button>
            )}
          </div>

          {clickedLocation ? (
            <div className="mt-2">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-cyan-200">{clickedLocation.region}</h3>
                <button
                  onClick={() => setClickedLocation(null)}
                  className="font-mono text-[10px] text-slate-400 hover:text-white"
                >
                  Clear
                </button>
              </div>
              <div className="mt-0.5 font-mono text-[10px] text-slate-400">
                USER SURFACE SAMPLE • {clickedLocation.timestampUtc}
              </div>
              <div className="mt-1.5 rounded border border-cyan-500/20 bg-[#070d19] px-2 py-1 font-mono text-[11px] text-cyan-100">
                {formatLatLon(clickedLocation.coordinates)}
              </div>
              <p className="mt-2 text-xs leading-relaxed text-slate-300">
                Geographic coordinates sampled directly from the 3D sphere. Double-click any
                region on Earth for close-orbit inspection.
              </p>
            </div>
          ) : selectedMarker ? (
            <div className="mt-2">
              <h3 className="text-sm font-semibold text-white">{selectedMarker.name}</h3>
              <div className="mt-0.5 flex items-center gap-2 font-mono text-[11px] text-slate-400">
                <span>{selectedMarker.region}</span>
                <span>•</span>
                <span className="uppercase text-cyan-300">{selectedMarker.category}</span>
              </div>
              <div className="mt-1.5 rounded border border-sky-400/10 bg-[#070d19] px-2 py-1 font-mono text-[11px] text-slate-200">
                {formatLatLon(selectedMarker.coordinates)}
              </div>
              <p className="mt-2 text-xs leading-relaxed text-slate-300">
                {selectedMarker.summary}
              </p>

              <div className="mt-2.5 grid grid-cols-2 gap-1.5">
                {Object.entries(selectedMarker.metrics).map(([key, val]) => (
                  <div
                    key={key}
                    className="rounded border border-sky-400/10 bg-[#070d19]/90 px-2 py-1.5"
                  >
                    <div className="font-mono text-[9px] uppercase text-slate-400">{key}</div>
                    <div className="mt-0.5 font-mono text-xs font-medium text-slate-100">{val}</div>
                  </div>
                ))}
              </div>
              {selectedMarker.id === 'city-kolkata' && (
                <button
                  onClick={() => setActiveSection('urbanverse')}
                  className="mt-2.5 w-full rounded border border-cyan-400/50 bg-cyan-500/20 py-1.5 font-mono text-[11px] font-semibold text-cyan-100 hover:bg-cyan-500/30"
                >
                  Enter Kolkata UrbanVerse 3D Twin →
                </button>
              )}
            </div>
          ) : (
            <p className="mt-2 text-xs text-slate-400">
              Select any marker on the 3D globe to inspect regional telemetry.
            </p>
          )}
        </section>

        {/* Planetary Statistics */}
        <section className="rounded border border-sky-400/15 bg-[#040811]/70 p-3">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 font-mono text-[10px] tracking-wider text-slate-300 uppercase">
              <Gauge className="h-3.5 w-3.5 text-cyan-400" />
              Planetary Indicators
            </span>
          </div>

          <div className="mt-2.5 grid grid-cols-2 gap-2">
            <div className="rounded border border-sky-400/10 bg-[#070d19]/80 p-2">
              <div className="flex items-center gap-1 font-mono text-[9px] text-slate-400 uppercase">
                <Thermometer className="h-3 w-3 text-amber-400" />
                Mean Surface
              </div>
              <div className="mt-1 font-mono text-sm font-semibold text-white">
                {planetaryStats.globalMeanTempC.toFixed(2)} °C
              </div>
            </div>

            <div className="rounded border border-sky-400/10 bg-[#070d19]/80 p-2">
              <div className="flex items-center gap-1 font-mono text-[9px] text-slate-400 uppercase">
                <Wind className="h-3 w-3 text-cyan-400" />
                Atmos CO2
              </div>
              <div className="mt-1 font-mono text-sm font-semibold text-white">
                {planetaryStats.co2Ppm.toFixed(1)} ppm
              </div>
            </div>

            <div className="rounded border border-sky-400/10 bg-[#070d19]/80 p-2">
              <div className="font-mono text-[9px] text-slate-400 uppercase">Seismic Events</div>
              <div className="mt-1 font-mono text-sm font-semibold text-amber-300">
                {planetaryStats.monitoredSeismicEvents}
              </div>
            </div>

            <div className="rounded border border-sky-400/10 bg-[#070d19]/80 p-2">
              <div className="font-mono text-[9px] text-slate-400 uppercase">Weather Systems</div>
              <div className="mt-1 font-mono text-sm font-semibold text-sky-300">
                {planetaryStats.activeWeatherSystems}
              </div>
            </div>
          </div>
        </section>

        {/* Active Event Queue */}
        <section className="rounded border border-sky-400/15 bg-[#040811]/70 p-3">
          <div className="mb-2 flex items-center justify-between">
            <span className="font-mono text-[10px] tracking-wider text-slate-300 uppercase">
              Monitored Nodes ({markers.length})
            </span>
          </div>
          <div className="max-h-52 space-y-1.5 overflow-y-auto pr-1">
            {markers.map((marker) => {
              const active = marker.id === selectedMarkerId;
              return (
                <button
                  key={marker.id}
                  onClick={() => selectMarker(marker.id, true)}
                  className={`flex w-full items-center justify-between rounded border px-2.5 py-1.5 text-left transition-colors ${
                    active
                      ? 'border-cyan-400/45 bg-cyan-500/10 text-white'
                      : 'border-sky-400/10 bg-[#070d19]/70 text-slate-300 hover:border-sky-400/30'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="truncate text-xs font-medium">{marker.name}</div>
                    <div className="font-mono text-[10px] text-slate-400">
                      {marker.category.toUpperCase()} • {marker.region}
                    </div>
                  </div>
                  <span
                    className={`ml-2 h-2 w-2 shrink-0 rounded-full ${
                      marker.severity === 'elevated' || marker.severity === 'critical'
                        ? 'bg-amber-400'
                        : marker.severity === 'advisory'
                          ? 'bg-sky-400'
                          : 'bg-emerald-400'
                    }`}
                  />
                </button>
              );
            })}
          </div>
        </section>
      </div>
    </aside>
  );
}
