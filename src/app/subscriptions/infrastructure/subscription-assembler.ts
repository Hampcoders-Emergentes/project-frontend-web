import {
  BILLING_CYCLES,
  PAYMENT_STATUSES,
  PLAN_CODES,
  SUBSCRIPTION_STATUSES,
  type Payment,
  type Plan,
  type Subscription,
} from '@subscriptions/domain/model/subscription';

/** `MySubscription` resource. */
export interface SubscriptionResponse {
  planType: string;
  status: string;
  billingCycle: string | null;
  periodEnd: string | null;
  cancelAtPeriodEnd: boolean;
  gracePeriodEndsAt: string | null;
}

/** Only the members of a catalogue plan that the web shows. Its English texts are not mapped. */
export interface PlanResponse {
  code: string;
  maxStores: number | null;
  maxEquipmentPerStore: number | null;
  maxSensorsPerStore: number | null;
  price: { currency: string; monthlyPerStore: number; annualPerStore: number | null } | null;
}

export interface PaymentResponse {
  paymentRecordId: string;
  amountDecimal: number;
  currency: string;
  status: string;
  processedAt: string;
}

const known = <T extends string>(values: readonly T[], value: string | null): T | null =>
  values.find((candidate) => candidate === value?.toUpperCase()) ?? null;

const date = (value: string | null): Date | null => (value === null ? null : new Date(value));

export function toSubscription(r: SubscriptionResponse): Subscription {
  return {
    plan: known(PLAN_CODES, r.planType),
    status: known(SUBSCRIPTION_STATUSES, r.status),
    billingCycle: known(BILLING_CYCLES, r.billingCycle),
    periodEnd: date(r.periodEnd),
    cancelAtPeriodEnd: r.cancelAtPeriodEnd,
    gracePeriodEndsAt: date(r.gracePeriodEndsAt),
  };
}

/** Plans with an unknown code are left out. */
export function toPlans(resources: readonly PlanResponse[]): Plan[] {
  return resources.flatMap((r) => {
    const code = known(PLAN_CODES, r.code);
    return code === null
      ? []
      : [{
          code,
          maxStores: r.maxStores,
          maxEquipmentPerStore: r.maxEquipmentPerStore,
          maxSensorsPerStore: r.maxSensorsPerStore,
          price: r.price,
        }];
  });
}

export function toPayment(r: PaymentResponse): Payment {
  return {
    id: r.paymentRecordId,
    amount: r.amountDecimal,
    currency: r.currency,
    status: known(PAYMENT_STATUSES, r.status),
    processedAt: new Date(r.processedAt),
  };
}
