# Subscriptions and Billing (`Subscriptions/`)

**Aggregates:** `Subscription`, `PaymentRecord`, `ContactRequest`.

| Plan | Stores | Equipment per store | Sensors per store | Sold |
|---|---|---|---|---|
| BASIC | 1 | 10 | 10 | default |
| PREMIUM | 5 | 60 | 60 | Stripe checkout |
| ENTERPRISE | unlimited | unlimited | unlimited | sales only |

Limits are enforced when creating stores, equipment and devices (409 `PLAN_LIMIT_REACHED`). A user with no subscription gets BASIC limits.
The plan feature lists are marketing text; no feature is gated by plan beyond these limits.

```mermaid
stateDiagram-v2
  [*] --> BASIC_ACTIVE: profile completed
  BASIC_ACTIVE --> PREMIUM_ACTIVE: first invoice paid
  PREMIUM_ACTIVE --> GRACE_PERIOD: payment failed, 7 days
  GRACE_PERIOD --> PREMIUM_ACTIVE: renewal paid
  GRACE_PERIOD --> BASIC_ACTIVE: expiry job or subscription deleted
  PREMIUM_ACTIVE --> CANCELLED_PENDING: manager cancels
  CANCELLED_PENDING --> BASIC_ACTIVE: subscription deleted
```
`DEGRADED` exists in the enum, but degrading sets `ACTIVE` with BASIC. Contact request: `RECEIVED` then `NOTIFIED`.

**Events:** publishes `PaymentFailedEvent`; n8n `sales.demo.requested`, `subscription.suspended`.
**API:** [subscriptions](../api/subscriptions/subscriptions.md). KL-09, KL-13, KL-14 and KL-19 resolved.
