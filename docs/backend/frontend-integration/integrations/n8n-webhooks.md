# n8n outbound webhooks and third-party alert webhooks

These are server-to-server. Neither frontend receives them; they are documented for the automation workflows.

## Transport (n8n outbox)

`POST {endpoint}` with `Content-Type: application/json; charset=utf-8`.

| Header | Value |
|---|---|
| `X-Electrolink-Event` | event name |
| `X-Electrolink-Delivery` | `evt-…`, the same as body `id`, stable across retries (**de-duplicate on it**) |
| `X-Electrolink-Timestamp` | unix seconds at send time |
| `X-Electrolink-Signature` | `sha256=` + lower-case hex `HMAC_SHA256(N8n:SigningSecret, raw body)` (kept for compatibility) |
| `X-Electrolink-Signature-V2` | `sha256=` + lower-case hex `HMAC_SHA256(N8n:SigningSecret, "{X-Electrolink-Timestamp}.{raw body}")` |

**Verify V2** (it covers the timestamp, so it also protects against replays):
1. Read `X-Electrolink-Timestamp` and reject it when it is more than 5 minutes from your clock.
2. Compute `HMAC_SHA256(secret, timestamp + "." + rawBody)` over the **raw** request body (before any JSON parsing), hex, lower case.
3. Compare `"sha256=" + hex` with `X-Electrolink-Signature-V2` in constant time.
4. De-duplicate on `X-Electrolink-Delivery`.

In n8n, turn on **Raw Body** in the Webhook node options and verify in a Code node (Node's built-in `crypto` must be allowed:
`NODE_FUNCTION_ALLOW_BUILTIN=crypto`):

```js
const crypto = require('crypto');
const item = $input.first();
const ts = item.json.headers['x-electrolink-timestamp'];
const raw = await this.helpers.getBinaryDataBuffer(0, 'data');      // raw body bytes (works in any binary data mode)
const expected = 'sha256=' + crypto.createHmac('sha256', $env.ELECTROLINK_SECRET)
  .update(Buffer.concat([Buffer.from(ts + '.'), raw])).digest('hex');
const given = item.json.headers['x-electrolink-signature-v2'] ?? '';
const fresh = Math.abs(Date.now() / 1000 - Number(ts)) <= 300;
if (!fresh || given.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(given), Buffer.from(expected)))
  throw new Error('Invalid ElectroLink signature');
return $input.all();
```

Endpoint: `N8n:Routes[event]`, else `N8n:BaseUrl` + `N8n:DefaultPath` (default **`/webhook/electrolink/events`**).
`https` is required, except `http` to `*.railway.internal` or localhost. Redirects are not followed. Any non-2xx is retried:
8 attempts, 30 s doubling (max 1 h), then `FAILED`. When n8n is not configured, **nothing is queued** (events are not kept for later).

Verify in n8n against the raw bytes:
```js
const expected = 'sha256=' + require('crypto').createHmac('sha256', secret).update(rawBody).digest('hex');
// compare with crypto.timingSafeEqual
```

## Envelope
`{ "id", "event", "occurredAtUtc", "storeId": string|null, "data": { … } }`

## Events

| Event | Trigger | `data` |
|---|---|---|
| `alert.critical.created` | live critical telemetry alert | `alertId, storeId, equipmentId, anomalyType, severity, source, isCriticalLeakage, createdAtUtc` |
| `alert.manual.reported` | every manual report, including ones attached to an open incident | `alert{…as above}, reportId, category, description, reportedByWorkerCode, reportedByWorkerName, attachedToExistingIncident, attachedReportCount` |
| `maintenance.requested` | alert assigned | `alertId, storeId, storeName, equipment{equipmentId,name,areaId,areaName}, anomalyType, severity, urgency, isCriticalLeakage, description, detectedAtUtc, targetResolutionByUtc, technician{technicianId,fullName,specialty,phone,email,company}, requestedByUserId, requestedAtUtc` |
| `alert.resolved` | alert resolved | `alertId, storeId, equipmentId, severity, notes, resolvedByUserId, resolvedAtUtc` |
| `device.offline` | device silent > 30 s | `deviceId, storeId, lastSeenAtUtc, detectedAtUtc` |
| `device.online` | device comes (back) online | `deviceId, storeId, atUtc` |
| `maintenance.certificate.expiring` | hourly job, after the manager notice succeeds | `storeId, storeName, certificates[{certificateId,equipmentId,certificationNumber,technicianName,expiresAtUtc,urgency,daysThreshold}]` |
| `maintenance.recommended` | evaluator; once per equipment/severity/ISO week | `storeId, storeName, equipmentId, equipmentName, severity, findings[], daysToPowerFactorLimit, recommendedWindow, evaluatedAtUtc` |
| `energy.budget.threshold_reached` | evaluator; once per month and status | `storeId, storeName, year, month, status, targetKWh, alertThresholdPercentage, consumedKwh, consumedPercentage, projectedKwh, projectedPercentage, evaluatedAtUtc` |
| `energy.offhours.detected` | evaluator; previous UTC day, ≥ 0.5 kWh | `storeId, storeName, day, totalKwh, totalCost, currency, standbyThresholdKw, equipment[], episodes[≤20]` |
| `report.ohs.generated` | OHS dossier created | `reportId, storeId, fromUtc, toUtc, complianceScore, grade, isSigned, generatedByUserId, generatedAtUtc` |
| `shift.handover.logged` | handover recorded | `handoverId, storeId, workerId, workerName, shiftDate, gridStatus, activeCriticalAlerts, activeNonCriticalAlerts, notes, recordedAtUtc, equipmentAtRisk[]` |
| `sales.demo.requested` | demo form (`storeId: null`, contains personal data) | `requestId, name, company, email, phone, message, receivedAtUtc` |
| `subscription.suspended` | **only** the grace-period expiry job (`storeId: null`) | `subscriptionId, userId, reason, planAfter, suspendedAtUtc` |
| `notification.dispatch.requested` | a store `EMAIL` / `SMS` notification (real alert or manager test) when no direct SMTP / SMS gateway is configured | `dispatchId, storeId, alertId \| null, channel, recipient{userId, name, role, email, phone}, alert{…}, subject, text, test` |

`anomalyType` uses the platform-wide UPPER_SNAKE_CASE codes (`CURRENT_LEAKAGE`, `VOLTAGE_SWELL`, …), the same as readings and alerts. Non-critical sensor alerts raise **no** n8n event. A persistent fault raises `alert.critical.created` **once**: repeat detections folded into the active alert during the cooldown (`Alerts:DuplicateCooldownMinutes`, default 5) raise nothing; a new event follows only after the alert is resolved or the fault stops for longer than the cooldown.

### Real payload: `alert.critical.created` (read from the outbox of a local run)
```json
{
  "id": "evt-13c12d50a74a4c11a3b407c6f6694b8a",
  "data": {
    "source": "TELEMETRY",
    "alertId": "alert-b6ca341f3692c85bbadfaec9436cd6accdb37efb2fdace962dd4eab803e676e9",
    "storeId": "store-326e6d26b3bb4e7ca2c34146c96c24a3",
    "severity": "CRITICAL",
    "anomalyType": "CURRENT_LEAKAGE",
    "equipmentId": "equipment-d7b468750eb24c9f90266c6d6efaf7e2",
    "createdAtUtc": "2026-11-27T20:55:09.5335209Z",
    "isCriticalLeakage": true
  },
  "event": "alert.critical.created",
  "storeId": "store-326e6d26b3bb4e7ca2c34146c96c24a3",
  "occurredAtUtc": "2026-11-27T20:55:09.5369675Z"
}
```

### Real payload: `maintenance.requested`
```json
{
  "id": "evt-d610ea57405b4f6eb1fa0bf89724897e",
  "data": {
    "alertId": "alert-86cd08ac7acc0187f97a98fdcc512f9551917961074586ff896cf4325b5ca483",
    "storeId": "store-ec1e31c3e4704ba6bee65434936a4236",
    "urgency": "CRITICAL",
    "severity": "CRITICAL",
    "equipment": {
      "name": "Freidora 1",
      "areaId": "area-154473f775144d83a1d1b6982188a171",
      "areaName": "Cocina caliente",
      "equipmentId": "equipment-69f2ebdc433c4232bf5cca870f99514a"
    },
    "storeName": "Local Miraflores",
    "technician": {
      "email": "carlos@example.com",
      "phone": "+51911222333",
      "company": "ElectroFix",
      "fullName": "Carlos Ramos",
      "specialty": "ELECTRICAL",
      "technicianId": "tech-9edf26283b474dd2b000cb8c347484de"
    },
    "anomalyType": "CURRENT_LEAKAGE",
    "description": null,
    "detectedAtUtc": "2026-11-27T20:54:28.209349Z",
    "requestedAtUtc": "2026-11-27T20:54:30.886869Z",
    "isCriticalLeakage": true,
    "requestedByUserId": "us-c6c609ff-23b9-4886-a487-b9b28020fbc9",
    "targetResolutionByUtc": "2026-11-28T00:54:30.886869Z"
  },
  "event": "maintenance.requested",
  "storeId": "store-ec1e31c3e4704ba6bee65434936a4236",
  "occurredAtUtc": "2026-11-27T20:54:30.8904091Z"
}
```

### Real payload: `shift.handover.logged`
```json
{
  "id": "evt-bd5dd8158acf434f922b27eac28cd07e",
  "data": {
    "notes": "Fin de turno",
    "storeId": "store-ec1e31c3e4704ba6bee65434936a4236",
    "workerId": "45678912",
    "shiftDate": "2026-11-27",
    "gridStatus": "CRITICAL",
    "handoverId": "handover-ef9c0758e21245dd876f8f20ea8e7728",
    "workerName": "Jose Perez",
    "recordedAtUtc": "2026-11-27T20:54:33.2783796Z",
    "equipmentAtRisk": [
      {
        "name": "Freidora 1",
        "areaName": "Cocina caliente",
        "riskLevel": "CRITICAL_RISK",
        "equipmentId": "equipment-69f2ebdc433c4232bf5cca870f99514a"
      },
      {
        "name": "Refrigeradora",
        "areaName": "Cocina caliente",
        "riskLevel": "UNKNOWN",
        "equipmentId": "equipment-f462251a35b041a892168cd15a217532"
      }
    ],
    "activeCriticalAlerts": 3,
    "activeNonCriticalAlerts": 2
  },
  "event": "shift.handover.logged",
  "storeId": "store-ec1e31c3e4704ba6bee65434936a4236",
  "occurredAtUtc": "2026-11-27T20:54:33.2839448Z"
}
```

## `notification.dispatch.requested`: EMAIL and SMS through n8n

When `Email:Smtp:Host` / `Notifications:Sms:GatewayUrl` are **not** set and n8n is configured, `EMAIL` and `SMS` store routes (and the
manager test endpoint) are not logged: the backend queues this event in the n8n outbox (same signed headers, retries and
`X-Electrolink-Delivery` id as every event) and marks the dispatch `SENT`. n8n must send the message (Email / SMS node) and use
`data.dispatchId` for idempotency. With direct SMTP / SMS gateway configured those take precedence and no event is raised.

```json
{
  "id": "evt-3f1c...",
  "event": "notification.dispatch.requested",
  "occurredAtUtc": "2026-12-01T10:15:00Z",
  "storeId": "store-ec1e31c3e4704ba6bee65434936a4236",
  "data": {
    "dispatchId": "dispatch-8a7e...",
    "storeId": "store-ec1e31c3e4704ba6bee65434936a4236",
    "alertId": "alert-1c9d...",
    "channel": "EMAIL",
    "recipient": { "userId": null, "name": "Ana", "role": "STORE_MANAGER", "email": "ops@example.com", "phone": null },
    "alert": {
      "alertId": "alert-1c9d...", "storeId": "store-ec1e...", "storeName": "Store 1", "areaName": "Kitchen",
      "equipmentId": "equip-...", "equipmentName": "Fridge", "anomalyType": "CURRENT_LEAKAGE", "severity": "CRITICAL",
      "isCriticalLeakage": true, "occurredAtUtc": "2026-12-01T10:14:58Z"
    },
    "subject": "[Electrolink] CRITICAL CURRENT LEAKAGE - Fridge (Store 1)",
    "text": "…plain-text body…",
    "test": false
  }
}
```

- `channel` `EMAIL` → use `recipient.email`; `SMS` → `recipient.phone` (E.164). The other one is `null`.
- `recipient.name` / `role` come from the store route; `userId` is only set for manager tests (`test: true`, `alertId: null`,
  `alert` has `anomalyType: "TEST"`).
- Routing: `N8n:Routes["notification.dispatch.requested"]` (or `notification_dispatch_requested`), else the default path
  `/webhook/electrolink/events` switching on `X-Electrolink-Event`.
- A failed outbox delivery is retried like any event; the dispatch itself stays `SENT` (it left the platform). Check the `N8N` rows
  of `GET .../alerts/{alertId}/deliveries` for the outbox state.

## Store `WEBHOOK` route and critical escalation (separate from n8n)

`POST {destination}` with `{ "event": "alert.raised", "alert": { alertId, storeId, storeName, areaName, equipmentId, equipmentName, anomalyType, severity, isCriticalLeakage, occurredAtUtc }, "subject", "text" }`.
Always carries `X-Electrolink-Timestamp`; signed with `X-Electrolink-Signature` and `X-Electrolink-Signature-V2` (same formulas
as above, with `Notifications:Webhook:SigningSecret`) **only if** that secret is set. It has no event or delivery headers.
5 attempts.

`Notifications:CriticalEscalation:{WebhookUrl,SmsNumber}` receive every live critical alert of every store immediately.
