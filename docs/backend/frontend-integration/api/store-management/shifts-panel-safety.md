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
Query: `from`, `to` (explicit offset, ≤ 31 days; default −12 h … +24 h), `page`, `pageSize`. `200 PagedResponse<StaffShift>`:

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
  "totalCount": 1,
  "totalPages": 1,
  "hasMore": false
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
        "detectedAnomalyType": "CurrentLeakage",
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
`page`, `pageSize` (1–100). `200 { items, page, pageSize, hasMore }`, newest first.

### `POST /api/v1/workers/me/shift-handovers`
| Auth | Worker only | Client | **Mobile** |
|---|---|---|---|

Body `{ "notes"?: string ≤ 2000, "shiftDate"?: "yyyy-MM-dd" }`. The worker and store come from the token.
`201 ShiftHandover` (same shape as above).

**Idempotent with `Idempotency-Key`** (a UUID per handover, at most 128 characters): a retry with the same key returns **200** with
the handover recorded the first time and `Idempotent-Replayed: true`, also after a server restart (the key is stored with the
handover, per worker). Nothing is recorded, notified or sent to n8n a second time. Without the header each request records a handover.

Errors: `400`, `404 STORE_NOT_FOUND`, `422 IDEMPOTENCY_KEY_REUSED` (same key, different notes or shift date).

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

`409` while the store has an active critical alert:

```json
{
  "type": "https://tools.ietf.org/html/rfc9110#section-15.5.10",
  "title": "Conflict",
  "status": 409,
  "detail": "The panel cannot be paused while the store has active critical alerts.",
  "instance": "/api/v1/stores/store-ec1e31c3e4704ba6bee65434936a4236/panel/pause",
  "traceId": "00-5d31a0bf7e7db5469605e8fb4587d824-c16e617c947c327a-02",
  "errorCode": "CONFLICT"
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
Workers cannot call it, so a worker app must bundle its own copy.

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
