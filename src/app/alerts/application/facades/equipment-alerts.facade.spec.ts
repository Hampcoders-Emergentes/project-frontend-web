import { TestBed } from '@angular/core/testing';
import { of, Subject } from 'rxjs';
import type { Page } from '@shared/application/page';
import type { Alert } from '@alerts/domain/model/alert';
import { AlertsPort, AlertStreamPort } from '@alerts/application/ports/alerts.port';
import { EquipmentAlertsFacade } from './equipment-alerts.facade';

/** Only the fields the facade reads; the rest of the entity is irrelevant here. */
function alert(id: string, equipmentId = 'e1'): Alert {
  return {
    id,
    equipmentId,
    anomalyType: 'OVERCURRENT',
    severity: 'CRITICAL',
    status: 'OPEN',
    capturedAt: new Date('2026-12-02T10:00:00Z'),
  } as unknown as Alert;
}

function page(items: Alert[], pageNumber: number, hasMore: boolean): Page<Alert> {
  return { items, page: pageNumber, pageSize: 20, totalCount: null, totalPages: null, hasMore } as unknown as Page<Alert>;
}

describe('EquipmentAlertsFacade', () => {
  const received$ = new Subject<Alert>();
  let pagesRequested: number[];

  function setup(): EquipmentAlertsFacade {
    pagesRequested = [];
    const alerts: Partial<AlertsPort> = {
      getHistory: (_storeId, filter, pageNumber) => {
        pagesRequested.push(pageNumber);
        expect(filter.equipmentId).toBe('e1');
        return of(page([alert(`a${pageNumber}`)], pageNumber, pageNumber < 3));
      },
    };
    TestBed.configureTestingModule({
      providers: [
        { provide: AlertsPort, useValue: alerts },
        { provide: AlertStreamPort, useValue: { received$, reconnected$: new Subject<void>(), live$: of(true) } },
      ],
    });
    return TestBed.inject(EquipmentAlertsFacade);
  }

  it('walks every page of the equipment history and exposes only what the chart needs', () => {
    const facade = setup();
    let result: readonly { id: string }[] = [];

    facade
      .forEquipment('s1', 'e1', { from: new Date('2026-12-01T00:00:00Z'), to: new Date('2026-12-02T00:00:00Z') })
      .subscribe((items) => (result = items));

    expect(pagesRequested).toEqual([1, 2, 3]);
    expect(result.map((a) => a.id)).toEqual(['a1', 'a2', 'a3']);
    expect(Object.keys(result[0]).sort()).toEqual(['anomalyType', 'capturedAt', 'equipmentId', 'id', 'severity', 'status']);
  });

  it('maps live alerts to the narrow chart shape', () => {
    const facade = setup();
    const seen: string[] = [];
    facade.live$.subscribe((a) => seen.push(`${a.id}:${a.severity}`));

    received$.next(alert('live-1'));

    expect(seen).toEqual(['live-1:CRITICAL']);
  });
});
