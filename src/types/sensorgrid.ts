export interface SensorMeasurement {
  id: number;
  device_id: string;
  timestamp_utc: string;
  raw_temperature_c: number;
  calibrated_temperature_c: number;
  raw_humidity_percent: number;
  calibrated_humidity_percent: number;
  pressure_hpa: number;
  contact_temperature_c?: number | null;
  battery_voltage?: number | null;
  data_source: string;
  quality_flag: string;
  is_calibrated: boolean;
}

export interface SensorDevice {
  device_id: string;
  name: string;
  locality_id: string;
  city: string;
  latitude: number;
  longitude: number;
  hardware_config: string;
  is_demo_device: boolean;
  installation_date: string;
  status: 'online' | 'offline';
  last_seen_utc?: string | null;
  latest_measurement?: SensorMeasurement | null;
}

export interface SensorNetworkHealth {
  total_devices: number;
  online_devices: number;
  offline_devices: number;
  physical_devices: number;
  demo_devices: number;
  mean_temperature_c?: number | null;
  mean_humidity_percent?: number | null;
  mqtt_broker_status: string;
  heartbeat_timeout_sec: number;
}

export interface FusionRecord {
  device_id: string;
  locality_id: string;
  is_demo_device: boolean;
  data_source: string;
  ground_air_temp_c: number;
  sensor_contact_temp_c?: number | null;
  relative_humidity_percent: number;
  satellite_baseline_lst_c?: number | null;
  weather_2m_temp_c: number;
  weather_source: string;
  timestamp_utc: string;
}
