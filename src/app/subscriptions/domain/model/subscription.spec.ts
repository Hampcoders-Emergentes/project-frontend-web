import { describe, expect, it } from 'vitest';
import { canCancel, canManageBilling, canUpgrade, type Subscription } from '@subscriptions/domain/model/subscription';

const basic: Subscription = {
  plan: 'BASIC', status: 'ACTIVE', billingCycle: null, periodEnd: null, cancelAtPeriodEnd: false, gracePeriodEndsAt: null,
};
const premium: Subscription = { ...basic, plan: 'PREMIUM', billingCycle: 'MONTHLY' };

describe('subscription rules', () => {
  it('offers checkout only from an active Basic plan', () => {
    expect(canUpgrade(basic)).toBe(true);
    expect(canUpgrade(premium)).toBe(false);
    expect(canUpgrade({ ...basic, status: 'GRACE_PERIOD' })).toBe(false);
    expect(canUpgrade({ ...basic, status: null })).toBe(false);
  });

  it('cancels only an active Premium plan without a scheduled cancellation', () => {
    expect(canCancel(premium)).toBe(true);
    expect(canCancel(basic)).toBe(false);
    expect(canCancel({ ...premium, cancelAtPeriodEnd: true })).toBe(false);
    expect(canCancel({ ...premium, status: 'GRACE_PERIOD' })).toBe(false);
  });

  it('offers the billing portal to paying or formerly paying accounts', () => {
    expect(canManageBilling(premium, 0)).toBe(true);
    expect(canManageBilling(basic, 0)).toBe(false);
    expect(canManageBilling(basic, 2)).toBe(true);
  });
});
