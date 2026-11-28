# Flow 4: Maintenance resolution (technician is external)

**The technician never calls the API.** There is no technician app, login or checklist execution. The manager drives every state change.

```mermaid
sequenceDiagram
  participant Mgr as Manager (web)
  participant A as API
  participant N as n8n
  participant T as Technician (phone or email)
  Mgr->>A: GET /stores/{id}/technicians?available=true
  Mgr->>A: POST /alerts/{alertId}/assign {technicianId}
  A-->>Mgr: 200 ASSIGNED (or 409 with alternatives)
  A->>N: maintenance.requested (contact + target time)
  N->>T: message (defined in the n8n workflow, outside this repo)
  T-->>Mgr: on-site work, off-platform
  Mgr->>A: POST /stores/{id}/equipment/{eqId}/certificates
  Mgr->>A: POST /alerts/{alertId}/resolve {notes}
  A->>N: alert.resolved
```

| Step | Notes |
|---|---|
| Choose | `isCertified`, `isAvailable`, `specialty` |
| Assign | 409 `TECHNICIAN_UNAVAILABLE` → show `alternatives`; 409 `ALERT_ALREADY_RESOLVED` |
| Target window | 4 h critical, 48 h otherwise; **only in the webhook**, not on the alert resource |
| Certificate | optional and not linked to the alert; `documentFileUrl` must already be hosted |
| Resolve | final. A persistent fault is a single alert (repeat detections are folded in), so one call closes it. If the fault comes back afterwards, a new alert is opened |

If n8n is not configured, assignment still succeeds but **nobody notifies the technician**. Show their contact details in the UI.
