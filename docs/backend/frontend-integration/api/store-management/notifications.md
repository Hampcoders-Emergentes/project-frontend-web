# Store management: notification routes and channel readiness

Client: **Web**.

### `GET /api/v1/notification-channels`
Bearer (non-worker). `200`, `Cache-Control: private, max-age=60`. It shows which channels really reach people in **this**
deployment. **Always show a warning for `LOG_ONLY`.**

Live response from a local run with no SMTP or SMS provider (**production values may differ; call it there**):

```json
{
  "items": [
    {
      "channel": "EMAIL",
      "deliveryMode": "LOG_ONLY",
      "configured": false
    },
    {
      "channel": "SMS",
      "deliveryMode": "LOG_ONLY",
      "configured": false
    },
    {
      "channel": "DASHBOARD_PUSH",
      "deliveryMode": "DELIVERED",
      "configured": true
    },
    {
      "channel": "WEBHOOK",
      "deliveryMode": "DELIVERED",
      "configured": true
    }
  ]
}
```

`WEBHOOK` and `DASHBOARD_PUSH` always report `DELIVERED` because their adapters are always registered.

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
> A route to a channel with no provider configured (`LOG_ONLY` in `GET /api/v1/notification-channels`) produces a dispatch that ends
> as `SKIPPED_UNCONFIGURED` (never `SENT`) and immediately activates the next fallback tier. Warn the manager about such channels.

**How external delivery is ordered (US17/US36).** The store owner's channel preference
([profiles](../profiles/profiles.md#alert-channel-preference-us36), default EMAIL → SMS → WEBHOOK) builds tiers. Only the first
tier present is sent; the next one waits and starts after a failure (critical: after the first failed attempt; otherwise after
5 attempts). So **with the default order, SMS is sent only if EMAIL fails.**
