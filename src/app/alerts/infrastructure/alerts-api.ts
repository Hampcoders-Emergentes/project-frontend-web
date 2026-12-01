import { inject, Injectable } from '@angular/core';
import { defer, EMPTY, expand, map, of, switchMap, throwError, toArray, type Observable } from 'rxjs';
import type { Page } from '@shared/application/page';
import { ApiClient } from '@shared/infrastructure/api/api-client';
import { apiPath } from '@shared/infrastructure/api/api-url';
import { serializeRange } from '@shared/infrastructure/api/date-serialization';
import { type PagedResponse, toPage } from '@shared/infrastructure/api/paging';
import { clientValidationError } from '@shared/infrastructure/http/problem-details';
import { type ActiveAlerts, type Alert, type AlertChanges, type AlertDeliveries, type AlertHistoryFilter, mergeAlertChanges, recountActiveAlerts } from '@alerts/domain/model/alert';
import type { AlertsPort } from '@alerts/application/ports/alerts.port';
import {
  type AlertChangesResponse,
  type AlertResponse,
  toAlert,
  toAlertChanges,
} from '@alerts/infrastructure/alert-assembler';

interface ActiveAlertsResponse {
  generatedAtUtc: string;
  openCritical: number;
  openNonCritical: number;
  hasCriticalLeakage: boolean;
  latestSequence?: number;
  hasMore: boolean;
  nextCursor: string | null;
  items: AlertResponse[];
}

/** AlertsApi implements AlertsPort against the alert-management endpoints. */
@Injectable({ providedIn: 'root' })
export class AlertsApi implements AlertsPort {
  private readonly api = inject(ApiClient);

  getActive(storeId: string): Observable<ActiveAlerts> {
    return this.loadActivePages(storeId).pipe(
      switchMap((snapshot) => this.catchActiveChanges(storeId, snapshot, true)),
    );
  }

  /** Walks every page of one snapshot. The continuation cursor belongs only to this request chain. */
  private loadActivePages(storeId: string): Observable<ActiveAlerts> {
    const path = apiPath('stores', storeId, 'alerts', 'active');
    return this.api.get<ActiveAlertsResponse>(path).pipe(
      expand((page) => {
        if (!page.hasMore) return EMPTY;
        if (!page.nextCursor) return throwError(() => new Error('Active alerts response is missing nextCursor.'));
        return this.api.get<ActiveAlertsResponse>(path, { cursor: page.nextCursor });
      }),
      toArray(),
      map((pages) => {
        const first = pages[0]!;
        const byId = new Map<string, Alert>();
        for (const page of pages) {
          for (const resource of page.items) {
            const alert = toAlert(resource);
            if ((byId.get(alert.id)?.sequence ?? -1) < alert.sequence) byId.set(alert.id, alert);
          }
        }
        return recountActiveAlerts({
          generatedAt: new Date(first.generatedAtUtc),
          openCritical: first.openCritical,
          openNonCritical: first.openNonCritical,
          hasCriticalLeakage: first.hasCriticalLeakage,
          latestSequence: first.latestSequence ?? 0,
          items: [...byId.values()],
        });
      }),
    );
  }

  /** Changes made during a snapshot walk leave later pages; the delta adds their current state back. */
  private catchActiveChanges(storeId: string, snapshot: ActiveAlerts, retryOnReset: boolean): Observable<ActiveAlerts> {
    return this.getChanges(storeId, snapshot.latestSequence).pipe(
      expand((page) => page.hasMore ? this.getChanges(storeId, page.latestSequence) : EMPTY),
      toArray(),
      switchMap((pages) => {
        if (pages.some((page) => page.latestSequence < snapshot.latestSequence)) {
          return retryOnReset
            ? this.loadActivePages(storeId).pipe(switchMap((fresh) => this.catchActiveChanges(storeId, fresh, false)))
            : throwError(() => new Error('Active alert snapshot changed during loading.'));
        }
        return of(pages.reduce((active, page) => mergeAlertChanges(active, page), snapshot));
      }),
    );
  }

  getChanges(storeId: string, afterSequence: number): Observable<AlertChanges> {
    return this.api
      .get<AlertChangesResponse>(apiPath('stores', storeId, 'alerts', 'changes'), { afterSequence })
      .pipe(map(toAlertChanges));
  }

  getHistory(storeId: string, filter: AlertHistoryFilter, page: number): Observable<Page<Alert>> {
    return defer(() => {
      // Both or neither: a half-specified range is rejected before sending.
      if ((filter.from === null) !== (filter.to === null)) {
        throw clientValidationError('range', 'invalid');
      }
      const range = filter.from !== null && filter.to !== null ? serializeRange({ from: filter.from, to: filter.to }) : null;
      return this.api.get<PagedResponse<AlertResponse>>(apiPath('stores', storeId, 'alerts'), {
        status: filter.status,
        severity: filter.severity,
        equipmentId: filter.equipmentId,
        from: range?.from,
        to: range?.to,
        page,
        pageSize: 20,
      });
    }).pipe(map((response) => toPage(response, toAlert)));
  }

  getAlert(storeId: string, areaId: string, equipmentId: string, alertId: string): Observable<Alert> {
    return this.api
      .get<AlertResponse>(apiPath('stores', storeId, 'areas', areaId, 'equipment', equipmentId, 'alerts', alertId))
      .pipe(map(toAlert));
  }

  getDeliveries(storeId: string, alertId: string): Observable<AlertDeliveries> {
    return this.api.get<AlertDeliveries>(apiPath('stores', storeId, 'alerts', alertId, 'deliveries'));
  }

  setOnDutyWorker(storeId: string, alertId: string, source: { workerCode: string; workerName: string } | { workerId: string } | { shiftId: string }): Observable<Alert> {
    return this.api.put<AlertResponse>(apiPath('stores', storeId, 'alerts', alertId, 'on-duty-worker'), source).pipe(map(toAlert));
  }

  acknowledge(storeId: string, areaId: string, equipmentId: string, alertId: string): Observable<Alert> {
    return this.api
      .post<AlertResponse>(
        `${apiPath('stores', storeId, 'areas', areaId, 'equipment', equipmentId, 'alerts', alertId)}/acknowledgement`,
        null,
      )
      .pipe(map(toAlert));
  }

  assign(alertId: string, technicianId: string): Observable<Alert> {
    return this.api.post<AlertResponse>(`${apiPath('alerts', alertId)}/assign`, { technicianId }).pipe(map(toAlert));
  }

  resolve(alertId: string, notes: string | null): Observable<Alert> {
    return this.api
      .post<AlertResponse>(`${apiPath('alerts', alertId)}/resolve`, notes === null ? {} : { notes })
      .pipe(map(toAlert));
  }
}
