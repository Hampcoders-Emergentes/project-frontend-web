# Flow 2: Worker shift (Mobile, DNI + PIN)

```mermaid
sequenceDiagram
  participant Mgr as Manager (web)
  participant M as Flutter
  participant A as API
  participant C as Cloudinary
  Mgr->>A: POST /stores/{id}/workers {dni, fullName, pin}
  M->>A: POST /auth/worker/sign-in {dni, pin}
  A-->>M: token, refreshToken, storeId, fullName
  M->>A: GET /workers/me
  M->>A: GET /workers/me/areas (cache the store layout)
  M->>A: GET /workers/me/alerts/active
  M->>A: connect /hubs/alerts (worker token, no JoinStore)
  A-->>M: ReceiveAlert (pushed while connected)
  loop every ~30 s and on every reconnect
    M->>A: GET /workers/me/alerts/active
  end
  M->>A: POST /workers/me/anomaly-reports {areaId, equipmentId from /workers/me/areas} + Idempotency-Key
  A-->>M: reportId
  opt photos (background, never blocks the report)
    M->>A: POST /workers/me/anomaly-reports/{reportId}/photos/upload-url
    M->>C: POST file + fields (Cloudinary)
    M->>A: POST /workers/me/anomaly-reports/{reportId}/photos {providerId}
  end
  M->>A: POST /workers/me/shift-handovers (send once)
  M->>M: delete tokens
```

1. **Sign in.** Handle 401 (wrong), 423 (count down to `lockedUntilUtc`), 403 (deactivated). Save `storeId` and `fullName` now; refresh would not return them.
2. **Load the layout.** `GET /workers/me/areas` gives every area with its equipment (ids and names). Use it for the report picker and
   to show equipment names on alerts (alerts carry only `equipmentId`).
3. **Watch alerts.** Render `GET /workers/me/alerts/active`, then connect to `/hubs/alerts`; the server joins the worker to its store.
   On `ReceiveAlert` with `isCriticalLeakage` (or `hasCriticalLeakage` on the list): full-screen red lockout, sound and vibration,
   "do not touch the equipment; keep away". Re-read the list on every reconnect and about every 30 s. While the hub is disconnected or
   the list fails, show **"Cannot verify safety status"**, never a green state.
   Acknowledged alerts stay in the list (`status: "ACKNOWLEDGED"`) until resolved, so the alarm state lasts until the incident is
   closed. A persistent fault is one alert with a growing `repeatCount`, not a stream of new alerts.
   There is no push service: a backgrounded or killed app receives nothing.
4. **Report.** Pick `areaId` + `equipmentId` from the layout and send an `Idempotency-Key` (one UUID per report, kept in the offline
   queue). 201 new, 200 attached or replayed; show `confirmation` at once and keep `reportId`. Then, optionally, attach up to 3
   photos in the background ([photos](../api/monitoring/alerts.md#photos-of-an-anomaly-report)); a failed photo never affects the report.
5. **Handover.** `{ "notes": "…" }` with an `Idempotency-Key` (one UUID per handover, kept in the offline queue): a retry returns
   200 with the same handover.
6. **Session.** Access tokens last 20 minutes. Refresh silently with `POST /auth/refresh` (single-flight; store both new tokens), then
   reconnect the hub with the new token. If refresh fails, send the worker back to DNI + PIN sign-in. Never store the PIN. There is no
   logout call.
