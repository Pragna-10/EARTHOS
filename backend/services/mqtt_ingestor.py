from __future__ import annotations

import json
import os
from typing import Any

import paho.mqtt.client as mqtt

from db.sensor_db import SessionLocal
from models.sensorgrid import SensorTelemetryPayload
from services.sensor_quality import process_and_store_reading

MQTT_HOST = os.getenv("MQTT_BROKER_HOST", "localhost")
MQTT_PORT = int(os.getenv("MQTT_BROKER_PORT", "1883"))
MQTT_USER = os.getenv("MQTT_USERNAME", "")
MQTT_PASS = os.getenv("MQTT_PASSWORD", "")


class MqttIngestionService:
    def __init__(self) -> None:
        self.status: str = "DISCONNECTED"
        self.client: mqtt.Client | None = None

    def start(self) -> None:
        try:
            client = mqtt.Client(mqtt.CallbackAPIVersion.VERSION2, client_id="earthos-backend-ingestor")
            if MQTT_USER:
                client.username_pw_set(MQTT_USER, MQTT_PASS)
            client.on_connect = self._on_connect
            client.on_disconnect = self._on_disconnect
            client.on_message = self._on_message
            client.connect_async(MQTT_HOST, MQTT_PORT, keepalive=60)
            client.loop_start()
            self.client = client
            self.status = f"CONNECTING ({MQTT_HOST}:{MQTT_PORT})"
        except Exception as exc:
            self.status = f"BROKER_UNAVAILABLE ({exc})"

    def stop(self) -> None:
        if self.client is not None:
            self.client.loop_stop()
            self.client.disconnect()
            self.status = "STOPPED"

    def _on_connect(
        self,
        client: mqtt.Client,
        _userdata: Any,
        _flags: Any,
        reason_code: Any,
        _properties: Any = None,
    ) -> None:
        if reason_code == 0:
            self.status = f"CONNECTED ({MQTT_HOST}:{MQTT_PORT})"
            client.subscribe("earthos/+/sensor/+/telemetry")
            client.subscribe("earthos/+/sensor/+/status")
        else:
            self.status = f"AUTH_OR_CONN_ERROR ({reason_code})"

    def _on_disconnect(
        self,
        _client: mqtt.Client,
        _userdata: Any,
        _flags: Any,
        _reason_code: Any,
        _properties: Any = None,
    ) -> None:
        self.status = "DISCONNECTED"

    def _on_message(self, _client: mqtt.Client, _userdata: Any, msg: mqtt.MQTTMessage) -> None:
        try:
            data = json.loads(msg.payload.decode("utf-8"))
            if msg.topic.endswith("/telemetry"):
                payload = SensorTelemetryPayload(**data)
                db = SessionLocal()
                try:
                    process_and_store_reading(db, payload)
                finally:
                    db.close()
        except Exception:
            # Reject malformed MQTT payloads silently without crashing loop
            pass


mqtt_ingestor = MqttIngestionService()
