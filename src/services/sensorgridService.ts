import type {
  FusionRecord,
  SensorDevice,
  SensorMeasurement,
  SensorNetworkHealth,
} from '../types/sensorgrid';

const RAW_BASE =
  (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? 'http://localhost:8000/api/v1';
const API_SENSORS_ROOT = RAW_BASE.replace(/\/api\/v1\/?$/, '') + '/api/sensors';
export const SENSOR_WS_URL = API_SENSORS_ROOT.replace(/^http/, 'ws') + '/ws';

async function fetchJson<T>(url: string, init?: RequestInit, timeoutMs = 3000): Promise<T> {
  const controller = new AbortController();
  const id = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...init, signal: controller.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return (await res.json()) as T;
  } finally {
    window.clearTimeout(id);
  }
}

const FALLBACK_DEVICES: SensorDevice[] = [
  {
    device_id: 'KOL-DEMO-01',
    name: 'Esplanade Demo Node',
    locality_id: 'esplanade',
    city: 'Kolkata',
    latitude: 22.5626,
    longitude: 88.351,
    hardware_config: 'Virtual ESP32 + BME280 + DS18B20 (DEMO)',
    is_demo_device: true,
    installation_date: '2026-12-01',
    status: 'online',
    last_seen_utc: new Date().toISOString(),
    latest_measurement: {
      id: 1,
      device_id: 'KOL-DEMO-01',
      timestamp_utc: new Date().toISOString(),
      raw_temperature_c: 31.9,
      calibrated_temperature_c: 31.9,
      raw_humidity_percent: 62.0,
      calibrated_humidity_percent: 62.0,
      pressure_hpa: 1006.8,
      contact_temperature_c: 34.2,
      battery_voltage: 3.92,
      data_source: 'demo_device',
      quality_flag: 'VALID',
      is_calibrated: false,
    },
  },
  {
    device_id: 'KOL-DEMO-02',
    name: 'Salt Lake Demo Node',
    locality_id: 'salt-lake',
    city: 'Kolkata',
    latitude: 22.5867,
    longitude: 88.417,
    hardware_config: 'Virtual ESP32 + BME280 + DS18B20 (DEMO)',
    is_demo_device: true,
    installation_date: '2026-12-01',
    status: 'online',
    last_seen_utc: new Date().toISOString(),
    latest_measurement: {
      id: 2,
      device_id: 'KOL-DEMO-02',
      timestamp_utc: new Date().toISOString(),
      raw_temperature_c: 32.6,
      calibrated_temperature_c: 32.6,
      raw_humidity_percent: 60.5,
      calibrated_humidity_percent: 60.5,
      pressure_hpa: 1006.6,
      contact_temperature_c: 34.9,
      battery_voltage: 3.88,
      data_source: 'demo_device',
      quality_flag: 'VALID',
      is_calibrated: false,
    },
  },
  {
    device_id: 'KOL-DEMO-03',
    name: 'Howrah Riverfront Demo Node',
    locality_id: 'howrah',
    city: 'Kolkata',
    latitude: 22.585,
    longitude: 88.33,
    hardware_config: 'Virtual ESP32 + BME280 + DS18B20 (DEMO)',
    is_demo_device: true,
    installation_date: '2026-12-01',
    status: 'online',
    last_seen_utc: new Date().toISOString(),
    latest_measurement: {
      id: 3,
      device_id: 'KOL-DEMO-03',
      timestamp_utc: new Date().toISOString(),
      raw_temperature_c: 34.1,
      calibrated_temperature_c: 34.1,
      raw_humidity_percent: 58.0,
      calibrated_humidity_percent: 58.0,
      pressure_hpa: 1006.5,
      contact_temperature_c: 36.4,
      battery_voltage: 3.9,
      data_source: 'demo_device',
      quality_flag: 'VALID',
      is_calibrated: false,
    },
  },
  ...(
    [
      ['KOL-DEMO-04', 'Central Kolkata BBD Bagh Node', 'central-kolkata', 22.5726, 88.3639, 33.7, 59],
      ['KOL-DEMO-05', 'Park Street Corridor Node', 'park-street', 22.5515, 88.3532, 33.3, 60],
      ['KOL-DEMO-06', 'New Town Eco Park Node', 'new-town', 22.592, 88.474, 32.2, 63],
      ['KOL-DEMO-07', 'Dum Dum Airport Corridor Node', 'dum-dum', 22.642, 88.419, 33.4, 58],
      ['KOL-DEMO-08', 'Behala Urban Microclimate Node', 'behala', 22.5015, 88.318, 32.9, 61],
      ['KOL-DEMO-09', 'Garia Southern Metro Node', 'garia', 22.465, 88.382, 32.4, 64],
    ] as const
  ).map(([id, name, loc, lat, lon, temp, rh], idx) => ({
    device_id: id,
    name,
    locality_id: loc,
    city: 'Kolkata',
    latitude: lat,
    longitude: lon,
    hardware_config: 'Virtual ESP32 + BME280 + DS18B20 (DEMO)',
    is_demo_device: true,
    installation_date: '2026-12-01',
    status: 'online' as const,
    last_seen_utc: new Date().toISOString(),
    latest_measurement: {
      id: idx + 4,
      device_id: id,
      timestamp_utc: new Date().toISOString(),
      raw_temperature_c: temp,
      calibrated_temperature_c: temp,
      raw_humidity_percent: rh,
      calibrated_humidity_percent: rh,
      pressure_hpa: 1006.7,
      contact_temperature_c: Number((temp + 2.3).toFixed(1)),
      battery_voltage: 3.91,
      data_source: 'demo_device',
      quality_flag: 'VALID',
      is_calibrated: false,
    },
  })),
];

export async function fetchSensorBootstrap(): Promise<{
  devices: SensorDevice[];
  health: SensorNetworkHealth;
  fusion: FusionRecord[];
  backendOnline: boolean;
}> {
  try {
    const [devices, health, fusionRes] = await Promise.all([
      fetchJson<SensorDevice[]>(API_SENSORS_ROOT),
      fetchJson<SensorNetworkHealth>(`${API_SENSORS_ROOT}/health`),
      fetchJson<{ records: FusionRecord[] }>(`${API_SENSORS_ROOT}/fusion/dataset`),
    ]);
    return { devices, health, fusion: fusionRes.records, backendOnline: true };
  } catch {
    return {
      devices: FALLBACK_DEVICES,
      health: {
        total_devices: 3,
        online_devices: 3,
        offline_devices: 0,
        physical_devices: 0,
        demo_devices: 3,
        mean_temperature_c: 32.87,
        mean_humidity_percent: 60.17,
        mqtt_broker_status: 'BACKEND_OFFLINE (DEMO FALLBACK)',
        heartbeat_timeout_sec: 90,
      },
      fusion: [],
      backendOnline: false,
    };
  }
}

export async function fetchDeviceReadings(deviceId: string): Promise<SensorMeasurement[]> {
  return fetchJson<SensorMeasurement[]>(`${API_SENSORS_ROOT}/${deviceId}/readings`);
}

export async function registerDeviceRemote(payload: {
  device_id: string;
  name: string;
  locality_id: string;
  latitude: number;
  longitude: number;
  is_demo_device: boolean;
  device_token?: string;
}): Promise<SensorDevice> {
  return fetchJson<SensorDevice>(`${API_SENSORS_ROOT}/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

export async function calibrateDeviceRemote(
  deviceId: string,
  payload: { sensor_type: 'temperature_c' | 'humidity_percent'; calibration_offset: number; calibration_notes: string }
): Promise<void> {
  await fetchJson(`${API_SENSORS_ROOT}/${deviceId}/calibration`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

export async function flagReadingRemote(readingId: number, qualityFlag: string): Promise<void> {
  await fetchJson(`${API_SENSORS_ROOT}/readings/${readingId}/flag`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ quality_flag: qualityFlag }),
  });
}
