# SignalR (real-time)

| | |
|---|---|
| Hub URL | `{BASE_URL}/hubs/alerts` (the only hub) |
| Client | Web managers **and** mobile workers |
| Auth | `Authorization: Bearer`, or `?access_token=<jwt>` (WebSockets and SSE). The query form is honoured on hub paths |
| Join | **Manager:** `invoke("JoinStore", storeId)` after **every** connect and reconnect; groups are not restored. **Worker:** nothing to call; the server adds the connection to the worker's own store on every connect. `JoinStore` with a store you may not watch fails (`Store not found.`) |
| Events | `ReceiveAlert` (new alert), `ReceiveAlertUpdated` (alert changed), `PanelPauseChanged`, `ShiftHandover`, `ComplianceNotice` ([payloads](../api/monitoring/signalr-events.md)) |
| CORS | same origin list as REST, credentials allowed |
| Rate limit | not applied (only `/api/*` is limited) |
| Scale-out | **no backplane**. With more than one API instance, events can be missed |

Negotiate response (the same for a manager and a worker):

```json
{
  "negotiateVersion": 1,
  "connectionId": "<redacted>",
  "connectionToken": "<redacted>",
  "availableTransports": [
    {
      "transport": "WebSockets",
      "transferFormats": [
        "Text",
        "Binary"
      ]
    },
    {
      "transport": "ServerSentEvents",
      "transferFormats": [
        "Text"
      ]
    },
    {
      "transport": "LongPolling",
      "transferFormats": [
        "Text",
        "Binary"
      ]
    }
  ]
}
```

Anonymous, or an invalid or expired token: `401`. Account that is not active: `403 ACCOUNT_NOT_ACTIVE`.

## Alert events
Both carry the full [`Alert`](../api/monitoring/alerts.md) in its current state. Every event goes to the whole store group, so
managers and workers receive the same ones.

| Cause | Event |
|---|---|
| New alert: live telemetry, a new manual report, or a scheduled rule (`CONNECTION_LOST`, `UNUSUAL_CONSUMPTION`) | `ReceiveAlert` |
| Internal re-dispatch (`POST /api/v1/alerts/dispatch`) of a stored alert | `ReceiveAlert` again |
| Acknowledged by a manager or a worker. An acknowledgement that changes nothing pushes nothing | `ReceiveAlertUpdated` |
| Technician assigned or reassigned | `ReceiveAlertUpdated` |
| Resolved | `ReceiveAlertUpdated` |
| On-duty worker completed or corrected | `ReceiveAlertUpdated` |
| Staff report attached to an open manual incident, including one that escalates it to `CRITICAL` (no new `ReceiveAlert`) | `ReceiveAlertUpdated` |
| Repeat detection folded into an active alert: live telemetry, or a scheduled rule that folds repeats (`repeatCount`, `lastDetectedAtUtc`) | `ReceiveAlertUpdated` |

Upsert by `id` for **both** events and keep the copy with the highest `sequence`, because `ReceiveAlert` can repeat an alert the
client already holds. `ReceiveAlert` does not depend on the store's notification routes.

Delivery is best effort: a failed push is logged by the server, not retried, and events are not replayed after a reconnect. The
change is still stored, so recover it through `alerts/changes` or the active-alerts query.

## What is *not* pushed
- Telemetry readings and device online/offline changes. Poll the live views. (A sensor that stays silent longer than its
  `disconnectionThresholdMin` does raise a `CONNECTION_LOST` alert, which is pushed.)
- Alerts created from replayed (batch) readings, and repeats folded in by a replay. `alerts/changes` and the active-alerts query
  are how a client sees them.

## Mobile (worker) client
1. `GET /api/v1/workers/me/alerts/active` → render.
2. Connect with the worker token (no `JoinStore`).
3. On `ReceiveAlert` or `ReceiveAlertUpdated`: upsert by `id`, keeping the highest `sequence`. A `RESOLVED` alert leaves the
   active list. Sound the alarm for an active alert when `isCriticalLeakage` is true, and do not restart it just because the same
   alert was updated.
4. On reconnect, and every 30 s or so: step 1 again (workers have no `/changes` endpoint).
5. While disconnected, show "Cannot verify safety status". There is no push service, so a backgrounded app gets nothing.

## Reliable client algorithm (web)
1. `GET …/alerts/active` → render; `cursor = latestSequence`.
2. Subscribe to `ReceiveAlert` and `ReceiveAlertUpdated`, connect, then `JoinStore`.
3. Run `GET …/alerts/changes?afterSequence=cursor` (this closes the gap between steps 1 and 2). Follow `hasMore`.
4. On either alert event: upsert by `id`, keeping the copy with the highest `sequence`; a `RESOLVED` alert leaves the active
   list. Do **not** advance `cursor` from pushes; only `/changes` does.
5. On reconnect: `JoinStore`, then step 3.
6. Also run step 3 about every 30 s **while connected**, as the safety net for missed pushes and replayed readings.
7. If `latestSequence < cursor`, reload from step 1.

Access tokens expire after 20 minutes. Authentication happens when the connection is established, so
`accessTokenFactory` must return a valid token on every (re)connect: refresh it first (`POST /api/v1/auth/refresh`) when it is
about to expire, and send the user back to sign-in if the refresh fails.
