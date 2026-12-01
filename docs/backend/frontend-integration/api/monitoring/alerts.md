# Monitoring: alert management

`Alert` (REST, SignalR `ReceiveAlert` and every wrapper use this exact shape):

```ts
{ id, bindingId, readingId, equipmentId,            // bindingId/readingId are null for manual reports
  anomalyType, detectionSeverity,                   // "CURRENT_LEAKAGE" | …, "Low"|"Medium"|"High"|"Critical"
  severity, capturedAtUtc, createdAtUtc,            // "CRITICAL" | "NON_CRITICAL"
  status,                                           // "OPEN" | "ACKNOWLEDGED" | "ASSIGNED" | "RESOLVED"
  acknowledgedByUserId, acknowledgedAtUtc,
  isCriticalLeakage, source, reportCategory, description,   // source: "TELEMETRY" | "MANUAL_REPORT"
  reportedBy: {workerCode, workerName} | null,
  onDutyWorker: {workerCode, workerName} | null,
  assignedTechnicianId, assignedTechnicianName, assignedByUserId, assignedAtUtc,
  resolvedByUserId, resolvedAtUtc, resolutionNotes, sequence,
  repeatCount,                                      // later detections folded into this alert (0 = none)
  lastDetectedAtUtc,                                // capture time of the latest folded detection, or null
  attachedReports: [ { category, description,       // further staff reports attached to a manual incident
                       reportedBy: {workerCode, workerName} | null, reportedAtUtc } ],
  usesDefaultThresholds,                            // true: the equipment still used the system default thresholds
  onDutyShiftId, onDutyAssignedByUserId, onDutyAssignedAtUtc }  // set when a manager completed onDutyWorker
```

New anomaly types: `HIGH_TEMPERATURE` (temperature limits), and `CONNECTION_LOST` / `UNUSUAL_CONSUMPTION`, now raised by
[scheduled rules](../processing/anomaly-rules.md#scheduled-rules) (with `bindingId`/`readingId` = `null`).

An alert has **no** `areaId`, `storeId` or equipment name. Join `equipmentId` against `dashboard-summary` (Web), or against
`GET /workers/me/equipment` (Mobile).

**Active = `OPEN`, `ACKNOWLEDGED` or `ASSIGNED`** (everything except `RESOLVED`). Acknowledging only says that someone has seen the
alert: it stays in `/alerts/active`, in `openCritical` / `hasCriticalLeakage`, in risk and safety evaluation, and keeps blocking the
panel pause until it is resolved.

**One alert per ongoing condition.** While an active telemetry alert for the same equipment, anomaly type and severity was last seen
within the cooldown (5 minutes by default), a new detection does not create another alert. It increments `repeatCount` and moves
`lastDetectedAtUtc` forward, with no external dispatch, n8n event or `ReceiveAlert`. A higher severity, or any detection after the
alert is resolved, opens a new alert. Show "detected N more times, last at …".

## Web

### `GET /api/v1/stores/{storeId}/alerts`
Query: `equipmentId`, `status` (`OPEN|ACKNOWLEDGED|ASSIGNED|RESOLVED`), `severity` (`CRITICAL|NON_CRITICAL`), `from`/`to`
(on `createdAtUtc`, both or neither, ≤ 31 days), `page`, `pageSize` (clamped to ≥ 1 and 1–100). An empty `equipmentId=` returns 404.
`200 PagedResult<Alert>` (`{ items, page, pageSize, totalItems, totalPages }`), newest first; `page`/`pageSize` are clamped. There is **no bulk action**.

```json
{
  "items": [
    {
      "id": "alert-86cd08ac7acc0187f97a98fdcc512f9551917961074586ff896cf4325b5ca483",
      "bindingId": "binding-078ba01faa434a299a04e527568bbd17",
      "readingId": "crit-2",
      "equipmentId": "equipment-69f2ebdc433c4232bf5cca870f99514a",
      "anomalyType": "CURRENT_LEAKAGE",
      "detectionSeverity": "Critical",
      "severity": "CRITICAL",
      "capturedAtUtc": "2026-11-27T20:54:28.209349Z",
      "createdAtUtc": "2026-11-27T20:54:29.215245Z",
      "status": "OPEN",
      "acknowledgedByUserId": null,
      "acknowledgedAtUtc": null,
      "isCriticalLeakage": true,
      "source": "TELEMETRY",
      "reportCategory": null,
      "description": null,
      "reportedBy": null,
      "onDutyWorker": null,
      "assignedTechnicianId": null,
      "assignedTechnicianName": null,
      "assignedByUserId": null,
      "assignedAtUtc": null,
      "resolvedByUserId": null,
      "resolvedAtUtc": null,
      "resolutionNotes": null,
      "sequence": 4
    }
  ],
  "page": 1,
  "pageSize": 2,
  "totalItems": 5,
  "totalPages": 3
}
```

The backlog's "Under Attention" state does not exist on the wire. Map `ASSIGNED` to that label in the UI.

```json
{
  "type": "https://tools.ietf.org/html/rfc9110#section-15.5.1",
  "title": "Bad Request",
  "status": 400,
  "detail": "Invalid alert filter or pagination. status: OPEN|ACKNOWLEDGED|ASSIGNED|RESOLVED; severity: CRITICAL|NON_CRITICAL.",
  "instance": "/api/v1/stores/store-ec1e31c3e4704ba6bee65434936a4236/alerts",
  "traceId": "00-65cf04b88b0da1106a108d04040deb8d-081a35d9845e3c07-02",
  "errorCode": "VALIDATION_FAILED"
}
```

### `GET /api/v1/stores/{storeId}/alerts/active`
Optional `equipmentId`. Critical first, at most **100** items. `latestSequence` is your delta cursor.

```json
{
  "storeId": "store-ec1e31c3e4704ba6bee65434936a4236",
  "generatedAtUtc": "2026-11-27T20:54:30.5632518Z",
  "openCritical": 4,
  "openNonCritical": 0,
  "hasCriticalLeakage": true,
  "items": [
    {
      "id": "alert-86cd08ac7acc0187f97a98fdcc512f9551917961074586ff896cf4325b5ca483",
      "bindingId": "binding-078ba01faa434a299a04e527568bbd17",
      "readingId": "crit-2",
      "equipmentId": "equipment-69f2ebdc433c4232bf5cca870f99514a",
      "anomalyType": "CURRENT_LEAKAGE",
      "detectionSeverity": "Critical",
      "severity": "CRITICAL",
      "capturedAtUtc": "2026-11-27T20:54:28.209349Z",
      "createdAtUtc": "2026-11-27T20:54:29.215245Z",
      "status": "OPEN",
      "acknowledgedByUserId": null,
      "acknowledgedAtUtc": null,
      "isCriticalLeakage": true,
      "source": "TELEMETRY",
      "reportCategory": null,
      "description": null,
      "reportedBy": null,
      "onDutyWorker": null,
      "assignedTechnicianId": null,
      "assignedTechnicianName": null,
      "assignedByUserId": null,
      "assignedAtUtc": null,
      "resolvedByUserId": null,
      "resolvedAtUtc": null,
      "resolutionNotes": null,
      "sequence": 4
    }
  ],
  "latestSequence": 4
}
```

### `GET /api/v1/stores/{storeId}/alerts/changes`
Query: `afterSequence` (≥ 0, default 0), `limit` (1–200, default 100), `equipmentId`. Returns the **current state** of alerts
changed after the cursor. This is a **cursor feed, not a page**: it keeps its own `hasMore`; loop while it is true. If `latestSequence < afterSequence`, discard your cache and reload.

```json
{
  "items": [
    {
      "id": "alert-86cd08ac7acc0187f97a98fdcc512f9551917961074586ff896cf4325b5ca483",
      "bindingId": "binding-078ba01faa434a299a04e527568bbd17",
      "readingId": "crit-2",
      "equipmentId": "equipment-69f2ebdc433c4232bf5cca870f99514a",
      "anomalyType": "CURRENT_LEAKAGE",
      "detectionSeverity": "Critical",
      "severity": "CRITICAL",
      "capturedAtUtc": "2026-11-27T20:54:28.209349Z",
      "createdAtUtc": "2026-11-27T20:54:29.215245Z",
      "status": "ACKNOWLEDGED",
      "acknowledgedByUserId": "us-c6c609ff-23b9-4886-a487-b9b28020fbc9",
      "acknowledgedAtUtc": "2026-11-27T20:54:30.649236Z",
      "isCriticalLeakage": true,
      "source": "TELEMETRY",
      "reportCategory": null,
      "description": null,
      "reportedBy": null,
      "onDutyWorker": null,
      "assignedTechnicianId": null,
      "assignedTechnicianName": null,
      "assignedByUserId": null,
      "assignedAtUtc": null,
      "resolvedByUserId": null,
      "resolvedAtUtc": null,
      "resolutionNotes": null,
      "sequence": 5
    }
  ],
  "latestSequence": 5,
  "hasMore": false
}
```

**This is the only way to learn about acknowledge, assign, resolve or attached reports made elsewhere**: SignalR does not push them.

### `GET /api/v1/stores/{storeId}/areas/{areaId}/equipment/{equipmentId}/alerts`
The same filters and envelope, scoped to one equipment.

### `GET /api/v1/stores/{storeId}/areas/{areaId}/equipment/{equipmentId}/alerts/{alertId}`
`200 Alert`; `404`.

### `POST /api/v1/stores/{storeId}/areas/{areaId}/equipment/{equipmentId}/alerts/{alertId}/acknowledgement`
No body. `200 Alert`. Only `OPEN` changes (the first call wins); any other status is returned **unchanged with 200**.

```json
{
  "id": "alert-86cd08ac7acc0187f97a98fdcc512f9551917961074586ff896cf4325b5ca483",
  "bindingId": "binding-078ba01faa434a299a04e527568bbd17",
  "readingId": "crit-2",
  "equipmentId": "equipment-69f2ebdc433c4232bf5cca870f99514a",
  "anomalyType": "CURRENT_LEAKAGE",
  "detectionSeverity": "Critical",
  "severity": "CRITICAL",
  "capturedAtUtc": "2026-11-27T20:54:28.209349Z",
  "createdAtUtc": "2026-11-27T20:54:29.215245Z",
  "status": "ACKNOWLEDGED",
  "acknowledgedByUserId": "us-c6c609ff-23b9-4886-a487-b9b28020fbc9",
  "acknowledgedAtUtc": "2026-11-27T20:54:30.649236Z",
  "isCriticalLeakage": true,
  "source": "TELEMETRY",
  "reportCategory": null,
  "description": null,
  "reportedBy": null,
  "onDutyWorker": null,
  "assignedTechnicianId": null,
  "assignedTechnicianName": null,
  "assignedByUserId": null,
  "assignedAtUtc": null,
  "resolvedByUserId": null,
  "resolvedAtUtc": null,
  "resolutionNotes": null,
  "sequence": 5
}
```

### `PUT /api/v1/stores/{storeId}/alerts/{alertId}/on-duty-worker`
Completes (or corrects) who was on duty when the alert happened, for alerts whose `onDutyWorker` is `null` because the roster had
nobody. Allowed in any status (resolved included). Send **exactly one** source:

| Body | Effect |
|---|---|
| `{ "workerId": "us-…" }` | a worker account of the store (`GET /stores/{storeId}/workers`): `workerCode` = DNI, `workerName` = full name |
| `{ "shiftId": "shift-…" }` | a shift of the store's roster: its code and name; `onDutyShiftId` is set |
| `{ "workerCode": "EMP-9", "workerName": "Luis Rojas" }` | free attribution for roster workers without an account |

`200 Alert` with `onDutyWorker`, `onDutyAssignedByUserId` and `onDutyAssignedAtUtc`, pushed as `ReceiveAlertUpdated`.
Errors: `400 VALIDATION_FAILED` (none or several sources, unknown worker or shift of this store), `404` (alert not in a store you own).

### `GET /api/v1/stores/{storeId}/alerts/{alertId}/deliveries`
Real per-channel delivery status of the alert.

```json
{
  "alertId": "alert-…",
  "storeId": "store-…",
  "severity": "CRITICAL",
  "usesDefaultThresholds": true,
  "noExternalRoute": false,
  "channels": [
    { "channel": "DASHBOARD_PUSH", "status": "SENT", "destination": null, "tier": null, "attempts": 1,
      "createdAtUtc": "…", "sentAtUtc": "…", "lastError": null, "rerouteReason": null, "event": null },
    { "channel": "EMAIL", "status": "SKIPPED_UNCONFIGURED", "destination": "m***@example.com", "tier": 0, "attempts": 1,
      "createdAtUtc": "…", "sentAtUtc": null, "lastError": "No EMAIL provider is configured; …", "rerouteReason": null, "event": null },
    { "channel": "SMS", "status": "PENDING", "destination": "********4321", "tier": 1, "attempts": 0,
      "createdAtUtc": "…", "sentAtUtc": null, "lastError": null, "rerouteReason": "EMAIL: …", "event": null },
    { "channel": "N8N", "status": "PENDING", "destination": null, "tier": null, "attempts": 2,
      "createdAtUtc": "…", "sentAtUtc": null, "lastError": "Connection refused", "rerouteReason": null, "event": "alert.critical.created" }
  ]
}
```

| Field | Values |
|---|---|
| `channel` | `DASHBOARD_PUSH`, `EMAIL`, `SMS`, `WEBHOOK`, `N8N` |
| `status` | `SENT`, `PENDING` (queued or retrying), `STANDBY` (fallback tier not activated), `FAILED` (retries exhausted), `SKIPPED_UNCONFIGURED` (no provider: nothing left the server) |
| `tier` | 0 = primary, higher = fallbacks activated in order; `null` for `DASHBOARD_PUSH` and `N8N` |
| `destination` | masked; `null` for the in-app feed and n8n |
| `event` | n8n event name (`alert.critical.created`, `maintenance.requested`, `alert.resolved`, `alert.manual.reported`) |

- `DASHBOARD_PUSH` is always listed as `SENT`: the alert was published to the store's hub group when raised. There is no client
  receipt.
- `SENT` for email/SMS/webhook means the provider accepted the message (HTTP 2xx / SMTP OK), not that the recipient read it.
- `noExternalRoute: true` → only the in-app feed (and n8n) carried the alert; show "configure notification channels".
- n8n rows exist only for events queued after this field existed, and only when n8n is configured.

Errors: `404` (alert not in a store you own).

### `POST /api/v1/alerts/{alertId}/assign`
`technicianId` (required, ≤ 100, from the store's [technician directory](../planning/maintenance.md#technician-directory));
`technicianName` is ignored. Allowed from any status except `RESOLVED`; reassigning replaces the technician.

`200 Alert` (`ASSIGNED`). It queues n8n `maintenance.requested` (target: now + 4 h critical, + 48 h otherwise).
The backend itself sends nothing to the technician.

```json
{
  "id": "alert-86cd08ac7acc0187f97a98fdcc512f9551917961074586ff896cf4325b5ca483",
  "bindingId": "binding-078ba01faa434a299a04e527568bbd17",
  "readingId": "crit-2",
  "equipmentId": "equipment-69f2ebdc433c4232bf5cca870f99514a",
  "anomalyType": "CURRENT_LEAKAGE",
  "detectionSeverity": "Critical",
  "severity": "CRITICAL",
  "capturedAtUtc": "2026-11-27T20:54:28.209349Z",
  "createdAtUtc": "2026-11-27T20:54:29.215245Z",
  "status": "ASSIGNED",
  "acknowledgedByUserId": "us-c6c609ff-23b9-4886-a487-b9b28020fbc9",
  "acknowledgedAtUtc": "2026-11-27T20:54:30.649236Z",
  "isCriticalLeakage": true,
  "source": "TELEMETRY",
  "reportCategory": null,
  "description": null,
  "reportedBy": null,
  "onDutyWorker": null,
  "assignedTechnicianId": "tech-9edf26283b474dd2b000cb8c347484de",
  "assignedTechnicianName": "Carlos Ramos",
  "assignedByUserId": "us-c6c609ff-23b9-4886-a487-b9b28020fbc9",
  "assignedAtUtc": "2026-11-27T20:54:30.886869Z",
  "resolvedByUserId": null,
  "resolvedAtUtc": null,
  "resolutionNotes": null,
  "sequence": 6
}
```

| Status | `errorCode` | Extra members |
|---|---|---|
| 400 | `VALIDATION_FAILED` | technician not in this store's directory |
| 404 | `RESOURCE_NOT_FOUND` | |
| 409 | `TECHNICIAN_UNAVAILABLE` | `technicianId`, `alternatives[]` (≤ 5) |
| 409 | `ALERT_ALREADY_RESOLVED` | `alertId`, `status`, `resolvedAtUtc`, `case` |

```json
{
  "type": "https://tools.ietf.org/html/rfc9110#section-15.5.10",
  "title": "Conflict",
  "status": 409,
  "detail": "The selected technician is unavailable. Choose one of the suggested alternatives.",
  "instance": "/api/v1/alerts/alert-86cd08ac7acc0187f97a98fdcc512f9551917961074586ff896cf4325b5ca483/assign",
  "errorCode": "TECHNICIAN_UNAVAILABLE",
  "traceId": "00-751ae51f6abe6872d7e661002283ae8d-702a2cad1f7a25a9-02",
  "technicianId": "tech-7349994828904cfbb441269ec0f5121e",
  "alternatives": [
    {
      "technicianId": "tech-9edf26283b474dd2b000cb8c347484de",
      "fullName": "Carlos Ramos",
      "specialty": "ELECTRICAL",
      "phone": "+51911222333",
      "email": "carlos@example.com",
      "company": "ElectroFix",
      "isCertified": true,
      "isAvailable": true
    }
  ]
}
```

```json
{
  "type": "https://tools.ietf.org/html/rfc9110#section-15.5.10",
  "title": "Conflict",
  "status": 409,
  "detail": "The alert is already resolved.",
  "instance": "/api/v1/alerts/alert-86cd08ac7acc0187f97a98fdcc512f9551917961074586ff896cf4325b5ca483/assign",
  "errorCode": "ALERT_ALREADY_RESOLVED",
  "traceId": "00-5c033d4786a1bc075944577c505f6138-6b6af193d488ba75-02",
  "alertId": "alert-86cd08ac7acc0187f97a98fdcc512f9551917961074586ff896cf4325b5ca483",
  "resolvedAtUtc": "2026-11-27T20:54:30.910405Z",
  "case": "/api/v1/alerts/alert-86cd08ac7acc0187f97a98fdcc512f9551917961074586ff896cf4325b5ca483"
}
```

### `POST /api/v1/alerts/{alertId}/resolve`
Optional body `{ "notes"?: string ≤ 1000 }`. `200 Alert` (`RESOLVED`, final). Queues n8n `alert.resolved`.
Errors: `400`, `404`, `409 CONFLICT`:

```json
{
  "type": "https://tools.ietf.org/html/rfc9110#section-15.5.10",
  "title": "Conflict",
  "status": 409,
  "detail": "The alert is already resolved.",
  "instance": "/api/v1/alerts/alert-86cd08ac7acc0187f97a98fdcc512f9551917961074586ff896cf4325b5ca483/resolve",
  "traceId": "00-b5d7485478701930dee9546ecb6a7722-121825ff056fdba4-02",
  "errorCode": "CONFLICT"
}
```

### `POST /api/v1/stores/{storeId}/areas/{areaId}/equipment/{equipmentId}/anomalies`
Manual report. Supports `Idempotency-Key`. `category` (required: `ABNORMAL_NOISE`, `SPARKS`, `BURNING_SMELL`, `OVERHEATING`,
`FLICKERING_LIGHTS`, `SMOKE`, `OTHER`), `description` (required, ≤ 1000), `reportedByWorkerCode` (≤ 60),
`reportedByWorkerName` (≤ 120).

**Severity:** `SMOKE`, `SPARKS` and `BURNING_SMELL` are signs of fire or arcing and create a **`CRITICAL`** alert
(`detectionSeverity: "High"`): critical routes are paged, n8n gets `alert.critical.created`, panels are unlocked and the
`confirmation` says to keep away. Other categories are `NON_CRITICAL`. `isCriticalLeakage` is always false for manual reports.

**Attached reports:** while an unresolved manual report exists for the equipment, a new report is attached to it (**200** instead of
201, `attachedToExistingIncident: true`). Nothing is lost: the alert's `attachedReports[]` lists
`{ category, description, reportedBy, reportedAtUtc }` for every attached report, and each report raises `alert.manual.reported`.
A high-hazard report attached to a `NON_CRITICAL` incident **escalates** it to `CRITICAL` (pushed as `ReceiveAlertUpdated`).

`201 ManualReportResult`

```json
{
  "alert": {
    "id": "alert-b3e0376efea04dcbbfee4b2a5e07b3e0",
    "bindingId": null,
    "readingId": null,
    "equipmentId": "equipment-69f2ebdc433c4232bf5cca870f99514a",
    "anomalyType": "MANUAL_REPORT",
    "detectionSeverity": "Medium",
    "severity": "NON_CRITICAL",
    "capturedAtUtc": "2026-11-27T20:54:30.947536Z",
    "createdAtUtc": "2026-11-27T20:54:30.947536Z",
    "status": "OPEN",
    "acknowledgedByUserId": null,
    "acknowledgedAtUtc": null,
    "isCriticalLeakage": false,
    "source": "MANUAL_REPORT",
    "reportCategory": "SPARKS",
    "description": "Chispas en el enchufe",
    "reportedBy": null,
    "onDutyWorker": null,
    "assignedTechnicianId": null,
    "assignedTechnicianName": null,
    "assignedByUserId": null,
    "assignedAtUtc": null,
    "resolvedByUserId": null,
    "resolvedAtUtc": null,
    "resolutionNotes": null,
    "sequence": 8
  },
  "attachedToExistingIncident": false,
  "confirmation": "Report received. The store manager has been alerted."
}
```

`200` (attached)

```json
{
  "alert": {
    "id": "alert-b3e0376efea04dcbbfee4b2a5e07b3e0",
    "bindingId": null,
    "readingId": null,
    "equipmentId": "equipment-69f2ebdc433c4232bf5cca870f99514a",
    "anomalyType": "MANUAL_REPORT",
    "detectionSeverity": "Medium",
    "severity": "NON_CRITICAL",
    "capturedAtUtc": "2026-11-27T20:54:30.947536Z",
    "createdAtUtc": "2026-11-27T20:54:30.947536Z",
    "status": "OPEN",
    "acknowledgedByUserId": null,
    "acknowledgedAtUtc": null,
    "isCriticalLeakage": false,
    "source": "MANUAL_REPORT",
    "reportCategory": "SPARKS",
    "description": "Chispas en el enchufe",
    "reportedBy": null,
    "onDutyWorker": null,
    "assignedTechnicianId": null,
    "assignedTechnicianName": null,
    "assignedByUserId": null,
    "assignedAtUtc": null,
    "resolvedByUserId": null,
    "resolvedAtUtc": null,
    "resolutionNotes": null,
    "sequence": 9
  },
  "attachedToExistingIncident": true,
  "confirmation": "An open report already exists for this equipment; your report was attached to incident alert-b3e0376efea04dcbbfee4b2a5e07b3e0."
}
```

```json
{
  "type": "https://tools.ietf.org/html/rfc9110#section-15.5.1",
  "title": "Bad Request",
  "status": 400,
  "detail": "category must be one of ABNORMAL_NOISE, SPARKS, BURNING_SMELL, OVERHEATING, FLICKERING_LIGHTS, SMOKE, OTHER.",
  "instance": "/api/v1/stores/store-ec1e31c3e4704ba6bee65434936a4236/areas/area-154473f775144d83a1d1b6982188a171/equipment/equipment-f462251a35b041a892168cd15a217532/anomalies",
  "traceId": "00-338f43a3b173965184ac348bb713e9fd-793329d8100f77f2-02",
  "errorCode": "VALIDATION_FAILED"
}
```

## Mobile (Worker)

The store always comes from the worker token, never from the client. Real-time: connect to `/hubs/alerts` with the worker token; the
worker is added to its store's group automatically and receives `ReceiveAlert` (see [integrations/signalr.md](../../integrations/signalr.md)).
There is still **no push notification service**, so a backgrounded app receives nothing.

### `GET /api/v1/workers/me/alerts`
| Auth | Worker only | Client | **Mobile** |
|---|---|---|---|

Alert **history** of the worker's store (resolved ones included), newest first. Same filters as the web list: `status`
(`OPEN|ACKNOWLEDGED|ASSIGNED|RESOLVED`), `severity` (`CRITICAL|NON_CRITICAL`), `from`/`to` (both or neither, ≤ 31 days), `page`,
`pageSize` (clamped). `200 PagedResult<Alert>`; `400 VALIDATION_FAILED` for a bad filter; `403` for a manager token.

```json
{
  "items": [
    { "id": "alert-86cd…", "anomalyType": "CURRENT_LEAKAGE", "severity": "CRITICAL", "status": "RESOLVED", "resolvedAtUtc": "2026-11-30T21:40:00Z" }
  ],
  "page": 1,
  "pageSize": 20,
  "totalItems": 1,
  "totalPages": 1
}
```

(items abridged; the full `Alert` shape). For the current emergencies keep using `alerts/active` below.

### `GET /api/v1/workers/me/alerts/active`
`200`, the same shape as the web `active` response (acknowledged alerts included, with `status: "ACKNOWLEDGED"`). Call it on start,
on every hub reconnect, and as a slow safety-net poll (for example every 30 s). History: `GET /workers/me/alerts`
(above); acknowledge: `POST /workers/me/alerts/{alertId}/acknowledge`. There is no detail or delta endpoint for workers.

```json
{
  "storeId": "store-fd8fea91a5d842f3a64e90c4f2515f6c",
  "generatedAtUtc": "2026-11-27T21:38:33.0252274Z",
  "openCritical": 1,
  "openNonCritical": 0,
  "hasCriticalLeakage": true,
  "items": [
    {
      "id": "alert-46ec7aad504f7e80eb0fb0237a58b5ca62bb36dd5ed3a7ad71c5b77cab24727b",
      "bindingId": "binding-7181697083f84b36b85317fc34a33136",
      "readingId": "r-2764a18adc4043559754c242ad3f426c",
      "equipmentId": "equipment-b387815c1be649e0bb7334e578e30a94",
      "anomalyType": "CURRENT_LEAKAGE",
      "detectionSeverity": "Critical",
      "severity": "CRITICAL",
      "capturedAtUtc": "2026-11-27T21:38:08.575632Z",
      "createdAtUtc": "2026-11-27T21:38:32.636601Z",
      "status": "OPEN",
      "acknowledgedByUserId": null,
      "acknowledgedAtUtc": null,
      "isCriticalLeakage": true,
      "source": "TELEMETRY",
      "reportCategory": null,
      "description": null,
      "reportedBy": null,
      "onDutyWorker": null,
      "assignedTechnicianId": null,
      "assignedTechnicianName": null,
      "assignedByUserId": null,
      "assignedAtUtc": null,
      "resolvedByUserId": null,
      "resolvedAtUtc": null,
      "resolutionNotes": null,
      "sequence": 3,
      "repeatCount": 2,
      "lastDetectedAtUtc": "2026-11-27T21:38:24.575632Z"
    }
  ],
  "latestSequence": 3
}
```

(Three critical readings 8 s apart: one alert, `repeatCount: 2`.) Errors: `404 STORE_NOT_FOUND`.

### `GET /api/v1/workers/me/areas`
Read-only layout of the worker's store: every area (empty ones included), each with its equipment, ordered by name. Use it to fill
the `areaId` / `equipmentId` of an anomaly report. Manager tokens get `403`.

`200`

```json
{
  "storeId": "store-fd8fea91a5d842f3a64e90c4f2515f6c",
  "storeName": "Store 35e42125a6e740",
  "areas": [
    {
      "areaId": "area-dba76601b19f44c3b19905700825cda3",
      "name": "Kitchen",
      "equipment": [
        { "equipmentId": "equipment-b387815c1be649e0bb7334e578e30a94", "name": "Fryer" }
      ]
    },
    {
      "areaId": "area-c8187c019ffd4ccabc36e453ffef28a3",
      "name": "Storage",
      "equipment": []
    }
  ]
}
```

Errors: `404 STORE_NOT_FOUND` (the worker's store no longer exists).

### `GET /api/v1/workers/me/equipment`
The same data as a flat list, ordered by area name, then equipment name. Handy to resolve an alert's `equipmentId` to a name and area.

`200`

```json
{
  "storeId": "store-fd8fea91a5d842f3a64e90c4f2515f6c",
  "storeName": "Store 35e42125a6e740",
  "items": [
    {
      "equipmentId": "equipment-b387815c1be649e0bb7334e578e30a94",
      "name": "Fryer",
      "areaId": "area-dba76601b19f44c3b19905700825cda3",
      "areaName": "Kitchen",
      "riskLevel": "UNKNOWN",
      "operationalState": "UNKNOWN",
      "isSupervised": false,
      "doNotOperate": false,
      "recommendation": "This equipment is not supervised (no recent sensor signal). Notify the Manager before relying on it."
    }
  ]
}
```

Risk fields (US08) are described in [worker safety endpoints](../store-management/shifts-panel-safety.md#worker-mobile-safety-endpoints),
along with the worker routes for risk detail, area safety status, shutdown protocol, incident guide and panel pause.

Errors: `404 STORE_NOT_FOUND`.

### `POST /api/v1/workers/me/alerts/{alertId}/acknowledge`
No body. The worker confirms having seen an active alert of their store. Same transition as the manager's acknowledgement:
`OPEN` → `ACKNOWLEDGED` (first acknowledgement wins; `ACKNOWLEDGED`/`ASSIGNED` alerts come back unchanged), with
`acknowledgedByUserId` = the worker's user id. The alert **stays active** (KL-06) until the manager resolves it, and
`ReceiveAlertUpdated` is pushed to the store group (manager and workers).

`200 Alert`.

| Status | `errorCode` | When |
|---|---|---|
| 404 | `RESOURCE_NOT_FOUND` | unknown alert, or an alert of another store |
| 409 | `ALERT_ALREADY_RESOLVED` | the alert is resolved (body has `alertId`, `status`, `resolvedAtUtc`) |

### `POST /api/v1/workers/me/anomaly-reports`
`areaId` (required, ≤ 64), `equipmentId` (required, ≤ 64), `category` (as above), `description` (required, ≤ 1000).
Take both ids from `GET /workers/me/areas` or `/workers/me/equipment`.
Same severity and attachment rules as the web report above (smoke, sparks, burning smell → `CRITICAL`; attached reports are kept).
The reporter is taken from the token (`workerCode` = DNI). `201`, or `200` when attached. `Idempotency-Key` is **ignored**;
duplicates attach to the open incident.

```json
{
  "areaId": "area-154473f775144d83a1d1b6982188a171",
  "equipmentId": "equipment-f462251a35b041a892168cd15a217532",
  "category": "BURNING_SMELL",
  "description": "Olor a quemado"
}
```

```json
{
  "alert": {
    "id": "alert-8fcf64bfd674443596708983ca9a9110",
    "bindingId": null,
    "readingId": null,
    "equipmentId": "equipment-f462251a35b041a892168cd15a217532",
    "anomalyType": "MANUAL_REPORT",
    "detectionSeverity": "Medium",
    "severity": "NON_CRITICAL",
    "capturedAtUtc": "2026-11-27T20:54:33.257279Z",
    "createdAtUtc": "2026-11-27T20:54:33.257279Z",
    "status": "OPEN",
    "acknowledgedByUserId": null,
    "acknowledgedAtUtc": null,
    "isCriticalLeakage": false,
    "source": "MANUAL_REPORT",
    "reportCategory": "BURNING_SMELL",
    "description": "Olor a quemado",
    "reportedBy": {
      "workerCode": "45678912",
      "workerName": "Jose Perez"
    },
    "onDutyWorker": null,
    "assignedTechnicianId": null,
    "assignedTechnicianName": null,
    "assignedByUserId": null,
    "assignedAtUtc": null,
    "resolvedByUserId": null,
    "resolvedAtUtc": null,
    "resolutionNotes": null,
    "sequence": 10
  },
  "attachedToExistingIncident": false,
  "confirmation": "Report received. The store manager has been alerted."
}
```

Errors: `400 VALIDATION_FAILED`, `404`.

## Internal

### `POST /api/v1/alerts/dispatch`
`X-Internal-Key` only (n8n or trusted services; **never ship this key in a frontend**). Body `{ "alertId": string ≤ 70 }`.
It re-pushes the alert and queues any missing external routes. Exempt from rate limiting.

`202`

```json
{
  "alertId": "alert-38f4d8bc9c68d9715b1cae7020345a7850cdb5cd3140b6d60b6457aa9522be1c",
  "storeId": "store-ec1e31c3e4704ba6bee65434936a4236",
  "severity": "CRITICAL",
  "realtimePublished": true,
  "externalDispatchesQueued": 0,
  "channelConfigurationPending": true
}
```

`422 RECIPIENT_NOT_CONFIGURED` when there is no external destination **and** nothing was pushed to the dashboard.
`401`, `404`, `400`.
