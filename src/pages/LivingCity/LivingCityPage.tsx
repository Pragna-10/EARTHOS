import { Camera, Clock, Layers, Radio } from 'lucide-react';
import { useEffect, useState } from 'react';
import { KolkataCity3D } from '../../components/urbanverse/KolkataCity3D';
import { useSensorGridStore } from '../../store/useSensorGridStore';
import { useUrbanVerseStore } from '../../store/useUrbanVerseStore';

const RAW_BASE =
  (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? 'http://localhost:8000/api/v1';
const API_TWIN = RAW_BASE.replace(/\/api\/v1\/?$/, '') + '/api/digital-twin';

export function LivingCityPage() {
  const bootstrap = useUrbanVerseStore((s) => s.bootstrap);
  const loadSensors = useSensorGridStore((s) => s.loadSensors);

  const [selectedDate, setSelectedDate] = useState('2026-12-19');
  const [dates, setDates] = useState<string[]>(['2026-03-15', '2026-05-10', '2026-09-20', '2026-12-19']);
  const [twinState, setTwinState] = useState<Record<string, unknown> | null>(null);
  const [events, setEvents] = useState<Array<{ event_id: string; event_type: string; detail: string; timestamp_utc: string }>>([]);
  const [snapshotMsg, setSnapshotMsg] = useState<string | null>(null);

  useEffect(() => {
    bootstrap();
    loadSensors();
    fetch(`${API_TWIN}/history`)
      .then((r) => r.json())
      .then((d) => {
        if (d.available_dates) setDates(d.available_dates);
      })
      .catch(() => {});
  }, [bootstrap, loadSensors]);

  useEffect(() => {
    Promise.all([
      fetch(`${API_TWIN}/state?date=${selectedDate}`).then((r) => r.json()),
      fetch(`${API_TWIN}/events`).then((r) => r.json()),
    ])
      .then(([st, ev]) => {
        setTwinState(st);
        setEvents(ev);
      })
      .catch(() => {});
  }, [selectedDate]);

  const saveSnapshot = async () => {
    try {
      const res = await fetch(`${API_TWIN}/snapshot`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ date: selectedDate }),
      }).then((r) => r.json());
      setSnapshotMsg(`Saved ${res.snapshot_id}`);
    } catch {
      setSnapshotMsg('Snapshot requires backend');
    }
  };

  const freshness = (twinState?.data_freshness ?? {}) as Record<string, string | number>;
  const predSummary = (twinState?.prediction_summary ?? {}) as Record<string, string | number>;

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-[#03060c]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-sky-400/15 bg-[#070d19]/92 px-4 py-2">
        <div className="flex items-center gap-2.5">
          <Radio className="h-4 w-4 text-cyan-400" />
          <div>
            <div className="font-mono text-xs font-semibold tracking-[0.18em] text-white">
              EARTHOS LIVING CITY
            </div>
            <div className="font-mono text-[9px] text-slate-400">
              UNIFIED TIME-AWARE KOLKATA DIGITAL TWIN
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Clock className="h-3.5 w-3.5 text-cyan-400" />
          <div className="flex gap-1">
            {dates.map((d) => (
              <button
                key={d}
                onClick={() => setSelectedDate(d)}
                className={`rounded border px-2 py-1 font-mono text-[10px] ${
                  selectedDate === d
                    ? 'border-cyan-400 bg-cyan-500/20 text-cyan-100'
                    : 'border-sky-400/15 bg-[#040811] text-slate-400 hover:text-white'
                }`}
              >
                {d}
              </button>
            ))}
          </div>
          <button
            onClick={saveSnapshot}
            className="flex items-center gap-1 rounded border border-emerald-400/45 bg-emerald-500/15 px-2.5 py-1 font-mono text-[10px] text-emerald-200"
          >
            <Camera className="h-3 w-3" />
            {snapshotMsg ?? 'Snapshot'}
          </button>
        </div>
      </div>

      <div className="flex min-h-0 flex-1 overflow-hidden">
        <div className="relative min-w-0 flex-1">
          <KolkataCity3D />
        </div>

        <aside className="w-80 shrink-0 space-y-3 overflow-y-auto border-l border-sky-400/15 bg-[#070d19]/92 p-3">
          <section className="rounded border border-sky-400/20 bg-[#040811]/85 p-3">
            <div className="flex items-center gap-1.5 font-mono text-[10px] text-cyan-400 uppercase">
              <Layers className="h-3.5 w-3.5" />
              Synchronized Twin State
            </div>
            <div className="mt-2 space-y-1 font-mono text-[10px] text-slate-300">
              <div>Date: {selectedDate}</div>
              <div>Sensors Online: {freshness.sensors_online ?? '—'} / {freshness.sensors_total ?? '—'}</div>
              <div>Physical Sensors: {freshness.physical_sensors ?? 0}</div>
              <div>Weather Mode: {freshness.weather_classification ?? '—'}</div>
              <div>PREDICT Mean LST: {predSummary.mean_lst_c ?? '—'} °C</div>
            </div>
          </section>

          <section className="rounded border border-sky-400/20 bg-[#040811]/85 p-3">
            <div className="mb-1.5 font-mono text-[10px] text-slate-300 uppercase">
              Digital Twin Event Stream
            </div>
            <div className="space-y-1.5 font-mono text-[10px]">
              {events.map((e) => (
                <div key={e.event_id} className="rounded border border-sky-400/10 bg-[#070d19] p-2">
                  <div className="text-cyan-300">{e.event_type}</div>
                  <div className="text-slate-300">{e.detail}</div>
                </div>
              ))}
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}
