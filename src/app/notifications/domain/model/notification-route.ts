/** Delivery channel of a notification route. */
export type NotificationChannel = 'EMAIL' | 'SMS' | 'DASHBOARD_PUSH' | 'WEBHOOK';
/** Who receives the route. */
export type RecipientRole = 'STORE_MANAGER' | 'OPERATIONAL_STAFF';
/** Alert urgency a route covers. */
export type UrgencyLevel = 'CRITICAL' | 'NON_CRITICAL';

export const NOTIFICATION_CHANNELS: readonly NotificationChannel[] = ['EMAIL', 'SMS', 'DASHBOARD_PUSH', 'WEBHOOK'];
/**
 * Channels a manager can pick for a new route. `DASHBOARD_PUSH` is always on (the in-app feed is pushed
 * whatever the routes say) and `WEBHOOK` is a developer integration, so neither is offered here.
 */
export const MANAGER_CHANNELS: readonly NotificationChannel[] = ['EMAIL', 'SMS'];
export const RECIPIENT_ROLES: readonly RecipientRole[] = ['STORE_MANAGER', 'OPERATIONAL_STAFF'];
export const URGENCY_LEVELS: readonly UrgencyLevel[] = ['CRITICAL', 'NON_CRITICAL'];

/** The provider that really delivers a channel on this deployment (a label, never a host). */
export type ChannelProvider = 'SMTP' | 'SMS_GATEWAY' | 'N8N' | 'SIGNALR' | 'HTTPS_WEBHOOK' | 'NONE';

/** Readiness of a channel on this deployment (`GET /notification-channels`). */
export interface ChannelReadiness {
  readonly channel: NotificationChannel;
  readonly deliveryMode: 'DELIVERED' | 'LOG_ONLY';
  readonly configured: boolean;
  readonly provider: ChannelProvider;
  /** Developer/legacy channels (the webhook) are not offered in the regular manager UI. */
  readonly legacy: boolean;
}

/** Channels that can be tested end to end. */
export type TestableChannel = 'EMAIL' | 'SMS';

/** What a test of a route asks for: the route's own address or phone, or the manager's when omitted. */
export interface TestNotificationRequest {
  readonly channel: TestableChannel;
  readonly recipient: string | null;
}

/** Outcome of a test: `QUEUED` is handed to n8n (delivery is not proven), `SENT` went out directly. */
export interface TestNotificationResult {
  readonly channel: TestableChannel;
  readonly provider: 'SMTP' | 'SMS_GATEWAY' | 'N8N';
  readonly status: 'QUEUED' | 'SENT';
  /** Masked recipient, safe to display. */
  readonly recipient: string;
}

/** An external channel ranked by the owner's delivery order (fallback chain). */
export type ExternalChannel = 'EMAIL' | 'SMS' | 'WEBHOOK';

/** One step of the effective fallback chain. */
export interface FallbackTier {
  readonly tier: number;
  readonly channel: ExternalChannel;
}

/**
 * Builds the fallback chain: the owner's channel order restricted to the channels that have an enabled
 * route, as tiers 0, 1, ... Only the first tier is sent; the next one starts when the previous fails.
 * @param order - Owner's ranked external channels, primary first.
 * @param routes - The store's routes.
 */
export function fallbackChain(order: readonly ExternalChannel[], routes: readonly NotificationRoute[]): readonly FallbackTier[] {
  const active = new Set(routes.filter((route) => route.enabled).map((route) => route.channel));
  return order.filter((channel) => active.has(channel)).map((channel, tier) => ({ tier, channel }));
}

/** Documented limits of the notification preferences. */
export const NOTIFICATION_LIMITS = { maxRoutes: 20, webhookMaxLength: 254 } as const;

/** One notification route. */
export interface NotificationRoute {
  readonly channel: NotificationChannel;
  readonly destination: string | null;
  readonly recipientRole: RecipientRole;
  readonly recipientName: string | null;
  readonly urgencyLevels: readonly UrgencyLevel[];
  readonly enabled: boolean;
}

/** Store notification preferences (US36). `isDefault` until the manager saves them once. */
export interface NotificationPreferences {
  readonly isDefault: boolean;
  readonly updatedAt: Date | null;
  readonly routes: readonly NotificationRoute[];
}

/**
 * Whether real delivery depends on deployment configuration: email needs SMTP and SMS a gateway,
 * otherwise the API only logs them. The UI must never promise delivery for these channels.
 */
export function deliveryDependsOnConfiguration(channel: NotificationChannel): boolean {
  return channel === 'EMAIL' || channel === 'SMS';
}

/** Whether the channel needs a destination. */
export function requiresDestination(channel: NotificationChannel): boolean {
  return channel !== 'DASHBOARD_PUSH';
}

const PRIVATE_HOST = /^(localhost|127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.|\[?::1\]?|0\.0\.0\.0)/i;

/**
 * Client-side check of a webhook destination: public `https`, no credentials, no loopback/private or
 * `.local`/`.internal` host, at most 254 characters (the server validates again).
 */
export function isPublicHttpsUrl(value: string): boolean {
  if (value.length > NOTIFICATION_LIMITS.webhookMaxLength) {
    return false;
  }
  const match = /^https:\/\/([^/?#]+)/i.exec(value.trim());
  const authority = match?.[1];
  if (!authority || authority.includes('@')) {
    return false;
  }
  const host = authority.replace(/:\d+$/, '').toLowerCase();
  return !PRIVATE_HOST.test(host) && !host.endsWith('.local') && !host.endsWith('.internal') && host.includes('.');
}

/** Problems of one route. */
export type RouteProblem = 'destinationRequired' | 'emailInvalid' | 'webhookInvalid' | 'urgencyRequired';

/**
 * Validates a route against the documented rules.
 * @param route - The route.
 */
export function routeProblem(route: NotificationRoute): RouteProblem | null {
  if (route.urgencyLevels.length === 0) {
    return 'urgencyRequired';
  }
  const destination = route.destination?.trim() ?? '';
  if (requiresDestination(route.channel) && destination === '') {
    return 'destinationRequired';
  }
  if (route.channel === 'EMAIL' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(destination)) {
    return 'emailInvalid';
  }
  if (route.channel === 'WEBHOOK' && !isPublicHttpsUrl(destination)) {
    return 'webhookInvalid';
  }
  return null;
}
