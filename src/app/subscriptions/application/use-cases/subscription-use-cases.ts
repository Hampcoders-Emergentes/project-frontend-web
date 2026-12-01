import { inject, Injectable } from '@angular/core';
import { catchError, EMPTY, exhaustMap, map, type Observable, takeWhile, tap, timer } from 'rxjs';
import { ExternalNavigationPort } from '@subscriptions/application/ports/external-navigation.port';
import { SubscriptionsPort } from '@subscriptions/application/ports/subscriptions.port';
import type { BillingCycle, Subscription } from '@subscriptions/domain/model/subscription';

/** The route of the subscription screen, where the hosted pages send the manager back. */
export const SUBSCRIPTION_PATH = '/settings/subscription';

export const ACTIVATION_POLL_MS = 2_000;
export const ACTIVATION_ATTEMPTS = 30;

/** Opens the hosted checkout of the Premium plan. */
@Injectable({ providedIn: 'root' })
export class StartCheckoutUseCase {
  private readonly port = inject(SubscriptionsPort);
  private readonly navigation = inject(ExternalNavigationPort);

  execute(cycle: BillingCycle): Observable<void> {
    return this.port
      .createCheckout(
        cycle,
        this.navigation.appUrl(`${SUBSCRIPTION_PATH}?checkout=success`),
        this.navigation.appUrl(`${SUBSCRIPTION_PATH}?checkout=cancelled`),
      )
      .pipe(tap((url) => this.navigation.open(url)), map(() => undefined));
  }
}

/** Opens the hosted billing portal. */
@Injectable({ providedIn: 'root' })
export class OpenBillingPortalUseCase {
  private readonly port = inject(SubscriptionsPort);
  private readonly navigation = inject(ExternalNavigationPort);

  execute(): Observable<void> {
    return this.port
      .createPortalSession(this.navigation.appUrl(SUBSCRIPTION_PATH))
      .pipe(tap((url) => this.navigation.open(url)), map(() => undefined));
  }
}

/**
 * A redirect back from checkout is no proof of payment: the plan changes only when the payment provider
 * notifies the API. Reads the subscription every two seconds until it is Premium, for at most a minute.
 * Failed reads are skipped.
 */
@Injectable({ providedIn: 'root' })
export class AwaitPremiumActivationUseCase {
  private readonly port = inject(SubscriptionsPort);

  execute(): Observable<Subscription> {
    return timer(0, ACTIVATION_POLL_MS).pipe(
      takeWhile((attempt) => attempt < ACTIVATION_ATTEMPTS),
      exhaustMap(() => this.port.getMine().pipe(catchError(() => EMPTY))),
      takeWhile((subscription) => subscription.plan !== 'PREMIUM', true),
    );
  }
}
