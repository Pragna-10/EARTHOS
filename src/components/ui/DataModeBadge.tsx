import type { DataSourceMode } from '../../types/earthos';

interface DataModeBadgeProps {
  mode?: DataSourceMode;
  compact?: boolean;
}

export function DataModeBadge({ mode = 'DEMO_DATA', compact = false }: DataModeBadgeProps) {
  const isLive = mode === 'VERIFIED_LIVE';

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded border px-1.5 py-0.5 font-mono text-[10px] tracking-wider uppercase ${
        isLive
          ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
          : 'border-amber-500/35 bg-amber-500/10 text-amber-300'
      }`}
      title={
        isLive
          ? 'Verified external telemetry stream'
          : 'Simulated demonstration dataset — not live real-world telemetry'
      }
    >
      <span
        className={`h-1.5 w-1.5 rounded-full ${isLive ? 'bg-emerald-400' : 'bg-amber-400'}`}
      />
      {compact ? (isLive ? 'LIVE' : 'DEMO') : isLive ? 'VERIFIED LIVE' : 'DEMO DATA'}
    </span>
  );
}
