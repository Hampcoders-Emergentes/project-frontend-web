import { DOCUMENT, type EnvironmentProviders, inject, Injectable, makeEnvironmentProviders } from '@angular/core';
import { ExternalNavigationPort } from '@subscriptions/application/ports/external-navigation.port';
import { SubscriptionsPort } from '@subscriptions/application/ports/subscriptions.port';
import { SubscriptionsApi } from '@subscriptions/infrastructure/subscriptions-api';

@Injectable({ providedIn: 'root' })
export class BrowserExternalNavigation implements ExternalNavigationPort {
  private readonly document = inject(DOCUMENT);

  appUrl(path: string): string {
    return new URL(path, this.document.location.origin).toString();
  }

  open(url: string): void {
    const target = new URL(url);
    // Hosted payment pages are https; anything else must stay on this origin (disabled provider).
    if (target.protocol !== 'https:' && target.origin !== this.document.location.origin) {
      throw new Error('Refused to open an unsafe payment URL.');
    }
    this.document.location.assign(target.toString());
  }
}

/** Binds the subscription ports to their adapters. */
export function provideSubscriptions(): EnvironmentProviders {
  return makeEnvironmentProviders([
    { provide: SubscriptionsPort, useExisting: SubscriptionsApi },
    { provide: ExternalNavigationPort, useExisting: BrowserExternalNavigation },
  ]);
}
