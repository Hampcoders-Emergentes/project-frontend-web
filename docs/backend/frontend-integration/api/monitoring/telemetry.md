# Monitoring: device ingestion, readings, live views

## Device endpoints (ESP32)

Auth is the header **`X-Device-Key: <deviceId>.<secret>`** only. A human JWT is rejected with 401. Each authenticated request
is also a heartbeat. Rate limit: 120 requests per 60 s per device. Neither frontend calls these.

```json
{
  "type": "https://tools.ietf.org/html/rfc9110#section-15.5.2",
  "title": "Unauthorized",
  "status": 401,
  "detail": "A valid device key is required.",
  "instance": "/api/v1/devices/me/heartbeat",
  "traceId": "00-24a9a01bbaf23e219791f9e2e62cf460-94cc6d2b715d6bbc-02",
  "errorCode": "UNAUTHENTICATED"
}
```

### `POST /api/v1/devices/me/heartbeat`
No body. `204`. Send it when idle: the device goes `OFFLINE` after **30 s** of silence.

### `GET /api/v1/devices/me/thresholds`
`200`. The keys are the **same as the equipment thresholds DTO** (`normalLimitAmps`, `alertLimitAmps`, …); the former
`normalLimit` / `alertLimit` names were removed in the KL-20 cleanup (breaking change for the firmware).

```json
{
  "deviceId": "dev-cbf0a08cafa84914b2bb1cbfc3f78e1c",
  "thresholds": {
    "normalLimitAmps": 0.2,
    "alertLimitAmps": 0.6,
    "nominalVoltage": 220,
    "maxConsumptionWatts": 5000,
    "maxCurrentAmps": 20,
    "minPowerFactor": 0.85,
    "nominalFrequency": 60,
    "disconnectionThresholdMin": 10,
    "warningTemperatureCelsius": 60,
    "maxTemperatureCelsius": 80
  }
}
```

`409 BUSINESS_RULE_VIOLATED` while unbound; `403` if the binding no longer matches the registry.

```json
{
  "type": "https://tools.ietf.org/html/rfc9110#section-15.5.10",
  "title": "Conflict",
  "status": 409,
  "detail": "The device is not linked to any equipment.",
  "instance": "/api/v1/devices/me/thresholds",
  "errorCode": "BUSINESS_RULE_VIOLATED",
  "traceId": "00-de44b58a8c40840d423fbb2f50bf43f2-fcb06f5b89a31257-02"
}
```

### `POST /api/v1/devices/me/readings`
| Field | Rule |
|---|---|
| `readingId` | required, 1–100; unique per binding |
| `timestamp` | required. **Must not be later than the server clock, with zero tolerance.** Without an offset it is read as UTC |
| `voltage` | 0–100 000 |
| `current` | 0–1000 |
| `powerFactor` | 0–1 |
| `frequency` | 0–1000 |
| `source` | optional: `EdgeDevice` (default), `EdgeBufferReplay`, `EDGE` |
| `deviceId` | optional; must equal the authenticated device |
| `leakageCurrentAmps` | optional, 0–1000 |
| `relativeHumidityPercent` | optional, 0–100 |
| `panelSurfaceMoistureDetected` | optional boolean |
| `temperatureCelsius` | optional, −50–400 °C. Payloads without it keep working (204). Evaluated against the equipment's temperature limits |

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

`204` (also for an identical resend). **No body: the device learns nothing about detected anomalies.**

| Status | `errorCode` | When |
|---|---|---|
| 400 | `VALIDATION_FAILED` | range or format, capture time **more than 10 s ahead** of the server clock, `deviceId` mismatch |
| 401 | `UNAUTHENTICATED` | bad or rotated key, decommissioned device |
| 403 | `FORBIDDEN` | binding no longer valid |
| 409 | `BUSINESS_RULE_VIOLATED` | device not linked |
| 409 | `CONFLICT` | same `readingId` with different values |

```json
{
  "type": "https://tools.ietf.org/html/rfc9110#section-15.5.1",
  "title": "Bad Request",
  "status": 400,
  "detail": "Invalid capture time: it is more than 10 seconds ahead of the server clock.",
  "instance": "/api/v1/devices/me/readings",
  "errorCode": "VALIDATION_FAILED",
  "traceId": "00-0eada359144eaba3fde5235913ffcbd9-af725886ac480585-02"
}
```

### `POST /api/v1/devices/me/readings/batch`
`{ "readings": [ …same objects… ] }`, 1–1000 items; default `source` is `EdgeBufferReplay`. `200` with a result per item in request
order. One bad item does not fail the batch, **except** attribute validation (ranges, missing fields), which rejects the whole request with 400.

```json
{
  "accepted": 1,
  "duplicate": 1,
  "conflict": 1,
  "rejected": 1,
  "results": [
    {
      "readingId": "batch-1",
      "status": "ACCEPTED",
      "reason": null
    },
    {
      "readingId": "batch-1",
      "status": "DUPLICATE",
      "reason": null
    },
    {
      "readingId": "batch-1",
      "status": "CONFLICT",
      "reason": "A different reading with this readingId already exists."
    },
    {
      "readingId": "batch-bad",
      "status": "REJECTED",
      "reason": "Invalid capture time: it is more than 10 seconds ahead of the server clock."
    }
  ]
}
```

**Which readings alert** (the stored and alert-record columns were verified live for the stale cases; the delivery column comes from code; rules are in [processing/anomaly-rules.md](../processing/anomaly-rules.md)):

| Case (`age` = server now − `timestamp`; `T` = equipment `disconnectionThresholdMin`, default 10) | Stored | Alert record | SignalR / SMS / email / n8n |
|---|---|---|---|
| single, `age ≤ T` | yes | yes | yes |
| single, `age > T` | yes | **no** | no |
| batch item, `age ≤ T` | yes | yes | yes |
| batch item, `age > T` | yes | yes, instantaneous and moisture rules only | **no** |

---

## Manager live views (Web)

Bearer + ownership. These are **polling** endpoints: telemetry is never pushed over SignalR.

`ElectricalReading`: `{ capturedAtUtc, voltage, current, powerFactor, frequency, activePowerKw, leakageCurrentAmps, detectedAnomalyType, detectedSeverity, relativeHumidityPercent, panelSurfaceMoistureDetected, temperatureCelsius }`
(`activePowerKw = V × I × PF / 1000`). `detectedAnomalyType` uses the **same UPPER_SNAKE_CASE codes as alerts** (`CURRENT_LEAKAGE`, `VOLTAGE_SWELL`, …; see
[enums.md](../enums.md#anomaly-types)); stored readings were migrated.

### `GET /api/v1/stores/{storeId}/areas/{areaId}/equipment/{equipmentId}/telemetry`
`state`: `UNKNOWN` (no data), `DEVICE_UNVERIFIED`, `STALE`, `NORMAL`, `ANOMALY`. `binding` and `lastMeasurement` can be `null`.

```json
{
  "equipmentId": "equipment-69f2ebdc433c4232bf5cca870f99514a",
  "state": "ANOMALY",
  "binding": {
    "id": "binding-078ba01faa434a299a04e527568bbd17",
    "equipmentId": "equipment-69f2ebdc433c4232bf5cca870f99514a",
    "deviceId": "dev-cbf0a08cafa84914b2bb1cbfc3f78e1c",
    "serialNumber": "ESP32-WOKWI-001",
    "linkedAtUtc": "2026-11-27T20:54:28.526227Z"
  },
  "lastMeasurement": {
    "readingId": "crit-2",
    "capturedAtUtc": "2026-11-27T20:54:28.209349Z",
    "receivedAtUtc": "2026-11-27T20:54:29.215245Z",
    "timestampBasis": "EXPLICIT_OFFSET",
    "voltage": 220.5,
    "current": 8,
    "powerFactor": 0.95,
    "frequency": 60,
    "source": "EdgeDevice",
    "activePowerKw": 1.6758001,
    "detectedAnomalyType": "CURRENT_LEAKAGE",
    "detectedSeverity": "Critical",
    "leakageCurrentAmps": 0.85,
    "relativeHumidityPercent": null,
    "panelSurfaceMoistureDetected": null
  }
}
```

### `GET /api/v1/stores/{storeId}/areas/{areaId}/equipment/{equipmentId}/measurements`
Query: `from`, `to` **required** (ISO with offset, ≤ 7 fraction digits, ≤ 31 days, range `[from, to)`), `page`, `pageSize` (1–100).
Ordered by capture time.

```json
{
  "items": [
    {
      "readingId": "batch-1",
      "capturedAtUtc": "2026-11-27T20:42:28.771155Z",
      "receivedAtUtc": "2026-11-27T20:54:28.784239Z",
      "timestampBasis": "EXPLICIT_OFFSET",
      "voltage": 220.5,
      "current": 8,
      "powerFactor": 0.95,
      "frequency": 60,
      "source": "EdgeBufferReplay",
      "detectedAnomalyType": "CURRENT_LEAKAGE",
      "detectedSeverity": "Critical"
    }
  ],
  "page": 1,
  "pageSize": 3,
  "totalItems": 7,
  "totalPages": 3
}
```

```json
{
  "type": "https://tools.ietf.org/html/rfc9110#section-15.5.1",
  "title": "Bad Request",
  "status": 400,
  "detail": "from and to require an ISO timestamp with explicit offset and at most 7 fractional digits.",
  "instance": "/api/v1/stores/store-ec1e31c3e4704ba6bee65434936a4236/areas/area-154473f775144d83a1d1b6982188a171/equipment/equipment-69f2ebdc433c4232bf5cca870f99514a/measurements",
  "traceId": "00-e150f5901d437d3ed20b14466ee54f7f-3e79f17e66ef1171-02",
  "errorCode": "VALIDATION_FAILED"
}
```

### `GET /api/v1/stores/{storeId}/areas/{areaId}/equipment/{equipmentId}/measurements/series`
Chart-ready history. Query: `from`, `to` **required** (same format, `[from, to)`, **up to 366 days**), `buckets` (1–500, default 120).
The backend splits the range into equal buckets of `bucketSeconds` and aggregates in one query, so a chart never needs to page raw
readings. Only buckets that contain readings are returned: **missing buckets are real gaps, never interpolate across them**.
`startUtc` is the inclusive start of each bucket (`from + index × bucketSeconds`). `temperatureCelsius` is `null` when the bucket has
no temperature readings; `anomalyType` is one anomaly seen in the bucket (`null` when `anomalyCount` is 0).

```json
{
  "fromUtc": "2026-11-26T00:00:00Z",
  "toUtc": "2026-11-27T00:00:00Z",
  "bucketSeconds": 720,
  "totalReadings": 8640,
  "buckets": [
    {
      "startUtc": "2026-11-26T00:00:00Z",
      "lastCapturedAtUtc": "2026-11-26T00:11:59Z",
      "count": 720,
      "anomalyCount": 0,
      "anomalyType": null,
      "voltage": { "avg": 220.4, "min": 218.9, "max": 222.1 },
      "current": { "avg": 8.2, "min": 7.9, "max": 8.6 },
      "powerFactor": { "avg": 0.95, "min": 0.93, "max": 0.97 },
      "frequency": { "avg": 60, "min": 59.9, "max": 60.1 },
      "temperatureCelsius": null
    }
  ]
}
```

`400 VALIDATION_FAILED` for an invalid range (including more than 366 days) or `buckets` out of range. Prefer this endpoint for charts
and keep `measurements` (≤ 31 days, paged) for the raw table, loaded only when the user opens it.

### `GET /api/v1/stores/{storeId}/areas/{areaId}/equipment/{equipmentId}/risk-level`
`riskLevel`: `SAFE`, `WARNING`, `CRITICAL_RISK`, `DISCONNECTED`, `UNKNOWN`.

`reasonDetails` carries the same reasons as `reasons`, **in the same order**, as stable codes with their interpolation values, so
clients can translate them. `reasons` stays as the English fallback (and for clients that do not translate). Numbers in `values` are
strings formatted with a dot, whatever the server culture. A client must tolerate a code it does not know by showing the matching
`reasons[i]` text.

| `code` | `values` |
|---|---|
| `NO_SENSOR`, `NO_TELEMETRY_YET`, `OVERCURRENT_LOW_POWER_FACTOR`, `PANEL_MOISTURE`, `WITHIN_LIMITS` | none |
| `TELEMETRY_SILENT` | `minutes` |
| `OPEN_CRITICAL_ALERTS`, `OPEN_NON_CRITICAL_ALERTS` | `count` |
| `CRITICAL_ANOMALY`, `ANOMALY_FLAGGED` | `anomalyType` |
| `LEAKAGE_AT_ALERT_LIMIT`, `LEAKAGE_ABOVE_NORMAL`, `CURRENT_ABOVE_MAX`, `POWER_FACTOR_LOW`, `HUMIDITY_HIGH`, `TEMPERATURE_AT_MAX`, `TEMPERATURE_ABOVE_WARNING` | `value`, `limit` |
| `VOLTAGE_OUT_OF_RANGE` | `value`, `nominal` |

```json
{
  "equipmentId": "equipment-69f2ebdc433c4232bf5cca870f99514a",
  "name": "Freidora 1",
  "areaId": "area-154473f775144d83a1d1b6982188a171",
  "areaName": "Cocina caliente",
  "riskLevel": "CRITICAL_RISK",
  "operationalState": "ANOMALY",
  "reasons": [
    "4 open critical alert(s).",
    "Last reading flagged CURRENT_LEAKAGE as critical.",
    "Leakage current 0.85 A reaches the alert limit of 0.6 A."
  ],
  "reasonDetails": [
    { "code": "OPEN_CRITICAL_ALERTS", "values": { "count": "4" } },
    { "code": "CRITICAL_ANOMALY", "values": { "anomalyType": "CURRENT_LEAKAGE" } },
    { "code": "LEAKAGE_AT_ALERT_LIMIT", "values": { "value": "0.85", "limit": "0.6" } }
  ],
  "openCriticalAlerts": 4,
  "openNonCriticalAlerts": 0,
  "lastReading": {
    "capturedAtUtc": "2026-11-27T20:54:28.209349Z",
    "voltage": 220.5,
    "current": 8,
    "powerFactor": 0.95,
    "frequency": 60,
    "activePowerKw": 1.6758,
    "leakageCurrentAmps": 0.85,
    "detectedAnomalyType": "CURRENT_LEAKAGE",
    "detectedSeverity": "Critical",
    "relativeHumidityPercent": null,
    "panelSurfaceMoistureDetected": null
  },
  "evaluatedAtUtc": "2026-11-27T20:54:30.3988808Z"
}
```

### `GET /api/v1/stores/{storeId}/grid-status`
`status`: `NORMAL`, `WARNING`, `CRITICAL`, `NO_DATA`. Aggregates use only fresh sensors; equipment is sorted worst first.
Each equipment row has `temperatureCelsius`: the temperature of its latest reading, or `null` when the sensor has no
temperature probe or is `DISCONNECTED` (stale data is never shown as current). Temperature also feeds `riskLevel`: at or above
the max limit → `CRITICAL_RISK`, at or above the warning limit → `WARNING`.

```json
{
  "storeId": "store-ec1e31c3e4704ba6bee65434936a4236",
  "generatedAtUtc": "2026-11-27T20:54:30.4240527Z",
  "status": "CRITICAL",
  "totalEquipment": 2,
  "reportingEquipment": 1,
  "totalActivePowerKw": 1.6758,
  "totalCurrentAmps": 8,
  "averageVoltage": 220.5,
  "minVoltage": 220.5,
  "maxVoltage": 220.5,
  "averagePowerFactor": 0.95,
  "averageFrequency": 60,
  "maxLeakageCurrentAmps": 0.8500000238418579,
  "riskLevelCounts": {
    "SAFE": 0,
    "WARNING": 0,
    "CRITICAL_RISK": 1,
    "DISCONNECTED": 0,
    "UNKNOWN": 1
  },
  "equipment": [
    {
      "equipmentId": "equipment-69f2ebdc433c4232bf5cca870f99514a",
      "name": "Freidora 1",
      "areaId": "area-154473f775144d83a1d1b6982188a171",
      "areaName": "Cocina caliente",
      "riskLevel": "CRITICAL_RISK",
      "operationalState": "ANOMALY",
      "lastReading": {
        "capturedAtUtc": "2026-11-27T20:54:28.209349Z",
        "voltage": 220.5,
        "current": 8,
        "powerFactor": 0.95,
        "frequency": 60,
        "activePowerKw": 1.6758,
        "leakageCurrentAmps": 0.85,
        "detectedAnomalyType": "CURRENT_LEAKAGE",
        "detectedSeverity": "Critical",
        "relativeHumidityPercent": null,
        "panelSurfaceMoistureDetected": null
      }
    }
  ]
}
```

### `GET /api/v1/stores/{storeId}/sensors/connectivity`
`status`: `CONNECTED` or `DISCONNECTED` (heartbeat-based, 30 s window).

```json
{
  "storeId": "store-ec1e31c3e4704ba6bee65434936a4236",
  "generatedAtUtc": "2026-11-27T20:54:30.4733563Z",
  "totalSensors": 1,
  "connected": 1,
  "disconnected": 0,
  "lastEdgeSyncAtUtc": "2026-11-27T20:54:28.784239Z",
  "sensors": [
    {
      "sensorId": "dev-cbf0a08cafa84914b2bb1cbfc3f78e1c",
      "serialNumber": "ESP32-WOKWI-001",
      "equipmentId": "equipment-69f2ebdc433c4232bf5cca870f99514a",
      "equipmentName": "Freidora 1",
      "areaId": "area-154473f775144d83a1d1b6982188a171",
      "areaName": "Cocina caliente",
      "status": "CONNECTED",
      "lastTelemetryReceivedAtUtc": "2026-11-27T20:54:28.436582Z",
      "lastReadingCapturedAtUtc": "2026-11-27T20:54:28.209349Z",
      "secondsSinceLastTelemetry": 2,
      "disconnectionThresholdMin": 10,
      "linkedAtUtc": "2026-11-27T20:54:28.526227Z"
    }
  ]
}
```

### `GET /api/v1/stores/{storeId}/dashboard-summary`
A single call for the dashboard. `state`: `UNMONITORED`, `UNKNOWN`, `STALE`, `NORMAL`, `ANOMALY`;
`offlineEquipment` = `UNKNOWN` + `STALE`.

```json
{
  "storeId": "store-ec1e31c3e4704ba6bee65434936a4236",
  "generatedAtUtc": "2026-11-27T20:54:30.4962682Z",
  "totalEquipment": 2,
  "monitoredEquipment": 1,
  "offlineEquipment": 0,
  "unmonitoredEquipment": 1,
  "activeCriticalAlerts": 4,
  "activeNonCriticalAlerts": 0,
  "equipment": [
    {
      "equipmentId": "equipment-69f2ebdc433c4232bf5cca870f99514a",
      "name": "Freidora 1",
      "areaId": "area-154473f775144d83a1d1b6982188a171",
      "areaName": "Cocina caliente",
      "state": "ANOMALY",
      "lastMeasurementAtUtc": "2026-11-27T20:54:28.209349Z",
      "openCriticalAlerts": 4,
      "openNonCriticalAlerts": 0
    },
    {
      "equipmentId": "equipment-f462251a35b041a892168cd15a217532",
      "name": "Refrigeradora",
      "areaId": "area-154473f775144d83a1d1b6982188a171",
      "areaName": "Cocina caliente",
      "state": "UNMONITORED",
      "lastMeasurementAtUtc": null,
      "openCriticalAlerts": 0,
      "openNonCriticalAlerts": 0
    }
  ]
}
```

Errors for all manager views: `400`, `404`.
