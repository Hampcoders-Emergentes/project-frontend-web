import { inject, Injectable } from '@angular/core';
import { map, type Observable } from 'rxjs';
import type { Page } from '@shared/application/page';
import { ApiClient } from '@shared/infrastructure/api/api-client';
import { type PagedResponse, toPage } from '@shared/infrastructure/api/paging';
import { SubscriptionsPort } from '@subscriptions/application/ports/subscriptions.port';
import type { BillingCycle, Payment, Plan, Subscription } from '@subscriptions/domain/model/subscription';
import {
  type PaymentResponse,
  type PlanResponse,
  type SubscriptionResponse,
  toPayment,
  toPlans,
  toSubscription,
} from '@subscriptions/infrastructure/subscription-assembler';

export const PAYMENTS_PAGE_SIZE = 10;

@Injectable({ providedIn: 'root' })
export class SubscriptionsApi implements SubscriptionsPort {
  private readonly api = inject(ApiClient);

  getPlans(): Observable<readonly Plan[]> {
    return this.api.get<{ plans: PlanResponse[] }>('/subscriptions/plans').pipe(map((r) => toPlans(r.plans)));
  }

  getMine(): Observable<Subscription> {
    return this.api.get<SubscriptionResponse>('/subscriptions/me').pipe(map(toSubscription));
  }

  getPayments(page: number): Observable<Page<Payment>> {
    return this.api
      .get<PagedResponse<PaymentResponse>>('/subscriptions/me/payment-history', { page, pageSize: PAYMENTS_PAGE_SIZE })
      .pipe(map((r) => toPage(r, toPayment)));
  }

  createCheckout(cycle: BillingCycle, successUrl: string, cancelUrl: string): Observable<string> {
    return this.api
      .post<{ checkoutUrl: string }>('/subscriptions/checkout', {
        planType: 'PREMIUM', billingCycle: cycle, successUrl, cancelUrl,
      })
      .pipe(map((r) => r.checkoutUrl));
  }

  createPortalSession(returnUrl: string): Observable<string> {
    return this.api
      .post<{ portalUrl: string }>('/subscriptions/me/portal', { returnUrl })
      .pipe(map((r) => r.portalUrl));
  }

  cancel(reason: string, feedback: string | null): Observable<Subscription> {
    return this.api
      .post<SubscriptionResponse>('/subscriptions/me/cancel', feedback === null ? { reason } : { reason, feedback })
      .pipe(map(toSubscription));
  }
}
