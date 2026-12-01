# Alert Management (`AlertManagement/`)

**Aggregate:** `Alert`. Source `TELEMETRY` (id derived from binding and reading) or `MANUAL_REPORT`.

```mermaid
stateDiagram-v2
  [*] --> OPEN
  OPEN --> ACKNOWLEDGED: acknowledge
  OPEN --> ASSIGNED: assign
  ACKNOWLEDGED --> ASSIGNED: assign
  ASSIGNED --> ASSIGNED: reassign
  OPEN --> RESOLVED: resolve
  ACKNOWLEDGED --> RESOLVED: resolve
  ASSIGNED --> RESOLVED: resolve
  RESOLVED --> [*]
```
**Active means every status except `RESOLVED`** (`OPEN`, `ACKNOWLEDGED`, `ASSIGNED`); acknowledging does not release an alert (KL-06, resolved).

**Invariants:** only the store owner changes an alert; manual reports are `CRITICAL` for smoke, sparks and burning smell and `NON_CRITICAL`
otherwise; one unresolved manual incident per equipment, which keeps every attached report and escalates on a high-hazard one;
every report (opening or attached) has a `reportId` and may carry up to 3 photos, registered only by the worker who submitted it
(photo rows live in `report_photos`, so parallel uploads never overwrite each other); `sequence` increases per store on every change (gaps are possible); `onDutyWorker` is captured from the roster; repeat detections of an active telemetry alert (same equipment, anomaly type and severity, last seen within `Alerts:DuplicateCooldownMinutes`, default 5) are folded into it as `repeatCount` / `lastDetectedAtUtc` (KL-04, resolved).

**Publishes:** `AlertRaised` (panel pause override), SignalR `ReceiveAlert`, external dispatches, n8n `alert.critical.created`, `alert.manual.reported`, `maintenance.requested`, `alert.resolved`.
**Consumes:** technician directory, shift roster.
**API:** [alerts](../api/monitoring/alerts.md).
