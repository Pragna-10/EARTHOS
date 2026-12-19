import { create } from 'zustand';
import {
  SENSOR_WS_URL,
  calibrateDeviceRemote,
  fetchDeviceReadings,
  fetchSensorBootstrap,
  flagReadingRemote,
  registerDeviceRemote,
} from '../services/sensorgridService';
import type {
  FusionRecord,
  SensorDevice,
  SensorMeasurement,
  SensorNetworkHealth,
} from '../types/sensorgrid';

interface SensorGridState {
  devices: SensorDevice[];
  health: SensorNetworkHealth | null;
  fusionRecords: FusionRecord[];
  backendOnline: boolean;
  modeFilter: 'all' | 'demo' | 'hardware';
  selectedDeviceId: string | null;
  selectedReadings: SensorMeasurement[];
  wsConnected: boolean;

  loadSensors: () => Promise<void>;
  setModeFilter: (mode: 'all' | 'demo' | 'hardware') => void;
  selectDevice: (deviceId: string) => Promise<void>;
  registerDevice: (payload: {
    device_id: string;
    name: string;
    locality_id: string;
    latitude: number;
    longitude: number;
    is_demo_device: boolean;
    device_token?: string;
  }) => Promise<void>;
  calibrateSelected: (
    sensorType: 'temperature_c' | 'humidity_percent',
    offset: number,
    notes: string
  ) => Promise<void>;
  flagReading: (readingId: number, flag: string) => Promise<void>;
  connectWebSocket: () => () => void;
}

export const useSensorGridStore = create<SensorGridState>((set, get) => ({
  devices: [],
  health: null,
  fusionRecords: [],
  backendOnline: false,
  modeFilter: 'all',
  selectedDeviceId: null,
  selectedReadings: [],
  wsConnected: false,

  loadSensors: async () => {
    const data = await fetchSensorBootstrap();
    const firstId = get().selectedDeviceId ?? data.devices[0]?.device_id ?? null;
    set({
      devices: data.devices,
      health: data.health,
      fusionRecords: data.fusion,
      backendOnline: data.backendOnline,
      selectedDeviceId: firstId,
    });
    if (firstId && data.backendOnline) {
      try {
        const readings = await fetchDeviceReadings(firstId);
        set({ selectedReadings: readings });
      } catch {
        // ignore
      }
    }
  },

  setModeFilter: (modeFilter) => set({ modeFilter }),

  selectDevice: async (deviceId) => {
    set({ selectedDeviceId: deviceId });
    try {
      const readings = await fetchDeviceReadings(deviceId);
      set({ selectedReadings: readings });
    } catch {
      const dev = get().devices.find((d) => d.device_id === deviceId);
      set({ selectedReadings: dev?.latest_measurement ? [dev.latest_measurement] : [] });
    }
  },

  registerDevice: async (payload) => {
    await registerDeviceRemote(payload);
    await get().loadSensors();
  },

  calibrateSelected: async (sensorType, offset, notes) => {
    const id = get().selectedDeviceId;
    if (!id) return;
    await calibrateDeviceRemote(id, {
      sensor_type: sensorType,
      calibration_offset: offset,
      calibration_notes: notes,
    });
    await get().loadSensors();
  },

  flagReading: async (readingId, flag) => {
    await flagReadingRemote(readingId, flag);
    const id = get().selectedDeviceId;
    if (id) await get().selectDevice(id);
  },

  connectWebSocket: () => {
    if (!get().backendOnline) return () => {};
    let ws: WebSocket | null = null;
    try {
      ws = new WebSocket(SENSOR_WS_URL);
      ws.onopen = () => set({ wsConnected: true });
      ws.onclose = () => set({ wsConnected: false });
      ws.onmessage = () => {
        get().loadSensors();
      };
    } catch {
      set({ wsConnected: false });
    }
    return () => {
      ws?.close();
    };
  },
}));
