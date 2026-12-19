import { Compass, MapPin, Search, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useEarthOSStore } from '../../store/useEarthOSStore';
import { NAV_ITEMS } from '../navigation/navItems';

export function GlobalSearchModal() {
  const searchOpen = useEarthOSStore((s) => s.searchOpen);
  const setSearchOpen = useEarthOSStore((s) => s.setSearchOpen);
  const markers = useEarthOSStore((s) => s.markers);
  const selectMarker = useEarthOSStore((s) => s.selectMarker);
  const setActiveSection = useEarthOSStore((s) => s.setActiveSection);

  const [query, setQuery] = useState('');

  const closeModal = () => {
    setQuery('');
    setSearchOpen(false);
  };

  useEffect(() => {
    if (!searchOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setQuery('');
        setSearchOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [searchOpen, setSearchOpen]);

  const filteredMarkers = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return markers.slice(0, 6);
    return markers.filter(
      (m) =>
        m.name.toLowerCase().includes(q) ||
        m.region.toLowerCase().includes(q) ||
        m.category.toLowerCase().includes(q)
    );
  }, [markers, query]);

  const filteredModules = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return NAV_ITEMS.slice(0, 4);
    return NAV_ITEMS.filter((item) => item.label.toLowerCase().includes(q));
  }, [query]);

  if (!searchOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/70 px-4 pt-20 backdrop-blur-sm"
      onClick={closeModal}
    >
      <div
        className="w-full max-w-xl overflow-hidden rounded border border-cyan-500/30 bg-[#08101f] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Input */}
        <div className="flex items-center gap-3 border-b border-sky-400/15 px-4 py-3">
          <Search className="h-4 w-4 text-cyan-400" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search locations, seismic events, weather systems, or modules..."
            className="w-full bg-transparent text-sm text-white placeholder-slate-500 outline-none"
          />
          <button
            onClick={closeModal}
            aria-label="Close search"
            className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Results */}
        <div className="max-h-96 space-y-4 overflow-y-auto p-3">
          <div>
            <div className="mb-1.5 px-2 font-mono text-[10px] tracking-wider text-slate-400 uppercase">
              Geographic Nodes (DEMO DATA)
            </div>
            {filteredMarkers.length === 0 ? (
              <div className="px-2 py-2 text-xs text-slate-500">No matching nodes.</div>
            ) : (
              <div className="space-y-1">
                {filteredMarkers.map((m) => (
                  <button
                    key={m.id}
                    onClick={() => {
                      setActiveSection('command-center');
                      selectMarker(m.id, true);
                      closeModal();
                    }}
                    className="flex w-full items-center justify-between rounded px-2.5 py-2 text-left transition-colors hover:bg-cyan-500/10"
                  >
                    <div className="flex items-center gap-2.5">
                      <MapPin className="h-3.5 w-3.5 text-cyan-400" />
                      <div>
                        <div className="text-xs font-medium text-slate-100">{m.name}</div>
                        <div className="font-mono text-[10px] text-slate-400">
                          {m.region} • {m.category.toUpperCase()}
                        </div>
                      </div>
                    </div>
                    <span className="font-mono text-[10px] text-cyan-300">FLY TO</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div>
            <div className="mb-1.5 px-2 font-mono text-[10px] tracking-wider text-slate-400 uppercase">
              System Modules
            </div>
            <div className="grid grid-cols-1 gap-1 sm:grid-cols-2">
              {filteredModules.map((mod) => (
                <button
                  key={mod.id}
                  onClick={() => {
                    setActiveSection(mod.id);
                    closeModal();
                  }}
                  className="flex items-center gap-2 rounded border border-sky-400/10 bg-[#040811]/70 px-2.5 py-2 text-left hover:border-cyan-400/40"
                >
                  <Compass className="h-3.5 w-3.5 text-cyan-400" />
                  <span className="font-mono text-[11px] text-slate-200">{mod.label}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
