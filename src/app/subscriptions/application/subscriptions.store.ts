import { DestroyRef, inject, Injectable, signal } from '@angular/core';
import type { Subscription as RxSubscription } from 'rxjs';
import { AsyncResource, MutationState } from '@shared/application/async-resource';
import type { Page } from '@shared/application/page';
import { SubscriptionsPort } from '@subscriptions/application/ports/subscriptions.port';
import {
  AwaitPremiumActivationUseCase,
  OpenBillingPortalUseCase,
  StartCheckoutUseCase,
} from '@subscriptions/application/use-cases/subscription-use-cases';
import type { BillingCycle, Payment, Plan, Subscription } from '@subscriptions/domain/model/subscription';

/** Progress of the activation after returning from checkout; `pending` means it was not confirmed. */
export type ActivationState = 'idle' | 'confirming' | 'confirmed' | 'pending';

/**
 * State of the subscription screen. It is provided by its route, so nothing of one session survives into
 * another.
 */
@Injectable()
export class SubscriptionsStore {
  private readonly port = inject(SubscriptionsPort);
  private readonly startCheckoutUseCase = inject(StartCheckoutUseCase);
  private readonly openPortalUseCase = inject(OpenBillingPortalUseCase);
  private readonly awaitActivationUseCase = inject(AwaitPremiumActivationUseCase);

  readonly subscription = new AsyncResource<Subscription>();
  readonly plans = new AsyncResource<readonly Plan[]>();
  readonly payments = new AsyncResource<Page<Payment>>();
  /** Checkout and portal both leave the app, so they share one in-flight state. */
  readonly redirect = new MutationState();
  readonly cancellation = new MutationState();
  private readonly activationSignal = signal<ActivationState>('idle');
  readonly activation = this.activationSignal.asReadonly();
  private activationPoll: RxSubscription | null = null;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.activationPoll?.unsubscribe());
  }

  load(): void {
    this.loadSubscription();
    this.loadPlans();
    this.loadPayments(1);
  }

  loadSubscription(): void {
    this.subscription.load('me', this.port.getMine());
  }

  loadPlans(): void {
    this.plans.load('plans', this.port.getPlans());
  }

  loadPayments(page: number): void {
    this.payments.load(`payments|${page}`, this.port.getPayments(page));
  }

  startCheckout(cycle: BillingCycle): void {
    this.redirect.run(this.startCheckoutUseCase.execute(cycle), undefined, (error) => {
      if (error.status === 409) this.loadSubscription();
    });
  }

  openBillingPortal(): void {
    this.redirect.run(this.openPortalUseCase.execute());
  }

  cancel(reason: string, feedback: string | null): void {
    this.cancellation.run(
      this.port.cancel(reason, feedback),
      (subscription) => this.subscription.accept('me', subscription),
      (error) => {
        if (error.status === 409) this.loadSubscription();
      },
    );
  }

  confirmActivation(): void {
    this.activationPoll?.unsubscribe();
    this.activationSignal.set('confirming');
    this.activationPoll = this.awaitActivationUseCase.execute().subscribe({
      next: (subscription) => {
        this.subscription.accept('me', subscription);
        if (subscription.plan === 'PREMIUM') {
          this.activationSignal.set('confirmed');
          this.loadPayments(1);
        }
      },
      complete: () => {
        if (this.activationSignal() === 'confirming') this.activationSignal.set('pending');
      },
    });
  }
}
