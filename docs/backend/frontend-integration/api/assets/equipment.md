# Assets: equipment, thresholds, floor plan, cleaning safety

Client: **Web** (Bearer + store ownership). **Workers cannot call any of these** (403, verified live). There is no QR,
barcode or asset-lookup endpoint.

```json
{
  "type": "https://tools.ietf.org/html/rfc9110#section-15.5.4",
  "title": "Forbidden",
  "status": 403,
  "detail": "Worker accounts can only use the mobile worker endpoints.",
  "instance": "/api/v1/stores/store-ec1e31c3e4704ba6bee65434936a4236/areas/area-154473f775144d83a1d1b6982188a171/equipment/equipment-69f2ebdc433c4232bf5cca870f99514a/safety-status",
  "traceId": "00-c62fdf6db4b9bdbfc7af68fabdc41274-e351d0a6756fe6a8-02",
  "errorCode": "FORBIDDEN"
}
```

`EP` = `/api/v1/stores/{storeId}/areas/{areaId}/equipment/{equipmentId}`

Rename (`PATCH EP` `{ "name" }`), delete (`DELETE EP`, soft; refused with `ACTIVE_CRITICAL_ALERTS` or `SENSOR_BOUND`) and unbind the
sensor (`DELETE EP/device-binding`): see [stores-devices.md](../store-management/stores-devices.md#rename-and-delete).

## Equipment

### `POST /api/v1/stores/{storeId}/areas/{areaId}/equipment`
`name` (required, ≤ 120). Unknown members are rejected. `201`:

```json
{
  "id": "equipment-69f2ebdc433c4232bf5cca870f99514a",
  "areaId": "area-154473f775144d83a1d1b6982188a171",
  "name": "Freidora 1"
}
```

Errors: `400`, `404`, `409 PLAN_LIMIT_REACHED` (per store: BASIC 10, PREMIUM 60).

### `GET /api/v1/stores/{storeId}/areas/{areaId}/equipment`
`page`, `pageSize` (1–100).

```json
{
  "items": [
    {
      "id": "equipment-69f2ebdc433c4232bf5cca870f99514a",
      "areaId": "area-154473f775144d83a1d1b6982188a171",
      "name": "Freidora 1"
    },
    {
      "id": "equipment-f462251a35b041a892168cd15a217532",
      "areaId": "area-154473f775144d83a1d1b6982188a171",
      "name": "Refrigeradora"
    }
  ],
  "page": 1,
  "pageSize": 20,
  "totalItems": 1,
  "totalPages": 1
}
```

### `GET /api/v1/stores/{storeId}/areas/{areaId}/equipment/{equipmentId}`
`200 { id, areaId, name }`.

## Thresholds (US18)

### `GET /api/v1/stores/{storeId}/areas/{areaId}/equipment/{equipmentId}/thresholds`
`200` (these are the defaults of new equipment):

```json
{
  "nominalVoltage": 220,
  "maxConsumptionWatts": 5000,
  "maxCurrentAmps": 20,
  "minPowerFactor": 0.85,
  "nominalFrequency": 60,
  "disconnectionThresholdMin": 10,
  "normalLimitAmps": 0.2,
  "alertLimitAmps": 0.6,
  "warningTemperatureCelsius": 60,
  "maxTemperatureCelsius": 80,
  "isDefault": true,
  "customizedAtUtc": null
}
```

- `isDefault: true` while no manager has saved thresholds for the equipment (system defaults apply). Show a "default values,
  review them" badge. It turns `false` on the first `PUT`, even if the saved values equal the defaults; `customizedAtUtc` says when.
- Equipment whose limits already differed from the defaults before this flag existed was marked as customized by the migration.
- Alerts raised while the equipment used defaults carry `usesDefaultThresholds: true`.

### `PUT /api/v1/stores/{storeId}/areas/{areaId}/equipment/{equipmentId}/thresholds`
Full replacement. Unknown members are rejected.

| Field | Range | Used for |
|---|---|---|
| `nominalVoltage` | 1–1000 V | sag < 85 % (3 consecutive), spike > 120 % |
| `maxConsumptionWatts` | 1–10 000 000 | sustained average over the window |
| `maxCurrentAmps` | 0.01–10 000 | overcurrent and short-circuit risk |
| `minPowerFactor` | 0–1 | degradation (5 consecutive) |
| `nominalFrequency` | 1–1000 Hz | ±1 Hz (3 consecutive) |
| `disconnectionThresholdMin` | 1–1440 | staleness **and the live-alert window** |
| `normalLimitAmps` | 0.0001–10 000 | leakage above it → HIGH |
| `alertLimitAmps` | 0.0001–10 000, **> `normalLimitAmps`** | leakage at or above it → CRITICAL |
| `warningTemperatureCelsius` | optional, −40–300 °C; kept when omitted | temperature at or above it → `HIGH_TEMPERATURE` NON_CRITICAL |
| `maxTemperatureCelsius` | optional, −40–300 °C, **> warning**; kept when omitted | temperature at or above it → `HIGH_TEMPERATURE` CRITICAL |

`200` (same shape). Errors: `400`, `404`.

```json
{
  "type": "https://tools.ietf.org/html/rfc9110#section-15.5.1",
  "title": "Bad Request",
  "status": 400,
  "detail": "Alert limit must be greater than normal limit.",
  "instance": "/api/v1/stores/store-ec1e31c3e4704ba6bee65434936a4236/areas/area-154473f775144d83a1d1b6982188a171/equipment/equipment-69f2ebdc433c4232bf5cca870f99514a/thresholds",
  "traceId": "00-fb627a2485a673af9caff8f0c00124b2-b04a101db951ee0b-02",
  "errorCode": "VALIDATION_FAILED"
}
```

```json
{
  "type": "https://tools.ietf.org/html/rfc9110#section-15.5.1",
  "title": "One or more validation errors occurred.",
  "status": 400,
  "detail": "The request is invalid.",
  "instance": "/api/v1/stores/store-ec1e31c3e4704ba6bee65434936a4236/areas/area-154473f775144d83a1d1b6982188a171/equipment/equipment-69f2ebdc433c4232bf5cca870f99514a/thresholds",
  "errors": {
    "DisconnectionThresholdMin": [
      "OUT_OF_RANGE"
    ]
  },
  "traceId": "00-d013dd037bea4e801138f001c21b57eb-297046c3abd3f3ed-02",
  "errorMessages": {
    "DisconnectionThresholdMin": [
      "The field DisconnectionThresholdMin must be between 1 and 1440."
    ]
  },
  "errorCode": "VALIDATION_FAILED"
}
```

## Kitchen floor plan (US39)

### `GET /api/v1/stores/{storeId}/layout`
`200` with every equipment, placed or not, and its live `riskLevel`:

```json
{
  "storeId": "store-ec1e31c3e4704ba6bee65434936a4236",
  "canvasWidth": 1000,
  "canvasHeight": 600,
  "placedCount": 0,
  "unplacedCount": 2,
  "equipment": [
    {
      "equipmentId": "equipment-69f2ebdc433c4232bf5cca870f99514a",
      "name": "Freidora 1",
      "areaId": "area-154473f775144d83a1d1b6982188a171",
      "areaName": "Cocina caliente",
      "isPlaced": false,
      "coordinateX": null,
      "coordinateY": null,
      "width": null,
      "height": null,
      "zIndex": null,
      "riskLevel": "CRITICAL_RISK"
    },
    {
      "equipmentId": "equipment-f462251a35b041a892168cd15a217532",
      "name": "Refrigeradora",
      "areaId": "area-154473f775144d83a1d1b6982188a171",
      "areaName": "Cocina caliente",
      "isPlaced": false,
      "coordinateX": null,
      "coordinateY": null,
      "width": null,
      "height": null,
      "zIndex": null,
      "riskLevel": "UNKNOWN"
    }
  ]
}
```

### `PUT /api/v1/stores/{storeId}/layout`
| Field | Rule |
|---|---|
| `canvasWidth`, `canvasHeight` | optional, 1–100 000 (default canvas 1000×600) |
| **`items`** | placements, ≤ 500: `equipmentId`, `coordinateX`, `coordinateY` (≥ 0, inside the canvas), `width`, `height` (> 0), `zIndex` 0–100 (default 0) |
| `removeEquipmentIds` | ≤ 500 |

The request field is `items`; the response field is `equipment`. This is a partial update: unlisted equipment keeps its position.
Footprints on the **same `zIndex`** must not overlap (touching edges is fine).

```json
{
  "canvasWidth": 800,
  "canvasHeight": 500,
  "items": [
    {
      "equipmentId": "equipment-69f2ebdc433c4232bf5cca870f99514a",
      "coordinateX": 10,
      "coordinateY": 10,
      "width": 100,
      "height": 80
    }
  ]
}
```

```json
{
  "type": "https://tools.ietf.org/html/rfc9110#section-15.5.1",
  "title": "Bad Request",
  "status": 400,
  "detail": "Invalid layout: Freidora 1 (equipment-69f2ebdc433c4232bf5cca870f99514a) overlaps Refrigeradora (equipment-f462251a35b041a892168cd15a217532) on layer 0.",
  "instance": "/api/v1/stores/store-ec1e31c3e4704ba6bee65434936a4236/layout",
  "traceId": "00-ee3600d2f3d722e0a4a8182a33bd11c1-5e8d333f1524c9c0-02",
  "errorCode": "VALIDATION_FAILED"
}
```

## Safe-to-clean status and shutdown protocol (US11, US12)

### `GET /api/v1/stores/{storeId}/areas/{areaId}/equipment/{equipmentId}/safety-status`
`status`: `SAFE_TO_CLEAN`, `ENERGIZED`, `HAZARD`, `UNVERIFIED`. **Only `SAFE_TO_CLEAN` (`isSafeToClean: true`) may be shown as safe.**

```json
{
  "equipmentId": "equipment-69f2ebdc433c4232bf5cca870f99514a",
  "name": "Freidora 1",
  "status": "ENERGIZED",
  "isDeEnergized": false,
  "isSafeToClean": false,
  "reasons": [
    "The equipment draws 8 A (de-energized means at most 0.05 A). Follow the shutdown protocol."
  ],
  "activeCriticalAlerts": 3,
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
  "rule": {
    "maxDeEnergizedCurrentAmps": 0.05,
    "maxReadingAgeMinutes": 2,
    "requireNoActiveCriticalAlerts": true
  },
  "evaluatedAtUtc": "2026-11-27T20:54:31.1616397Z"
}
```

### `GET /api/v1/stores/{storeId}/areas/{areaId}/equipment/{equipmentId}/shutdown-protocol`
`isDefault: true` means the generic protocol applies.

```json
{
  "equipmentId": "equipment-69f2ebdc433c4232bf5cca870f99514a",
  "name": "Freidora 1",
  "isDefault": true,
  "shutdownSteps": [
    "Stop the cooking or refrigeration cycle from the equipment's own controls and wait for moving parts to stop.",
    "Switch the equipment's dedicated breaker on the distribution board to OFF.",
    "Place a lockout padlock and a 'Do not energize' tag on the breaker.",
    "Unplug the equipment if it has a plug connection.",
    "Confirm on the Electrolink panel that the equipment draws no current before touching it."
  ],
  "emergencyIsolationSteps": [
    "Do not touch the equipment or anyone in contact with it.",
    "Switch off the equipment's breaker; if it cannot be identified, switch off the main breaker of the kitchen board.",
    "If there is fire, use a CO2 or class C extinguisher. Never use water on electrical equipment.",
    "Keep people away and call emergency services if anyone was injured.",
    "Report the incident in Electrolink and keep the circuit locked out until a technician inspects it."
  ],
  "isSafeToCleanRule": {
    "maxDeEnergizedCurrentAmps": 0.05,
    "maxReadingAgeMinutes": 2,
    "requireNoActiveCriticalAlerts": true
  },
  "updatedAtUtc": null
}
```

### `PUT /api/v1/stores/{storeId}/areas/{areaId}/equipment/{equipmentId}/shutdown-protocol`
`shutdownSteps` and `emergencyIsolationSteps`: 1–30 strings each, 1–300 characters.
`isSafeToCleanRule` (required): `maxDeEnergizedCurrentAmps` 0–1, `maxReadingAgeMinutes` 1–30,
`requireNoActiveCriticalAlerts` (default `true`).
⚠️ The request and response use `isSafeToCleanRule`; the safety-status response calls the same object `rule`.

```json
{
  "shutdownSteps": [
    "Apagar"
  ],
  "emergencyIsolationSteps": [
    "Bajar llave"
  ],
  "isSafeToCleanRule": {
    "maxDeEnergizedCurrentAmps": 0.05,
    "maxReadingAgeMinutes": 2,
    "requireNoActiveCriticalAlerts": true
  }
}
```

```json
{
  "equipmentId": "equipment-69f2ebdc433c4232bf5cca870f99514a",
  "name": "Freidora 1",
  "isDefault": false,
  "shutdownSteps": [
    "Apagar"
  ],
  "emergencyIsolationSteps": [
    "Bajar llave"
  ],
  "isSafeToCleanRule": {
    "maxDeEnergizedCurrentAmps": 0.05,
    "maxReadingAgeMinutes": 2,
    "requireNoActiveCriticalAlerts": true
  },
  "updatedAtUtc": "2026-11-27T20:54:31.2179114Z"
}
```
