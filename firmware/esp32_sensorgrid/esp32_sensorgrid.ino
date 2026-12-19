/*
 * EARTHOS SENSORGRID — ESP32 Environmental Telemetry Firmware
 * Hardware: ESP32 + BME280 (I2C) + DS18B20 (OneWire) + MicroSD (SPI)
 *
 * Physical Deployment Notes:
 * - BME280 MUST be housed in a ventilated radiation shield (never direct sunlight).
 * - DS18B20 measures CONTACT/SURFACE temperature, not ambient air temperature.
 *
 * Required Arduino Libraries:
 * - PubSubClient (Nick O'Leary)
 * - Adafruit BME280 Library + Adafruit Unified Sensor
 * - OneWire + DallasTemperature
 * - ArduinoJson (v6/v7)
 */

#include <WiFi.h>
#include <Wire.h>
#include <SPI.h>
#include <SD.h>
#include <time.h>
#include <esp_task_wdt.h>
#include <PubSubClient.h>
#include <Adafruit_BME280.h>
#include <OneWire.h>
#include <DallasTemperature.h>
#include <ArduinoJson.h>

#include "config.example.h"  // Copy to config.h and update before flashing

WiFiClient wifiClient;
PubSubClient mqttClient(wifiClient);
Adafruit_BME280 bme;
OneWire oneWire(DS18B20_ONEWIRE_PIN);
DallasTemperature ds18b20(&oneWire);

bool bmeReady = false;
bool sdReady = false;
unsigned long lastPublishMs = 0;

String getIso8601Timestamp() {
  struct tm timeinfo;
  if (!getLocalTime(&timeinfo, 2000)) {
    return String("1970-01-01T00:00:00Z");
  }
  char buf[32];
  strftime(buf, sizeof(buf), "%Y-%m-%dT%H:%M:%SZ", &timeinfo);
  return String(buf);
}

void ensureWifiConnected() {
  if (WiFi.status() == WL_CONNECTED) return;
  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  unsigned long start = millis();
  while (WiFi.status() != WL_CONNECTED && millis() - start < 15000) {
    delay(400);
    esp_task_wdt_reset();
  }
}

void ensureMqttConnected() {
  if (mqttClient.connected()) return;
  String statusTopic = String("earthos/kolkata/sensor/") + DEVICE_ID + "/status";
  if (mqttClient.connect(DEVICE_ID, MQTT_USERNAME, MQTT_PASSWORD, statusTopic.c_str(), 1, true, "{\"status\":\"offline\"}")) {
    mqttClient.publish(statusTopic.c_str(), "{\"status\":\"online\"}", true);
  }
}

void logToSdCard(const String& isoTime, float tempC, float humPct, float pressHpa, float contactC) {
  if (!sdReady) return;
  File f = SD.open("/sensorgrid_log.csv", FILE_APPEND);
  if (f) {
    f.printf("%s,%s,%.2f,%.2f,%.2f,%.2f\n", DEVICE_ID, isoTime.c_str(), tempC, humPct, pressHpa, contactC);
    f.close();
  }
}

float readBatteryVoltage() {
  if (BATTERY_ADC_PIN < 0) return -1.0f;
  int raw = analogRead(BATTERY_ADC_PIN);
  // Assuming 2:1 resistor divider on 3.3V ADC
  return (raw / 4095.0f) * 3.3f * 2.0f;
}

void setup() {
  Serial.begin(115200);
  esp_task_wdt_init(WDT_TIMEOUT_SEC, true);
  esp_task_wdt_add(NULL);

  Wire.begin(I2C_SDA_PIN, I2C_SCL_PIN);
  bmeReady = bme.begin(0x76) || bme.begin(0x77);
  ds18b20.begin();

  if (SD.begin(SD_CS_PIN)) {
    sdReady = true;
    if (!SD.exists("/sensorgrid_log.csv")) {
      File f = SD.open("/sensorgrid_log.csv", FILE_WRITE);
      if (f) {
        f.println("device_id,timestamp_utc,temperature_c,humidity_percent,pressure_hpa,contact_temperature_c");
        f.close();
      }
    }
  }

  ensureWifiConnected();
  configTime(0, 0, "pool.ntp.org", "time.nist.gov");
  mqttClient.setServer(MQTT_BROKER_HOST, MQTT_BROKER_PORT);
  ensureMqttConnected();
}

void loop() {
  esp_task_wdt_reset();
  ensureWifiConnected();
  ensureMqttConnected();
  mqttClient.loop();

  unsigned long now = millis();
  if (now - lastPublishMs < PUBLISH_INTERVAL_MS) {
    delay(100);
    return;
  }
  lastPublishMs = now;

  float tempC = NAN;
  float humPct = NAN;
  float pressHpa = NAN;
  float contactC = NAN;
  const char* sourceLabel = EARTHOS_SIMULATION_MODE ? "simulated_firmware" : "physical_sensor";

#if EARTHOS_SIMULATION_MODE
  tempC = 32.4f + (random(-15, 16) / 10.0f);
  humPct = 64.0f + (random(-30, 31) / 10.0f);
  pressHpa = 1006.5f + (random(-10, 11) / 10.0f);
  contactC = tempC + 2.1f;
#else
  if (bmeReady) {
    tempC = bme.readTemperature();
    humPct = bme.readHumidity();
    pressHpa = bme.readPressure() / 100.0f;
  }
  ds18b20.requestTemperatures();
  contactC = ds18b20.getTempCByIndex(0);
  if (contactC == DEVICE_DISCONNECTED_C) {
    contactC = NAN;
  }
#endif

  // Plausibility guard before publishing
  if (isnan(tempC) || tempC < -20.0f || tempC > 75.0f) {
    Serial.println("[EARTHOS] Invalid BME280 reading rejected");
    return;
  }

  String isoTime = getIso8601Timestamp();
  logToSdCard(isoTime, tempC, humPct, pressHpa, contactC);

  StaticJsonDocument<320> doc;
  doc["device_id"] = DEVICE_ID;
  doc["city"] = CITY_NAME;
  doc["timestamp"] = isoTime;
  doc["temperature_c"] = round(tempC * 100.0) / 100.0;
  doc["humidity_percent"] = isnan(humPct) ? 0.0 : round(humPct * 100.0) / 100.0;
  doc["pressure_hpa"] = isnan(pressHpa) ? 0.0 : round(pressHpa * 100.0) / 100.0;
  if (!isnan(contactC)) {
    doc["contact_temperature_c"] = round(contactC * 100.0) / 100.0;
  }
  float batt = readBatteryVoltage();
  if (batt > 0.0f) {
    doc["battery_voltage"] = round(batt * 100.0) / 100.0;
  } else {
    doc["battery_voltage"] = nullptr;
  }
  doc["source"] = sourceLabel;

  char payload[320];
  serializeJson(doc, payload, sizeof(payload));

  String telemetryTopic = String("earthos/kolkata/sensor/") + DEVICE_ID + "/telemetry";
  mqttClient.publish(telemetryTopic.c_str(), payload, false);
}
