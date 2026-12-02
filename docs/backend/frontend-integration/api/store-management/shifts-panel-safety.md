# Store management: shifts, handovers, panel pause, emergency guide

Bearer + store ownership. Client: **Web** (including a kitchen panel signed in with the manager's account), except the worker
handover, which is **Mobile**.

## Shift roster

The roster is **independent of worker accounts**. `workerCode` is free text. To have incident attribution and handovers match,
use the worker's DNI as `workerCode`.

`StaffShift`: `{ id, storeId, workerCode, workerName, role, startsAtUtc, endsAtUtc, createdAtUtc }`

### `POST /api/v1/stores/{storeId}/shifts/assignments`
| Field | Rule |
|---|---|
| `workerCode` | required, ≤ 60 |
| `workerName` | required, ≤ 120 |
| `role` | `OPERATIONAL_STAFF`, `TECHNICIAN`, `STORE_MANAGER` (a roster label, **not** a login role) |
| `startsAt`, `endsAt` | ISO with offset; end after start; ≤ 16 h |

`201`

```json
{
  "id": "shift-b3981606a61d4c79bc75be2460a4bf87",
  "storeId": "store-ec1e31c3e4704ba6bee65434936a4236",
  "workerCode": "45678912",
  "workerName": "Jose Perez",
  "role": "OPERATIONAL_STAFF",
  "startsAtUtc": "2026-11-27T19:54:31.252907Z",
  "endsAtUtc": "2026-11-28T03:54:31.252907Z",
  "createdAtUtc": "2026-11-27T20:54:31.2655897Z"
}
```

Errors: `400` (including an overlapping shift for the same `workerCode`), `404`.

```json
{
  "type": "https://tools.ietf.org/html/rfc9110#section-15.5.1",
  "title": "Bad Request",
  "status": 400,
  "detail": "The worker already has a shift overlapping this time window.",
  "instance": "/api/v1/stores/store-ec1e31c3e4704ba6bee65434936a4236/shifts/assignments",
  "traceId": "00-b27e9a37830c6a99aaf2a33e1bcc9966-fbce741d52eef422-02",
  "errorCode": "VALIDATION_FAILED"
}
```

### `GET /api/v1/stores/{storeId}/shifts/assignments`
Query: `from`, `to` (explicit offset, ≤ 31 days; default −12 h … +24 h), `page`, `pageSize`. `200 PagedResult<StaffShift>`:

```json
{
  "items": [
    {
      "id": "shift-b3981606a61d4c79bc75be2460a4bf87",
      "storeId": "store-ec1e31c3e4704ba6bee65434936a4236",
      "workerCode": "45678912",
      "workerName": "Jose Perez",
      "role": "OPERATIONAL_STAFF",
      "startsAtUtc": "2026-11-27T19:54:31.252907Z",
      "endsAtUtc": "2026-11-28T03:54:31.252907Z",
      "createdAtUtc": "2026-11-27T20:54:31.265589Z"
    }
  ],
  "page": 1,
  "pageSize": 20,
  "totalItems": 1,
  "totalPages": 1
}
```

### `DELETE /api/v1/stores/{storeId}/shifts/assignments/{shiftId}`
`204`; `404`.

### `GET /api/v1/stores/{storeId}/shifts/on-duty`
`200`. `accountable` prefers `OPERATIONAL_STAFF`, then `STORE_MANAGER`, then `TECHNICIAN`; it is `null` when nobody is rostered.

```json
{
  "storeId": "store-ec1e31c3e4704ba6bee65434936a4236",
  "atUtc": "2026-11-27T20:54:31.3127489Z",
  "accountable": {
    "id": "shift-b3981606a61d4c79bc75be2460a4bf87",
    "storeId": "store-ec1e31c3e4704ba6bee65434936a4236",
    "workerCode": "45678912",
    "workerName": "Jose Perez",
    "role": "OPERATIONAL_STAFF",
    "startsAtUtc": "2026-11-27T19:54:31.252907Z",
    "endsAtUtc": "2026-11-28T03:54:31.252907Z",
    "createdAtUtc": "2026-11-27T20:54:31.265589Z"
  },
  "onDuty": [
    {
      "id": "shift-b3981606a61d4c79bc75be2460a4bf87",
      "storeId": "store-ec1e31c3e4704ba6bee65434936a4236",
      "workerCode": "45678912",
      "workerName": "Jose Perez",
      "role": "OPERATIONAL_STAFF",
      "startsAtUtc": "2026-11-27T19:54:31.252907Z",
      "endsAtUtc": "2026-11-28T03:54:31.252907Z",
      "createdAtUtc": "2026-11-27T20:54:31.265589Z"
    }
  ]
}
```

## Shift handover

### `POST /api/v1/stores/{storeId}/shifts/handover`
`workerId` (required, ≤ 60), `workerName` (optional, ≤ 120; taken from the roster when omitted), `shiftDate` (`yyyy-MM-dd`,
default today in UTC), `notes` (≤ 2000).

`201`. A snapshot of every equipment is stored. The manager is notified through the `ShiftHandover` SignalR event and any
enabled EMAIL route with role `STORE_MANAGER`.

```json
{
  "id": "handover-47a359310723415397c223a2d91ea55e",
  "storeId": "store-ec1e31c3e4704ba6bee65434936a4236",
  "workerId": "45678912",
  "workerName": "Jose Perez",
  "shiftDate": "2026-11-27",
  "recordedAtUtc": "2026-11-27T20:54:31.3282643Z",
  "gridStatus": "CRITICAL",
  "activeCriticalAlerts": 3,
  "activeNonCriticalAlerts": 1,
  "notes": "Todo ok",
  "managerNotified": true,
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
    },
    {
      "equipmentId": "equipment-f462251a35b041a892168cd15a217532",
      "name": "Refrigeradora",
      "areaId": "area-154473f775144d83a1d1b6982188a171",
      "areaName": "Cocina caliente",
      "riskLevel": "UNKNOWN",
      "operationalState": "UNMONITORED",
      "lastReading": null
    }
  ]
}
```

### `GET /api/v1/stores/{storeId}/shifts/handover`
`page`, `pageSize` (clamped). `200 PagedResult<ShiftHandover>`, newest first.

### `POST /api/v1/workers/me/shift-handovers`
| Auth | Worker only | Client | **Mobile** |
|---|---|---|---|

Body `{ "notes"?: string ≤ 2000, "shiftDate"?: "yyyy-MM-dd" }`. The worker and store come from the token.
`201 ShiftHandover` (same shape as above).

**Idempotent with `Idempotency-Key`** (a UUID per handover, at most 128 characters): a retry with the same key returns **200** with
the handover recorded the first time and `Idempotent-Replayed: true`, also after a server restart (the key is stored with the
handover, per worker). Nothing is recorded, notified or sent to n8n a second time. Without the header each request records a handover.

Errors: `400`, `404 STORE_NOT_FOUND`, `422 IDEMPOTENCY_KEY_REUSED` (same key, different notes or shift date).

### `GET /api/v1/workers/me/shift-handovers`
| Auth | Worker only | Client | **Mobile** |
|---|---|---|---|

History of the handovers of the worker's store (all workers), newest first, so the app can show what the previous shift left.
`page`, `pageSize` (clamped). `200 PagedResult<ShiftHandover>` (same item shape as the POST response). `404 STORE_NOT_FOUND`.

```json
{
  "items": [
    {
      "id": "handover-6a1e…",
      "storeId": "store-ec1e31c3e4704ba6bee65434936a4236",
      "workerId": "12345678",
      "workerName": "Jose Perez",
      "shiftDate": "2026-11-30",
      "recordedAtUtc": "2026-11-30T22:01:10.5Z",
      "gridStatus": "NORMAL",
      "activeCriticalAlerts": 0,
      "activeNonCriticalAlerts": 1,
      "notes": "Freidora 2 hace ruido",
      "managerNotified": true,
      "equipment": []
    }
  ],
  "page": 1,
  "pageSize": 20,
  "totalItems": 14,
  "totalPages": 1
}
```


## Touchscreen sanitation pause (US42)

`PanelPause`: `{ storeId, status, isInputLocked, remainingSeconds, pauseId, panelId, startedAtUtc, endsAtUtc, endedAtUtc, endReason, overridingAlertId }`,
with `status` = `INACTIVE|ACTIVE|EXPIRED|ENDED|OVERRIDDEN` and `endReason` = `MANUAL|CRITICAL_ALERT_OVERRIDE|null`.
The pause is **per store**, not per panel; starting a new one ends the previous one.

### `POST /api/v1/stores/{storeId}/panel/pause`
Optional body: `durationSeconds` (15–300, default 60), `panelId` (≤ 100). `200` (**not** 201):

```json
{
  "storeId": "store-326e6d26b3bb4e7ca2c34146c96c24a3",
  "status": "ACTIVE",
  "isInputLocked": true,
  "remainingSeconds": 60,
  "pauseId": "pause-a826872c87984cfeb2a6f8a5f10cbe8f",
  "panelId": null,
  "startedAtUtc": "2026-11-27T20:55:09.489609Z",
  "endsAtUtc": "2026-11-27T20:56:09.489609Z",
  "endedAtUtc": null,
  "endReason": null,
  "overridingAlertId": null
}
```

`409 ACTIVE_CRITICAL_ALERTS` while the store has an active critical alert (`OPEN`, `ACKNOWLEDGED` or `ASSIGNED`; only
resolving it lifts the block):

```json
{
  "type": "https://tools.ietf.org/html/rfc9110#section-15.5.10",
  "title": "Conflict",
  "status": 409,
  "detail": "The panel cannot be paused while the store has active critical alerts.",
  "instance": "/api/v1/stores/store-ec1e31c3e4704ba6bee65434936a4236/panel/pause",
  "traceId": "00-5d31a0bf7e7db5469605e8fb4587d824-c16e617c947c327a-02",
  "errorCode": "ACTIVE_CRITICAL_ALERTS"
}
```

### `GET /api/v1/stores/{storeId}/panel/pause`
`200 PanelPause`. After a critical alert (verified live):

```json
{
  "storeId": "store-326e6d26b3bb4e7ca2c34146c96c24a3",
  "status": "OVERRIDDEN",
  "isInputLocked": false,
  "remainingSeconds": 0,
  "pauseId": "pause-a826872c87984cfeb2a6f8a5f10cbe8f",
  "panelId": null,
  "startedAtUtc": "2026-11-27T20:55:09.489609Z",
  "endsAtUtc": "2026-11-27T20:56:09.489609Z",
  "endedAtUtc": "2026-11-27T20:55:09.54049Z",
  "endReason": "CRITICAL_ALERT_OVERRIDE",
  "overridingAlertId": "alert-b6ca341f3692c85bbadfaec9436cd6accdb37efb2fdace962dd4eab803e676e9"
}
```

### `DELETE /api/v1/stores/{storeId}/panel/pause`
`200 PanelPause` (a deliberate exception to 204).

SignalR `PanelPauseChanged` is sent on start, manual end and critical override. **Nothing is sent on expiry**, so count down locally.

## Electrical incident guide (US14)

### `GET /api/v1/stores/{storeId}/safety-guides/electrical-incident`
`200` with `Cache-Control: private, max-age=86400`. The text is fixed (`version` `"2026.1"`) and in English. Cache it for offline use.
Workers read the same guide at [`GET /api/v1/workers/me/safety-guides/electrical-incident`](#worker-mobile-safety-endpoints).
If it cannot be fetched (US14 S3) and there is no cached copy, the app should tell the worker to avoid direct intervention
and alert the Manager.

```json
{
  "storeId": "store-ec1e31c3e4704ba6bee65434936a4236",
  "storeName": "Local Miraflores",
  "storeAddress": "Av. Larco 345",
  "version": "2026.1",
  "sections": [
    {
      "title": "1. Make the area safe",
      "steps": [
        "Do not touch the injured person while they may still be in contact with the current.",
        "Switch off the equipment's breaker or the kitchen's main breaker on the distribution board."
      ]
    },
    {
      "title": "2. Call for help",
      "steps": [
        "Call the local emergency number and say it is an electrical injury.",
        "Notify the store manager and report the incident in Electrolink."
      ]
    }
  ]
}
```


## Worker mobile safety endpoints

`[WorkerAccess]` routes for the Flutter app (US08, US11, US12, US14, US42). The store always comes from the worker token's
`storeId`; an `areaId`, `equipmentId` or `alertId` of another store answers `404 RESOURCE_NOT_FOUND` (indistinguishable from a
missing one). Manager tokens get `403`. Other errors: `404 STORE_NOT_FOUND` when the worker's store no longer exists,
`400 VALIDATION_FAILED` for malformed ids or bodies.

### `GET /api/v1/workers/me/equipment/{equipmentId}/risk-level` (US08)

```json
{
  "equipmentId": "equipment-…",
  "name": "Fryer",
  "areaId": "area-…",
  "areaName": "Kitchen",
  "riskLevel": "CRITICAL_RISK",
  "operationalState": "ANOMALY",
  "isSupervised": true,
  "doNotOperate": true,
  "recommendation": "Do not operate this equipment. Keep away and notify the Manager.",
  "reasons": ["Leakage current 0.75 A reaches the alert limit of 0.03 A."],
  "openCriticalAlerts": 1,
  "openNonCriticalAlerts": 0,
  "lastReading": { "capturedAtUtc": "…", "voltage": 220, "current": 5 },
  "evaluatedAtUtc": "2026-11-30T20:00:00Z"
}
```

| Field | Values |
|---|---|
| `riskLevel` | `SAFE`, `WARNING`, `CRITICAL_RISK`, `DISCONNECTED`, `UNKNOWN` (same as the manager's `risk-level`) |
| `operationalState` | `NORMAL`, `ANOMALY` or `UNKNOWN`. **Worker vocabulary**: the manager's `UNMONITORED`, `STALE` and `UNKNOWN` all become `UNKNOWN` |
| `isSupervised` | `false` when there is no sensor or no fresh telemetry (US08 S2: show "unsupervised, notify the Manager") |
| `doNotOperate` | `true` only for `CRITICAL_RISK` (US08 S1: show the do-not-operate warning) |

`GET /api/v1/workers/me/equipment` items carry the same `riskLevel`, `operationalState`, `isSupervised`, `doNotOperate` and
`recommendation` (no reasons or reading), so the list can be coloured without one call per equipment.

### `GET /api/v1/workers/me/areas/{areaId}/safety-status` (US11)

Aggregates the safe-to-clean check of every equipment of the area (each with its own protocol rule).

```json
{
  "storeId": "store-…",
  "areaId": "area-…",
  "areaName": "Kitchen",
  "status": "UNSAFE",
  "isSafeToClean": false,
  "reasons": ["Fryer: The equipment draws 5 A (de-energized means at most 0.05 A). Follow the shutdown protocol."],
  "recommendation": "Do not clean this area. Notify the Manager.",
  "equipment": [
    { "equipmentId": "equipment-…", "name": "Fryer", "status": "ENERGIZED", "isSafeToClean": false, "reasons": ["…"] }
  ],
  "evaluatedAtUtc": "2026-11-30T20:00:00Z"
}
```

| `status` | When | `recommendation` |
|---|---|---|
| `SAFE` | every equipment is `SAFE_TO_CLEAN` | "The area may be cleaned." |
| `UNSAFE` | any equipment is `ENERGIZED` or `HAZARD` (leakage, panel moisture, active critical alert) | "Do not clean this area. Notify the Manager." |
| `UNVERIFIED` | otherwise, any equipment has no sensor or no telemetry within its rule's age (2 min by default), **or the area has no equipment** | "…refrain from cleaning and notify the Manager." |

Reasons are prefixed with the equipment name. The per-equipment `status` uses the manager vocabulary
(`SAFE_TO_CLEAN|ENERGIZED|HAZARD|UNVERIFIED`).

### `GET /api/v1/workers/me/areas/{areaId}/environment` (US15)

Ambient humidity and panel surface moisture of one area, from the latest **fresh** reading of each sensor of the area (a reading
older than the equipment's `disconnectionThresholdMin` does not count). `404` for an area of another store.

| `status` | When | App |
|---|---|---|
| `HAZARD` | water on a panel surface, or humidity ≥ `severeHumidityPercent` (90 %) | wet-surface warning, `avoidElectricalContact: true` |
| `WARNING` | humidity ≥ `warningHumidityPercent` (80 %) | caution banner |
| `NORMAL` | every reporting sensor within limits | — |
| `UNMONITORED` | no sensor of the area reports humidity/moisture (no sensor, silent sensor, or a sensor without hygrometer) | "Environment not supervised, proceed with caution" (US15 scenario 2) |

```json
{
  "storeId": "store-ec1e31c3e4704ba6bee65434936a4236",
  "areaId": "area-0c2f…",
  "areaName": "Cocina",
  "status": "HAZARD",
  "isMonitored": true,
  "avoidElectricalContact": true,
  "maxRelativeHumidityPercent": 60,
  "surfaceMoistureDetected": true,
  "recommendation": "Wet surface warning: do not touch panels, plugs or switches in this area and notify the Manager.",
  "warningHumidityPercent": 80,
  "severeHumidityPercent": 90,
  "sensors": [
    {
      "equipmentId": "equipment-69f2…",
      "name": "Freidora 1",
      "status": "HAZARD",
      "relativeHumidityPercent": 60,
      "panelSurfaceMoistureDetected": true,
      "capturedAtUtc": "2026-11-30T21:10:02Z",
      "reason": "Water detected on the panel surface."
    }
  ],
  "evaluatedAtUtc": "2026-11-30T21:10:05Z"
}
```

The same readings also raise `MOISTURE_HAZARD` alerts (pushed as `ReceiveAlert`); this endpoint is the state to show on the area
screen. Scenario 3 (local panel offline) is device-side: buffered readings are replayed with `POST /devices/me/readings/batch`.

### `GET /api/v1/workers/me/equipment/{equipmentId}/shutdown-protocol` (US12)

```json
{
  "equipmentId": "equipment-…",
  "name": "Fryer",
  "areaId": "area-…",
  "isDefault": true,
  "notifyManager": true,
  "instruction": "This equipment has no shutdown protocol of its own. Do not manipulate the unit: notify the Manager and wait for a technician.",
  "shutdownSteps": [
    "Do not touch, unplug or open the equipment.",
    "Keep people and water away from the unit.",
    "Notify the Manager right away (report the anomaly in the app if something is wrong).",
    "Wait for a technician; only switch off the breaker in an emergency, following the emergency isolation steps."
  ],
  "emergencyIsolationSteps": ["Do not touch the equipment or anyone in contact with it.", "…"],
  "updatedAtUtc": null
}
```

- `isDefault: true` (US12 S2): no protocol was configured. `shutdownSteps` are the **do-not-manipulate** instructions above
  (not the generic shutdown text the manager sees) and `notifyManager` is `true`.
- `isDefault: false` (US12 S1): `shutdownSteps` are the manager's custom steps, `notifyManager` is `false` and `instruction`
  is "Follow these steps in order to isolate the equipment safely.".
- The manager endpoint (`GET /stores/{storeId}/areas/{areaId}/equipment/{equipmentId}/shutdown-protocol`) also returns
  `isDefault`. Cache the response for offline use (US12 S3 is client-side).

### `GET /api/v1/workers/me/safety-guides/electrical-incident` (US14)

Same body and `Cache-Control: private, max-age=86400` as the manager's guide, for the worker's store.

### `POST|GET|DELETE /api/v1/workers/me/panel-pause` (US42)

Same `PanelPause` shape, rules and `PanelPauseChanged` event as the manager endpoint, on the worker's store:
body `{ durationSeconds: 15–300 (default 60), panelId?: ≤100 }`, `200` (not 201), `409 ACTIVE_CRITICAL_ALERTS` while a
critical alert is active (even acknowledged), a critical alert overrides an active pause, and `DELETE` answers `200` with
the resulting state. The worker is recorded as the one who started the pause.

---

## Worker invite QR (Turnos view)

Show the store's worker invite at the top of the web **Turnos** view so a manager can let new kitchen staff register themselves.

| | |
|---|---|
| `GET /api/v1/stores/{storeId}/worker-invite` | active invite `{ storeId, storeName, inviteCode, qrPayload, expiresAtUtc, isActive }`; issued automatically when missing or expired |
| `POST /api/v1/stores/{storeId}/worker-invite/rotate` | revokes the active invite and returns a fresh one; the old QR then answers `410` |

Auth: Manager (owner of the store), Admin or SuperAdmin; workers get 403. Full contract, the public preview and the join call:
[iam/authentication.md](../iam/authentication.md#worker-qr-self-onboarding-el-feat-045). When a worker joins, the store group receives
the SignalR event `WorkerJoined` (see [signalr](../../integrations/signalr.md)): refresh the roster.
