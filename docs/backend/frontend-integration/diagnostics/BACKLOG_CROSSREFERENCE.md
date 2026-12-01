# Backlog cross-reference

Source: `docs/product-backlog.md` (git-ignored, local). Backend scope only.
✅ implemented · 🟡 partial · 🧩 client-side responsibility · ❌ not in the backend · 🔴 implemented but broken.
"Offline" scenarios (S2/S3 about lost connectivity) are client caching unless noted. A ✅ means the endpoints exist; it is not a statement that every acceptance scenario was tested.

| Story | Client | Status | Endpoints | Gaps |
|---|---|---|---|---|
| US01–US05 Landing content | Web | 🧩 | none | static content |
| US06 Plans and evidence | Web | ✅ | `GET /subscriptions/plans` | |
| US07 Demo request | Web | ✅ | `/contact-requests` | |
| US08 Equipment risk | Both | ✅ | `…/risk-level`, `workers/me/equipment` (risk fields), `workers/me/equipment/{id}/risk-level` | `doNotOperate` (S1), `isSupervised`/`UNKNOWN` (S2); S3 offline is client-side |
| US09 Report anomaly | Both | ✅ / 🧩 | web `…/anomalies`, mobile `workers/me/anomaly-reports` (+ `…/{reportId}/photos`) | worker ids from `workers/me/areas`; retry-safe with `Idempotency-Key`; up to 3 photos per mobile report (extension of US09, no story yet) |
| US10 Audible leakage alarm | Mobile | 🟡 | `/hubs/alerts` `ReceiveAlert`, `workers/me/alerts/active`, `isCriticalLeakage` | real-time while the app is open; no push in the background; alarm is client or device work (KL-03) |
| US11 Safe to clean | Both | ✅ | web `…/safety-status` (equipment), mobile `workers/me/areas/{areaId}/safety-status` | area aggregate `SAFE|UNSAFE|UNVERIFIED` with reasons |
| US12 Shutdown protocol | Both | ✅ / 🧩 | `…/shutdown-protocol` (web, `isDefault`), `workers/me/equipment/{id}/shutdown-protocol` | worker gets "do not manipulate, notify the Manager" when `isDefault` (S2); S3 cache is client-side |
| US13 Shift handover | Both | ✅ | `shifts/handover`, `workers/me/shift-handovers` | retry-safe with `Idempotency-Key` |
| US14 Emergency guide | Both | ✅ / 🧩 | `safety-guides/electrical-incident`, `workers/me/safety-guides/electrical-incident` | S2/S3 offline fallback is client-side |
| US15 Moisture warning | Both/IoT | ✅ | telemetry fields, `MOISTURE_HAZARD`, `workers/me/areas/{areaId}/environment` | per-area `HAZARD|WARNING|NORMAL|UNMONITORED` with wet-surface warning (S1) and caution when unsupervised (S2); S3 buffering is device-side (`readings/batch`) |
| US16 Grid status | Web | ✅ | `grid-status` | `temperatureCelsius` per equipment (null without probe or when disconnected); temperature feeds the risk level |
| US17 Emergency alerts | Web | ✅ | SignalR, routes, `alerts/{id}/deliveries` | `usesDefaultThresholds` on alerts; per-channel status (SENT/PENDING/STANDBY/FAILED/SKIPPED_UNCONFIGURED); no recipient receipts |
| US18 Thresholds | Web | ✅ | `…/thresholds` | electrical + temperature limits (`HIGH_TEMPERATURE`); `isDefault` / `customizedAtUtc` |
| US19 Alert history | Both | ✅ | `stores/{id}/alerts`, `workers/me/alerts` | standard paged envelope; worker history of its own store (Block 3) |
| US20 Assign technician | Web | ✅ | `alerts/{id}/assign` | delivery via n8n |
| US21 Sensor connectivity | Web | ✅ | `sensors/connectivity`, `CONNECTION_LOST` alerts | 60 s sweep against `disconnectionThresholdMin`; one alert per silence |
| US22 Predictive maintenance | Web | ✅ | `maintenance/predictions` | rule-based |
| US23 On-duty worker | Web | ✅ | `onDutyWorker` on alerts, `PUT alerts/{id}/on-duty-worker` | complete or correct from a worker account, a roster shift or a free code |
| US24 Consumption by equipment | Web | ✅ | consumption endpoints | |
| US25 Comparison | Web | ✅ | `analytics/comparison` | |
| US26 Off-hours | Web | ✅ | `off-hours-consumption`, n8n, `UNUSUAL_CONSUMPTION` alerts | needs opening hours; evaluated hourly |
| US27 Cost forecast | Web | ✅ | `cost-projection` | `isPreliminary` + `recommendedRequeryDate` (S2), `isStaleTariff` + `tariffLastUpdatedUtc` (S3); tariff dates come from configuration |
| US28 Energy report | Web | ✅ | `analytics/reports`, `analytics/report-jobs`, `report-jobs/{jobId}` | queued `QUEUED|PROCESSING|COMPLETED|FAILED`, retried while the service fails (S3); synchronous endpoint kept |
| US29 Budget | Web | ✅ | `analytics/budget*` | |
| US30 Safety report | Web | ✅ | `compliance/reports/*`, `compliance/report-jobs`, `report-jobs/{jobId}` | queued generation with status polling (S3); synchronous endpoint kept |
| US31 Weekly checklist | Web | ✅ | `compliance/checklists` | incomplete submit saved as `DRAFT` with `missingFields` |
| US32 Certificates | Web | ✅ | certificates (JSON or multipart) | file upload: PDF/JPEG/PNG/WebP ≤ 10 MB, validated by content, MIME type and extension; URL-only registration kept |
| US33 Compliance score | Web | ✅ | `compliance/score` | `sensorCoveragePercent`, monitored/total counts, `coverageWarning`, `unmonitoredEquipment` (S3) |
| US34 Expiry notices | Web | ✅ | `compliance/expirations`, `ComplianceNotice` | |
| US35 Worker accounts | Web | ✅ | `stores/{id}/workers` | |
| US36 Channel preference | Web | 🟡 | `profiles/me/notification-channels` | log-only channels are skipped and fall back |
| US37 Web sign-in | Web | ✅ | `auth/sign-in` | lockout 5 failures → 423 for 15 min (S3, KL-08); uniform 401; email casing fixed (KL-07) |
| US38 Password recovery | Web | 🟡 | forgot/reset | S2 deliberately not disclosed; needs SMTP |
| US39 Floor layout | Web | ✅ | `layout` | |
| US40 Signature | Web | ✅ | `compliance/signature` | linked to the store |
| US41 Audit log | Web | ✅ | `audit-logs` | business events (`eventType`, `category`, `summary`, actor snapshot, target, `changes`, `clientChannel`); reads hidden by default; 401 not attributed to stores |
| US42 Touch pause | Both | ✅ | `stores/{id}/panel/pause`, `workers/me/panel-pause` | same rules from either session; S3 offline is client/panel-side |
| TS01 Telemetry API | IoT | ✅ | `devices/me/readings` | 10 s clock tolerance |
| TS02 Dispatch API | Internal | 🟡 | `alerts/dispatch` | S2 "queue unclassified for review" not implemented |
| TS03 Offline sync | IoT | 🟡 | `readings/batch` | readings only; rotation policy is device-side |
| TS04 OHS report | Web | ✅ | `compliance/reports/generate` | inside the monolith, not a separate service |
| TS05 Auth + audit | Both | ✅ | auth, `auth/logout`, audit | refresh, password length, lockout, logout and revocation on password change/reset (KL-01, KL-08) |
| TS06 Providers | Internal | 🟡 | dispatch queue | no provider delivery receipts beyond HTTP success; LOG_ONLY counts as sent |

## Requested capabilities that do not exist
Technician login or mobile app · maintenance schedules, work orders and execution checklists · QR or asset-lookup API ·
push notifications · kiosk or store-bound worker sign-in · stream processing · configurable anomaly-rule API · tariff API ·
telemetry push. (Worker SignalR exists since KL-03; sign-out since Block 1.)

## Profile editing
`PATCH /profiles/me/personal-data` is a safe partial update since the KL-02 fix. `dni` and `dateOfBirth` cannot be edited.
