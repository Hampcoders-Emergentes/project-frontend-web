# SignalR (real-time)

| | |
|---|---|
| Hub URL | `{BASE_URL}/hubs/alerts` (the only hub) |
| Client | Web managers **and** mobile workers |
| Auth | `Authorization: Bearer`, or `?access_token=<jwt>` (WebSockets and SSE). The query form is honoured on hub paths |
| Join | **Manager:** `invoke("JoinStore", storeId)` after **every** connect and reconnect; groups are not restored. **Worker:** nothing to call; the server adds the connection to the worker's own store on every connect. `JoinStore` with any other store fails (`Store not found.`) |
| Events | `ReceiveAlert` (new alert), `ReceiveAlertUpdated` (alert changed), `PanelPauseChanged`, `ShiftHandover`, `WorkerJoined` (`{ storeId, workerId, fullName, roleLabel, joinedAtUtc }`, a worker registered through the QR invite), `ComplianceNotice` ([payloads](../api/monitoring/signalr-events.md)) |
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

Anonymous: `401`. Deactivated account: `403 ACCOUNT_NOT_ACTIVE`.

## What is *not* pushed
Telemetry readings, device online/offline, alert **acknowledge, assign, resolve or attach**, and repeat detections folded into an
existing alert (`repeatCount`). Poll `GET /api/v1/stores/{storeId}/alerts/changes` (web) or `GET /api/v1/workers/me/alerts/active`
(mobile) and the live views.

## Mobile (worker) client
1. `GET /api/v1/workers/me/alerts/active`, following `nextCursor` while `hasMore` → render.
2. Connect with the worker token (no `JoinStore`).
3. On `ReceiveAlert`: upsert by `id`; sound the alarm when `isCriticalLeakage` is true.
4. On reconnect, and every 30 s or so: step 1 again (workers have no `/changes` endpoint).
5. While disconnected, show "Cannot verify safety status". There is no push service, so a backgrounded app gets nothing.

## Reliable client algorithm (web)
1. `GET …/alerts/active` → follow `nextCursor` while `hasMore`, render; `cursor = latestSequence` (the same on every page).
2. Connect, then `JoinStore`.
3. Run `GET …/alerts/changes?afterSequence=cursor` (this closes the gap between steps 1 and 2).
4. On `ReceiveAlert`: upsert by `id`, keeping the copy with the highest `sequence`.
5. On reconnect: `JoinStore`, then step 3.
6. Also run step 3 every 10–30 s, because status changes are not pushed.
7. If `latestSequence < cursor`, reload from step 1.

Access tokens expire after 20 minutes. Authentication happens when the connection is established, so
`accessTokenFactory` must return a valid token on every (re)connect: refresh it first (`POST /api/v1/auth/refresh`) when it is
about to expire, and send the user back to sign-in if the refresh fails.
