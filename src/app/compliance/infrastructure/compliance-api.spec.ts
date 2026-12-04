import { TestBed } from '@angular/core/testing';
import { firstValueFrom, of } from 'rxjs';
import { ApiClient } from '@shared/infrastructure/api/api-client';
import type { ChecklistDraft } from '@compliance/domain/model/compliance';
import { ComplianceApi } from '@compliance/infrastructure/compliance-api';

const CHECKLIST_RESPONSE = {
  id: 'checklist-1', inspectorStaffId: 'EMP-1', inspectorName: 'Ana Quispe', weekStartDate: '2026-11-30', week: '2026-W49',
  status: 'DRAFT', score: 0, observations: null, items: [], updatedAtUtc: '2026-12-03T12:00:00Z', submittedAtUtc: null,
};

const draft = (inspector: Pick<ChecklistDraft, 'inspectorId' | 'inspectorStaffId' | 'inspectorName'>): ChecklistDraft => ({
  checklistId: null, weekOf: null, observations: null, status: 'DRAFT', items: [{ code: 'RCD_TEST', result: 'PASS', notes: null }], ...inspector,
});

describe('ComplianceApi inspectors', () => {
  function setup() {
    const post = vi.fn((path: string, _body: unknown) =>
      of<unknown>(path.endsWith('checklists') ? CHECKLIST_RESPONSE : { id: 'inspector-2', staffCode: 'EMP-1', fullName: 'Ana Quispe', jobTitle: null, isDefault: true }),
    );
    const put = vi.fn((_path: string, _body: unknown) => of({ id: 'inspector-1', staffCode: 'EMP-1', fullName: 'Ana Quispe', jobTitle: null, isDefault: true }));
    const get = vi.fn((_path: string) => of([{ id: 'inspector-1', staffCode: 'EMP-1', fullName: 'Ana Quispe', jobTitle: 'Gerente', isDefault: true }]));
    const remove = vi.fn((_path: string) => of(undefined));
    TestBed.configureTestingModule({ providers: [{ provide: ApiClient, useValue: { get, post, put, delete: remove } }] });
    return { api: TestBed.inject(ComplianceApi), get, post, put, remove };
  }

  it('sends only inspectorId when a saved inspector is chosen', async () => {
    const { api, post } = setup();

    await firstValueFrom(api.saveChecklist('store-1', draft({ inspectorId: 'inspector-1', inspectorStaffId: null, inspectorName: null }), 'key-1'));

    const body = post.mock.calls[0][1] as Record<string, unknown>;
    expect(body['inspectorId']).toBe('inspector-1');
    expect(body).not.toHaveProperty('inspectorStaffId');
    expect(body).not.toHaveProperty('inspectorName');
  });

  it('sends the typed code and name when no saved inspector is chosen', async () => {
    const { api, post } = setup();

    await firstValueFrom(api.saveChecklist('store-1', draft({ inspectorId: null, inspectorStaffId: 'EMP-9', inspectorName: 'Beto Rojas' }), 'key-1'));

    const body = post.mock.calls[0][1] as Record<string, unknown>;
    expect(body).toMatchObject({ inspectorStaffId: 'EMP-9', inspectorName: 'Beto Rojas' });
    expect(body).not.toHaveProperty('inspectorId');
  });

  it('sends no inspector at all so the API uses the store default', async () => {
    const { api, post } = setup();

    await firstValueFrom(api.saveChecklist('store-1', draft({ inspectorId: null, inspectorStaffId: null, inspectorName: null }), 'key-1'));

    const body = post.mock.calls[0][1] as Record<string, unknown>;
    expect(Object.keys(body)).not.toEqual(expect.arrayContaining(['inspectorId']));
    expect(body).not.toHaveProperty('inspectorStaffId');
  });

  it('lists inspectors from a plain array', async () => {
    const { api, get } = setup();

    const result = await firstValueFrom(api.listInspectors('store-1'));

    expect(get).toHaveBeenCalledWith('/stores/store-1/compliance/inspectors');
    expect(result).toEqual([{ id: 'inspector-1', staffCode: 'EMP-1', fullName: 'Ana Quispe', jobTitle: 'Gerente', isDefault: true }]);
  });

  it('creates with POST, replaces with PUT and deletes by id', async () => {
    const { api, post, put, remove } = setup();
    const inspector = { staffCode: 'EMP-1', fullName: 'Ana Quispe', jobTitle: null, isDefault: true };

    await firstValueFrom(api.saveInspector('store-1', null, inspector));
    await firstValueFrom(api.saveInspector('store-1', 'inspector-1', inspector));
    await firstValueFrom(api.deleteInspector('store-1', 'inspector-1'));

    expect(post).toHaveBeenCalledWith('/stores/store-1/compliance/inspectors', inspector);
    expect(put).toHaveBeenCalledWith('/stores/store-1/compliance/inspectors/inspector-1', inspector);
    expect(remove).toHaveBeenCalledWith('/stores/store-1/compliance/inspectors/inspector-1');
  });
});
