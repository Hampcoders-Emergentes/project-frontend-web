# Known limitations and defects

State of commit `ade4187` (branch `develop`). The issues were found at `065841b`; KL-01 to KL-09 were fixed in `c20c77c`,
KL-10 to KL-20 in `0e39586`, KL-05 / KL-08 closed in `e9eb962` (Block 1), the KL-20 rule gap in `9fdd640` (Block 2:
manager web P1 gaps) and the rest of KL-20 (contract standardization) in `ade4187` (Block 3).
**Evidence:** 🟢 reproduced against a local Docker run of this code; 🔵 established by reading the code, not reproduced; ✅ fixed and
covered by an automated HTTP test (`tests/Electrolink.Backend.IntegrationTests`, real pipeline against PostgreSQL 16).
The issues were not reproduced against the Railway deployment. **A fix reaches production only after `0e39586` is deployed there**
(it includes the migrations `AlertRepeatDetectionsAndPaymentMinorUnits` and `AssetLifecycleReportsAndHandoverKeys`), and the
KL-05/KL-08 fixes only after `e9eb962` is deployed **with its migration `ManagerSignInLockout`**, and the Block 2 changes only
after `9fdd640` is deployed **with its migration `TemperatureThresholdsRulesAndAttribution`**, and the Block 3 changes only after
`ade4187` is deployed **with its migration `DomainAuditLogReportJobsAndAnomalyCodes`** (and both frontends and the ESP32
firmware updated to the new contracts).

## Summary

| ID | Severity | Evidence | Issue |
|---|---|---|---|
| [KL-01](#kl-01) | ✅ Resolved (was 🔴 Blocker) | ✅ | ~~Token refresh always returns 500~~ |
| [KL-02](#kl-02) | ✅ Resolved (was 🔴 Blocker, data loss) | ✅ | ~~Profile PATCH erases personal data~~ |
| [KL-03](#kl-03) | 🟡 Mostly resolved (was 🔴 Safety) | ✅ | ~~Workers get no real-time alerts~~; no push for a backgrounded app |
| [KL-04](#kl-04) | ✅ Resolved (was 🟠 High) | ✅ | ~~No alert deduplication or cooldown~~ |
| [KL-05](#kl-05) | ✅ Resolved (was 🟠 High) | ✅ | ~~Worker app cannot discover equipment~~; ~~safety data manager-only~~ (no QR lookup) |
| [KL-06](#kl-06) | ✅ Resolved (was 🟠 High, safety) | ✅ | ~~Acknowledged alerts stop counting as active~~ |
| [KL-07](#kl-07) | ✅ Resolved (was 🟠 High) | ✅ | ~~Email matching is case-sensitive~~ |
| [KL-08](#kl-08) | ✅ Resolved (was 🟠 High) | ✅ | ~~Weak password policy~~; ~~no lockout or logout~~ |
| [KL-09](#kl-09) | ✅ Resolved (was 🟠 High) | ✅ | ~~Payment amounts 100× too small~~ |
| [KL-10](#kl-10) | ✅ Resolved (was 🟠 High) | ✅ | ~~No clock tolerance~~; old single readings still skip evaluation (by design) |
| [KL-11](#kl-11) | ✅ Resolved (was 🟠 High) | ✅ | ~~Routing can silently deliver nothing~~ |
| [KL-12](#kl-12) | ✅ Resolved (was 🟡 Medium) | ✅ | ~~Signed photo upload unusable; no upload validation~~ |
| [KL-13](#kl-13) | ✅ Resolved (was 🟡 Medium) | ✅ | ~~Subscription errors surface as 500 or are lost~~ |
| [KL-14](#kl-14) | ✅ Resolved (was 🟡 Medium) | ✅ | ~~Suspended profile never restored~~ (and suspension itself never fired) |
| [KL-15](#kl-15) | ✅ Resolved (was 🟡 Medium) | ✅ | ~~Missing update, delete and unbind operations~~ |
| [KL-16](#kl-16) | 🟡 Mostly resolved (was 🟡 Medium) | ✅ | ~~Lifecycle changes not pushed~~; single-instance constraints remain |
| [KL-17](#kl-17) | ✅ Resolved (was 🟡 Medium) | ✅ | ~~Fixed severity, attached content discarded~~ |
| [KL-18](#kl-18) | ✅ Resolved (was 🟡 Medium) | ✅ | ~~Worker handover not retry-safe~~ |
| [KL-19](#kl-19) | ✅ Resolved (was 🟡 Medium) | ✅ | ~~Stripe webhook parsing gaps~~ |
| [KL-20](#kl-20) | ✅ Resolved (was ⚪ Low) | ✅ | ~~Contract traps~~: one pagination envelope, one anomaly vocabulary, aligned threshold names |
| [KL-21](#kl-21) | ⚪ Low | 🔵 | Report photos: thumbnail links do not expire; retention removal is not pushed; production Cloudinary unverified |

---

## KL-01
✅ **Resolved in `c20c77c`.**

**Was:** `POST /api/v1/auth/refresh` (and the legacy alias) returned 500 for every request: valid, invalid, empty and worker tokens.
The log showed `InvalidOperationException: Record type '…RefreshTokenResource' has validation metadata defined on property 'RefreshToken'…`.
**Cause:** `[property: Required]` on a record's primary-constructor parameter. MVC refuses to validate such a record and throws.
**Fix:** `[Required] string RefreshToken`. The same defect was also removed from five Subscriptions request records
(`CreateCheckoutSessionResource`, `CreateBillingPortalSessionResource`, `ChangeSubscriptionPlanResource`,
`ChangeSubscriptionPlanInternalResource`, `CreateSubscriptionResource`).
**Current behaviour** (see [authentication.md](../api/iam/authentication.md#post-apiv1authrefresh)):
`200` with a rotated pair for managers and workers; `401 UNAUTHENTICATED` for an unknown, expired or reused token (a reuse revokes
every session of the user); `400 VALIDATION_FAILED` (`errors.RefreshToken = ["REQUIRED"]`) for a missing or empty token.
**Verification:**
- `tests/Electrolink.Backend.IntegrationTests/IAM/AuthRefreshHttpTests.cs`: real HTTP pipeline against PostgreSQL 16. Covers manager
  refresh on both routes, worker refresh (the new token keeps `storeId` and opens `GET /workers/me`), rotation, reuse detection, and
  401/400 cases.
- `tests/Electrolink.Backend.UnitTests/Shared/Interfaces/RecordValidationMetadataTests.cs` fails the build if any record in the API
  puts a validation attribute on a constructor-bound property again.
- With the fix reverted, those tests fail.

## KL-02
✅ **Resolved in `c20c77c`.**

**Was:** a `PATCH /api/v1/profiles/me/personal-data` of only `firstName` on a completed profile responded 500 but **committed**
`phone_number`, `dni`, `date_of_birth` and every address column as `NULL`. Every later `GET /profiles/me` then returned 500.
**Cause (confirmed):** `PersonalData.Update` built the new value with `this with { … }`, which **shared** the nested `PhoneNumber`,
`Dni`, `DateOfBirth` and `Address` instances with the old one. EF Core maps them as owned entities and tracks them by reference, so
it deleted them together with the replaced owner.
**Fix:**
- Every nested value object is now copied when personal data is updated.
- All fields are validated **before** the aggregate is changed, so a rejected request commits nothing. A blank value returns
  `400 VALIDATION_FAILED` (`"<field> cannot be blank."`) and an invalid phone returns `400 VALIDATION_FAILED`. An `Incomplete`
  profile returns `409 CONFLICT`.
- A `number`-only address change is now applied (it used to be ignored). `Address.Update` also no longer copies `street` into
  `number`.

**Verification:** `tests/Electrolink.Backend.IntegrationTests/Profiles/PersonalDataPatchHttpTests.cs`. It completes a profile,
patches only `firstName`, and checks that the response and a fresh `GET /profiles/me` keep `dni`, `phoneNumber`, `dateOfBirth`
and the whole address. It also covers successive partial patches, a `number`-only patch (checked in the database), and invalid
patches (400 with nothing changed, including a valid field sent together with an invalid one). With the fix reverted, these tests
fail.
**Data already damaged before the fix is not repaired.** Check production for `Active` profiles with a null `dni`. No API call can
repair them (`complete` requires `Incomplete`), so they need a manual data fix.

## KL-03
🟡 **Real-time part resolved in `c20c77c`; push is still missing.**

**Was:** worker tokens got 403 on `/hubs/alerts/negotiate`, so the worker app could only poll `GET /api/v1/workers/me/alerts/active`.
**Now:** worker tokens may connect to `/hubs/alerts`. A worker is added to its own store's group **automatically on connect** (no
`JoinStore` needed). `JoinStore` accepts only that store; any other store fails with `HubException("Store not found.")`. The worker
receives the same store events as the manager: `ReceiveAlert`, `PanelPauseChanged`, `ShiftHandover`, `ComplianceNotice`. See
[integrations/signalr.md](../integrations/signalr.md).
**Still open:** there is **no push service** (no FCM or APNs). A backgrounded or killed app receives nothing, and Backlog US10 S2 (local
alarm offline) cannot be met by this API. The worker's group membership is decided when the connection is opened: a worker who is
deactivated while connected keeps receiving until disconnected.
**UI:** use the hub while the app is in the foreground and keep a slow poll of `/workers/me/alerts/active` (for example every 30 s, and
on every reconnect) as a safety net. Show a stale/offline banner when the hub is disconnected, and **never present silence as safety**.
`isCriticalLeakage: true` (or `hasCriticalLeakage` on the list) triggers the full-screen alarm.
**Verification:** `Alerts/AlertsHubHttpTests.cs`: a worker negotiates (200); receives `ReceiveAlert` for a critical leakage in its
store without calling `JoinStore`; can join its own store but not another; receives nothing from another store. Managers still join
only stores they own.

## KL-04
✅ **Resolved in `c20c77c`.**

**Was:** each anomalous reading created its own alert, with its own external dispatches and n8n event. A persistent fault flooded
alerts, emails and webhooks.
**Now:** a new detection is **folded into an existing alert** when that alert:
- is a telemetry alert for the same `equipmentId`, `anomalyType` and `severity`,
- is still active (`OPEN`, `ACKNOWLEDGED` or `ASSIGNED`), and
- was last seen (`lastDetectedAtUtc`, or `capturedAtUtc` when there is no repeat yet) within the cooldown of the new reading's capture
  time.

The cooldown is `Alerts:DuplicateCooldownMinutes` (default **5**; `0` turns de-duplication off). A folded detection increments
`repeatCount` and moves `lastDetectedAtUtc` forward. It creates **no new alert, no external dispatch, no `alert.critical.created` n8n
event and no `ReceiveAlert`**. The measurement itself is still stored. The window slides: while the fault keeps repeating at least
every 5 minutes, the alert stays the only one until somebody resolves it.
- A **different severity** is a different condition: a minor leakage (`NON_CRITICAL`) followed by a critical one gives two alerts.
- After the alert is **resolved**, the next detection opens a new alert (and a new n8n event).
- Batch replays are de-duplicated the same way, also within one batch.
- Two readings of the same fault that arrive at exactly the same moment, in parallel requests, can still create two alerts (there is
  no database lock). At the ESP32's send interval this does not happen in practice.

`AlertResource` gains `repeatCount` (int) and `lastDetectedAtUtc` (UTC or `null`). The folded change also advances the alert's
`sequence`, so `/alerts/changes` reports it.
**UI:** show "detected N more times, last at …" from `repeatCount` / `lastDetectedAtUtc`. Client-side grouping is no longer needed.
**Verification:** `Alerts/AlertLifecycleHttpTests.cs`: four critical readings 8 s apart give one alert with `repeatCount = 3` and exactly
one `alert.critical.created` row in the n8n outbox; a higher severity is a separate alert; after resolving, a new alert and a second
event are created.

## KL-05
✅ **Discovery resolved in `c20c77c`; safety data opened to workers in `e9eb962`.**

**Was:** no worker endpoint listed areas or equipment, but `POST /workers/me/anomaly-reports` needs both `areaId` and `equipmentId`.
**Now:** two read-only worker endpoints, scoped to the store in the worker's token (see
[monitoring/alerts.md](../api/monitoring/alerts.md#get-apiv1workersmeareas)):
- `GET /api/v1/workers/me/areas`: every area of the store (empty ones included), each with its equipment.
- `GET /api/v1/workers/me/equipment`: flat list of `{ equipmentId, name, areaId, areaName }`.

Manager tokens get 403 on both.
**Now (`e9eb962`):** worker routes for every safety feature, scoped to the token's store (another store's ids answer 404; manager
tokens get 403). See [worker safety endpoints](../api/store-management/shifts-panel-safety.md#worker-mobile-safety-endpoints).
- US08: `GET /workers/me/equipment` items carry `riskLevel`, `operationalState` (`NORMAL|ANOMALY|UNKNOWN`), `isSupervised`,
  `doNotOperate`; detail at `GET /workers/me/equipment/{equipmentId}/risk-level`.
- US11: `GET /workers/me/areas/{areaId}/safety-status` → `SAFE|UNSAFE|UNVERIFIED` with reasons and a recommendation.
- US12: `GET /workers/me/equipment/{equipmentId}/shutdown-protocol`; `isDefault: true` returns "do not manipulate, notify the
  Manager" instead of generic steps.
- US14: `GET /workers/me/safety-guides/electrical-incident`.
- US42: `POST|GET|DELETE /workers/me/panel-pause`, same rules as the manager's pause (409 `ACTIVE_CRITICAL_ALERTS`).
- Worker acknowledge: `POST /workers/me/alerts/{alertId}/acknowledge` (stays active per KL-06; pushes `ReceiveAlertUpdated`).

**Still open:** there is no QR or asset-tag lookup endpoint.
**Verification:** `StoreAssets/WorkerStoreLayoutHttpTests.cs` (discovery) and `StoreAssets/WorkerSafetyHttpTests.cs`: risk and
do-not-operate on a critical leakage, unsupervised equipment, area `UNVERIFIED` → `UNSAFE` → `SAFE`, default vs custom protocol,
guide, pause refused during a (even acknowledged) critical alert, worker acknowledge pushed to the manager, and 404 for every
cross-store id.

## KL-06
✅ **Resolved in `c20c77c`.**

**Was:** "active" meant `OPEN` + `ASSIGNED`, so acknowledging a critical leakage removed it from active lists, counters, risk and safety
evaluation and the panel-pause guard.
**Now:** **active = every status except `RESOLVED`** (`OPEN`, `ACKNOWLEDGED`, `ASSIGNED`). An acknowledged alert stays in the web and
worker `/alerts/active` lists (with `status: "ACKNOWLEDGED"`), in `openCritical` / `hasCriticalLeakage`, in risk and safety evaluation,
and keeps blocking the panel pause (409) until it is resolved. It also keeps absorbing repeat detections (KL-04).
**UI:** show acknowledged items as "seen, not fixed" rather than hiding them. Only resolving releases the alarm state.
**Verification:** `Alerts/AlertLifecycleHttpTests.cs`: after acknowledging, the alert is still in the manager and worker active lists,
counted as critical, and the panel pause is refused (409); after resolving, the lists are empty and the pause is accepted.

## KL-07
✅ **Resolved in `c20c77c`.**

**Was:** sign-in compared the raw email (upper case → 401), and re-registering in another casing gave `400 REQUEST_FAILED`.
**Now:** emails are trimmed and lower-cased both when stored and on every lookup (sign-in, sign-up duplicate check, forgot-password).
`MANAGER@EXAMPLE.COM ` signs in to `manager@example.com`, and sign-up in another casing returns `400 EMAIL_ALREADY_REGISTERED`.
Surrounding spaces are also accepted on sign-up.
**Verification:** `IAM/EmailAndPasswordPolicyHttpTests.cs` (sign-in with three variants, forgot-password in upper case sets the reset
token, duplicate in another casing).

## KL-08
✅ **Password length resolved in `c20c77c`; lockout, logout and revocation in `e9eb962`.**

**Was:** sign-up and change-password accepted a 1-character password.
**Now:** sign-up, change-password and reset-password share one rule: **8–128 characters**. A violation returns
`400 PASSWORD_REJECTED` with `errors.password` (sign-up) or `errors.newPassword` (change and reset) = `["PASSWORD_LENGTH"]`. Nothing is
created or changed.
**Now (`e9eb962`):**
- Manager lockout (US37 S3): 5 consecutive wrong passwords → `423 ACCOUNT_LOCKED` for 15 minutes with `lockedUntilUtc`,
  `Retry-After` and `recovery`; the right password is refused while locked; success resets the counter; a password reset or
  reactivation unlocks.
- Sign-in answers one uniform `401 UNAUTHENTICATED` ("Invalid email or password.") for unknown email, wrong password and worker
  accounts; internal exception messages are no longer echoed (same for `refresh-claims`).
- `POST /api/v1/auth/logout` → `204`: revokes the given refresh token, or every session of the bearer's account.
- Change-password now revokes every refresh token (reset-password already did).
- A logged-out/revoked refresh token answers 401 without triggering reuse detection (only rotated tokens do).

**Residual:** access tokens are stateless and stay valid until they expire (20 min); the lockout counter is per account, so it
can be used to lock a known manager email out for 15 minutes (standard trade-off; the IP rate limit applies).
**Verification:** `IAM/SessionSecurityHttpTests.cs` (lockout 423 + Retry-After, counter reset, uniform 401, logout one/all,
worker logout, change-password revocation), `IAM/EmailAndPasswordPolicyHttpTests.cs`, unit tests in `ManagerSignInLockoutTests`
and `UserCommandServiceTests`.

## KL-09
✅ **Resolved in `c20c77c`.**

**Was:** the Stripe webhook stored `amount_paid / 100` (whole units, cents truncated) and the history divided by 100 again: PEN 149.00
showed as `1.49`.
**Now:** the webhook stores Stripe's minor units unchanged (`amount_paid`, and `amount_due` for failed payments), and the history
divides once. `amountDecimal` is in major units: an invoice of 14990 shows `149.9`.
**Existing rows** are converted by the migration `AlertRepeatDetectionsAndPaymentMinorUnits` (`amount × 100`). Cents already lost
before the fix cannot be recovered; plan prices are whole amounts, so this only matters for prorated invoices.
**Verification:** `Subscriptions/PaymentHistoryAmountHttpTests.cs` drives `POST /api/v1/webhooks/stripe` with an
`invoice.payment_succeeded` of 14990 PEN and reads `149.90` from `GET /subscriptions/me/payment-history`.

## KL-10
✅ **Resolved in `0e39586`.**

**Was:** a `timestamp` even 1.5 s after server time was rejected with 400 `Invalid capture time.`.
**Now:** a capture time up to **10 seconds** ahead of the server clock is accepted (ESP32 NTP drift) and stored as sent, so a resend
of the same reading stays idempotent. Further ahead → `400 VALIDATION_FAILED`, `detail` "Invalid capture time: it is more than 10
seconds ahead of the server clock.". The same tolerance applies to batch readings.
**Unchanged, by design:**
- A single reading older than the equipment's `disconnectionThresholdMin` (default 10, range 1–1440) is stored without evaluation.
- Batch replays of old readings create alert **records** (instantaneous and moisture rules) with **no** SignalR, SMS, email or n8n.
  Repeats inside one replay are folded into one record (KL-04).
- Raising `disconnectionThresholdMin` also delays stale and disconnected detection.

**UI:** show `capturedAtUtc` as well as `createdAtUtc`; label old alerts "recorded after reconnection".
**Verification:** `Alerts/TelemetryAndNotificationHttpTests.cs` (5 s ahead → 204, 60 s ahead → 400; a replay of two critical readings
30 minutes old → one record, no `ReceiveAlert`, no `alert.critical.created`).

## KL-11
✅ **Resolved in `0e39586`.**

**Was:** log-only adapters marked dispatches `SENT` (so fallback never started), and removing `DASHBOARD_PUSH` also stopped `ReceiveAlert`.
**Now:**
- `ReceiveAlert` (and `ReceiveAlertUpdated`, KL-16) is **always** pushed. `DASHBOARD_PUSH` in the routes is accepted for
  compatibility but no longer gates the in-app feed.
- `EMAIL` / `SMS` dispatches without a direct provider are relayed through n8n when it is configured (`notification.dispatch.requested`,
  dispatch ends `SENT`; `GET /api/v1/notification-channels` reports `DELIVERED`, `provider: "N8N"`).
- A dispatch to a channel with no provider (no `Email:Smtp:Host`, no `Notifications:Sms:GatewayUrl`, no n8n) ends as
  **`SKIPPED_UNCONFIGURED`** (never `SENT`), with `lastError` "No EMAIL provider is configured; the message was only written to the
  server log.", and **activates the next fallback tier** right away.
- n8n outbox events are independent of these routes and unchanged (`alert.critical.created`, `maintenance.requested`,
  `device.offline`, `device.online`, ...).
- Store `WEBHOOK` routes and n8n deliveries now also carry `X-Electrolink-Timestamp` and `X-Electrolink-Signature-V2` (KL-20).

**Still true:** default routes are in-app only, so no external message goes out until the manager configures routes; with the default
order EMAIL → SMS → WEBHOOK, SMS is a fallback. `GET /api/v1/notification-channels` reports `LOG_ONLY` for channels without any provider (including n8n): warn on them.
**Verification:** `Alerts/TelemetryAndNotificationHttpTests.cs` (routes with only EMAIL: `ReceiveAlert` still arrives, the EMAIL
dispatch is relayed through n8n and ends `SENT`, one `alert.critical.created` event); `Alerts/N8nNotificationChannelsHttpTests.cs` (readiness, relay payload, test endpoint).

## KL-12
✅ **Resolved in `0e39586`.**

**Was:** `photo/upload-url` returned only `url`, `signature`, `timestamp`, and multipart uploads were not validated.
**Now:** `POST /api/v1/profiles/me/photo/upload-url` returns `{ url, signature, timestamp, apiKey, folder, allowedFormats, maxBytes }`.
The signature covers exactly `timestamp`, `folder` and `allowed_formats`; send those values unchanged with `api_key` and the file to
`url` (Cloudinary `image/upload`). `maxBytes` (5 MB) is a client-side limit, checked again when the photo is registered.
`POST /me/picture` (multipart field **`file`**) now rejects: missing or empty file → 400 `errors.file = ["REQUIRED"]`; over 5 MB →
**413** `PAYLOAD_TOO_LARGE`; anything that is not JPEG, PNG or WebP **by content** (file signature) and by extension → 400
`errors.file = ["UNSUPPORTED_FORMAT"]`. `PUT /me/photo` rejects a `format` outside jpg/jpeg/png/webp and `sizeBytes` over 5 MB (400).
**Verification:** `Profiles/ProfilePhotoHttpTests.cs`.

## KL-13
✅ **Resolved in `0e39586`.**

**Was:** state errors (checkout on BASIC, cancel on BASIC, already Premium, grace period, missing price, Stripe failure) were 500, and
a failed subscription creation left `/subscriptions/me` at 400 forever.
**Now:**

| Case | Status | `errorCode` |
|---|---|---|
| checkout `BASIC` or `ENTERPRISE` | 400 | `PLAN_NOT_PURCHASABLE` (`errors.planType`) |
| checkout while Premium or in grace period, cancel while not Premium, cancel twice | 409 | `SUBSCRIPTION_STATE_CONFLICT` |
| Stripe price not configured | 503 | `SERVICE_UNAVAILABLE` |
| payment provider failure | 502 | `UPSTREAM_FAILURE` |
| no subscription for the profile | 404 | `SUBSCRIPTION_NOT_FOUND` |

The checkout state is checked **before** a Stripe session is created. `GET /subscriptions/me` **re-creates** a missing BASIC
subscription (the retry path when creation failed after profile completion); a provider failure there answers 502.
**Verification:** `Subscriptions/SubscriptionLifecycleHttpTests.cs`.

## KL-14
✅ **Resolved in `0e39586`.**

**Was:** no handler restored a `Suspended` profile, and `GET /profiles/me/status` answered 400 for it. Testing showed a deeper defect:
domain events raised while handling a Stripe webhook were **never published** (the webhook inbox runs in its own transaction and
nothing published after its commit), so a failed payment did not suspend the profile either.
**Now:** the inbox publishes those events after its transaction commits (and drops them on rollback). `invoice.payment_failed` →
subscription `GRACE_PERIOD` and profile `Suspended`; the next `invoice.payment_succeeded` (renewal or activation) → profile back to
`Active`. `GET /profiles/me/status` answers 200 with `status: "Suspended"`, `completionPercentage: 100`.
**Verification:** `Subscriptions/SubscriptionLifecycleHttpTests.cs` (failure → Suspended, renewal → Active).

## KL-15
✅ **Resolved in `0e39586`.**

**Was:** no update or delete for stores, areas or equipment; no unbind; no worker rename or delete; no technician delete.
**Now** (manager, own store; see [assets/equipment.md](../api/assets/equipment.md) and [users-workers-audit.md](../api/iam/users-workers-audit.md)):

| Operation | Endpoint | Refused (409) when |
|---|---|---|
| Unbind sensor | `DELETE /stores/{s}/areas/{a}/equipment/{e}/device-binding` → 204 | nothing bound (`SENSOR_NOT_BOUND`) |
| Rename store / change address | `PATCH /stores/{s}` `{name?, address?}` → 200 | |
| Delete store | `DELETE /stores/{s}` → 204 | areas, active devices or worker accounts left (`HAS_DEPENDENTS`) |
| Rename area | `PATCH /stores/{s}/areas/{a}` `{name}` → 200 | |
| Delete area | `DELETE /stores/{s}/areas/{a}` → 204 | equipment left (`HAS_DEPENDENTS`) |
| Rename equipment | `PATCH /stores/{s}/areas/{a}/equipment/{e}` `{name}` → 200 | |
| Delete equipment | `DELETE /stores/{s}/areas/{a}/equipment/{e}` → 204 | active critical alerts (`ACTIVE_CRITICAL_ALERTS`), sensor bound (`SENSOR_BOUND`) |
| Rename worker | `PATCH /stores/{s}/workers/{w}` `{fullName}` → 200 | |
| Delete worker | `DELETE /stores/{s}/workers/{w}` → 204 | |
| Delete technician | `DELETE /stores/{s}/technicians/{t}` → 204 | assigned to an unresolved alert (`TECHNICIAN_ASSIGNED`) |

- Unbinding works whatever the sensor's state (also a decommissioned one). The binding row is kept for the measurement history; the
  equipment and the sensor can both be bound again (binding needs an active sensor).
- Store, area and equipment deletion is **soft**: the resource disappears from every query (404 afterwards) while its alerts and
  readings stay in the database for compliance. Alerts of deleted equipment no longer appear in lists.
- Deleting a worker removes the account and ends its sessions; the DNI can be provisioned again. Handovers, reports and rosters keep
  the DNI and name as recorded.

**Verification:** `StoreAssets/AssetLifecycleHttpTests.cs`.

## KL-16
🟡 **Lifecycle push resolved in `0e39586`; single-instance constraints remain.**

**Now:** every change to an existing alert is pushed to the store group (managers and workers) as **`ReceiveAlertUpdated`** with the
full alert in its new state: acknowledge, assign, resolve, an attached staff report, an escalation to CRITICAL, and live repeat
detections (`repeatCount`). `ReceiveAlert` is still only for new alerts. Replayed (batch) changes are not pushed.
**Still open:** SignalR has no backplane; the idempotency cache, report guard, claims cache and rate-limit counters are per process and
reset on redeploy. Run a single API instance, and keep `/alerts/changes` (web) or `/workers/me/alerts/active` (mobile) as the recovery
path after reconnects.
**Verification:** `Alerts/AlertUpdatesAndReportsHttpTests.cs` (acknowledge, repeat and resolve reach both the manager and the worker).

## KL-17
✅ **Resolved in `0e39586`.**

**Was:** manual reports were always `NON_CRITICAL`, and later reports on an open incident were reduced to a hidden counter.
**Now:**
- `SMOKE`, `SPARKS` and `BURNING_SMELL` reports are **CRITICAL** (`detectionSeverity: "High"`): critical routes are paged,
  `alert.critical.created` goes to n8n, panels are unlocked, and the confirmation says to keep away. `isCriticalLeakage` stays false.
- A report on equipment with an open manual incident is attached to it and **kept**: `attachedReports[]` holds
  `{ category, description, reportedBy, reportedAtUtc }` for each one, and every report raises `alert.manual.reported`
  (with `attachedToExistingIncident` and `attachedReportCount`).
- A high-hazard report attached to a NON_CRITICAL incident **escalates** it to CRITICAL (one `alert.critical.created`, external
  dispatches, `ReceiveAlertUpdated`).

**Verification:** `Alerts/AlertUpdatesAndReportsHttpTests.cs`.

## KL-18
✅ **Resolved in `0e39586`.**

**Was:** `POST /workers/me/shift-handovers` ignored `Idempotency-Key` (two records).
**Now:** with an `Idempotency-Key`, the first request returns 201; a retry with the same key returns **200** with the same handover and
`Idempotent-Replayed: true`, also after a server restart (the key is stored with the handover, unique per worker). The same key with
different notes or shift date → **422** `IDEMPOTENCY_KEY_REUSED`. Without the header every request records a handover. Worker anomaly
reports honour the header the same way since the report photos change (the response carries the same `reportId`).
**Verification:** `StoreAssets/HandoverIdempotencyHttpTests.cs`.

## KL-19
✅ **Resolved in `0e39586`.**

**Now:**
- `invoice.payment_failed` and `invoice.payment_succeeded` read the subscription from `data.object.subscription` (string or object) or
  `data.object.parent.subscription_details.subscription` (newer API versions).
- `customer.subscription.updated` mirrors the billing cycle (`items.data[0].price.recurring.interval`, or the older `plan.interval`),
  the current period (on the subscription or on its first item) and `cancel_at_period_end` (scheduling or withdrawing a cancellation).
- `customer.subscription.deleted` downgrades any Premium subscription to BASIC and is idempotent.
- An event that does not apply (wrong state, unknown subscription) is answered **200** `{ ignored: true }` instead of 500, so Stripe
  stops retrying it.

**Still true:** `subscription.suspended` (n8n) is sent only by the grace-period expiry job; the activation interval still defaults to
MONTHLY when the invoice has no line price.
**Verification:** `Subscriptions/SubscriptionLifecycleHttpTests.cs`.

## KL-20
✅ **Resolved in `ade4187`** (breaking changes, approved before the frontends connect).

- ✅ `from`/`to` accept up to **7** fractional digits, so server timestamps can be echoed back unchanged (truncated to microseconds).
- ✅ `Content-Disposition` is CORS-exposed (file downloads can read the file name).
- ✅ Reactivating a worker (`POST .../workers/{w}/activation`) clears the PIN lockout and the failed-attempt counter.
- ✅ n8n deliveries carry `X-Electrolink-Signature-V2: sha256=hex(HMAC_SHA256(secret, "{X-Electrolink-Timestamp}.{raw body}"))`,
  which covers the timestamp (replay protection). `X-Electrolink-Signature` (body only) is unchanged. See
  [n8n-webhooks.md](../integrations/n8n-webhooks.md).
- ~~Two pagination envelopes, one clamping and one rejecting~~ ✅ every paginated list (stores, areas, equipment, alerts, measurements,
  handovers, shifts, checklists, certificates, OHS reports, audit log, report jobs, users, leads, payment history, worker history)
  returns `{ items, page, pageSize, totalItems, totalPages }` and clamps `page ≥ 1`, `1 ≤ pageSize ≤ 100`. Non-paginated
  collections (e.g. `alerts/active`, worker layout) keep their documented shapes; `alerts/changes` is a cursor feed with its own `hasMore`.
- ~~Anomaly names differ between telemetry (`CurrentLeakage`) and alerts (`CURRENT_LEAKAGE`)~~ ✅ one UPPER_SNAKE_CASE vocabulary for
  readings, grid status, alerts, SignalR and n8n; `OVERVOLTAGE` renamed `VOLTAGE_SWELL`. Stored readings and alerts were migrated.
- ~~`GET /devices/me/thresholds` renames two fields~~ ✅ now `normalLimitAmps` / `alertLimitAmps`, as in the equipment thresholds DTO.
- ~~`PATCH` address logic ignores a `number`-only change~~ ✅ fixed with KL-02.
- ~~No rule raises `CONNECTION_LOST` or `UNUSUAL_CONSUMPTION`~~ ✅ fixed in `9fdd640`: a 60 s sweep raises `CONNECTION_LOST`
  when a bound sensor is silent longer than its `disconnectionThresholdMin`, and the energy evaluation raises
  `UNUSUAL_CONSUMPTION` for consumption above standby outside opening hours. Both are NON_CRITICAL and de-duplicated (one alert
  per occurrence; no second active alert of the same type per equipment). See
  [anomaly-rules.md](../api/processing/anomaly-rules.md#scheduled-rules).

**Verification:** `Contracts/ContractStandardizationHttpTests.cs` (envelope keys and totals on 15 lists, clamping, the same anomaly
code in measurements, telemetry, grid status and alerts, device threshold names), unit tests `AnomalyTypesTests`,
`Alerts/TelemetryAndNotificationHttpTests.cs` (7 digits, CORS, lockout), the unit test `N8nSignatureV2Tests`
and `Alerts/ManagerMonitoringHttpTests.cs` (one `CONNECTION_LOST` per silence across repeated sweeps; one `UNUSUAL_CONSUMPTION`
across repeated evaluations).


## KL-21
⚪ **Open, by design for now.** Anomaly report photos (migration `AnomalyReportPhotos`) work end to end against an in-memory provider
in the HTTP tests; they were **not** exercised against a real Cloudinary account.
- `thumbnailUrl` is a signed delivery URL: it cannot be altered, but it does not expire. Only `url` is time-limited
  (`urlExpiresAtUtc`). Expiring thumbnails need Cloudinary token-based authentication.
- Whether Cloudinary is configured on Railway is unknown. Without credentials the photo endpoints answer `503` and reports work as
  before. Check `DEPLOYMENT.md`.
- Photos deleted by the retention sweep (365 days after resolution) disappear from the alert without a `ReceiveAlertUpdated` or a new
  `sequence`. Clients holding an old copy keep showing them until the alert is read again.
- Photos cannot be deleted from the apps (worker or manager). Alerts are never deleted by the API, so photos only go away by
  retention.
- Photos from web (manager) reports are not supported.

**Verification:** `Alerts/AnomalyReportPhotosHttpTests.cs` (identification, idempotent retries, attached-report photos, author and
store isolation, provider checks, limits, live update, window after resolution, sweep), unit tests `ReportPhotoRulesTests`.

## Block 3 notes (contracts, audit log, P2 stories)
Behaviours to know after `ade4187` (migration `DomainAuditLogReportJobsAndAnomalyCodes`):
- **Breaking contract changes (KL-20).** Every paginated list returns `{ items, page, pageSize, totalItems, totalPages }` and clamps
  its query; `hasMore`, `totalCount` and the payment-history `payments[]` envelope are gone. Telemetry `detectedAnomalyType` uses the
  alert codes (`CURRENT_LEAKAGE`, …) and `OVERVOLTAGE` became `VOLTAGE_SWELL` in alerts, webhooks and hub events. Device
  thresholds use `normalLimitAmps` / `alertLimitAmps` (**ESP32 firmware that parses `normalLimit` / `alertLimit` must be updated**).
  The migration converts stored readings and alerts, so old rows read with the new names.
- **Audit log semantics.** Entries now carry `eventType`, `category`, `summary`, actor snapshot, target, `changes` and
  `clientChannel`. `HTTP_READ` entries are hidden unless `includeReads=true`; they only exist with `Audit:IncludeReads=true`.
  401s are never attributed to a store (`status: UNAUTHORIZED`, `storeId: null`); 403s against a store show as `ACCESS_DENIED`.
  The actor name is a snapshot taken when the entry is written (manager profile name, else e-mail; worker account name); renaming
  a person later does not rewrite history. Rows from before the migration were backfilled with generic events and no actor name.
  Only the main mutations carry a business summary and `changes` (thresholds, alerts, on-duty worker, panel pause, sensors, worker
  accounts, checklists, queued reports); other writes get a generic `<TARGET>_CREATED|UPDATED|DELETED` with a generic summary.
- **Queued reports run in the API process.** One background worker per instance claims jobs with a conditional update, so two
  instances never generate the same job, but generation competes with request handling for CPU. A job left `PROCESSING` by a
  restart is queued again on startup. Energy report files still expire after 24 h even if the job record remains.
- **Tariff dating is configuration.** `isStaleTariff` uses `Analytics:UtilityRate:LastUpdatedUtc` (per-store override
  `Analytics:UtilityRate:Stores:{storeId}:LastUpdatedUtc`) and `StaleAfterDays` (default 90). The shipped default is
  `2026-11-30T00:00:00Z`, so the flag turns on by itself on 2027-02-28 unless the date is maintained. There is still no tariff API.
- **Sensor coverage counts supervision, not hardware.** An equipment is monitored only while its sensor's latest reading is newer
  than its `disconnectionThresholdMin`; a bound but silent sensor counts as `SILENT`.
- **Certificate files** go to the configured file storage (Cloudinary; `raw` upload for PDFs). With storage disabled (local Docker,
  tests) the URL points to `https://null-storage.local/…` and nothing is stored.
- **Area environment** needs devices that send `relativeHumidityPercent` and/or `panelSurfaceMoistureDetected`; sensors without a
  hygrometer make the area `UNMONITORED`.

## Block 2 notes (manager web)
Not defects, but behaviours to know after `9fdd640`:
- **Delivery status is honest, not a receipt.** `GET /stores/{storeId}/alerts/{alertId}/deliveries` lists `DASHBOARD_PUSH` as `SENT`
  (published to the hub, no client acknowledgement); `SENT` on email/SMS/webhook means the provider accepted it. n8n rows exist only
  for events queued after `9fdd640` (the outbox row now records the alert id).
- **`isDefault` is a "never saved" flag.** It turns false on the first `PUT` of thresholds even with identical values. The
  migration marks existing equipment as customized only when its limits already differed from the defaults.
- **Temperature limits default to 60 °C (warning) / 80 °C (critical)** for every equipment, including existing rows. Readings
  without `temperatureCelsius` are never evaluated for temperature.
- **`CONNECTION_LOST` counts from the last reading's capture time** (or from binding time for a sensor that never reported). A device
  that only sends heartbeats without readings is considered silent. The alert is not resolved automatically when readings resume.
- **`UNUSUAL_CONSUMPTION` needs opening hours** and runs with the hourly energy evaluation, so it can take up to one interval to
  appear.
