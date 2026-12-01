# Discrepancies: expectations and existing docs vs. code

There was **no existing `frontend-integration/` folder** (not on disk, not in git history), so all of it is new.
The comparisons below are against the documentation brief and other repository documents.

## Documentation brief vs. code

| Brief says | Code does |
|---|---|
| Roles `ADMIN`, `MANAGER`/`OWNER`, `WORKER`, `TECHNICIAN`, `DEVICE` | `Manager`, `Worker`, `Admin`, `SuperAdmin`. No Owner or Technician role; a device is a machine credential |
| Technician web portal and mobile app, execution checklists | Technicians are contact records without access |
| Worker sign-in per store or kiosk | DNI + PIN only; the store comes from the account |
| Push / real-time safety alerts on mobile; local red-light lockout warnings | Workers can connect to the store SignalR group while the app is open; background push is unavailable. Any lockout warning is client or device logic |
| QR / asset inspection on mobile | No QR or worker asset endpoint |
| Maintenance schedules, work orders, technician dispatch | Only alert assignment + n8n webhook, certificates and predictions |
| Batch/stream processing and anomaly-rule contracts | Batch replay ingestion only; rules are fixed in code |
| Fixed 10-minute drift threshold bypasses alerts | Per-equipment `disconnectionThresholdMin` (default 10). Only single ingestion skips; batch still records instantaneous alerts without notifying. Future timestamps are rejected |
| No alert cooldown or dedup | Confirmed for telemetry. Manual reports **are** de-duplicated per equipment |
| SMS/email are LOG_ONLY | Only when no provider is configured |
| SignalR hubs (plural) | One hub for managers and workers |
| HMAC signatures (security) | Outbound webhooks and Stripe inbound only |
| `422` in error mapping | Used in two cases only |
| Multi-store CRUD, alert triage | Create, read, rename and soft delete for stores, areas, equipment (since `0e39586`) |

## Repository docs and code comments vs. behaviour

| Source | Claim | Actual |
|---|---|---|
| `BOUNDED-CONTEXTS.md`, Webhook contract | default endpoint `{BaseUrl}/webhook/{event}` | default `DefaultPath` is `/webhook/electrolink/events` (`DEPLOYMENT.md` is correct) |
| `BOUNDED-CONTEXTS.md`, users table | managers have refresh | correct since the KL-01 fix (it returned 500 at `065841b`) |
| `StoreAlertsController` comment | `status=OPEN\|ACKNOWLEDGED` | four statuses accepted |
| `PanelPauseController.End` comment | response has `isPaused=false` | the member is `isInputLocked` |
| `Subscription` class comment | states include `DEGRADED` | degrade sets `ACTIVE` + BASIC |
| `DeactivateProfileResource` comment | "DELETE /me" | deactivation is `POST /me/deactivate` |
| `Money` comment (Subscriptions) | amount in cents | correct since the KL-09 fix (the webhook passed whole units at `065841b`) |
| `AuthenticationController` forgot-password vs. backlog US38 S2 | backlog: report unknown email | always 200 |
| Backlog US18 / US16 | temperature thresholds and metrics | present in `ade4187` when the temperature probe reports a value |
| Backlog US37 S3 | manager lockout | `423 ACCOUNT_LOCKED` with `lockedUntilUtc` is implemented |
| Backlog US31 S2 | incomplete submit saved as draft | returns a `DRAFT` with `missingFields` and `submissionRequested` |
| Plan catalog features | features differ by plan | only quantity limits are enforced |

## Cross-check performed
The original inventory comparison covered 129 operations. The endpoint inventory was later expanded for `ade4187`; the hub,
`/health`, documentation routes and legacy auth aliases are listed separately. Recheck the OpenAPI document against a running
`ade4187` instance before relying on a deployment.
