# JWT, sessions and storage

## Access token
HS256. Issuer `electrolink-api`, audience `electrolink-clients`, lifetime **20 min** by default, **zero clock skew**.

⚠️ Claim names for id, email and role are the **full .NET URIs**, not `sub`, `email` or `role`.

Decoded payload, manager (live):

```json
{
  "aud": "electrolink-clients",
  "iss": "electrolink-api",
  "exp": 1795814067,
  "http://schemas.xmlsoap.org/ws/2005/05/identity/claims/nameidentifier": "us-c6c609ff-23b9-4886-a487-b9b28020fbc9",
  "http://schemas.xmlsoap.org/ws/2005/05/identity/claims/emailaddress": "manager.demo@example.com",
  "http://schemas.microsoft.com/ws/2008/06/identity/claims/role": "Manager",
  "access_role": "Manager",
  "auth_type": "PASSWORD",
  "profileId": "prof-ed9556b0-0452-4d29-87dc-911736bce7c5",
  "profileStatus": "Active",
  "iat": 1795812867,
  "nbf": 1795812867
}
```

Decoded payload, worker (live):

```json
{
  "aud": "electrolink-clients",
  "iss": "electrolink-api",
  "exp": 1795814073,
  "http://schemas.xmlsoap.org/ws/2005/05/identity/claims/nameidentifier": "us-323164f4-6ff5-4911-a634-920a7420be97",
  "http://schemas.xmlsoap.org/ws/2005/05/identity/claims/emailaddress": "worker-45678912@workers.electrolink.invalid",
  "http://schemas.microsoft.com/ws/2008/06/identity/claims/role": "Worker",
  "access_role": "Worker",
  "auth_type": "PIN",
  "storeId": "store-ec1e31c3e4704ba6bee65434936a4236",
  "iat": 1795812873,
  "nbf": 1795812873
}
```

| Claim | Meaning |
|---|---|
| `…/claims/nameidentifier` | user id `us-…` |
| `…/claims/emailaddress` | email (workers: synthetic `worker-<dni>@workers.electrolink.invalid`; never show it) |
| `…/identity/claims/role`, `access_role` | `Manager`, `Worker`, `Admin`, `SuperAdmin` (**PascalCase**) |
| `auth_type` | `PASSWORD` or `PIN` |
| `storeId` | workers only |
| `profileId`, `profileStatus` | when a profile exists (`profileStatus`: `Incomplete`, `Active`, …) |

Use claims for UI routing only; the server authorizes from current database state (cached ≤ 30 s). The sign-in response for
managers has **no role field**, so read `access_role` from the token.

## Refresh token
Opaque, 48 random bytes, stored hashed, 14 days, rotated on use, reuse revokes all sessions.
The refresh endpoint works since the [KL-01](../diagnostics/KNOWN_LIMITATIONS.md#kl-01) fix (it returned 500 at `065841b`). Refresh
single-flight, store both returned tokens, make any non-200 result sign the user out cleanly, and never retry in a loop.

## `X-Refreshed-Token`
Returned (CORS-exposed) after profile complete, deactivate, reactivate and subscription cancel. Replace the stored access token.

## Revocation (TS05)
- `POST /api/v1/auth/logout` → `204`: with `{ "refreshToken" }` it ends that session; with only the bearer access token it ends
  **every** session of the account. Managers and workers alike. See [authentication.md](../api/iam/authentication.md#post-apiv1authlogout).
- A password **change** (`PUT /users/{id}/password`) and a password **reset** revoke every refresh token of the account,
  including the caller's: after changing the password, sign in again (or keep using the access token until it expires).
- A revoked (logged-out) refresh token answers 401 `Refresh token revoked` and does not trigger reuse detection; only a
  **rotated** token presented again revokes all sessions.
- Deactivating a worker blocks their token immediately (403 `ACCOUNT_NOT_ACTIVE`). Already-issued access tokens otherwise stay
  valid until they expire (20 min): drop them on logout.

## Lockout
Managers (email + password) and workers (DNI + PIN) share one policy: 5 consecutive failures → `423 ACCOUNT_LOCKED` for
15 minutes, with `Retry-After` and `lockedUntilUtc`. Managers unlock by waiting or by resetting the password; workers by
waiting or by a manager PIN reset.

## Storage
| Client | Access token | Refresh token |
|---|---|---|
| Web | memory (or `sessionStorage`) | the API returns it in JSON and sets **no cookies**, so storage is script-readable; use a strict CSP |
| Flutter | `flutter_secure_storage` | same. **Never store the PIN** |
