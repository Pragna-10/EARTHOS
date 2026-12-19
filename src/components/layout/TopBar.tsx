import { Bell, Globe2, Search, Settings, ShieldCheck } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useEarthOSStore } from '../../store/useEarthOSStore';
import { DataModeBadge } from '../ui/DataModeBadge';

function formatUtcClock(date: Date): string {
  return date.toISOString().slice(11, 19) + ' UTC';
}

export function TopBar() {
  const [utcNow, setUtcNow] = useState(() => formatUtcClock(new Date()));

  const activeSection = useEarthOSStore((s) => s.activeSection);
  const setActiveSection = useEarthOSStore((s) => s.setActiveSection);
  const setSearchOpen = useEarthOSStore((s) => s.setSearchOpen);
  const notificationsOpen = useEarthOSStore((s) => s.notificationsOpen);
  const setNotificationsOpen = useEarthOSStore((s) => s.setNotificationsOpen);
  const notifications = useEarthOSStore((s) => s.notifications);
  const selectMarker = useEarthOSStore((s) => s.selectMarker);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setUtcNow(formatUtcClock(new Date()));
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [setSearchOpen]);

  return (
    <header className="relative z-30 flex h-13 shrink-0 items-center justify-between border-b border-sky-400/15 bg-[#070d19]/90 px-3 backdrop-blur-md md:px-4">
      {/* Left: Brand & Tagline */}
      <div className="flex items-center gap-3">
        <button
          onClick={() => setActiveSection('command-center')}
          className="flex items-center gap-2.5 text-left transition-opacity hover:opacity-90"
        >
          <div className="flex h-8 w-8 items-center justify-center rounded border border-cyan-400/35 bg-cyan-500/10 text-cyan-300">
            <Globe2 className="h-4.5 w-4.5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold tracking-[0.2em] text-white">EARTHOS</span>
              <span className="hidden rounded border border-cyan-500/25 bg-cyan-500/10 px-1 py-0.2 font-mono text-[9px] text-cyan-300 sm:inline">
                v0.1
              </span>
            </div>
            <div className="hidden font-mono text-[9px] tracking-[0.18em] text-slate-400 lg:block">
              ONE PLANET. INFINITE INTELLIGENCE.
            </div>
          </div>
        </button>
      </div>

      {/* Center: Global Search Trigger */}
      <div className="mx-2 flex max-w-md flex-1 justify-center">
        <button
          onClick={() => setSearchOpen(true)}
          className="flex w-full max-w-sm items-center justify-between rounded border border-sky-400/20 bg-[#040811]/80 px-3 py-1.5 text-xs text-slate-400 transition-colors hover:border-cyan-400/40 hover:text-slate-200"
        >
          <span className="flex items-center gap-2 truncate">
            <Search className="h-3.5 w-3.5 shrink-0 text-cyan-400" />
            <span className="truncate">Search coordinates, events, modules...</span>
          </span>
          <kbd className="hidden rounded border border-slate-700 bg-slate-900 px-1.5 py-0.5 font-mono text-[10px] text-slate-400 sm:inline">
            Ctrl K
          </kbd>
        </button>
      </div>

      {/* Right: Status, Clock, Notifications, Settings */}
      <div className="flex items-center gap-2 md:gap-3">
        <div className="hidden xl:block">
          <DataModeBadge mode="DEMO_DATA" />
        </div>

        <div
          className="hidden items-center gap-1.5 rounded border border-emerald-500/25 bg-emerald-500/5 px-2 py-1 font-mono text-[10px] text-emerald-300 md:flex"
          title="Frontend telemetry engine operational"
        >
          <ShieldCheck className="h-3.5 w-3.5" />
          <span>SYS NOMINAL</span>
        </div>

        <div className="hidden rounded border border-sky-400/15 bg-[#040811]/70 px-2.5 py-1 font-mono text-[11px] text-cyan-200 sm:block">
          {utcNow}
        </div>

        {/* Notifications */}
        <div className="relative">
          <button
            onClick={() => setNotificationsOpen(!notificationsOpen)}
            aria-label="Toggle notifications"
            className={`relative flex h-8 w-8 items-center justify-center rounded border transition-colors ${
              notificationsOpen
                ? 'border-cyan-400/50 bg-cyan-500/15 text-cyan-200'
                : 'border-sky-400/15 bg-[#040811]/60 text-slate-300 hover:border-cyan-400/35 hover:text-white'
            }`}
          >
            <Bell className="h-4 w-4" />
            <span className="absolute top-1.5 right-1.5 h-1.5 w-1.5 rounded-full bg-amber-400" />
          </button>

          {notificationsOpen && (
            <div className="absolute right-0 mt-2 w-80 rounded border border-sky-400/25 bg-[#08101f]/95 p-3 shadow-2xl backdrop-blur-xl">
              <div className="mb-2 flex items-center justify-between border-b border-sky-400/15 pb-2">
                <span className="font-mono text-[11px] font-semibold tracking-wider text-slate-200 uppercase">
                  Event Feed
                </span>
                <DataModeBadge mode="DEMO_DATA" compact />
              </div>
              <div className="space-y-2">
                {notifications.map((n) => (
                  <button
                    key={n.id}
                    onClick={() => {
                      if (n.markerId) {
                        setActiveSection('command-center');
                        selectMarker(n.markerId, true);
                      }
                      setNotificationsOpen(false);
                    }}
                    className="w-full rounded border border-sky-400/10 bg-[#040811]/70 p-2 text-left transition-colors hover:border-cyan-400/35"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-slate-100">{n.title}</span>
                      <span className="font-mono text-[10px] text-slate-400">{n.timestampUtc}</span>
                    </div>
                    <p className="mt-1 text-[11px] leading-snug text-slate-400">{n.detail}</p>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Settings */}
        <button
          onClick={() => setActiveSection('settings')}
          aria-label="Open settings"
          className={`flex h-8 w-8 items-center justify-center rounded border transition-colors ${
            activeSection === 'settings'
              ? 'border-cyan-400/50 bg-cyan-500/15 text-cyan-200'
              : 'border-sky-400/15 bg-[#040811]/60 text-slate-300 hover:border-cyan-400/35 hover:text-white'
          }`}
        >
          <Settings className="h-4 w-4" />
        </button>
      </div>
    </header>
  );
}
