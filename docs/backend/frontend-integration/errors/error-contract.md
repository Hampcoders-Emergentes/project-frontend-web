# Error contract

Errors use RFC 7807 with `Content-Type: application/problem+json`.

```ts
interface ApiProblem {
  type: string; title: string; status: number;
  detail: string;              // human text, sometimes Spanish or technical: do not branch on it
  instance: string;            // request path
  traceId: string;             // show in "report a problem"
  errorCode: string;           // BRANCH ON THIS
  errors?: Record<string, string[]>;         // field → stable codes
  errorMessages?: Record<string, string[]>;  // same keys → free text
  retryAfterSeconds?: number;                // 429 / 503
  [extension: string]: unknown;              // lockedUntilUtc, alternatives, alertId, …
}
```

Notes:
- **Field-key casing is inconsistent:** attribute validation uses PascalCase (`Email`, `Current`); domain validation uses camelCase (`email`, `newPassword`); JSON problems use `$` or `$.name` plus a companion `body: ["REQUIRED"]`. Match keys case-insensitively.
- Most domain 400s have only `detail`, with no `errors`.

## Status mapping

| Status | Default `errorCode` | Meaning |
|---|---|---|
| 400 | `VALIDATION_FAILED` | invalid input; also some "not found" lookups in Users |
| 401 | `UNAUTHENTICATED` | missing, invalid or expired token or key |
| 403 | `FORBIDDEN` | wrong channel, role or ownership of a user resource |
| 404 | `RESOURCE_NOT_FOUND` | missing **or not yours** |
| 405 | `METHOD_NOT_ALLOWED` | |
| 409 | `CONFLICT` | state conflict |
| 413 | `PAYLOAD_TOO_LARGE` | profile picture or anomaly report photo over 5 MB |
| 415 | `UNSUPPORTED_MEDIA_TYPE` | |
| 422 | `BUSINESS_RULE_VIOLATED` / `IDEMPOTENCY_KEY_REUSED` | `Idempotency-Key` reused with a different request; dispatch `RECIPIENT_NOT_CONFIGURED` |
| 423 | `ACCOUNT_LOCKED` | worker PIN lock (`title` is the generic "Client Error", `type` is `about:blank`) |
| 429 | `RATE_LIMITED` | |
| 500 | `INTERNAL_ERROR` | unexpected failures only |
| 502 | `UPSTREAM_FAILURE` | Stripe or Cloudinary failed |
| 503 | `SERVICE_UNAVAILABLE` | a required setting is missing (e.g. a Stripe price, or photo storage for report photos) |

## Specific codes

| `errorCode` | Status | Extensions |
|---|---|---|
| `EMAIL_ALREADY_REGISTERED` | **400** | |
| `PASSWORD_REJECTED` | 400 | field codes `PASSWORD_LENGTH`, `PASSWORDS_DO_NOT_MATCH` |
| `REQUEST_FAILED` | 400 | generic sign-up failure |
| `ACCOUNT_NOT_ACTIVE` | 403 | |
| `STORE_NOT_FOUND` | 404 | |
| `WORKER_ALREADY_REGISTERED` | 409 | |
| `WORKER_ALREADY_EXISTS` | 409 | QR self-registration with a DNI that already has a worker account |
| `INVITE_INVALID_OR_EXPIRED` | 404 / 410 | worker invite code unknown (404) or expired/rotated (410) |
| `PLAN_LIMIT_REACHED` | 409 | |
| `INSPECTOR_ALREADY_REGISTERED` | 409 | saved inspector with the same `staffCode` in the store |
| `INSPECTOR_LIMIT_REACHED` | 409 | 50 saved inspectors per store |
| `PLAN_NOT_PURCHASABLE` | 400 | checkout with BASIC or ENTERPRISE; field `planType` |
| `SUBSCRIPTION_STATE_CONFLICT` | 409 | plan or status does not allow the operation |
| `SUBSCRIPTION_NOT_FOUND` | 404 | |
| `ACTIVE_CRITICAL_ALERTS` | 409 | delete equipment with unresolved critical alerts |
| `SENSOR_BOUND` | 409 | delete equipment with a bound sensor |
| `SENSOR_NOT_BOUND` | 409 | unbind when nothing is bound |
| `HAS_DEPENDENTS` | 409 | delete a store or area that still has children |
| `TECHNICIAN_ASSIGNED` | 409 | delete a technician assigned to an unresolved alert |
| `IDEMPOTENCY_KEY_REUSED` | 422 | shift handover or worker anomaly report key reused with other content |
| `PHOTO_LIMIT_REACHED` | 409 | the anomaly report already has 3 photos |
| `PHOTO_WINDOW_CLOSED` | 409 | photo for an incident resolved more than 24 hours ago |
| `STALE_STATE` | 409 | concurrent update; reload and retry |
| `REPORT_IN_PROGRESS` | 409 | |
| `TECHNICIAN_UNAVAILABLE` | 409 | `technicianId`, `alternatives[]` |
| `ALERT_ALREADY_RESOLVED` | 409 | `alertId`, `status`, `resolvedAtUtc`, `case` |
| `RECIPIENT_NOT_CONFIGURED` | 422 | `result` |
| `ACCOUNT_LOCKED` | 423 | `lockedUntilUtc` |
| `REPORT_GENERATION_TIMEOUT` | 503 | `retryable` |
| `ROLE_NOT_ALLOWED`, `PASSWORDS_DO_NOT_MATCH`, `PASSWORD_LENGTH` | 400 | usually field codes |

Field codes: `REQUIRED, INVALID, INVALID_FORMAT, INVALID_EMAIL, TOO_SHORT, TOO_LONG, OUT_OF_RANGE, MISMATCH, UNKNOWN_MEMBER`.
An exact-length rule reports `OUT_OF_RANGE`.

## Common errors (not repeated per endpoint)
- Authenticated: 401, 403 (`ACCOUNT_NOT_ACTIVE` or wrong channel), 429, 500.
- Device: 401, 429, 500. Anonymous: 429, 500.
- Any endpoint with a body: 400, 415.

## Client strategy
| Case | Action |
|---|---|
| 401 | try a single-flight refresh once; on **any** failure clear the session → sign-in |
| 403 `ACCOUNT_NOT_ACTIVE` | sign out and explain |
| 404 | "not found or no access" |
| 409 | branch on `errorCode`; reload the resource |
| 423 / 429 / 503 | wait for `Retry-After` |
| 500 | generic message + `traceId`. Auto-retry GETs only |

## Examples
Real responses are in [examples/](examples/).
