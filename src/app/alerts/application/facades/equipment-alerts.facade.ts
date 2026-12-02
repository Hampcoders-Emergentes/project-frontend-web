import { inject, Injectable } from '@angular/core';
import { EMPTY, expand, map, type Observable, reduce } from 'rxjs';
import type { DateRange } from '@shared/domain/date-range';
import type { ChartAlert } from '@monitoring/domain/model/monitoring';
import { EquipmentAlertsPort } from '@monitoring/application/ports/equipment-alerts.port';
import type { Alert } from '@alerts/domain/model/alert';
import { AlertsPort, AlertStreamPort } from '@alerts/application/ports/alerts.port';

/** The overlay never walks more than this many pages (20 alerts each) of one equipment. */
const MAX_PAGES = 5;

const toChartAlert = (alert: Alert): ChartAlert => ({
  id: alert.id,
  equipmentId: alert.equipmentId,
  severity: alert.severity,
  anomalyType: alert.anomalyType,
  status: alert.status,
  capturedAt: alert.capturedAt,
});

/**
 * Serves the monitoring context's narrow `EquipmentAlertsPort` from the alerts context. It exposes only
 * what the chart needs (id, severity, type, status, time), never the alert entity or the alerts store.
 */
@Injectable({ providedIn: 'root' })
export class EquipmentAlertsFacade implements EquipmentAlertsPort {
  private readonly alerts = inject(AlertsPort);
  private readonly stream = inject(AlertStreamPort);

  readonly live$: Observable<ChartAlert> = this.stream.received$.pipe(map(toChartAlert));
  readonly reconnected$: Observable<void> = this.stream.reconnected$;

  forEquipment(storeId: string, equipmentId: string, range: DateRange): Observable<readonly ChartAlert[]> {
    const filter = { status: null, severity: null, equipmentId, from: range.from, to: range.to };
    return this.alerts.getHistory(storeId, filter, 1).pipe(
      expand((page) => (page.hasMore && page.page < MAX_PAGES ? this.alerts.getHistory(storeId, filter, page.page + 1) : EMPTY)),
      reduce((all, page) => all.concat(page.items.map(toChartAlert)), [] as ChartAlert[]),
    );
  }
}
