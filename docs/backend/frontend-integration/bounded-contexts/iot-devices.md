# IoT Device Management (`IoTDevices/`)

**Aggregate:** `Device`. The serial is unique; the key is `<deviceId>.<secret>` and only its hash is stored.

Lifecycle: `ACTIVE` to `DECOMMISSIONED` (final).
Connectivity: `NEVER_SEEN`, then `ONLINE` and `OFFLINE`. A device silent longer than `IoT:OfflineAfterSeconds` (30) goes offline; the sweep runs every 10 s. Heartbeat writes are throttled to one per 5 s.

**Events:** `DeviceCameOnline`, `DeviceWentOffline` become n8n `device.online` / `device.offline`. They are not pushed over SignalR and create no alert.
**API:** [registry](../api/store-management/stores-devices.md#iot-device-registry), [device endpoints](../api/monitoring/telemetry.md).
