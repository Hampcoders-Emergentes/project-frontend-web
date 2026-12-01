# Flow 3: Live telemetry → critical alert → SignalR + n8n

```mermaid
sequenceDiagram
  participant E as ESP32
  participant A as API
  participant DB as PostgreSQL
  participant W as Web (SignalR)
  participant M as Mobile (SignalR)
  participant N as n8n
  E->>A: POST /devices/me/readings (leakage ≥ alertLimitAmps)
  A->>A: check age ≤ disconnectionThresholdMin, run rules
  alt no active alert for this equipment + type + severity seen in the last 5 min
    A->>DB: one transaction: reading + alert + dispatches + outbox
    A-->>W: ReceiveAlert (always)
    A-->>M: ReceiveAlert (worker of the store)
    A-->>W: PanelPauseChanged OVERRIDDEN (if a pause was active)
    A->>N: alert.critical.created (outbox, about 5 s)
  else the same condition is already active
    A->>DB: reading + repeatCount/lastDetectedAtUtc on the existing alert
  end
  A-->>E: 204 (no verdict)
  W->>A: POST …/acknowledgement
  A-->>W: ReceiveAlertUpdated (status ACKNOWLEDGED)
  A-->>M: ReceiveAlertUpdated (still active until resolved)
```

- External email, SMS and webhook go out about every 15 s according to the routes (default: none).
- SignalR delivery is best effort; run `/alerts/changes` (web) or `/workers/me/alerts/active` (mobile) to recover.
- **De-duplication:** while an active telemetry alert for the same equipment, anomaly type and severity was last seen within
  `Alerts:DuplicateCooldownMinutes` (default 5), further detections only increase its `repeatCount`: no new alert, dispatch, n8n event
  or push. A higher severity, or any detection after the alert is resolved, opens a new alert.
- **Acknowledged ≠ resolved:** an acknowledged alert still counts as active (lists, counters, risk, panel-pause guard).
- Replayed old readings produce records only. A capture time up to 10 s ahead of the server clock is accepted.
- Repeat detections folded into the open alert are pushed as `ReceiveAlertUpdated` (`repeatCount`), not as new alerts.
- Alarm trigger: `isCriticalLeakage` (critical + `CURRENT_LEAKAGE`). Treat any `CRITICAL` as urgent.
