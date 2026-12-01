import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { StoreHierarchyPort } from '@stores/application/ports/stores-ports';
import { ListAreasUseCase } from '@stores/application/use-cases/store-hierarchy-use-cases';
import { toPage } from '@shared/infrastructure/api/paging';

describe('ListAreasUseCase', () => {
  it('loads every page of the unified response envelope', () => {
    const calls: number[] = [];
    const port = {
      listAreas: (_storeId: string, query: { page: number; pageSize: number }) => {
        calls.push(query.page);
        const id = `area-${query.page}`;
        return of(toPage({ items: [{ id, storeId: 'store-1', name: id }], page: query.page,
          pageSize: 1, totalItems: 2, totalPages: 2 }, (item) => item));
      },
    };
    TestBed.configureTestingModule({ providers: [{ provide: StoreHierarchyPort, useValue: port }] });
    let ids: string[] = [];
    TestBed.inject(ListAreasUseCase).execute('store-1').subscribe((areas) => { ids = areas.map((area) => area.id); });
    expect(calls).toEqual([1, 2]);
    expect(ids).toEqual(['area-1', 'area-2']);
  });
});
