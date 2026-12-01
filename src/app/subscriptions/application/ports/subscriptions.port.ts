import type { Observable } from 'rxjs';
import type { Page } from '@shared/application/page';
import type { BillingCycle, Payment, Plan, Subscription } from '@subscriptions/domain/model/subscription';

export abstract class SubscriptionsPort {
  abstract getPlans(): Observable<readonly Plan[]>;
  abstract getMine(): Observable<Subscription>;
  abstract getPayments(page: number): Observable<Page<Payment>>;
  /** @returns The URL of the hosted checkout page. */
  abstract createCheckout(cycle: BillingCycle, successUrl: string, cancelUrl: string): Observable<string>;
  /** @returns The URL of the hosted billing portal. */
  abstract createPortalSession(returnUrl: string): Observable<string>;
  abstract cancel(reason: string, feedback: string | null): Observable<Subscription>;
}
