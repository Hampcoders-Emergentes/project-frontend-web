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

Query: `page` (default 1), `pageSize` (default 20, max 100; clamped). `200`: `PagedResponse<{id,email,role}>`.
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

Errors: `400 VALIDATION_FAILED`, `404`, `409 WORKER_ALREADY_REGISTERED` (the DNI is used anywhere on the platform).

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

| Query | Rule |
|---|---|
| `from`, `to` | optional, but send both; ISO timestamp **with offset**, ≤ 7 fraction digits, ≤ 31 days |
| `action` | `AUTHENTICATE`, `READ`, `CREATE`, `UPDATE`, `DELETE` (case-insensitive) |
| `status` | `SUCCESS`, `FORBIDDEN`, `FAILED` |
| `operatorId` | ≤ 100 characters |
| `resource` | route-template fragment, e.g. `alerts`; letters, digits, `- / { }`; ≤ 100 |
| `page` / `pageSize` | default 1 / **50**; `pageSize` 1–100 (**rejected** outside the range, not clamped) |

`200`: `{ items, page, pageSize, hasMore }`, newest first.

```json
{
  "items": [
    {
      "id": 129,
      "userId": "us-c6c609ff-23b9-4886-a487-b9b28020fbc9",
      "storeId": "store-ec1e31c3e4704ba6bee65434936a4236",
      "action": "CREATE",
      "resource": "api/v1/stores/{storeId}/workers/{workerId}/activation",
      "httpMethod": "POST",
      "path": "/api/v1/stores/store-ec1e31c3e4704ba6bee65434936a4236/workers/us-323164f4-6ff5-4911-a634-920a7420be97/activation",
      "statusCode": 200,
      "status": "SUCCESS",
      "ipAddress": "203.0.113.10",
      "timestampUtc": "2026-11-27T20:54:34.664792Z"
    },
    {
      "id": 127,
      "userId": "us-c6c609ff-23b9-4886-a487-b9b28020fbc9",
      "storeId": "store-ec1e31c3e4704ba6bee65434936a4236",
      "action": "CREATE",
      "resource": "api/v1/stores/{storeId}/workers/{workerId}/deactivation",
      "httpMethod": "POST",
      "path": "/api/v1/stores/store-ec1e31c3e4704ba6bee65434936a4236/workers/us-323164f4-6ff5-4911-a634-920a7420be97/deactivation",
      "statusCode": 200,
      "status": "SUCCESS",
      "ipAddress": "203.0.113.10",
      "timestampUtc": "2026-11-27T20:54:34.636283Z"
    }
  ],
  "page": 1,
  "pageSize": 3,
  "hasMore": true
}
```

Errors: `400`, `404 STORE_NOT_FOUND`.

```json
{
  "type": "https://tools.ietf.org/html/rfc9110#section-15.5.1",
  "title": "Bad Request",
  "status": 400,
  "detail": "action must be one of AUTHENTICATE, READ, CREATE, UPDATE, DELETE.",
  "instance": "/api/v1/stores/store-ec1e31c3e4704ba6bee65434936a4236/audit-logs",
  "traceId": "00-dfcafdd5a64a74084792c642d0bbe79d-682888890bed9621-02",
  "errorCode": "VALIDATION_FAILED"
}
```

Recorded: every non-GET request by a human, every 401/403, every `/auth` call, and `…/download` reads. Ordinary reads are
recorded only with `Audit:IncludeReads=true`. Writing is asynchronous, so a new entry can appear a moment late.
`POST /alerts/{id}/acknowledgement`, `assign` and `resolve` are attributed to the store.
