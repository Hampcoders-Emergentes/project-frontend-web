# Store management: notification routes and channel readiness

Client: **Web**.

### `GET /api/v1/notification-channels`
Bearer (non-worker). `200`, `Cache-Control: private, max-age=60`. It shows which channels really reach people in **this**
deployment. **Always show a warning for `LOG_ONLY`.**

`EMAIL` and `SMS` are `DELIVERED` whenever a direct provider (SMTP / SMS gateway) **or n8n** is active: with no direct provider,
the backend relays them through n8n (event `notification.dispatch.requested`, see
[n8n webhooks](../../integrations/n8n-webhooks.md#notificationdispatchrequested-email-and-sms-through-n8n)). They are `LOG_ONLY`
only when neither is configured.

| Field | Meaning |
|---|---|
| `channel` | `EMAIL`, `SMS`, `DASHBOARD_PUSH`, `WEBHOOK` |
| `deliveryMode` | `DELIVERED` or `LOG_ONLY` |
| `configured` | `true` when `deliveryMode` is `DELIVERED` |
| `provider` | `SMTP`, `SMS_GATEWAY`, `N8N`, `SIGNALR`, `HTTPS_WEBHOOK` or `NONE` (label only, never a host) |
| `legacy` | `true` for developer/legacy channels (`WEBHOOK`): do not offer it in the regular manager UI |

Typical production response (n8n active, no SMTP/SMS gateway; **call it on the deployment you target**):

```json
{
  "items": [
    { "channel": "EMAIL", "deliveryMode": "DELIVERED", "configured": true, "provider": "N8N", "legacy": false },
    { "channel": "SMS", "deliveryMode": "DELIVERED", "configured": true, "provider": "N8N", "legacy": false },
    { "channel": "DASHBOARD_PUSH", "deliveryMode": "DELIVERED", "configured": true, "provider": "SIGNALR", "legacy": false },
    { "channel": "WEBHOOK", "deliveryMode": "DELIVERED", "configured": true, "provider": "HTTPS_WEBHOOK", "legacy": true }
  ]
}
```

`DASHBOARD_PUSH` is always on (SignalR `ReceiveAlert`). `WEBHOOK` is a developer/legacy channel (a public https URL receiving
the alert as JSON): keep it under an "advanced / developers" section.

### `POST /api/v1/stores/{storeId}/notification-routes/test`
Bearer, role `Manager`, `Admin` or `SuperAdmin`; the store must belong to the caller (`404` otherwise, `403` for workers).
Lets a manager verify **end-to-end delivery before a real incident**: a clearly labelled test message (`test: true` in the n8n
payload, subject "[Electrolink] Test notification - {store}") is sent through the same adapters real alerts use.

```json
{ "channel": "EMAIL", "recipientEmail": "ops@example.com" }
```

| Field | Rule |
|---|---|
| `channel` | required, `EMAIL` or `SMS` (case-insensitive) |
| `recipientEmail` | `EMAIL` only, optional. Defaults to the caller's account email |
| `recipientPhone` | `SMS` only, optional, E.164 `^\+[1-9]\d{7,14}$`. Defaults to the phone of the caller's profile; `400` when neither exists |

`202`:

```json
{
  "dispatchId": "test-5b0c1d0e0a7e4c0f8d5d1c3a9f2b7e11",
  "storeId": "store-ec1e31c3e4704ba6bee65434936a4236",
  "channel": "EMAIL",
  "provider": "N8N",
  "status": "QUEUED",
  "recipient": "o***@example.com"
}
```

`status` is `QUEUED` when handed to n8n (n8n delivers it; the HTTP answer does not prove the inbox received it, so ask the
manager to check) or `SENT` when delivered directly (SMTP / SMS gateway). Errors: `400` invalid channel/recipient, `403` not a
manager/admin, `404` store not found or not yours, `409 NOTIFICATION_CHANNEL_UNAVAILABLE` (channel is `LOG_ONLY` on this
deployment), `502 NOTIFICATION_PROVIDER_FAILED` (direct provider rejected the message).

### `GET /api/v1/stores/{storeId}/notification-preferences`
`200`. Without stored routes the default applies:

```json
{
  "storeId": "store-ec1e31c3e4704ba6bee65434936a4236",
  "isDefault": true,
  "updatedAtUtc": null,
  "routes": [
    {
      "channel": "DASHBOARD_PUSH",
      "destination": null,
      "recipientRole": "STORE_MANAGER",
      "recipientName": null,
      "urgencyLevels": [
        "CRITICAL",
        "NON_CRITICAL"
      ],
      "enabled": true
    }
  ]
}
```

### `PUT /api/v1/stores/{storeId}/notification-preferences`
**Replaces the whole set.** `{"routes": []}` restores the default.

| Field | Rule |
|---|---|
| `routes` | required, ≤ 20, unique (`channel`, `destination`) |
| `channel` | `EMAIL`, `SMS`, `DASHBOARD_PUSH`, `WEBHOOK` |
| `destination` | EMAIL: address ≤ 254. SMS: E.164 `^\+[1-9]\d{7,14}$`. WEBHOOK: public `https` URL ≤ 254 (loopback, private, `.local`, `.internal` rejected). DASHBOARD_PUSH: **must be empty** |
| `recipientRole` | `STORE_MANAGER` or `OPERATIONAL_STAFF` |
| `recipientName` | optional, 1–120 |
| `urgencyLevels` | 1–2 of `CRITICAL`, `NON_CRITICAL` |
| `enabled` | default `true` |

```json
{
  "routes": [
    {
      "channel": "DASHBOARD_PUSH",
      "recipientRole": "STORE_MANAGER",
      "urgencyLevels": [
        "CRITICAL",
        "NON_CRITICAL"
      ]
    },
    {
      "channel": "EMAIL",
      "destination": "manager.demo@example.com",
      "recipientRole": "STORE_MANAGER",
      "recipientName": "Ana",
      "urgencyLevels": [
        "CRITICAL"
      ],
      "enabled": true
    }
  ]
}
```

```json
{
  "storeId": "store-ec1e31c3e4704ba6bee65434936a4236",
  "isDefault": false,
  "updatedAtUtc": "2026-11-27T20:54:31.0939293Z",
  "routes": [
    {
      "channel": "DASHBOARD_PUSH",
      "destination": null,
      "recipientRole": "STORE_MANAGER",
      "recipientName": null,
      "urgencyLevels": [
        "CRITICAL",
        "NON_CRITICAL"
      ],
      "enabled": true
    },
    {
      "channel": "EMAIL",
      "destination": "manager.demo@example.com",
      "recipientRole": "STORE_MANAGER",
      "recipientName": "Ana",
      "urgencyLevels": [
        "CRITICAL"
      ],
      "enabled": true
    }
  ]
}
```

```json
{
  "type": "https://tools.ietf.org/html/rfc9110#section-15.5.1",
  "title": "Bad Request",
  "status": 400,
  "detail": "WEBHOOK routes require a public https URL of at most 254 characters.",
  "instance": "/api/v1/stores/store-ec1e31c3e4704ba6bee65434936a4236/notification-preferences",
  "traceId": "00-22dd8c052ea51375189f439f731488c6-4ebb9ffdb488dcce-02",
  "errorCode": "VALIDATION_FAILED"
}
```

> `ReceiveAlert` is pushed **whatever the routes say**: a set without a `DASHBOARD_PUSH` route no longer silences the in-app feed.
> `DASHBOARD_PUSH` routes are still accepted for compatibility.
>
> A route to a channel with no provider configured (`LOG_ONLY` in `GET /api/v1/notification-channels`: no SMTP / SMS gateway **and**
> no n8n) produces a dispatch that ends as `SKIPPED_UNCONFIGURED` (never `SENT`) and immediately activates the next fallback tier.
> Warn the manager about such channels. A dispatch relayed through n8n ends `SENT` once the event is in the n8n outbox; the
> outbox delivery itself (retries, `FAILED`) shows as an `N8N` row in the alert deliveries.

**How external delivery is ordered (US17/US36).** The store owner's channel preference
([profiles](../profiles/profiles.md#alert-channel-preference-us36), default EMAIL → SMS → WEBHOOK) builds tiers. Only the first
tier present is sent; the next one waits and starts after a failure (critical: after the first failed attempt; otherwise after
5 attempts). So **with the default order, SMS is sent only if EMAIL fails.**
