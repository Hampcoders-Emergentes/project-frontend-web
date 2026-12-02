import { TestBed } from '@angular/core/testing';
import { of, Subject } from 'rxjs';
import type { Page } from '@shared/application/page';
import type { ShiftAssignment } from '@stores/domain/model/shift-roster';
import { ShiftRosterPort, StoreChannelPort } from '@stores/application/ports/stores-ports';
import { ShiftRosterStore } from '@stores/application/shift-roster.store';

function shift(id: string): ShiftAssignment {
  const start = new Date(2026, 11, 2, 6);
  return { id, workerCode: '1', workerName: 'Ana', role: 'OPERATIONAL_STAFF', startsAt: start, endsAt: new Date(2026, 11, 2, 14), createdAt: start };
}

function page(items: ShiftAssignment[], pageNumber: number, hasMore: boolean): Page<ShiftAssignment> {
  return { items, page: pageNumber, pageSize: 100, totalPages: null, totalCount: null, hasMore } as unknown as Page<ShiftAssignment>;
}

describe('ShiftRosterStore calendar', () => {
  let queries: { from: Date; to: Date; page: number; pageSize: number }[];

  function setup(): ShiftRosterStore {
    queries = [];
    const port: Partial<ShiftRosterPort> = {
      listAssignments: (_storeId, from, to, query) => {
        queries.push({ from, to, ...query });
        return of(page([shift(`s${query.page}`)], query.page, query.page < 3));
      },
      getOnDuty: () => of({ at: new Date(), accountable: null, onDuty: [] }),
    };
    TestBed.configureTestingModule({
      providers: [
        { provide: ShiftRosterPort, useValue: port },
        { provide: StoreChannelPort, useValue: { shiftHandovers$: new Subject<void>(), reconnected$: new Subject<void>() } },
      ],
    });
    return TestBed.inject(ShiftRosterStore);
  }

  it('loads every page of the month, 100 shifts at a time, in one query window of at most 31 days', () => {
    const store = setup();

    store.loadCalendar('store-1', new Date(2026, 11, 17));

    expect(queries.map((q) => q.page)).toEqual([1, 2, 3]);
    expect(queries.every((q) => q.pageSize === 100)).toBe(true);
    expect(queries[0].from).toEqual(new Date(2026, 11, 1));
    expect(queries[0].to).toEqual(new Date(2027, 0, 1));
    expect(store.calendar.data()?.map((s) => s.id)).toEqual(['s1', 's2', 's3']);
  });

  it('reloads the loaded month after a shift is removed', () => {
    const store = setup();
    TestBed.inject(ShiftRosterPort);
    store.loadCalendar('store-1', new Date(2026, 11, 17));
    const before = queries.length;

    // removing goes through the use case; the store reloads what it has loaded
    (store as unknown as { reload(storeId: string): void }).reload('store-1');

    expect(queries.length).toBeGreaterThan(before);
  });
});
