import type { Observable } from 'rxjs';
import type { ChartAlert } from '@monitoring/domain/model/monitoring';
import type { DateRange } from '@shared/domain/date-range';

/**
 * Consumer-owned port: the alerts of one equipment, to overlay them on the history chart. Implemented by
 * a facade of the alerts context, which keeps the alert vocabulary and its realtime event to itself.
 */
export abstract class EquipmentAlertsPort {
  /** Alerts of the equipment created in the range (at most 31 days, most recent first page walk). */
  abstract forEquipment(storeId: string, equipmentId: string, range: DateRange): Observable<readonly ChartAlert[]>;

  /** New and updated alerts of the joined store, best effort and not replayed. */
  abstract readonly live$: Observable<ChartAlert>;

  /** Emits after a reconnection: alerts sent while disconnected are lost, so consumers re-fetch. */
  abstract readonly reconnected$: Observable<void>;
}
