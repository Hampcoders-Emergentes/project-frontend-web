# Subscriptions, billing and demo requests

## Public

### `GET /api/v1/subscriptions/plans`
Anonymous. Web / landing page. `Cache-Control: public, max-age=300`. Prices come from server configuration; when
`pricingAvailable` is `false`, every `price` is `null`. Live local response (production prices depend on its configuration):

```json
{
  "pricingAvailable": true,
  "pricingMessage": null,
  "plans": [
    {
      "code": "BASIC",
      "name": "Basic",
      "maxStores": 1,
      "maxEquipmentPerStore": 10,
      "maxSensorsPerStore": 10,
      "maxWorkersPerStore": 10,
      "features": [
        "Real-time electrical monitoring",
        "Critical leakage alerts (in-app and email)",
        "Weekly safety checklists",
        "30-day alert history"
      ],
      "price": {
        "currency": "PEN",
        "monthlyPerStore": 0,
        "annualPerStore": null
      },
      "purchasableOnline": true,
      "contactUrl": null
    },
    {
      "code": "PREMIUM",
      "name": "Premium",
      "maxStores": 5,
      "maxEquipmentPerStore": 60,
      "maxSensorsPerStore": 60,
      "maxWorkersPerStore": 50,
      "features": [
        "Everything in Basic",
        "SMS and webhook alert fallback",
        "Predictive maintenance and energy budgets",
        "Signed OHS compliance dossier (PDF)",
        "Technician directory and n8n automations"
      ],
      "price": {
        "currency": "PEN",
        "monthlyPerStore": 149,
        "annualPerStore": 1490
      },
      "purchasableOnline": true,
      "contactUrl": null
    },
    {
      "code": "ENTERPRISE",
      "name": "Enterprise",
      "maxStores": null,
      "maxEquipmentPerStore": null,
      "maxSensorsPerStore": null,
      "maxWorkersPerStore": null,
      "features": [
        "Everything in Premium",
        "Unlimited stores, equipment and sensors",
        "Dedicated onboarding and SLA",
        "Custom integrations"
      ],
      "price": null,
      "purchasableOnline": false,
      "contactUrl": "/api/v1/contact-requests"
    }
  ],
  "complianceEvidence": [
    {
      "title": "OHS compliance dossier",
      "description": "Signed PDF with alarms, resolutions, checklists and certificates for labour inspections (Ley 29783)."
    },
    {
      "title": "Weekly safety checklists",
      "description": "Recorded electrical safety checks with a 0-100 compliance score."
    },
    {
      "title": "Maintenance certificates",
      "description": "Technician certificates per equipment with expiry reminders."
    },
    {
      "title": "Audit trail",
      "description": "Who acknowledged, assigned and resolved each electrical event."
    }
  ],
  "contactUrl": "/api/v1/contact-requests"
}
```

### `POST /api/v1/contact-requests`
Anonymous. Supports `Idempotency-Key`. Unknown members are rejected.
`name` ≤ 120, `company` ≤ 160, `email` (valid, ≤ 254), `phone` (optional, ≤ 30, digits and `+ - ( )` and spaces), `message` ≤ 2000. All required except `phone`.

```json
{
  "name": "Luis",
  "company": "Burger SAC",
  "email": "luis@example.com",
  "phone": "+51 999 111 222",
  "message": "Quiero una demo"
}
```

`202`

```json
{
  "requestId": "contact-12148e376d4a460ca9a33a7c17197b97",
  "status": "RECEIVED",
  "receivedAtUtc": "2026-11-27T20:54:27.7217558Z"
}
```

Limits: **5 requests per 10 minutes per IP** and 3 per email per 24 h.

```json
{
  "type": "https://tools.ietf.org/html/rfc6585#section-4",
  "title": "Too Many Requests",
  "status": 429,
  "detail": "Too many requests. Please try again later.",
  "instance": "/api/v1/contact-requests",
  "errorCode": "RATE_LIMITED",
  "traceId": "00-f39d546063a135093f09ab451ddaa877-36ee55e55a46cdd9-02",
  "retryAfterSeconds": 593
}
```

`422` (`Idempotency-Key` reused with another body):

```json
{
  "type": "https://tools.ietf.org/html/rfc9110#section-15.5.21",
  "title": "Unprocessable Content",
  "status": 422,
  "detail": "This Idempotency-Key was already used with a different request payload.",
  "instance": "/api/v1/contact-requests",
  "traceId": "00-fc5ce74a8538a407f3badaecbca772d9-a32702ee40e1c50c-02",
  "errorCode": "BUSINESS_RULE_VIOLATED"
}
```

### `GET /api/v1/contact-requests/{requestId}`
Anonymous. `{ id, status: RECEIVED|NOTIFIED, submittedAtUtc }`.

### `GET /api/v1/contact-requests`
`Admin`/`SuperAdmin` only. `status`, `page`, `pageSize`. A `PagedResult` of leads
(`id, name, company, email, phone, message, status, submittedAtUtc, notifiedAtUtc`).

## Manager (Web)

These need a Bearer token **and** a profile that is `Active` or `Suspended`; otherwise `403` (including before profile completion).
`GET /subscriptions/me` re-creates the BASIC subscription if its creation failed after profile completion (502 if the payment
provider is still down). Other calls answer `404 SUBSCRIPTION_NOT_FOUND` in that case.

| Status | `errorCode` | When |
|---|---|---|
| 400 | `PLAN_NOT_PURCHASABLE` | checkout with `BASIC` (free) or `ENTERPRISE` (sales only), `errors.planType` |
| 409 | `SUBSCRIPTION_STATE_CONFLICT` | checkout while Premium or in grace period; cancel while not Premium; cancel twice |
| 502 | `UPSTREAM_FAILURE` | Stripe failed |
| 503 | `SERVICE_UNAVAILABLE` | the Stripe price of the plan is not configured |

The checkout state is checked before a Stripe session is created.

Statuses and plans are UPPER_SNAKE strings: `planType` is `BASIC|PREMIUM|ENTERPRISE`; `status` is
`ACTIVE|GRACE_PERIOD|CANCELLED_PENDING|DEGRADED`.

### `GET /api/v1/subscriptions/me`

```json
{
  "subscriptionId": "subs-69a8c475-ac5a-469c-96d1-37fe62b73c95",
  "planType": "BASIC",
  "status": "ACTIVE",
  "billingCycle": null,
  "periodEnd": null,
  "cancelAtPeriodEnd": false,
  "gracePeriodEndsAt": null
}
```

### `GET /api/v1/subscriptions/me/payment-history`
`page`, `pageSize` (clamped, max 100). `200 PagedResult<PaymentRecord>` — the standard envelope (was `{ page, pageSize, payments[] }`).

```json
{
  "items": [],
  "page": 1,
  "pageSize": 20,
  "totalItems": 0,
  "totalPages": 0
}
```

Item: `{ paymentRecordId, stripeInvoiceId, amountDecimal, currency, status: SUCCEEDED|FAILED|REFUNDED, processedAt }`.
`amountDecimal` is in **major units** (Stripe's minor units ÷ 100): an invoice of 14990 PEN cents is `149.9`. `currency` is lower-case
(`"pen"`). Rows recorded before the fix were converted by a migration; cents lost back then cannot be recovered.

```json
{
  "page": 1,
  "pageSize": 20,
  "totalItems": 1,
  "totalPages": 1,
  "items": [
    {
      "paymentRecordId": "<payment-record-id>",
      "stripeInvoiceId": "<stripe-invoice-id>",
      "amountDecimal": 149.9,
      "currency": "pen",
      "status": "<status>",
      "processedAt": "<ISO 8601 UTC>"
    }
  ]
}
```

(`amountDecimal`, `currency` and `stripeInvoiceId` are asserted by the HTTP test that posts an `invoice.payment_succeeded`; the other
values are placeholders.)

### `GET /api/v1/subscriptions/me/status-alert`
`204` when not in a grace period. `200` (from code):

```json
{ "status": "GRACE_PERIOD", "planType": "PREMIUM", "gracePeriodEndsAt": "2026-12-04T10:00:00.0000000Z",
  "message": "Tu pago falló. Actualiza tu método de pago antes del … para mantener tu plan Premium.", "customerPortalUrl": null }
```
`message` is Spanish and server-built. `customerPortalUrl` is **always null**; call `POST …/me/portal`.

### `POST /api/v1/subscriptions/checkout`
`planType` (`PREMIUM`; case-insensitive), `billingCycle` (`MONTHLY|ANNUAL`), `successUrl` and `cancelUrl` (required URLs).

```json
{
  "planType": "PREMIUM",
  "billingCycle": "MONTHLY",
  "successUrl": "http://localhost:4200/ok",
  "cancelUrl": "http://localhost:4200/plans"
}
```

`200` (this sample comes from the **disabled** payment provider; with Stripe, `checkoutUrl` is a Stripe-hosted page. Redirect with `window.location.assign`):

```json
{
  "checkoutUrl": "http://localhost:4200/ok?session=null_sess_1a626111bceb4aaeb7b59a338a2bdb51",
  "sessionId": "null_sess_dde9a33fedba44e7b5987d8c5e4818ec"
}
```

| Status | When |
|---|---|
| 400 | unknown plan or cycle, missing or invalid URL, no subscription |
| **500** | `planType` `BASIC` or `ENTERPRISE`, already Premium, in grace period, price not configured, Stripe error |

```json
{
  "type": "https://tools.ietf.org/html/rfc9110#section-15.6.1",
  "title": "Internal Server Error",
  "status": 500,
  "detail": "An unexpected error occurred.",
  "instance": "/api/v1/subscriptions/checkout",
  "traceId": "00-21b7debfaf3c3aa091028ddb00f0a032-8b443581817d7d0e-02",
  "errorCode": "INTERNAL_ERROR"
}
```

Only offer checkout when `planType == "BASIC" && status == "ACTIVE"`. **The plan changes only when Stripe's webhook arrives**,
so poll `GET /subscriptions/me` after returning from Stripe.

### `POST /api/v1/subscriptions/me/portal`
`{ "returnUrl": url }` → `200`:

```json
{
  "portalUrl": "http://localhost:4200/billing?portal=null"
}
```

### `POST /api/v1/subscriptions/me/cancel`
`{ "reason": string (required), "feedback"?: string }`. `200 MySubscription` (`cancelAtPeriodEnd: true`) + `X-Refreshed-Token`.
**`500`** if not Premium or already scheduled, so hide the button in those states.

```json
{
  "type": "https://tools.ietf.org/html/rfc9110#section-15.6.1",
  "title": "Internal Server Error",
  "status": 500,
  "detail": "An unexpected error occurred.",
  "instance": "/api/v1/subscriptions/me/cancel",
  "traceId": "00-30531f0a5640563bdd2d0a3721a22fd0-b795add6c80d2ead-02",
  "errorCode": "INTERNAL_ERROR"
}
```

## Stripe → backend

### `POST /api/v1/webhooks/stripe`
Called by Stripe only; verified with the `Stripe-Signature` header. Exempt from rate limiting. See
[integrations/stripe.md](../../integrations/stripe.md).

| Status | When |
|---|---|
| 200 | processed, duplicate or ignored |
| 400 | missing or invalid signature, or domain argument error |
| 502 / 500 | provider or processing failure (Stripe retries) |
| 503 | `Stripe:WebhookSecret` not configured |
