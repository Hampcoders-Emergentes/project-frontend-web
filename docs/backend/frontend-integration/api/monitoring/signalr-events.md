# Monitoring: SignalR event contracts

Connection details are in [integrations/signalr.md](../../integrations/signalr.md). One hub: **`/hubs/alerts`**.
**Managers (Web) and workers (Mobile).** A worker is added to the group of its own store automatically when it connects; a manager
must call `JoinStore` for each store it owns.

## Client → server

| Method | Argument | Who | `HubException` messages |
|---|---|---|---|
| `JoinStore` | `storeId: string` | manager: any store it owns; worker: only its own store (already joined on connect) | `Unauthorized.`, `Store not found.` |
| `LeaveStore` | `storeId: string` | both | none |

## Server → client

Payloads are camelCase and enums are strings. Workers receive every event of their store, the same as the manager.
`ReceiveAlert` and `ReceiveAlertUpdated` delivery (manager and worker) is covered by the HTTP integration tests; the other payload
shapes below come from code.

### `ReceiveAlert`
The full [`Alert`](alerts.md) object. Sent when an alert is **created** (live telemetry or manual report) and on internal
re-dispatch, **always**, whatever the store's notification routes (`DASHBOARD_PUSH` no longer gates it).
Not sent for replayed (batch) readings. The payload carries no `storeId`.

### `ReceiveAlertUpdated`
The full [`Alert`](alerts.md) object in its **new state**, sent when an existing alert changes: acknowledged, assigned, resolved, a
staff report attached (`attachedReports`), escalated to `CRITICAL`, a photo registered on one of its reports (`photos`), or a live
repeat detection folded in (`repeatCount`, `lastDetectedAtUtc`). Upsert by `id`, keeping the copy with the highest `sequence`. Replayed (batch) changes are not pushed.

### `ReceiveTelemetry`
A live reading was stored: `{ "equipmentId": "equipment-…", "reading": EquipmentMeasurement }` (the same reading shape as
`GET …/telemetry` → `lastMeasurement`, so it carries `readingId`, `capturedAtUtc`, the electrical values, `activePowerKw`,
`detectedAnomalyType` / `detectedSeverity` and the optional sensors). **Throttled**: at most one event per equipment per second, except
a reading with an anomaly, which is always sent. Not sent for replayed (batch) or late readings, and **never replayed after a
reconnect**: re-fetch `telemetry` and `risk-level` when `reconnected$` fires. The payload carries no `areaId`; match on `equipmentId`.
Treat it as a fast path, not as the source of truth: the risk level comes from `risk-level`, so refetch it when the anomaly state
changes. Keep the periodic polls as the safety net.

### `PanelPauseChanged`
[`PanelPause`](../store-management/shifts-panel-safety.md#touchscreen-sanitation-pause-us42).

### `ShiftHandover`
```json
{ "id": "handover-…", "storeId": "store-…", "workerId": "45678912", "workerName": "…",
  "recordedAtUtc": "2026-11-27T20:54:31Z", "gridStatus": "CRITICAL", "activeCriticalAlerts": 3, "activeNonCriticalAlerts": 1 }
```

### `ComplianceNotice`
Certificate expiry (hourly job; once each at 30 days, 15 days and on expiry).
```json
{ "type": "CERTIFICATE_EXPIRATION", "storeId": "store-…",
  "certificates": [ { "id": "cert-…", "equipmentId": "equipment-…", "certificationNumber": "CERT-1",
                      "expiresAtUtc": "2026-12-17T00:00:00Z", "urgency": "EXPIRES_WITHIN_30_DAYS" } ] }
```
