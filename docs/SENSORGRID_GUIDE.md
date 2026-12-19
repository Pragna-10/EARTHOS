# EARTHOS SENSORGRID — Hardware, MQTT & Database Guide

> **"THE CITY HAS A PULSE."**

---

## 1. Hardware Bill of Materials (Per Node)

| Component | Purpose | Notes |
| --- | --- | --- |
| **ESP32 DevKit v1** | MCU + Wi-Fi | 3.3V logic, hardware watchdog |
| **BME280 Breakout (I2C)** | Ambient Air Temp, RH, Pressure | **Must** be housed in a ventilated radiation shield |
| **DS18B20 Waterproof Probe** | Contact / Surface Temp | 4.7 kΩ pull-up resistor on DQ line; measures contact temp, **not** ambient air |
| **MicroSD SPI Module** | Local CSV fallback logging | Logs `/sensorgrid_log.csv` if Wi-Fi/MQTT drops |
| **Stevenson / Louvered Radiation Shield** | Solar shielding | Prevents direct solar heating bias |
| **Optional LiFePO4 + 2:1 Divider** | Battery monitoring | Connect to `GPIO34` |

---

## 2. ESP32 Wiring Guide

| Sensor / Module | Pin | ESP32 GPIO |
| --- | --- | --- |
| BME280 (I2C) | SDA / SCL | `GPIO21` / `GPIO22` |
| DS18B20 (OneWire) | DQ (with 4.7 kΩ to 3.3V) | `GPIO4` |
| MicroSD (SPI) | CS / MOSI / MISO / SCK | `GPIO5` / `GPIO23` / `GPIO19` / `GPIO18` |
| Battery Divider (Optional) | V_ADC | `GPIO34` |

---

## 3. Firmware Setup (`firmware/esp32_sensorgrid/`)
1. Copy `config.example.h` to `config.h`.
2. Set `EARTHOS_SIMULATION_MODE` to `0` for physical hardware (`1` for firmware test mode).
3. Configure `WIFI_SSID`, `WIFI_PASSWORD`, `MQTT_BROKER_HOST`, `MQTT_USERNAME`, and `MQTT_PASSWORD`.
4. Install Arduino libraries: `PubSubClient`, `Adafruit BME280`, `OneWire`, `DallasTemperature`, `ArduinoJson`.
5. Compile and flash to ESP32 DevKit v1.

---

## 4. MQTT Broker Setup (`infrastructure/mqtt/`)
1. Install Mosquitto and create `/mosquitto/config/passwd` using `mosquitto_passwd`.
2. Mount `mosquitto.conf` and `acl.conf`.
3. Devices publish JSON telemetry to `earthos/kolkata/sensor/{device_id}/telemetry` and LWT status to `earthos/kolkata/sensor/{device_id}/status`.

---

## 5. PostgreSQL + PostGIS Setup
1. Provision PostgreSQL with PostGIS enabled.
2. Apply `backend/db/postgis_schema.sql`.
3. Set `EARTHOS_DATABASE_URL=postgresql+psycopg2://user:pass@localhost:5432/earthos` in `.env` (defaults to local SQLite `earthos_sensorgrid.db` when unset).

---

## 6. Calibration & Troubleshooting
- **Calibration**: Use `POST /api/sensors/{device_id}/calibration` or the SensorGrid UI. Raw readings are never overwritten; calibrated values are computed and stored separately.
- **Offline Nodes**: Devices automatically transition to `offline` after `SENSOR_HEARTBEAT_TIMEOUT_SEC` (default `90s`) without telemetry.
