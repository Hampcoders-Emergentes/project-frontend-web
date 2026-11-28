# Authorization, machine credentials, PIN rules, rate limits, CORS

## How a request is authorized
1. **Every** route needs a Bearer token unless it is explicitly anonymous (even one with no attribute).
2. The account must exist and be `Active` (else 401 / 403 `ACCOUNT_NOT_ACTIVE`).
3. **Channel split:** `Worker` tokens work only on `/api/v1/workers/me/**`; those routes reject every non-worker.
4. **Ownership:** store routes check that the caller owns the store, and answer 404 otherwise.
5. Role lists are enforced only on `GET /users` and `GET /contact-requests` (`Admin`, `SuperAdmin`).

There are no ASP.NET named policies. Manager endpoints do not require `role == Manager`; ownership is the real gate.
There is **no `OWNER`, `TECHNICIAN` or `DEVICE` role**.

## Anonymous routes
`/api/v1/auth/{sign-in,sign-up,refresh,forgot-password,reset-password}`, `/api/v1/auth/worker/sign-in`,
`GET /api/v1/subscriptions/plans`, `POST /api/v1/contact-requests`, `GET /api/v1/contact-requests/{id}`,
`POST /api/v1/webhooks/stripe` (Stripe signature), `/health`, `/openapi/v1.json`, `/scalar/v1`, and the legacy `/api/v1/authentication/*` aliases.

## Machine credentials (never put them in a web or mobile app)
| Credential | Header | Scope | Notes |
|---|---|---|---|
| Device key | `X-Device-Key` | `/api/v1/devices/me/**` | `<deviceId>.<secret>`; only a SHA-256 hash stored; rotate or decommission |
| Internal key | `X-Internal-Key` | `POST /api/v1/alerts/dispatch` | `InternalApi:Key`; empty means the endpoint is disabled (always 401) |
| Stripe | `Stripe-Signature` | Stripe webhook | |
| Outbound HMAC | `X-Electrolink-Signature` (body) and `X-Electrolink-Signature-V2` (timestamp + body) | sent **by** the API | [n8n](../integrations/n8n-webhooks.md) |

No inbound request from a frontend is HMAC-signed.

## DNI + PIN
DNI: 8 digits, unique platform-wide. PIN: 4 digits, BCrypt; repeated and consecutive sequences rejected. 5 consecutive failures →
15-minute lock (423). Unknown DNI and wrong PIN are indistinguishable. Only the owning manager creates, resets or deactivates.
Note: because lockout is per account, anyone who knows a DNI can lock that worker out for 15 minutes.
Sign-in is not bound to a device or store.

## Passwords
Sign-up, change-password and reset all enforce 8–128 characters (`PASSWORD_REJECTED` / `PASSWORD_LENGTH`). No manager lockout ([KL-08](../diagnostics/KNOWN_LIMITATIONS.md#kl-08)).

## Rate limits (`/api/*`, fixed 60 s window)
| Caller | Limit |
|---|---|
| authenticated user | 300 |
| anonymous, per IP | 60 (all workers behind one store NAT share it at sign-in) |
| device | 120 |
| contact form | additionally 5 per 10 min per IP, and 3 per email per day |

Exempt: `/api/v1/alerts/dispatch`, `/api/v1/webhooks`. 429 carries `Retry-After` and `retryAfterSeconds`. Defaults are configurable.

## CORS
Credentials allowed, any header and method, no wildcard origin. Repository defaults:
`http://localhost:4200`, `http://localhost:8081`, `https://project-frontend-web-gamma.vercel.app`, plus the deployment's
`Cors__AdditionalOrigins` (not visible in the repo). **Vercel preview URLs are not covered** unless added.
Exposed headers: `Location`, `Retry-After`, `Content-Disposition`, `X-Refreshed-Token`, `Idempotent-Replayed` (not `ETag`).
Native Flutter is not subject to CORS; Flutter Web needs its origin listed.

## Idempotency-Key
≤ 128 characters, 24 h, per caller + method + path, **in memory** (lost on redeploy). Honoured only on: web manual anomaly
report, certificate registration, compliance checklist, contact request. Same key with a different body → 422; still in
flight → 409; replay → `Idempotent-Replayed: true`. Errors are not cached.

## Transport
HTTPS is terminated by Railway; the app redirects to HTTPS only in Development.
