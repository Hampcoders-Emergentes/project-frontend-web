import { inject, Injectable } from '@angular/core';
import { map, type Observable } from 'rxjs';
import { ManagerProfilePort } from '@iam/application/ports/manager-profile.port';
import { DeliveryOrderPort } from '@notifications/application/ports/delivery-order.port';
import type { ExternalChannel } from '@notifications/domain/model/notification-route';

const EXTERNAL: readonly ExternalChannel[] = ['EMAIL', 'SMS', 'WEBHOOK'];

/**
 * Exposes only the manager's ranked external channels to notifications. Channels the owner did not rank
 * sort after the ranked ones, in the default order (EMAIL, SMS, WEBHOOK).
 */
@Injectable({ providedIn: 'root' })
export class DeliveryOrderFacade implements DeliveryOrderPort {
  private readonly profile = inject(ManagerProfilePort);

  getOrder(): Observable<readonly ExternalChannel[]> {
    return this.profile.getChannels().pipe(
      map((preference) => {
        const ranked = [preference.primaryChannel, ...preference.fallbackChannels].filter((channel): channel is ExternalChannel =>
          EXTERNAL.some((known) => known === channel),
        );
        const unique = [...new Set(ranked)];
        return [...unique, ...EXTERNAL.filter((channel) => !unique.includes(channel))];
      }),
    );
  }
}
