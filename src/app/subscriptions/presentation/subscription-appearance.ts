import type { ErrorCodeMessages } from '@shared/application/app-error';
import type { StatusAppearance } from '@shared/presentation/components/status-tag/status-tag';
import type { PaymentStatus, SubscriptionStatus } from '@subscriptions/domain/model/subscription';

export const SUBSCRIPTION_APPEARANCE: Readonly<Record<SubscriptionStatus, StatusAppearance>> = {
  ACTIVE: { tone: 'success', icon: 'circle-check' },
  GRACE_PERIOD: { tone: 'warning', icon: 'alert-triangle' },
  CANCELLED_PENDING: { tone: 'warning', icon: 'clock' },
  DEGRADED: { tone: 'critical', icon: 'alert-circle' },
};

export const PAYMENT_APPEARANCE: Readonly<Record<PaymentStatus, StatusAppearance>> = {
  SUCCEEDED: { tone: 'success', icon: 'circle-check' },
  FAILED: { tone: 'critical', icon: 'alert-circle' },
  REFUNDED: { tone: 'info', icon: 'info-circle' },
};

export const SUBSCRIPTION_ERROR_CODE_MESSAGES: ErrorCodeMessages = {
  SUBSCRIPTION_STATE_CONFLICT: 'subscriptions.errors.stateConflict',
  SUBSCRIPTION_NOT_FOUND: 'subscriptions.errors.notFound',
  UPSTREAM_FAILURE: 'subscriptions.errors.providerUnavailable',
  SERVICE_UNAVAILABLE: 'subscriptions.errors.providerUnavailable',
};
