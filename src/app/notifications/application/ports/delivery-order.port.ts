import type { Observable } from 'rxjs';
import type { ExternalChannel } from '@notifications/domain/model/notification-route';

/**
 * The store owner's ranked external channels, primary first (US36). Owned by IAM, which implements it
 * with a facade; notifications never injects an IAM store.
 */
export abstract class DeliveryOrderPort {
  abstract getOrder(): Observable<readonly ExternalChannel[]>;
}
