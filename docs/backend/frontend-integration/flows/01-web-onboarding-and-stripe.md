# Flow 1: Web onboarding and Premium checkout (MANAGER)

```mermaid
sequenceDiagram
  participant W as Angular
  participant A as API
  participant S as Stripe
  W->>A: POST /auth/sign-up (role "Manager", password 8-128 chars)
  A-->>W: 201 token + refreshToken (profile Incomplete)
  W->>A: POST /profiles/me/complete
  A->>S: create customer (after commit)
  A-->>W: 201 + X-Refreshed-Token (BASIC created)
  W->>A: GET /subscriptions/me
  W->>A: POST /stores, /areas, /equipment, /devices, /device-binding
  W->>A: PUT /notification-preferences, POST /technicians, /workers
  W->>A: POST /subscriptions/checkout {PREMIUM, MONTHLY}
  A-->>W: checkoutUrl
  W->>S: redirect
  S-->>W: redirect to successUrl
  S->>A: webhook invoice.payment_succeeded
  loop poll until PREMIUM
    W->>A: GET /subscriptions/me
  end
```

| # | Call | Handle |
|---|---|---|
| 1 | sign-up | 400 `EMAIL_ALREADY_REGISTERED`; enforce your own password policy |
| 2 | complete profile | swap in `X-Refreshed-Token`; 409 DNI in use |
| 3 | `GET /subscriptions/me` | creates the BASIC subscription if it is missing; 502 if Stripe is down (retry later) |
| 4 | store → area → equipment | 409 `PLAN_LIMIT_REACHED` → upgrade prompt |
| 5 | register device, then bind | show `deviceKey` (view again with `GET .../devices/{deviceId}/key`) |
| 6 | thresholds, notification routes, channel order | warn about `LOG_ONLY` channels (their dispatches end `SKIPPED_UNCONFIGURED`) |
| 7 | technicians, workers, shifts | use the DNI as `workerCode` |
| 8 | checkout | only for BASIC + ACTIVE |

On later visits: `POST /auth/sign-in` → `GET /profiles/me/status` (`Incomplete` → onboarding) → `GET /stores`.
Profile editing (`PATCH /profiles/me/personal-data`) is safe since the KL-02 fix: send only the changed members.
