# IAM: Users, worker accounts, "me", and audit log

### `GET /api/v1/users/{id}`

| Auth | Bearer. Your own account, or any account for `Admin`/`SuperAdmin` |
|---|---|
| Client | Web |

`200`

```json
{
  "id": "us-c6c609ff-23b9-4886-a487-b9b28020fbc9",
  "email": "manager.demo@example.com",
  "role": "Manager"
}
```

`role` is the C# member name (`Manager`). Errors: `403` (someone else's id), `404`; a malformed id (not `us-…`) returns `400`.

---

### `GET /api/v1/users`

| Auth | Bearer, `Admin` / `SuperAdmin` only |
|---|---|
| Client | Back office. Neither frontend needs it |

Query: `page` (default 1), `pageSize` (default 20, max 100; clamped). `200`: `PagedResult<{id,email,role}>` (`{ items, page, pageSize, totalItems, totalPages }`).
Errors: `403`:

```json
{
  "type": "https://tools.ietf.org/html/rfc9110#section-15.5.4",
  "title": "Forbidden",
  "status": 403,
  "detail": "Your access role does not allow this action.",
  "instance": "/api/v1/users",
  "traceId": "00-06a463e097859b8c40fd26cffa548b1a-d1675595df6c84bc-02",
  "errorCode": "FORBIDDEN"
}
```

---

### `PUT /api/v1/users/{id}/password`

| Auth | Bearer, own account only |
|---|---|
| Client | Web |

Body: `{ "currentPassword": string, "newPassword": string }`. `newPassword` must have **8–128 characters** (same rule as sign-up
and reset). Other sessions are **not** revoked.

`200`: `{ "message": "Password updated successfully" }`

On success **every refresh token of the account is revoked** (TS05), the caller's included: the current access token keeps
working until it expires, then the user must sign in with the new password.

| Status | `errorCode` | When |
|---|---|---|
| 400 | `PASSWORD_REJECTED` | `{"newPassword":["PASSWORD_LENGTH"]}`; checked before the current password |
| 400 | | wrong current password, or any other failure (`detail` carries the message) |
| 403 | | `{id}` is not the caller |

```json
{
  "type": "https://tools.ietf.org/html/rfc9110#section-15.5.1",
  "title": "Bad Request",
  "status": 400,
  "detail": "Password must contain between 8 and 128 characters.",
  "instance": "/api/v1/users/us-c04b1ec4-5e51-43e9-acef-07060337ee58/password",
  "errors": {
    "newPassword": [
      "PASSWORD_LENGTH"
    ]
  },
  "errorCode": "PASSWORD_REJECTED",
  "traceId": "00-071508fe5152a4c8d7676e9343110a28-220a8b4fa8168f3e-02"
}
```

---

### `GET /api/v1/workers/me`

| Auth | Bearer, **Worker only** (managers receive 403) |
|---|---|
| Client | **Mobile** |

`200`

```json
{
  "userId": "us-323164f4-6ff5-4911-a634-920a7420be97",
  "dni": "45678912",
  "fullName": "Jose Perez",
  "storeId": "store-ec1e31c3e4704ba6bee65434936a4236",
  "storeName": "Local Miraflores"
}
```

This is the worker's only identity endpoint. Workers have no profile and cannot call `/profiles/*`.

---

## Worker account provisioning (manager)

All require Bearer (non-worker) and ownership of `{storeId}`. An unknown or foreign store returns `404 STORE_NOT_FOUND`.
Client: **Web**.

`WorkerAccount`: `{ workerId, dni, fullName, storeId, status: "ACTIVE"|"SUSPENDED", isLocked, lockedUntilUtc, provisionedAtUtc }`

Workers can also register themselves with the store QR invite: see [Worker QR self-onboarding](authentication.md#worker-qr-self-onboarding-el-feat-045). They appear in this list like any other worker.

### `POST /api/v1/stores/{storeId}/workers`

| Field | Rule |
|---|---|
| `dni` | required, exactly 8 digits |
| `fullName` | required, 2–120 characters |
| `pin` | required, exactly 4 digits; all-equal (`1111`), ascending (`1234`) and descending (`4321`) PINs are rejected |

```json
{
  "dni": "45678912",
  "fullName": "Jose Perez",
  "pin": "4826"
}
```

`201`

```json
{
  "workerId": "us-323164f4-6ff5-4911-a634-920a7420be97",
  "dni": "45678912",
  "fullName": "Jose Perez",
  "storeId": "store-ec1e31c3e4704ba6bee65434936a4236",
  "status": "ACTIVE",
  "isLocked": false,
  "lockedUntilUtc": null,
  "provisionedAtUtc": "2026-11-27T20:54:32.9048749Z"
}
```

Errors: `400 VALIDATION_FAILED`, `404`, `409 WORKER_ALREADY_REGISTERED` (the DNI is used anywhere on the platform), `409 PLAN_LIMIT_REACHED` (the plan's `maxWorkersPerStore` is reached: BASIC 10, PREMIUM 50, ENTERPRISE unlimited).

```json
{
  "type": "https://tools.ietf.org/html/rfc9110#section-15.5.1",
  "title": "Bad Request",
  "status": 400,
  "detail": "pin is too easy to guess (repeated or consecutive digits).",
  "instance": "/api/v1/stores/store-ec1e31c3e4704ba6bee65434936a4236/workers",
  "errorCode": "VALIDATION_FAILED",
  "traceId": "00-6feecde49a332d3166334bd5b445c2c0-4a5852ab55241708-02"
}
```

### `GET /api/v1/stores/{storeId}/workers`

`200`: a **plain JSON array** of `WorkerAccount`, ordered by `fullName` (not paginated).

```json
[
  {
    "workerId": "us-323164f4-6ff5-4911-a634-920a7420be97",
    "dni": "45678912",
    "fullName": "Jose Perez",
    "storeId": "store-ec1e31c3e4704ba6bee65434936a4236",
    "status": "ACTIVE",
    "isLocked": false,
    "lockedUntilUtc": null,
    "provisionedAtUtc": "2026-11-27T20:54:32.904874Z"
  }
]
```

### `PUT /api/v1/stores/{storeId}/workers/{workerId}/pin`

Body `{ "pin": string }`, same PIN rules. It also **clears the lockout**. `200 WorkerAccount`. Errors: `400`, `404`.

### `POST /api/v1/stores/{storeId}/workers/{workerId}/deactivation`

No body. `200 WorkerAccount` with `status: "SUSPENDED"`. The worker's current token then gets `403 ACCOUNT_NOT_ACTIVE`:

```json
{
  "type": "https://tools.ietf.org/html/rfc9110#section-15.5.4",
  "title": "Forbidden",
  "status": 403,
  "detail": "The account is not active.",
  "instance": "/api/v1/workers/me",
  "errorCode": "ACCOUNT_NOT_ACTIVE",
  "traceId": "00-0592f0ebccc1d60d234b4c87e6460d7f-e427d1c6283e3ddb-02"
}
```

### `POST /api/v1/stores/{storeId}/workers/{workerId}/activation`

No body. `200 WorkerAccount` with `status: "ACTIVE"`. It also **clears a PIN lockout** and the failed-attempt counter
(`isLocked: false`), so the worker can sign in at once.

### `PATCH /api/v1/stores/{storeId}/workers/{workerId}`

`{ "fullName": string }` (2–120 characters). `200 WorkerAccount`. `400`, `404`.

### `DELETE /api/v1/stores/{storeId}/workers/{workerId}`

`204`. Deletes the account and ends its sessions (its tokens get 401). The DNI can be provisioned again. Handovers, reports and roster
entries keep the worker's DNI and name as recorded. `404`.

There is no endpoint to move a worker to another store (delete and provision again).

---

### `GET /api/v1/stores/{storeId}/audit-logs`

| Auth | Bearer, store owner |
|---|---|
| Client | Web (US41) |

The store's **operational and security audit trail**: each entry says *who* (name and role as they were at that moment), *did
what* (`eventType`, `summary`), *to which target*, *what changed* (`changes`), *from where* (`clientChannel`, `ipAddress`) and with
which outcome. Plain HTTP reads are hidden by default.

| Query | Rule |
|---|---|
| `from`, `to` | optional, but send both; ISO timestamp **with offset**, ≤ 7 fraction digits, ≤ 31 days |
| `category` | `SECURITY`, `ALERTS`, `CONFIGURATION`, `COMPLIANCE`, `OPERATIONS`, `HTTP_READ` (case-insensitive). Unknown → 400 |
| `eventType` | exact event, e.g. `THRESHOLD_UPDATED` (letters, digits, `_`; ≤ 60) |
| `includeReads` | default **`false`**: `HTTP_READ` entries are excluded unless `true` (or `category=HTTP_READ`) |
| `action` | `AUTHENTICATE`, `READ`, `CREATE`, `UPDATE`, `DELETE` (case-insensitive) — kept for compatibility |
| `status` | `SUCCESS`, `UNAUTHORIZED`, `FORBIDDEN`, `FAILED` |
| `operatorId` | user id of the actor; ≤ 100 characters |
| `resource` | route-template fragment, e.g. `alerts`; letters, digits, `- / { }`; ≤ 100 |
| `page` / `pageSize` | default 1 / 20; **clamped** to page ≥ 1 and 1–100 (the standard envelope) |

`200`: `PagedResult<AuditLogEntry>` (`{ items, page, pageSize, totalItems, totalPages }`), newest first.

```json
{
  "items": [
    {
      "id": 412,
      "timestampUtc": "2026-11-30T20:54:34.664792Z",
      "eventType": "THRESHOLD_UPDATED",
      "category": "CONFIGURATION",
      "summary": "Thresholds updated on Horno 1 (leakage max 0.50A -> 0.60A)",
      "userId": "us-c6c609ff-23b9-4886-a487-b9b28020fbc9",
      "actorName": "Carlos Pérez",
      "actorRole": "Manager",
      "targetType": "Equipment",
      "targetId": "equipment-5b1f0d3c2a8e4f7d9c6b1a2e3f4d5c6b",
      "targetName": "Horno 1",
      "changes": { "alertLimitAmps": { "old": 0.5, "new": 0.6 } },
      "clientChannel": "Web",
      "ipAddress": "203.0.113.10",
      "status": "SUCCESS",
      "statusCode": 200,
      "action": "UPDATE",
      "httpMethod": "PUT",
      "path": "/api/v1/stores/store-ec1e…/areas/area-…/equipment/equipment-…/thresholds",
      "resource": "api/v1/stores/{storeId}/areas/{areaId}/equipment/{equipmentId}/thresholds",
      "storeId": "store-ec1e31c3e4704ba6bee65434936a4236"
    },
    {
      "id": 409,
      "timestampUtc": "2026-11-30T20:51:02.118201Z",
      "eventType": "PANEL_PAUSED",
      "category": "OPERATIONS",
      "summary": "Touch panel paused for 60 s",
      "userId": "us-323164f4-6ff5-4911-a634-920a7420be97",
      "actorName": "Jose Perez",
      "actorRole": "Worker",
      "targetType": "Panel",
      "targetId": null,
      "targetName": null,
      "changes": null,
      "clientChannel": "Mobile",
      "ipAddress": "203.0.113.24",
      "status": "SUCCESS",
      "statusCode": 200,
      "action": "CREATE",
      "httpMethod": "POST",
      "path": "/api/v1/workers/me/panel-pause",
      "resource": "api/v1/workers/me/panel-pause",
      "storeId": "store-ec1e31c3e4704ba6bee65434936a4236"
    }
  ],
  "page": 1,
  "pageSize": 20,
  "totalItems": 37,
  "totalPages": 2
}
```

| Field | Meaning |
|---|---|
| `eventType` | business event (open list). Named events: `ALERT_ACKNOWLEDGED`, `ALERT_ASSIGNED`, `ALERT_RESOLVED`, `ANOMALY_REPORTED`, `ON_DUTY_WORKER_CHANGED`, `THRESHOLD_UPDATED`, `SHUTDOWN_PROTOCOL_UPDATED`, `PANEL_PAUSED`, `PANEL_RESUMED`, `PANEL_PAUSE_OVERRIDDEN`, `SENSOR_BOUND`, `SENSOR_UNBOUND`, `DEVICE_REGISTERED`, `DEVICE_DECOMMISSIONED`, `DEVICE_KEY_ROTATED`, `NOTIFICATION_ROUTES_UPDATED`, `ENERGY_BUDGET_UPDATED`, `OPENING_HOURS_UPDATED`, `WORKER_CREATED`, `WORKER_UPDATED`, `WORKER_DEACTIVATED`, `WORKER_REACTIVATED`, `WORKER_PIN_RESET`, `WORKER_DELETED`, `WORKER_JOINED_VIA_QR`, `WORKER_INVITE_ROTATED`, `COMPLIANCE_SUBMITTED`, `CHECKLIST_DRAFT_SAVED`, `CERTIFICATE_REGISTERED`, `SIGNATURE_REGISTERED`, `INSPECTOR_CREATED`, `INSPECTOR_UPDATED`, `INSPECTOR_DELETED`, `REPORT_REQUESTED`, `REPORT_GENERATED`, `REPORT_FAILED`, `REPORT_EXPORTED`, `SHIFT_HANDOVER_RECORDED`, `SIGN_IN`, `SIGN_IN_FAILED`, `SIGN_OUT`, `ACCESS_DENIED`. Other writes are `<TARGET>_CREATED` / `_UPDATED` / `_DELETED` (e.g. `AREA_CREATED`); reads `RESOURCE_READ`. A failed write keeps its event type with `status: FAILED` and a summary ending in `failed (<code>)`. |
| `category` | `SECURITY` (sign-in, workers, devices keys, denied access), `ALERTS`, `CONFIGURATION`, `COMPLIANCE`, `OPERATIONS`, `HTTP_READ` |
| `summary` | human-readable sentence, e.g. `CURRENT_LEAKAGE alert on Horno 1 (Cocina) resolved` |
| `actorName` | snapshot of the full name at the time (manager profile name, else e-mail; worker account name); `"System"` for background jobs; `null` for unauthenticated calls |
| `actorRole` | `Manager`, `Worker`, `Admin`, `System`; `null` when unauthenticated |
| `targetType` / `targetId` / `targetName` | e.g. `Equipment` / `equipment-…` / `"Horno 1"`, `Alert` / `alert-…` / `"CURRENT_LEAKAGE"`, `Worker` / `us-…` / `"Jose Perez"` |
| `changes` | `{ field: { old, new } }` for configuration and state changes (only fields that changed), otherwise `null` |
| `clientChannel` | `Web` (manager), `Mobile` (worker), `IoT` (side effect of a device call), `System` (background job) |
| `status` | `SUCCESS`, `UNAUTHORIZED` (401: missing/invalid/expired/revoked token), `FORBIDDEN` (403), `FAILED` (any other 4xx/5xx) |
| `action`, `httpMethod`, `path`, `resource`, `statusCode`, `storeId` | the former raw fields, unchanged |

Errors: `400 VALIDATION_FAILED` (bad `action`, `status`, `category`, `eventType`, `resource` or period), `404 STORE_NOT_FOUND`.

```json
{
  "type": "https://tools.ietf.org/html/rfc9110#section-15.5.1",
  "title": "Bad Request",
  "status": 400,
  "detail": "category must be one of SECURITY, ALERTS, CONFIGURATION, COMPLIANCE, OPERATIONS, HTTP_READ.",
  "instance": "/api/v1/stores/store-ec1e31c3e4704ba6bee65434936a4236/audit-logs",
  "traceId": "00-dfcafdd5a64a74084792c642d0bbe79d-682888890bed9621-02",
  "errorCode": "VALIDATION_FAILED"
}
```

Recorded: every non-GET request by a person, every 401/403, every `/auth` call and every `…/download` (as
`REPORT_EXPORTED`). Ordinary reads are recorded only with `Audit:IncludeReads=true` (category `HTTP_READ`, hidden by default).
Side effects of background jobs and device calls (a queued report finishing, a critical alert ending a panel pause) are recorded as
`actorRole: System`. **A 401 is never attributed to a store**: without a valid session the caller's store cannot be trusted, so
anonymous or expired-token calls stay out of every store's log (they are still stored, with no store). A 403 from another account
against this store is listed as `ACCESS_DENIED` / `FORBIDDEN`. Writing is asynchronous, so a new entry can appear a moment late.
`POST /alerts/{id}/assign` and `resolve` are attributed to the alert's store.
Rows written before migration `DomainAuditLogReportJobsAndAnomalyCodes` were backfilled: generic event types
(`RESOURCE_CREATED`, …), `summary` = method + path, no actor name, and their 401s detached from the store.
