import type { Routes } from '@angular/router';
import { SubscriptionsStore } from '@subscriptions/application/subscriptions.store';

/** The signed-in manager's plan and billing, rendered inside the settings view. */
export const SubscriptionsRoutes: Routes = [
  {
    path: '',
    providers: [SubscriptionsStore],
    loadComponent: () =>
      import('./views/subscription-overview/subscription-overview').then((m) => m.SubscriptionOverviewView),
  },
];
