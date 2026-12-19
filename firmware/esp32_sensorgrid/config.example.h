#ifndef EARTHOS_SENSORGRID_CONFIG_H
#define EARTHOS_SENSORGRID_CONFIG_H

// Operating Mode: set to 0 for HARDWARE_MODE (real BME280 + DS18B20), 1 for SIMULATION_MODE
#define EARTHOS_SIMULATION_MODE 0

// Device Identity
#define DEVICE_ID "KOL-001"
#define CITY_NAME "Kolkata"

// Wi-Fi Credentials (do not commit real secrets)
#define WIFI_SSID "YOUR_WIFI_SSID"
#define WIFI_PASSWORD "YOUR_WIFI_PASSWORD"

// MQTT Broker Configuration
#define MQTT_BROKER_HOST "192.168.1.100"
#define MQTT_BROKER_PORT 1883
#define MQTT_USERNAME "earthos_node"
#define MQTT_PASSWORD "CHANGE_ME_NODE_PASSWORD"

// Measurement & Watchdog Timing
#define PUBLISH_INTERVAL_MS 30000UL
#define WDT_TIMEOUT_SEC 60

// Hardware Pin Mapping (ESP32 DevKit v1)
#define I2C_SDA_PIN 21
#define I2C_SCL_PIN 22
#define DS18B20_ONEWIRE_PIN 4
#define SD_CS_PIN 5
#define BATTERY_ADC_PIN 34  // Optional voltage divider input (set -1 to disable)

#endif
