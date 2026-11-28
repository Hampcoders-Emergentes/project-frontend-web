# Notifications (`Notifications/`)

**Aggregates:** `StoreNotificationPreference`, `AlertDispatch`, `WebhookDelivery` (outbox).

`AlertDispatch`: `STANDBY`, `PENDING`, then `SENT`, `FAILED` (5 attempts) or `SKIPPED_UNCONFIGURED` (no provider for the channel;
activates the next fallback tier). `WebhookDelivery`: `PENDING`, then `SENT` or `FAILED` (8 attempts).
Neither table is exposed by an API.

**Rules:** no stored routes means in-app only; external routes are tiered by the owner's channel order; critical escalation is always tier 0; old replayed readings queue nothing.
It hosts the SignalR hub and the email, SMS and webhook adapters.
**API:** [routes](../api/store-management/notifications.md), [SignalR](../integrations/signalr.md), [n8n](../integrations/n8n-webhooks.md). **Limitations:** KL-16 (single instance). KL-11 resolved: the in-app feed is always pushed.
