# Backlog cross-reference

Source: `docs/product-backlog.md` (git-ignored, local). Backend scope only.
✅ implemented · 🟡 partial · 🧩 client-side responsibility · ❌ not in the backend · 🔴 implemented but broken.
"Offline" scenarios (S2/S3 about lost connectivity) are client caching unless noted. A ✅ means the endpoints exist; it is not a statement that every acceptance scenario was tested.

| Story | Client | Status | Endpoints | Gaps |
|---|---|---|---|---|
| US01–US05 Landing content | Web | 🧩 | none | static content |
| US06 Plans and evidence | Web | ✅ | `GET /subscriptions/plans` | |
| US07 Demo request | Web | ✅ | `/contact-requests` | |
| US08 Equipment risk | Web | 🟡 | `…/risk-level` | **not available to workers** (KL-05: discovery resolved, risk still manager-only) |
| US09 Report anomaly | Both | ✅ / 🧩 | web `…/anomalies`, mobile `workers/me/anomaly-reports` | worker ids from `workers/me/areas`; S3 discards new text |
| US10 Audible leakage alarm | Mobile | 🟡 | `/hubs/alerts` `ReceiveAlert`, `workers/me/alerts/active`, `isCriticalLeakage` | real-time while the app is open; no push in the background; alarm is client or device work (KL-03) |
| US11 Safe to clean | Web | 🟡 | `…/safety-status` | per equipment, not per area; no worker access |
| US12 Shutdown protocol | Web | 🟡 | `…/shutdown-protocol` | a generic default is returned instead of S2 "do not manipulate"; use `isDefault` |
| US13 Shift handover | Both | ✅ | `shifts/handover`, `workers/me/shift-handovers` | retry-safe with `Idempotency-Key` |
| US14 Emergency guide | Web | 🟡 | `safety-guides/electrical-incident` | no worker access |
| US15 Moisture warning | Web/IoT | ✅ | telemetry fields, `MOISTURE_HAZARD` | workers see only the resulting alert |
| US16 Grid status | Web | 🟡 | `grid-status` | **no temperature metrics** |
| US17 Emergency alerts | Web | 🟡 | SignalR, routes | in-app feed always pushed; no "pending configuration" flag for default thresholds |
| US18 Thresholds | Web | 🟡 | `…/thresholds` | electrical only, **no temperature**; no default flag |
| US19 Alert history | Web | ✅ | `stores/{id}/alerts` | |
| US20 Assign technician | Web | ✅ | `alerts/{id}/assign` | delivery via n8n |
| US21 Sensor connectivity | Web | ✅ | `sensors/connectivity` | |
| US22 Predictive maintenance | Web | ✅ | `maintenance/predictions` | rule-based |
| US23 On-duty worker | Web | 🟡 | `onDutyWorker` on alerts | **no endpoint to complete a missing attribution** |
| US24 Consumption by equipment | Web | ✅ | consumption endpoints | |
| US25 Comparison | Web | ✅ | `analytics/comparison` | |
| US26 Off-hours | Web | ✅ | `off-hours-consumption`, n8n | |
| US27 Cost forecast | Web | 🟡 | `cost-projection` | no preliminary / stale-tariff flags seen in the response |
| US28 Energy report | Web | 🟡 | `analytics/reports` | synchronous, not queued |
| US29 Budget | Web | ✅ | `analytics/budget*` | |
| US30 Safety report | Web | ✅ | `compliance/reports/*` | synchronous |
| US31 Weekly checklist | Web | 🟡 | `compliance/checklists` | incomplete submit is rejected, **not auto-saved** |
| US32 Certificates | Web | ✅ | certificates | URL only, no upload |
| US33 Compliance score | Web | 🟡 | `compliance/score` | no sensor-coverage warning |
| US34 Expiry notices | Web | ✅ | `compliance/expirations`, `ComplianceNotice` | |
| US35 Worker accounts | Web | ✅ | `stores/{id}/workers` | |
| US36 Channel preference | Web | 🟡 | `profiles/me/notification-channels` | log-only channels are skipped and fall back |
| US37 Web sign-in | Web | 🟡 | `auth/sign-in` | **no lockout (S3)**; email casing fixed (KL-07) |
| US38 Password recovery | Web | 🟡 | forgot/reset | S2 deliberately not disclosed; needs SMTP |
| US39 Floor layout | Web | ✅ | `layout` | |
| US40 Signature | Web | ✅ | `compliance/signature` | linked to the store |
| US41 Audit log | Web | ✅ | `audit-logs` | |
| US42 Touch pause | Web panel | ✅ | `panel/pause` | needs the manager session |
| TS01 Telemetry API | IoT | ✅ | `devices/me/readings` | 10 s clock tolerance |
| TS02 Dispatch API | Internal | 🟡 | `alerts/dispatch` | S2 "queue unclassified for review" not implemented |
| TS03 Offline sync | IoT | 🟡 | `readings/batch` | readings only; rotation policy is device-side |
| TS04 OHS report | Web | ✅ | `compliance/reports/generate` | inside the monolith, not a separate service |
| TS05 Auth + audit | Both | 🟡 | auth, audit | refresh and password length fixed (KL-01, KL-08); no logout or manager lockout (KL-08) |
| TS06 Providers | Internal | 🟡 | dispatch queue | no provider delivery receipts beyond HTTP success; LOG_ONLY counts as sent |

## Requested capabilities that do not exist
Technician login or mobile app · maintenance schedules, work orders and execution checklists · QR or asset-lookup API ·
push notifications · worker SignalR · kiosk or store-bound worker sign-in · stream processing · configurable anomaly-rule API ·
sign-out · tariff API · telemetry push.

## Profile editing
`PATCH /profiles/me/personal-data` is a safe partial update since the KL-02 fix. `dni` and `dateOfBirth` cannot be edited.
