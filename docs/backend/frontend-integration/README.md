# ElectroLink: frontend integration

Source of truth: C# code at commit `0e39586` (branch `develop`). The original findings were checked against a local Docker run of
`065841b`; the fixes in `c20c77c` and `0e39586` are covered by the HTTP integration tests in `tests/Electrolink.Backend.IntegrationTests`.

## Read this first: release blockers

| | Issue |
|---|---|
| 🟡 | **No push for a backgrounded worker app**: workers get real-time alerts on `/hubs/alerts` only while the app is open ([KL-03](diagnostics/KNOWN_LIMITATIONS.md#kl-03)) |

Resolved in `c20c77c` and `0e39586` (**production needs a redeploy, including both new migrations, to get them**): token refresh
(KL-01), profile PATCH data loss (KL-02), worker real-time alerts (KL-03, except push), alert de-duplication (KL-04), worker
area/equipment discovery (KL-05), acknowledged alerts staying active (KL-06), email casing (KL-07), password length (KL-08), payment
amounts (KL-09), device clock tolerance (KL-10), honest notification status and an unconditional in-app feed (KL-11), complete
signed photo upload (KL-12), clean subscription errors (KL-13), profile suspension and restore (KL-14), rename, delete and unbind
(KL-15), `ReceiveAlertUpdated` (KL-16), critical staff reports (KL-17), idempotent handovers (KL-18), Stripe event coverage (KL-19)
and part of KL-20. The rest of KL-20 was closed in Block 3 (`ade4187`, **breaking**): every paginated list returns
`{ items, page, pageSize, totalItems, totalPages }`, readings and alerts share one UPPER_SNAKE_CASE anomaly vocabulary
(`VOLTAGE_SWELL` replaced `OVERVOLTAGE`), and `/devices/me/thresholds` uses `normalLimitAmps` / `alertLimitAmps`. Block 3 also made
the store audit log a business-event trail and added queued reports, certificate uploads, cost-projection and coverage flags, and
the worker history and environment endpoints.
Anomaly report photos (migration `AnomalyReportPhotos`): every manual report now returns a `reportId` (also on each
`attachedReports[]` entry), the worker report endpoint honours `Idempotency-Key`, and workers can attach up to 3 photos per report
that the manager sees in `Alert.photos` / `attachedReports[].photos` ([alerts.md](api/monitoring/alerts.md#photos-of-an-anomaly-report)).
`GET …/alerts/active` (web and worker) is now cursor-paginated: `limit` (1–100, default 100), `cursor`, `hasMore`, `nextCursor`;
walk every page before replacing your list. Without them the response is the same first 100 as before, and `hasCriticalLeakage` is
now computed over every active alert, not only the returned ones ([alerts.md](api/monitoring/alerts.md#get-apiv1storesstoreidalertsactive)).
Details in [KNOWN_LIMITATIONS](diagnostics/KNOWN_LIMITATIONS.md).

## Environments

| Environment | Base URL |
|---|---|
| Production (Railway) | `https://project-backend-api-production-94da4e71.up.railway.app` |
| Local `dotnet run` | `http://localhost:5055` (https profile also `https://localhost:7175`) |
| Local `docker compose up` | `http://localhost:8080` |

`GET /health` · docs UI `/scalar/v1` · spec `/openapi/v1.json`.

On 2026-11-27, production `/health` answered `Healthy` and its OpenAPI path and method set matched the local build.
**No other behaviour was tested against production**, and its provider configuration (SMTP, SMS, Stripe, Cloudinary, n8n, extra CORS origins) is unknown.

## Versioning
All REST routes are under `/api/v1`. There is no version negotiation. Error codes are stated to be add-only.
`/api/v1/authentication/*` is a legacy alias.

## Headers
| Header | Direction | Use |
|---|---|---|
| `Authorization: Bearer <token>` | → | users |
| `Content-Type: application/json` | → | JSON bodies |
| `Idempotency-Key` | → | 4 POSTs only |
| `X-Device-Key` | → | ESP32 only |
| `X-Internal-Key` | → | internal dispatch only |
| `X-Refreshed-Token`, `Location`, `Retry-After`, `Idempotent-Replayed` | ← | CORS-exposed |

## Two clients

| | **Web**: `project-frontend-web` (Angular, Vercel) | **Mobile**: `project-frontend-mobile` (Flutter) |
|---|---|---|
| Users | `Manager` (store owner); `Admin`/`SuperAdmin` back office | `Worker` |
| Sign-in | `POST /api/v1/auth/sign-in` | `POST /api/v1/auth/worker/sign-in` (DNI + 4-digit PIN) |
| Scope | stores, assets, devices, alerts, planning, analytics, compliance, billing | own identity, active alerts, anomaly report, shift handover |
| Real-time | SignalR + delta polling | polling |
| Guide | [guides/web-angular.md](guides/web-angular.md) | [guides/mobile-flutter.md](guides/mobile-flutter.md) |

**Technicians have no account in either client.** They are contact records reached through n8n. There is no `OWNER`, `TECHNICIAN` or `DEVICE` role.

## Index
- **API:** [inventory](api/endpoint-inventory.md) · [role matrix](api/role-access-matrix.md) · [enums](api/enums.md)
  - IAM: [auth](api/iam/authentication.md), [users, workers, audit](api/iam/users-workers-audit.md)
  - [Profiles](api/profiles/profiles.md) · [Subscriptions](api/subscriptions/subscriptions.md) · [Assets](api/assets/equipment.md)
  - Store management: [stores, devices](api/store-management/stores-devices.md), [shifts, panel, guide](api/store-management/shifts-panel-safety.md), [notifications](api/store-management/notifications.md)
  - Monitoring: [telemetry](api/monitoring/telemetry.md), [alerts](api/monitoring/alerts.md), [SignalR events](api/monitoring/signalr-events.md)
  - [Planning](api/planning/maintenance.md) · Processing: [rules](api/processing/anomaly-rules.md), [analytics](api/processing/analytics.md), [compliance](api/processing/compliance.md)
- [Architecture](architecture/system-overview.md) · [Bounded contexts](bounded-contexts/)
- Flows: [onboarding + Stripe](flows/01-web-onboarding-and-stripe.md), [worker shift](flows/02-mobile-worker-shift.md), [critical alert](flows/03-telemetry-to-critical-alert.md), [maintenance](flows/04-maintenance-resolution.md)
- Integrations: [SignalR](integrations/signalr.md), [n8n](integrations/n8n-webhooks.md), [Stripe](integrations/stripe.md), [files, email, SMS](integrations/file-storage-email-sms.md), [ESP32](integrations/esp32-ingestion.md)
- Security: [JWT and sessions](security/jwt-and-sessions.md), [RBAC, keys, CORS](security/rbac-and-machine-auth.md)
- [Errors](errors/error-contract.md) · [Schemas](schemas/README.md)
- Diagnostics: [limitations](diagnostics/KNOWN_LIMITATIONS.md) · [backlog map](diagnostics/BACKLOG_CROSSREFERENCE.md) · [discrepancies](diagnostics/DOC_DISCREPANCIES.md)

## How to read the examples
- JSON blocks under success and error headings were **captured from the local run** with synthetic data. Tokens and keys are redacted, and some long arrays are trimmed to the first items, so counts can exceed the entries shown.
- Local providers: payments and file storage **disabled**, no SMTP or SMS, n8n pointed at an unreachable URL.
- Anything marked "from code" (including SignalR event frames, Stripe webhooks, and a few success shapes) was **not** observed at runtime.
- Angular and Dart snippets and `schemas/` are hand-written and were not compiled or schema-validated against the API.
