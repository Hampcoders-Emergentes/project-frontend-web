# ESP32 / Wokwi ingestion

Direct HTTPS to the API. No MQTT and no edge gateway.

1. The manager registers the device, copies `deviceKey` (can be viewed again while key recovery is configured) and binds it to equipment ([stores-devices](../api/store-management/stores-devices.md)).
2. Firmware sends `X-Device-Key: <deviceId>.<secret>` on every request.
3. `GET /api/v1/devices/me/thresholds` for local evaluation. **The local alarm must not depend on the network**: ingestion returns 204 with no verdict.
4. `POST /api/v1/devices/me/readings` live; `POST …/readings/batch` (≤ 1000) after an outage.
5. `POST …/heartbeat` at least every 30 s when idle.

**Clock:** use NTP. Any `timestamp` later than the server clock is rejected, with no tolerance. A device clock slightly **ahead**
loses every live reading; stamp readings slightly in the past if the drift is unknown. A clock more than
`disconnectionThresholdMin` **behind** silently disables alerting for single readings.

**Rate:** 120 requests / 60 s per device. Sustained 1 Hz is 60/min, which leaves headroom.
**Retries:** reuse the same `readingId` with an identical payload (safe). On 429 honour `Retry-After`.

Minimal request:

```json
{
  "readingId": "live-1",
  "timestamp": "2026-11-27T20:54:26.011096Z",
  "voltage": 220.5,
  "current": 8.0,
  "powerFactor": 0.95,
  "frequency": 60.0,
  "leakageCurrentAmps": 0.01
}
```

Field contract: [monitoring/telemetry.md](../api/monitoring/telemetry.md). Rules: [processing/anomaly-rules.md](../api/processing/anomaly-rules.md).
