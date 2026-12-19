import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Cpu,
  Download,
  Flag,
  Plus,
  Radio,
  Sliders,
  Thermometer,
  WifiOff,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { useSensorGridStore } from '../../store/useSensorGridStore';

export function SensorGridPage() {
  const devices = useSensorGridStore((s) => s.devices);
  const health = useSensorGridStore((s) => s.health);
  const fusionRecords = useSensorGridStore((s) => s.fusionRecords);
  const backendOnline = useSensorGridStore((s) => s.backendOnline);
  const wsConnected = useSensorGridStore((s) => s.wsConnected);
  const modeFilter = useSensorGridStore((s) => s.modeFilter);
  const setModeFilter = useSensorGridStore((s) => s.setModeFilter);
  const selectedDeviceId = useSensorGridStore((s) => s.selectedDeviceId);
  const selectDevice = useSensorGridStore((s) => s.selectDevice);
  const selectedReadings = useSensorGridStore((s) => s.selectedReadings);
  const loadSensors = useSensorGridStore((s) => s.loadSensors);
  const connectWebSocket = useSensorGridStore((s) => s.connectWebSocket);
  const registerDevice = useSensorGridStore((s) => s.registerDevice);
  const calibrateSelected = useSensorGridStore((s) => s.calibrateSelected);
  const flagReading = useSensorGridStore((s) => s.flagReading);

  const [registerOpen, setRegisterOpen] = useState(false);
  const [newId, setNewId] = useState('KOL-001');
  const [newName, setNewName] = useState('Park Street Radiation Shield Node');
  const [newLoc, setNewLoc] = useState('park-street');
  const [newLat, setNewLat] = useState(22.5515);
  const [newLon, setNewLon] = useState(88.3532);
  const [newIsDemo, setNewIsDemo] = useState(false);
  const [newToken, setNewToken] = useState('');

  const [calOffset, setCalOffset] = useState(0);
  const [calNotes, setCalNotes] = useState('Ice-bath / reference psychrometer check');

  useEffect(() => {
    loadSensors();
  }, [loadSensors]);

  useEffect(() => {
    if (!backendOnline) return;
    return connectWebSocket();
  }, [backendOnline, connectWebSocket]);

  const filteredDevices = devices.filter((d) => {
    if (modeFilter === 'demo') return d.is_demo_device;
    if (modeFilter === 'hardware') return !d.is_demo_device;
    return true;
  });

  const selectedDevice = devices.find((d) => d.device_id === selectedDeviceId) ?? null;

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await registerDevice({
        device_id: newId.trim(),
        name: newName.trim(),
        locality_id: newLoc,
        latitude: Number(newLat),
        longitude: Number(newLon),
        is_demo_device: newIsDemo,
        device_token: newToken.trim() || undefined,
      });
      setRegisterOpen(false);
    } catch {
      // Ignore duplicate error in UI
    }
  };

  const exportFusionDataset = () => {
    const blob = new Blob([JSON.stringify(fusionRecords, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `earthos-sensor-satellite-fusion-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="earthos-grid-bg flex h-full w-full flex-col overflow-hidden bg-[#03060c]">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-sky-400/15 bg-[#070d19]/92 px-4 py-2.5">
        <div>
          <div className="flex items-center gap-2">
            <Radio className="h-4 w-4 text-cyan-400" />
            <span className="font-mono text-xs font-semibold tracking-[0.18em] text-white">
              EARTHOS SENSORGRID
            </span>
            <span className="rounded border border-sky-400/20 bg-[#040811] px-2 py-0.5 font-mono text-[10px] text-cyan-300">
              {wsConnected ? 'WS LIVE' : backendOnline ? 'API CONNECTED' : 'DEMO FALLBACK'}
            </span>
          </div>
          <div className="font-mono text-[9px] tracking-[0.18em] text-slate-400">
            THE CITY HAS A PULSE.
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded border border-sky-400/20 bg-[#040811] p-0.5 font-mono text-[10px]">
            {(['all', 'demo', 'hardware'] as const).map((m) => (
              <button
                key={m}
                onClick={() => setModeFilter(m)}
                className={`rounded px-2.5 py-1 uppercase ${
                  modeFilter === m ? 'bg-cyan-500/20 text-cyan-200' : 'text-slate-400 hover:text-white'
                }`}
              >
                {m === 'all' ? 'All Nodes' : m === 'demo' ? 'Demo Mode' : 'Hardware'}
              </button>
            ))}
          </div>

          <button
            onClick={() => setRegisterOpen(true)}
            className="flex items-center gap-1.5 rounded border border-cyan-400/45 bg-cyan-500/15 px-3 py-1 font-mono text-[11px] text-cyan-100 hover:bg-cyan-500/25"
          >
            <Plus className="h-3.5 w-3.5" />
            Register Sensor
          </button>

          <button
            onClick={exportFusionDataset}
            className="flex items-center gap-1.5 rounded border border-sky-400/25 bg-[#040811] px-2.5 py-1 font-mono text-[11px] text-slate-200 hover:border-cyan-400/40"
          >
            <Download className="h-3.5 w-3.5" />
            Export Fusion ML
          </button>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        {/* Left & Center: Network Health + Device Grid + Fusion Table */}
        <div className="flex-1 space-y-4 overflow-y-auto p-4">
          {/* Health KPIs */}
          {health && (
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
              <div className="rounded border border-sky-400/20 bg-[#070d19]/85 p-3">
                <div className="font-mono text-[9px] text-slate-400 uppercase">Registered</div>
                <div className="mt-1 font-mono text-xl font-semibold text-white">
                  {health.total_devices}
                </div>
              </div>
              <div className="rounded border border-emerald-500/25 bg-[#070d19]/85 p-3">
                <div className="font-mono text-[9px] text-emerald-300 uppercase">Online</div>
                <div className="mt-1 font-mono text-xl font-semibold text-emerald-300">
                  {health.online_devices}
                </div>
              </div>
              <div className="rounded border border-rose-500/25 bg-[#070d19]/85 p-3">
                <div className="font-mono text-[9px] text-rose-300 uppercase">Offline</div>
                <div className="mt-1 font-mono text-xl font-semibold text-rose-300">
                  {health.offline_devices}
                </div>
              </div>
              <div className="rounded border border-sky-400/20 bg-[#070d19]/85 p-3">
                <div className="font-mono text-[9px] text-slate-400 uppercase">Mean Air Temp</div>
                <div className="mt-1 font-mono text-xl font-semibold text-amber-300">
                  {health.mean_temperature_c !== null && health.mean_temperature_c !== undefined
                    ? `${health.mean_temperature_c.toFixed(1)} °C`
                    : '—'}
                </div>
              </div>
              <div className="rounded border border-sky-400/20 bg-[#070d19]/85 p-3">
                <div className="font-mono text-[9px] text-slate-400 uppercase">Mean Humidity</div>
                <div className="mt-1 font-mono text-xl font-semibold text-cyan-300">
                  {health.mean_humidity_percent !== null && health.mean_humidity_percent !== undefined
                    ? `${health.mean_humidity_percent.toFixed(1)}%`
                    : '—'}
                </div>
              </div>
              <div className="rounded border border-sky-400/20 bg-[#070d19]/85 p-3">
                <div className="font-mono text-[9px] text-slate-400 uppercase">MQTT Broker</div>
                <div className="mt-1 truncate font-mono text-xs text-slate-200">
                  {health.mqtt_broker_status}
                </div>
              </div>
            </div>
          )}

          {/* Device Cards */}
          <div>
            <div className="mb-2 font-mono text-[10px] tracking-wider text-slate-400 uppercase">
              Sensor Nodes ({filteredDevices.length})
            </div>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
              {filteredDevices.map((dev) => {
                const m = dev.latest_measurement;
                const active = dev.device_id === selectedDeviceId;
                return (
                  <button
                    key={dev.device_id}
                    onClick={() => selectDevice(dev.device_id)}
                    className={`rounded border p-3.5 text-left transition-colors ${
                      active
                        ? 'border-cyan-400/60 bg-cyan-500/10'
                        : 'border-sky-400/20 bg-[#070d19]/85 hover:border-sky-400/40'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-semibold text-cyan-300">
                        {dev.device_id}
                      </span>
                      <span
                        className={`flex items-center gap-1 rounded border px-1.5 py-0.5 font-mono text-[9px] uppercase ${
                          dev.status === 'online'
                            ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                            : 'border-rose-500/40 bg-rose-500/10 text-rose-300'
                        }`}
                      >
                        {dev.status === 'online' ? (
                          <CheckCircle2 className="h-2.5 w-2.5" />
                        ) : (
                          <WifiOff className="h-2.5 w-2.5" />
                        )}
                        {dev.status}
                      </span>
                    </div>

                    <div className="mt-1 text-sm font-semibold text-white">{dev.name}</div>
                    <div className="mt-1">
                      {dev.is_demo_device ? (
                        <span className="inline-block rounded border border-amber-500/40 bg-amber-500/10 px-1.5 py-0.5 font-mono text-[9px] text-amber-300">
                          DEMO DEVICE — NOT A PHYSICAL SENSOR
                        </span>
                      ) : (
                        <span className="inline-block rounded border border-emerald-500/40 bg-emerald-500/10 px-1.5 py-0.5 font-mono text-[9px] text-emerald-300">
                          PHYSICAL HARDWARE NODE
                        </span>
                      )}
                    </div>

                    {m ? (
                      <div className="mt-3 grid grid-cols-3 gap-1.5 font-mono">
                        <div className="rounded border border-sky-400/10 bg-[#040811] p-1.5">
                          <div className="text-[9px] text-slate-400">AIR TEMP</div>
                          <div className="text-xs font-semibold text-amber-300">
                            {m.calibrated_temperature_c.toFixed(1)}°C
                          </div>
                        </div>
                        <div className="rounded border border-sky-400/10 bg-[#040811] p-1.5">
                          <div className="text-[9px] text-slate-400">HUMIDITY</div>
                          <div className="text-xs font-semibold text-cyan-200">
                            {m.calibrated_humidity_percent.toFixed(0)}%
                          </div>
                        </div>
                        <div className="rounded border border-sky-400/10 bg-[#040811] p-1.5">
                          <div className="text-[9px] text-slate-400">PRESSURE</div>
                          <div className="text-xs font-semibold text-slate-200">
                            {m.pressure_hpa.toFixed(0)} hPa
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="mt-3 font-mono text-[10px] text-slate-500">
                        Awaiting first MQTT/HTTP telemetry packet...
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Satellite - Sensor Fusion Comparison */}
          <section className="rounded border border-sky-400/20 bg-[#070d19]/85 p-4">
            <div className="mb-2 flex items-center justify-between">
              <div className="flex items-center gap-2 font-mono text-xs font-semibold text-cyan-300 uppercase">
                <Activity className="h-4 w-4" />
                Satellite–Sensor Data Fusion (Distinct Physical Variables)
              </div>
              <span className="font-mono text-[10px] text-slate-400">
                Air Temp vs Contact Temp vs Satellite LST vs Weather 2m
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left font-mono text-[11px]">
                <thead className="border-b border-sky-400/15 text-[10px] text-slate-400 uppercase">
                  <tr>
                    <th className="py-2 pr-3">Device</th>
                    <th className="py-2 pr-3">Source</th>
                    <th className="py-2 pr-3">Ground Air (BME280)</th>
                    <th className="py-2 pr-3">Contact (DS18B20)</th>
                    <th className="py-2 pr-3">Satellite LST</th>
                    <th className="py-2">Weather 2m</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-sky-400/10">
                  {fusionRecords.map((r) => (
                    <tr key={r.device_id}>
                      <td className="py-2 pr-3 text-white">{r.device_id}</td>
                      <td className="py-2 pr-3 text-amber-300">{r.data_source}</td>
                      <td className="py-2 pr-3 text-cyan-200">{r.ground_air_temp_c.toFixed(1)} °C</td>
                      <td className="py-2 pr-3 text-orange-300">
                        {r.sensor_contact_temp_c !== null && r.sensor_contact_temp_c !== undefined
                          ? `${r.sensor_contact_temp_c.toFixed(1)} °C`
                          : '—'}
                      </td>
                      <td className="py-2 pr-3 text-rose-300">
                        {r.satellite_baseline_lst_c !== null &&
                        r.satellite_baseline_lst_c !== undefined
                          ? `${r.satellite_baseline_lst_c.toFixed(1)} °C`
                          : '—'}
                      </td>
                      <td className="py-2 text-emerald-300">{r.weather_2m_temp_c.toFixed(1)} °C</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>

        {/* Right: Device Inspector, Calibration & History */}
        <aside className="w-80 shrink-0 space-y-3 overflow-y-auto border-l border-sky-400/15 bg-[#070d19]/90 p-3 lg:w-88">
          {selectedDevice ? (
            <>
              <div className="rounded border border-sky-400/20 bg-[#040811]/85 p-3">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10px] text-cyan-400 uppercase">
                    Node Inspector
                  </span>
                  <span className="font-mono text-[10px] text-slate-400">
                    {selectedDevice.latitude.toFixed(4)}°, {selectedDevice.longitude.toFixed(4)}°
                  </span>
                </div>
                <h3 className="mt-1 text-sm font-semibold text-white">{selectedDevice.name}</h3>
                <div className="mt-0.5 font-mono text-[10px] text-slate-400">
                  {selectedDevice.hardware_config}
                </div>
              </div>

              {/* Calibration Control */}
              <div className="rounded border border-sky-400/20 bg-[#040811]/85 p-3">
                <div className="flex items-center gap-1.5 font-mono text-[10px] text-cyan-300 uppercase">
                  <Sliders className="h-3.5 w-3.5" />
                  Temperature Calibration Offset
                </div>
                <p className="mt-1 text-[11px] text-slate-400">
                  Raw measurements are preserved untouched; offsets apply to calibrated fields.
                </p>
                <div className="mt-2 flex items-center gap-2">
                  <input
                    type="number"
                    step={0.1}
                    value={calOffset}
                    onChange={(e) => setCalOffset(Number(e.target.value))}
                    className="w-20 rounded border border-sky-400/20 bg-[#070d19] px-2 py-1 font-mono text-xs text-white"
                  />
                  <input
                    value={calNotes}
                    onChange={(e) => setCalNotes(e.target.value)}
                    className="flex-1 rounded border border-sky-400/20 bg-[#070d19] px-2 py-1 text-[11px] text-slate-200"
                  />
                </div>
                <button
                  onClick={() => calibrateSelected('temperature_c', calOffset, calNotes)}
                  className="mt-2 w-full rounded border border-cyan-400/40 bg-cyan-500/15 py-1.5 font-mono text-[10px] text-cyan-200 hover:bg-cyan-500/25"
                >
                  Apply Calibration Offset
                </button>
              </div>

              {/* Recent Measurements */}
              <div className="rounded border border-sky-400/20 bg-[#040811]/85 p-3">
                <div className="mb-2 flex items-center gap-1.5 font-mono text-[10px] text-slate-300 uppercase">
                  <Thermometer className="h-3.5 w-3.5 text-amber-400" />
                  Recent Readings ({selectedReadings.length})
                </div>
                <div className="max-h-72 space-y-1.5 overflow-y-auto pr-1">
                  {selectedReadings.map((r) => (
                    <div
                      key={r.id}
                      className="rounded border border-sky-400/10 bg-[#070d19] p-2 font-mono text-[10px]"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-slate-400">{r.timestamp_utc.slice(11, 19)} UTC</span>
                        <span
                          className={
                            r.quality_flag === 'VALID' ? 'text-emerald-300' : 'text-amber-300'
                          }
                        >
                          {r.quality_flag}
                        </span>
                      </div>
                      <div className="mt-1 flex items-center justify-between text-slate-100">
                        <span>
                          Cal: {r.calibrated_temperature_c}°C (Raw {r.raw_temperature_c}°C)
                        </span>
                        <button
                          onClick={() => flagReading(r.id, 'SUSPECT_FLAGGED')}
                          title="Flag suspicious reading"
                          className="text-slate-400 hover:text-amber-300"
                        >
                          <Flag className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </>
          ) : (
            <div className="p-4 text-xs text-slate-400">Select a sensor node to inspect.</div>
          )}
        </aside>
      </div>

      {/* Register Device Modal */}
      {registerOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          onClick={() => setRegisterOpen(false)}
        >
          <form
            onSubmit={handleRegister}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md space-y-3 rounded border border-cyan-500/35 bg-[#070d19] p-4 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-sky-400/15 pb-2">
              <span className="flex items-center gap-2 font-mono text-xs font-semibold text-white uppercase">
                <Cpu className="h-4 w-4 text-cyan-400" />
                Register ESP32 Sensor Node
              </span>
              <button type="button" onClick={() => setRegisterOpen(false)} className="text-slate-400">
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="font-mono text-[9px] text-slate-400">DEVICE ID</label>
                <input
                  required
                  value={newId}
                  onChange={(e) => setNewId(e.target.value)}
                  className="mt-1 w-full rounded border border-sky-400/20 bg-[#040811] px-2 py-1.5 font-mono text-xs text-white"
                />
              </div>
              <div>
                <label className="font-mono text-[9px] text-slate-400">LOCALITY</label>
                <input
                  required
                  value={newLoc}
                  onChange={(e) => setNewLoc(e.target.value)}
                  className="mt-1 w-full rounded border border-sky-400/20 bg-[#040811] px-2 py-1.5 font-mono text-xs text-white"
                />
              </div>
            </div>

            <div>
              <label className="font-mono text-[9px] text-slate-400">NODE NAME</label>
              <input
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                className="mt-1 w-full rounded border border-sky-400/20 bg-[#040811] px-2 py-1.5 text-xs text-white"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="font-mono text-[9px] text-slate-400">LATITUDE</label>
                <input
                  type="number"
                  step="0.0001"
                  required
                  value={newLat}
                  onChange={(e) => setNewLat(Number(e.target.value))}
                  className="mt-1 w-full rounded border border-sky-400/20 bg-[#040811] px-2 py-1.5 font-mono text-xs text-white"
                />
              </div>
              <div>
                <label className="font-mono text-[9px] text-slate-400">LONGITUDE</label>
                <input
                  type="number"
                  step="0.0001"
                  required
                  value={newLon}
                  onChange={(e) => setNewLon(Number(e.target.value))}
                  className="mt-1 w-full rounded border border-sky-400/20 bg-[#040811] px-2 py-1.5 font-mono text-xs text-white"
                />
              </div>
            </div>

            <div>
              <label className="font-mono text-[9px] text-slate-400">
                DEVICE AUTH TOKEN (OPTIONAL)
              </label>
              <input
                value={newToken}
                onChange={(e) => setNewToken(e.target.value)}
                placeholder="Shared secret for X-Device-Token"
                className="mt-1 w-full rounded border border-sky-400/20 bg-[#040811] px-2 py-1.5 font-mono text-xs text-white"
              />
            </div>

            <label className="flex items-center gap-2 font-mono text-[10px] text-amber-300">
              <input
                type="checkbox"
                checked={newIsDemo}
                onChange={(e) => setNewIsDemo(e.target.checked)}
                className="accent-amber-400"
              />
              <AlertTriangle className="h-3.5 w-3.5" />
              Mark as DEMO DEVICE (Not physical hardware)
            </label>

            <button
              type="submit"
              className="w-full rounded border border-cyan-400/50 bg-cyan-500/20 py-2 font-mono text-xs font-semibold text-cyan-100 hover:bg-cyan-500/30"
            >
              Register Node
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
