export type PlanCode = 'BASIC' | 'PREMIUM' | 'ENTERPRISE';
export type SubscriptionStatus = 'ACTIVE' | 'GRACE_PERIOD' | 'CANCELLED_PENDING' | 'DEGRADED';
export type BillingCycle = 'MONTHLY' | 'ANNUAL';
export type PaymentStatus = 'SUCCEEDED' | 'FAILED' | 'REFUNDED';

export const PLAN_CODES: readonly PlanCode[] = ['BASIC', 'PREMIUM', 'ENTERPRISE'];
export const SUBSCRIPTION_STATUSES: readonly SubscriptionStatus[] = ['ACTIVE', 'GRACE_PERIOD', 'CANCELLED_PENDING', 'DEGRADED'];
export const BILLING_CYCLES: readonly BillingCycle[] = ['MONTHLY', 'ANNUAL'];
export const PAYMENT_STATUSES: readonly PaymentStatus[] = ['SUCCEEDED', 'FAILED', 'REFUNDED'];

/** Maximum length accepted by the web for the cancellation reason and feedback. */
export const CANCELLATION_TEXT_MAX_LENGTH = 500;

/** The signed-in manager's subscription. `plan` and `status` are `null` when the value is not recognised. */
export interface Subscription {
  readonly plan: PlanCode | null;
  readonly status: SubscriptionStatus | null;
  readonly billingCycle: BillingCycle | null;
  readonly periodEnd: Date | null;
  readonly cancelAtPeriodEnd: boolean;
  readonly gracePeriodEndsAt: Date | null;
}

/** A plan of the catalogue. A `null` limit means unlimited; a `null` price is not sold online. */
export interface Plan {
  readonly code: PlanCode;
  readonly maxStores: number | null;
  readonly maxEquipmentPerStore: number | null;
  readonly maxSensorsPerStore: number | null;
  readonly price: {
    readonly currency: string;
    readonly monthlyPerStore: number;
    readonly annualPerStore: number | null;
  } | null;
}

export interface Payment {
  readonly id: string;
  /** Amount in major units. */
  readonly amount: number;
  readonly currency: string;
  readonly status: PaymentStatus | null;
  readonly processedAt: Date;
}

/** Checkout is only offered from an active Basic plan; the API rejects every other state. */
export function canUpgrade(subscription: Subscription): boolean {
  return subscription.plan === 'BASIC' && subscription.status === 'ACTIVE';
}

/** Only an active Premium plan with no scheduled cancellation can be cancelled. */
export function canCancel(subscription: Subscription): boolean {
  return subscription.plan === 'PREMIUM' && subscription.status === 'ACTIVE' && !subscription.cancelAtPeriodEnd;
}

/** The billing portal manages a paid plan, or reviews the invoices of a past one. */
export function canManageBilling(subscription: Subscription, paymentCount: number): boolean {
  return subscription.plan === 'PREMIUM' || paymentCount > 0;
}
