import { TestBed } from '@angular/core/testing';
import { firstValueFrom, of } from 'rxjs';
import { ApiClient } from '@shared/infrastructure/api/api-client';
import { AlertsApi } from '@alerts/infrastructure/alerts-api';
import type { AlertResponse } from '@alerts/infrastructure/alert-assembler';

function alert(id: string, sequence: number, status = 'OPEN', critical = false): AlertResponse {
  return {
    id, equipmentId: 'equipment-1', anomalyType: 'CURRENT_LEAKAGE', detectionSeverity: 'Critical',
    severity: critical ? 'CRITICAL' : 'NON_CRITICAL', capturedAtUtc: '2026-11-30T12:00:00Z',
    createdAtUtc: '2026-11-30T12:00:00Z', status, acknowledgedAtUtc: null,
    isCriticalLeakage: critical, source: 'TELEMETRY', reportCategory: null, description: null,
    reportedBy: null, onDutyWorker: null, assignedTechnicianId: null, assignedTechnicianName: null,
    assignedAtUtc: null, resolvedAtUtc: null, resolutionNotes: null, sequence,
  };
}

describe('AlertsApi active snapshot', () => {
  it('walks beyond 100, uses the opaque cursor, and catches changes that left the snapshot', async () => {
    const first = {
      generatedAtUtc: '2026-11-30T12:00:00Z', openCritical: 0, openNonCritical: 102,
      hasCriticalLeakage: false, latestSequence: 10, hasMore: true, nextCursor: 'opaque+cursor',
      items: Array.from({ length: 100 }, (_, i) => alert(`a${i}`, 10)),
    };
    const second = {
      ...first, hasMore: false, nextCursor: null, items: [alert('a102', 10)],
    };
    const delta = {
      items: [alert('a101', 11, 'ACKNOWLEDGED', true), alert('a0', 12, 'RESOLVED')],
      latestSequence: 12, hasMore: false,
    };
    const get = vi.fn((path: string, query?: Record<string, unknown>) => {
      if (path.endsWith('/active')) return of(query?.['cursor'] ? second : first);
      return of(delta);
    });
    TestBed.configureTestingModule({ providers: [{ provide: ApiClient, useValue: { get } }] });

    const result = await firstValueFrom(TestBed.inject(AlertsApi).getActive('store-1'));

    expect(get).toHaveBeenNthCalledWith(1, '/stores/store-1/alerts/active');
    expect(get).toHaveBeenNthCalledWith(2, '/stores/store-1/alerts/active', { cursor: 'opaque+cursor' });
    expect(get).toHaveBeenNthCalledWith(3, '/stores/store-1/alerts/changes', { afterSequence: 10 });
    expect(result.items).toHaveLength(101);
    expect(result.items.some((item) => item.id === 'a0')).toBe(false);
    expect(result.items.find((item) => item.id === 'a101')?.status).toBe('ACKNOWLEDGED');
    expect(result.latestSequence).toBe(12);
    expect(result.openCritical).toBe(1);
    expect(result.openNonCritical).toBe(100);
    expect(result.hasCriticalLeakage).toBe(true);
  });
});
