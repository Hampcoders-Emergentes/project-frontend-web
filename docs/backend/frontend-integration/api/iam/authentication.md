# IAM: Authentication and session

Base path `/api/v1/auth`. Conventions (error envelope, common errors, headers) are in [error-contract.md](../../errors/error-contract.md).
The legacy alias `/api/v1/authentication/*` still serves the same actions. It is hidden from OpenAPI and **new clients must not use it**.

> ✅ **`POST /api/v1/auth/refresh` works** ([KL-01](../../diagnostics/KNOWN_LIMITATIONS.md#kl-01) resolved; covered by HTTP tests).
> It used to return 500 for every request, so a deployment built before the fix still behaves that way.

Sign out with [`POST /api/v1/auth/logout`](#post-apiv1authlogout) (TS05), then delete the stored tokens on the client.
Changing or resetting the password revokes **every** refresh token of the account.

---

### `POST /api/v1/auth/sign-up`

| | |
|---|---|
| Auth | Anonymous |
| Client | Web |

| Field | Type | Required | Rule |
|---|---|---|---|
| `email` | string | yes | `^[^@\s]+@[^@\s]+\.[^@\s]+$` after trimming; stored lower-cased and trimmed |
| `password` | string | yes | **8–128 characters** (same rule as change and reset). No complexity rule |
| `passwordConfirmation` | string | yes | Must equal `password` |
| `role` | string | no | Defaults to `"User"`. Parsed case-insensitively to `AccessRole`; **an unknown value, including the default, becomes `Manager`**. `Worker`, `Admin` and `SuperAdmin` are rejected |

Email casing and surrounding spaces do not matter anywhere: re-registering an existing address in another casing returns
`400 EMAIL_ALREADY_REGISTERED`.

Request

```json
{
  "email": "manager.demo@example.com",
  "password": "<password>",
  "passwordConfirmation": "<password>",
  "role": "Manager"
}
```

`201 Created` (the `Location` header points at the sign-in route; ignore it)

```json
{
  "userId": "us-c6c609ff-23b9-4886-a487-b9b28020fbc9",
  "email": "manager.demo@example.com",
  "token": "<access-token>",
  "refreshToken": "<refresh-token>"
}
```

| Status | `errorCode` | `errors` |
|---|---|---|
| 400 | `VALIDATION_FAILED` | missing members (keys are **PascalCase**: `Email`, `Password`, `PasswordConfirmation`) or `{"email":["INVALID_EMAIL"]}` |
| 400 | `PASSWORD_REJECTED` | `{"password":["PASSWORD_LENGTH"]}` (fewer than 8 or more than 128 characters), or `{"passwordConfirmation":["PASSWORDS_DO_NOT_MATCH"]}` |
| 400 | `VALIDATION_FAILED` | `{"role":["ROLE_NOT_ALLOWED"]}` (branch on the field code) |
| 400 | `EMAIL_ALREADY_REGISTERED` | `{"email":["EMAIL_ALREADY_REGISTERED"]}` (400, **not** 409) |
| 400 | `REQUEST_FAILED` | any other failure |

Live example (`role: "Worker"`):

```json
{
  "type": "https://tools.ietf.org/html/rfc9110#section-15.5.1",
  "title": "Bad Request",
  "status": 400,
  "detail": "Public registration only allows the Manager role.",
  "instance": "/api/v1/auth/sign-up",
  "errors": {
    "role": [
      "ROLE_NOT_ALLOWED"
    ]
  },
  "errorCode": "VALIDATION_FAILED",
  "traceId": "00-f84b13cf2d97e307ed78686e872857cd-b452cf2179ba0029-02"
}
```

Short password:

```json
{
  "type": "https://tools.ietf.org/html/rfc9110#section-15.5.1",
  "title": "Bad Request",
  "status": 400,
  "detail": "Password must contain between 8 and 128 characters.",
  "instance": "/api/v1/auth/sign-up",
  "errors": {
    "password": [
      "PASSWORD_LENGTH"
    ]
  },
  "errorCode": "PASSWORD_REJECTED",
  "traceId": "00-70e9d78d12538638f2f9c3c140831082-238687a69a804344-02"
}
```

Sign-up creates an **Incomplete** profile. Next step: [complete the profile](../profiles/profiles.md).

---

### `POST /api/v1/auth/sign-in`

| | |
|---|---|
| Auth | Anonymous |
| Client | Web (managers). Worker accounts are always rejected here |

Body: `{ "email": string, "password": string }`, both required.

The email match ignores casing and surrounding spaces: `MANAGER@EXAMPLE.COM ` signs in to `manager@example.com`.

`200 OK`

```json
{
  "userId": "us-c6c609ff-23b9-4886-a487-b9b28020fbc9",
  "email": "manager.demo@example.com",
  "token": "<access-token>",
  "refreshToken": "<refresh-token>"
}
```

| Status | `errorCode` | When |
|---|---|---|
| 400 | `VALIDATION_FAILED` | missing members |
| 401 | `UNAUTHENTICATED` | unknown email, wrong password or worker account. **Always the same body** (`detail: "Invalid email or password."`); internal messages are never echoed |
| 403 | `ACCOUNT_NOT_ACTIVE` | correct credentials, but the account is not `Active` |
| **423** | `ACCOUNT_LOCKED` | 5th consecutive wrong password, and every attempt (even with the right password) for the next 15 minutes. Has `Retry-After` (seconds), `lockedUntilUtc` and `recovery` |

```json
{
  "type": "https://tools.ietf.org/html/rfc9110#section-15.5.2",
  "title": "Unauthorized",
  "status": 401,
  "detail": "Invalid email or password.",
  "instance": "/api/v1/auth/sign-in",
  "traceId": "00-c34c2009f61285f7c8487102a14706d4-d79571ebb9488369-02",
  "errorCode": "UNAUTHENTICATED"
}
```

**Lockout (US37 S3).** Same policy as the worker PIN: 5 consecutive wrong passwords lock email + password sign-in for
**15 minutes**. A successful sign-in resets the counter. While locked, the correct password also gets 423. The lock ends when
it expires, when the password is reset through `forgot-password` → `reset-password` (the recovery option to offer), or when
an admin reactivates the account. The anonymous rate limit (60 requests/min per IP) still applies on top.

```json
{
  "type": "about:blank",
  "title": "Client Error",
  "status": 423,
  "detail": "Too many failed attempts. Try again later.",
  "instance": "/api/v1/auth/sign-in",
  "errorCode": "ACCOUNT_LOCKED",
  "lockedUntilUtc": "2026-11-30T20:15:00.0000000Z",
  "recovery": "/api/v1/auth/forgot-password",
  "traceId": "00-..."
}
```

UI: show a countdown from `lockedUntilUtc` and a "Forgot your password?" link.

---

### `POST /api/v1/auth/refresh`

| | |
|---|---|
| Auth | Anonymous (the refresh token is the credential) |
| Client | Web and Mobile |

Body: `{ "refreshToken": string }` (required, non-empty)

`200 OK`, for managers and workers alike:

```json
{
  "userId": "us-da2c5c64-28ba-4722-b0e1-dfb6e8bf422b",
  "email": "manager.demo@example.com",
  "token": "<access-token>",
  "refreshToken": "<new-refresh-token>"
}
```

- The refresh token **rotates**: store **both** returned tokens and discard the old refresh token.
- Presenting an already-rotated token is treated as theft: it returns 401 **and revokes every active session of the user**, including
  the token the first refresh issued. Never send two refreshes in parallel (single-flight).
- A token ended by `logout` or by a password change/reset only returns 401 (`Refresh token revoked`); it does **not** trigger
  theft detection, so other sessions survive.
- A **worker** gets this same shape, with `email` set to the synthetic `worker-<dni>@workers.electrolink.invalid`. It is **not** the
  worker sign-in shape, so keep `fullName` and `storeId` from sign-in. The new access token keeps `role: Worker`,
  `auth_type: PIN` and the `storeId` claim.
- A manager's new access token carries the current `profileId` / `profileStatus`.

| Status | `errorCode` | When |
|---|---|---|
| 400 | `VALIDATION_FAILED` | `refreshToken` missing, `null` or `""` (`errors.RefreshToken = ["REQUIRED"]`) |
| 401 | `UNAUTHENTICATED` | unknown, expired (14 days), revoked or reused token; `detail` is `Invalid refresh token`, `Refresh token expired`, `Refresh token revoked` or `Refresh token reuse detected` |
| 403 | `ACCOUNT_NOT_ACTIVE` | the account was suspended or deactivated |

```json
{
  "type": "https://tools.ietf.org/html/rfc9110#section-15.5.2",
  "title": "Unauthorized",
  "status": 401,
  "detail": "Refresh token reuse detected",
  "instance": "/api/v1/auth/refresh",
  "traceId": "00-5b4a922d5d14c2c4cf977a2b3816fdc5-572ffee00d11536a-02",
  "errorCode": "UNAUTHENTICATED"
}
```

```json
{
  "type": "https://tools.ietf.org/html/rfc9110#section-15.5.1",
  "title": "One or more validation errors occurred.",
  "status": 400,
  "detail": "The request is invalid.",
  "instance": "/api/v1/auth/refresh",
  "errors": { "RefreshToken": ["REQUIRED"] },
  "traceId": "00-802016501f26aa0f612faa9448487c3e-6fd0d490b8987c78-02",
  "errorMessages": { "RefreshToken": ["The RefreshToken field is required."] },
  "errorCode": "VALIDATION_FAILED"
}
```

**Client rule:** on any 400/401/403 from refresh, clear both tokens and go to sign-in. Do not retry.

---

### `POST /api/v1/auth/refresh-claims`

| | |
|---|---|
| Auth | Bearer, manager-channel only (workers receive 403) |
| Client | Web |

No body. `200 OK`:

```json
{
  "token": "<access-token>"
}
```

It returns a new access token with current claims. It does not touch the refresh token, **and it works with any still-valid
access token**. You rarely need it: the server re-reads role and profile claims on each request (cached for up to 30 s), and
endpoints that change them return an `X-Refreshed-Token` header.

Errors: `401 UNAUTHENTICATED` (generic `detail`, no internal message), `403 ACCOUNT_NOT_ACTIVE`.

---

### `POST /api/v1/auth/logout`

| | |
|---|---|
| Auth | Anonymous route; the credential is the refresh token **or** the bearer access token |
| Client | Web and Mobile (managers and workers) |

Body (optional): `{ "refreshToken": string }`.

| Request | Effect |
|---|---|
| `refreshToken` in the body | Revokes **that** session. Works without an access token (e.g. after it expired) |
| No body / no `refreshToken`, `Authorization: Bearer <access-token>` | Revokes **every** active session of the account ("sign out everywhere") |
| Both | Revokes the given session if it belongs to the bearer's account (otherwise ignored) |

`204 No Content`. Idempotent: unknown, expired or already revoked refresh tokens are ignored and still answer 204.

| Status | `errorCode` | When |
|---|---|---|
| 401 | `UNAUTHENTICATED` | neither a refresh token nor a valid access token, or an invalid bearer without a refresh token |

> Access tokens are stateless JWTs: they stay valid until they expire (`TokenSettings:AccessTokenMinutes`, 20 min by default). The client must drop its access token on
> logout; the server cannot revoke it. A suspended or deleted account is still rejected on every request.

---

### `POST /api/v1/auth/forgot-password`

| | |
|---|---|
| Auth | Anonymous |
| Client | Web |

Body: `{ "email": string }` (any casing). **Always `200`**, whether or not the account exists:

```json
{
  "message": "If the email exists, a reset link has been sent."
}
```

The email links to `{PasswordReset:FrontendUrl}/reset-password?token=<urlencoded>`, so the Angular app needs a
`/reset-password` route. The token is single-use and valid for **15 minutes**; a new request replaces it.
⚠️ Without `Email:Smtp:Host` the email is **never sent** (it is only logged).

> Backlog US38 S2 asks to tell the user that an email is unregistered. The code deliberately does not (anti-enumeration).

---

### `POST /api/v1/auth/reset-password`

| | |
|---|---|
| Auth | Anonymous |
| Client | Web |

| Field | Rule |
|---|---|
| `resetToken` | required, at most 200 characters |
| `newPassword` | **8–128** characters |
| `newPasswordConfirmation` | must equal `newPassword` |

`200`: `{ "message": "Password reset successfully." }`. All refresh tokens of the user are revoked.

| Status | `errorCode` | When |
|---|---|---|
| 400 | `PASSWORD_REJECTED` | `{"newPassword":["PASSWORD_LENGTH"]}` or `{"newPasswordConfirmation":["PASSWORDS_DO_NOT_MATCH"]}` |
| 400 | `VALIDATION_FAILED` | invalid or expired token |

```json
{
  "type": "https://tools.ietf.org/html/rfc9110#section-15.5.1",
  "title": "Bad Request",
  "status": 400,
  "detail": "Password must contain between 8 and 128 characters.",
  "instance": "/api/v1/auth/reset-password",
  "errors": {
    "newPassword": [
      "PASSWORD_LENGTH"
    ]
  },
  "errorCode": "PASSWORD_REJECTED",
  "traceId": "00-a536ad69b9f8e10988628c041bc123fa-90d0d6f006aeb8b3-02"
}
```

---

### `POST /api/v1/auth/worker/sign-in`

| | |
|---|---|
| Auth | Anonymous |
| Client | **Mobile (Worker)** |

| Field | Type | Rule |
|---|---|---|
| `dni` | string | required, exactly 8 characters (accounts exist only for 8 digits) |
| `pin` | string | required, exactly 4 characters |

There is **no store, kiosk or device parameter**. A DNI is unique across the platform and the store comes from the account.

`200 OK`

```json
{
  "userId": "us-323164f4-6ff5-4911-a634-920a7420be97",
  "fullName": "Jose Perez",
  "storeId": "store-ec1e31c3e4704ba6bee65434936a4236",
  "role": "WORKER",
  "token": "<access-token>",
  "refreshToken": "<refresh-token>"
}
```

| Status | `errorCode` | When | UI handling |
|---|---|---|---|
| 400 | `VALIDATION_FAILED` | wrong length (`errors.Dni` / `errors.Pin` = `OUT_OF_RANGE`) | validate locally first |
| 401 | `UNAUTHENTICATED` | unknown DNI or wrong PIN (indistinguishable) | "DNI or PIN incorrect" |
| 403 | `ACCOUNT_NOT_ACTIVE` | correct PIN, deactivated account | "Contact your manager" |
| **423** | `ACCOUNT_LOCKED` | 5th consecutive wrong PIN; locked 15 min. Has `Retry-After` and `lockedUntilUtc` | countdown from `lockedUntilUtc` |

```json
{
  "type": "about:blank",
  "title": "Client Error",
  "status": 423,
  "detail": "Too many failed attempts. Try again later.",
  "instance": "/api/v1/auth/worker/sign-in",
  "errorCode": "ACCOUNT_LOCKED",
  "traceId": "00-75f954a8518158da8fe8c4287abb193f-1b1945ce71ffbf80-02",
  "lockedUntilUtc": "2026-11-27T21:09:34.4231781Z"
}
```

While locked, even the correct PIN returns 423. Only time or a manager's PIN reset unlocks the account;
deactivate/activate does **not**.
