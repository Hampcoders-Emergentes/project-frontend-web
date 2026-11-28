# Stripe

The code has no "sandbox" switch. Test or live mode depends only on which `Stripe__SecretKey` is configured.
The keys used by the deployed environment cannot be determined from the repository. `ExternalProviders:Payment=disabled`
swaps in a fake provider that returns `null_…` ids and redirects to your own `successUrl`.

## Frontend flow (Angular)
1. `GET /subscriptions/me`: offer upgrade only for `BASIC` + `ACTIVE`.
2. `POST /subscriptions/checkout` → `window.location.assign(checkoutUrl)`.
3. Stripe redirects to your `successUrl` or `cancelUrl` (exactly the strings you sent).
4. **A redirect is not proof of payment.** Poll `GET /subscriptions/me` until `planType == "PREMIUM"` (for example every 2 s for 60 s), then show "processing".
5. Manage billing: `POST /subscriptions/me/portal`.

`@stripe/stripe-js` and the publishable key are not needed for this redirect flow, and no endpoint returns the publishable key.

## Webhook `POST /api/v1/webhooks/stripe`

Covered by HTTP integration tests (with a test signature provider, not against Stripe itself).

| Event | Effect |
|---|---|
| `checkout.session.completed` | logged only |
| `invoice.payment_succeeded` + `billing_reason=subscription_create` | activate Premium and record the payment (minor units) |
| `invoice.payment_succeeded` + `subscription_cycle` | renew, leave the grace period, restore a `Suspended` profile to `Active` |
| `invoice.payment_failed` | 7-day grace period; the profile becomes `Suspended` |
| `customer.subscription.updated` | mirror billing cycle, current period and `cancel_at_period_end` (schedule or withdraw a cancellation) |
| `customer.subscription.deleted` | downgrade to BASIC from any Premium status; repeated deliveries are harmless |
| anything else | ignored (200) |

The subscription id is read from `data.object.subscription` or, in newer API versions, from
`data.object.parent.subscription_details.subscription`. An event that does not apply to the current state or to any known
subscription is answered `200 { "ignored": true, "reason": … }`, so Stripe does not retry it.

Events are processed once (inbox keyed by event id). Price ids: `Stripe:Prices:PremiumMonthly` and `PremiumAnnual`.

Amounts are stored in Stripe minor units. The activation interval defaults to MONTHLY when the invoice has no line price.
