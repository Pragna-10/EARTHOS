import { Activity, ChevronLeft, ChevronRight } from 'lucide-react';
import { useEarthOSStore } from '../../store/useEarthOSStore';
import { NAV_ITEMS } from './navItems';

export function LeftSidebar() {
  const activeSection = useEarthOSStore((s) => s.activeSection);
  const setActiveSection = useEarthOSStore((s) => s.setActiveSection);
  const sidebarCollapsed = useEarthOSStore((s) => s.sidebarCollapsed);
  const toggleSidebar = useEarthOSStore((s) => s.toggleSidebar);

  return (
    <aside
      className={`relative z-20 flex shrink-0 flex-col border-r border-sky-400/15 bg-[#070d19]/88 backdrop-blur-md transition-all duration-200 ${
        sidebarCollapsed ? 'w-14' : 'w-56'
      }`}
    >
      {/* Header / Collapse toggle */}
      <div className="flex h-10 items-center justify-between border-b border-sky-400/10 px-3">
        {!sidebarCollapsed && (
          <span className="flex items-center gap-1.5 font-mono text-[10px] tracking-[0.16em] text-slate-400 uppercase">
            <Activity className="h-3 w-3 text-cyan-400" />
            Modules
          </span>
        )}
        <button
          onClick={toggleSidebar}
          aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className="ml-auto flex h-6 w-6 items-center justify-center rounded border border-sky-400/15 text-slate-400 transition-colors hover:border-cyan-400/40 hover:text-cyan-200"
        >
          {sidebarCollapsed ? (
            <ChevronRight className="h-3.5 w-3.5" />
          ) : (
            <ChevronLeft className="h-3.5 w-3.5" />
          )}
        </button>
      </div>

      {/* Nav List */}
      <nav className="flex-1 space-y-0.5 overflow-y-auto p-2" aria-label="Primary modules">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeSection === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setActiveSection(item.id)}
              title={item.label}
              className={`group relative flex w-full items-center gap-2.5 rounded px-2.5 py-2 text-left transition-colors ${
                isActive
                  ? 'bg-cyan-500/12 text-cyan-200'
                  : 'text-slate-400 hover:bg-slate-800/45 hover:text-slate-100'
              }`}
            >
              {isActive && (
                <span className="absolute top-1.5 bottom-1.5 left-0 w-0.5 rounded-r bg-cyan-400" />
              )}
              <Icon
                className={`h-4 w-4 shrink-0 ${
                  isActive ? 'text-cyan-300' : 'text-slate-400 group-hover:text-cyan-300'
                }`}
              />
              {!sidebarCollapsed && (
                <span className="truncate font-mono text-[11px] tracking-wider">{item.label}</span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Footer status */}
      {!sidebarCollapsed && (
        <div className="border-t border-sky-400/10 p-3">
          <div className="rounded border border-sky-400/15 bg-[#040811]/70 p-2">
            <div className="font-mono text-[10px] text-slate-400">PIPELINE MODE</div>
            <div className="mt-0.5 font-mono text-[11px] text-amber-300">
              LOCAL DEMO TELEMETRY
            </div>
          </div>
        </div>
      )}
    </aside>
  );
}
