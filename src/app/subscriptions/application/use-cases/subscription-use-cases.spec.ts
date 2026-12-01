import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ExternalNavigationPort } from '@subscriptions/application/ports/external-navigation.port';
import { SubscriptionsPort } from '@subscriptions/application/ports/subscriptions.port';
import {
  ACTIVATION_ATTEMPTS,
  ACTIVATION_POLL_MS,
  AwaitPremiumActivationUseCase,
  StartCheckoutUseCase,
} from '@subscriptions/application/use-cases/subscription-use-cases';
import type { Subscription } from '@subscriptions/domain/model/subscription';

const basic: Subscription = {
  plan: 'BASIC', status: 'ACTIVE', billingCycle: null, periodEnd: null, cancelAtPeriodEnd: false, gracePeriodEndsAt: null,
};

describe('subscription use cases', () => {
  const port = { getMine: vi.fn(), createCheckout: vi.fn() };
  const navigation = { appUrl: (path: string) => `https://app.test${path}`, open: vi.fn() };

  beforeEach(() => {
    vi.useFakeTimers();
    vi.resetAllMocks();
    TestBed.configureTestingModule({
      providers: [
        { provide: SubscriptionsPort, useValue: port },
        { provide: ExternalNavigationPort, useValue: navigation },
      ],
    });
  });
  afterEach(() => vi.useRealTimers());

  it('sends the return URLs of this app and opens the checkout page', () => {
    port.createCheckout.mockReturnValue(of('https://checkout.test/session'));

    TestBed.inject(StartCheckoutUseCase).execute('ANNUAL').subscribe();

    expect(port.createCheckout).toHaveBeenCalledWith(
      'ANNUAL',
      'https://app.test/settings/subscription?checkout=success',
      'https://app.test/settings/subscription?checkout=cancelled',
    );
    expect(navigation.open).toHaveBeenCalledWith('https://checkout.test/session');
  });

  it('stops polling once the plan is Premium, skipping failed reads', () => {
    port.getMine
      .mockReturnValueOnce(of(basic))
      .mockReturnValueOnce(throwError(() => new Error('offline')))
      .mockReturnValue(of({ ...basic, plan: 'PREMIUM' }));
    const plans: (string | null)[] = [];
    let completed = false;

    TestBed.inject(AwaitPremiumActivationUseCase)
      .execute()
      .subscribe({ next: (s) => plans.push(s.plan), complete: () => (completed = true) });
    vi.advanceTimersByTime(ACTIVATION_POLL_MS * 10);

    expect(plans).toEqual(['BASIC', 'PREMIUM']);
    expect(completed).toBe(true);
    expect(port.getMine).toHaveBeenCalledTimes(3);
  });

  it('gives up after the last attempt', () => {
    port.getMine.mockReturnValue(of(basic));
    let completed = false;

    TestBed.inject(AwaitPremiumActivationUseCase).execute().subscribe({ complete: () => (completed = true) });
    vi.advanceTimersByTime(ACTIVATION_POLL_MS * (ACTIVATION_ATTEMPTS + 5));

    expect(completed).toBe(true);
    expect(port.getMine).toHaveBeenCalledTimes(ACTIVATION_ATTEMPTS);
  });
});
