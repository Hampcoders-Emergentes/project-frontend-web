import type { CertificateUrgency, MaintenanceCertificate } from '@compliance/domain/model/compliance';
import { pendingTasks, weekStartOf } from '@compliance/domain/model/compliance-pending';

const WEDNESDAY = new Date(2026, 11, 2, 15, 0); // Wed 2 Dec 2026
const certificate = (urgency: CertificateUrgency): MaintenanceCertificate => ({
  id: urgency, equipmentId: 'e', equipmentName: 'Horno', areaName: 'Cocina', technicianName: 'T', certificationNumber: 'C',
  workDescription: null, issuedAt: WEDNESDAY, expiresAt: WEDNESDAY, documentFileUrl: null, urgency, daysUntilExpiry: 1,
});
const upToDate = {
  checklists: [{ weekStartDate: '2026-11-30', status: 'SUBMITTED' as const }],
  expirations: { items: [certificate('VALID')], equipmentWithoutCertificate: [] },
  signature: 'registered' as const,
  now: WEDNESDAY,
};

describe('weekStartOf', () => {
  it('returns the Monday of the week, also for a Sunday', () => {
    expect(weekStartOf(WEDNESDAY)).toBe('2026-11-30');
    expect(weekStartOf(new Date(2026, 11, 6))).toBe('2026-11-30');
    expect(weekStartOf(new Date(2026, 11, 7))).toBe('2026-12-07');
  });
});

describe('pendingTasks', () => {
  it('reports nothing when everything is up to date', () => {
    expect(pendingTasks(upToDate)).toEqual([]);
  });

  it('asks for the checklist when this week has none, and for its completion when only a draft exists', () => {
    expect(pendingTasks({ ...upToDate, checklists: [{ weekStartDate: '2026-11-23', status: 'SUBMITTED' }] })[0]).toMatchObject({ kind: 'CHECKLIST_MISSING', tab: 'checklist' });
    expect(pendingTasks({ ...upToDate, checklists: [{ weekStartDate: '2026-11-30', status: 'DRAFT' }] })[0]).toMatchObject({ kind: 'CHECKLIST_DRAFT' });
  });

  it('counts expired, expiring and uncertified equipment separately', () => {
    const tasks = pendingTasks({
      ...upToDate,
      expirations: {
        items: [certificate('EXPIRED'), certificate('EXPIRES_WITHIN_15_DAYS'), certificate('EXPIRES_WITHIN_30_DAYS')],
        equipmentWithoutCertificate: [{ equipmentId: 'x', name: 'Freidora', areaName: 'Cocina' }],
      },
    });
    expect(tasks.map((t) => [t.kind, t.count])).toEqual([['CERTIFICATES_EXPIRED', 1], ['CERTIFICATES_EXPIRING', 2], ['CERTIFICATES_MISSING', 1]]);
  });

  it('flags a missing signature but never a signature that is not known yet', () => {
    expect(pendingTasks({ ...upToDate, signature: 'none' }).map((t) => t.kind)).toEqual(['SIGNATURE_MISSING']);
    expect(pendingTasks({ ...upToDate, signature: null })).toEqual([]);
  });

  it('claims nothing about sources that are not loaded', () => {
    expect(pendingTasks({ checklists: null, expirations: null, signature: null, now: WEDNESDAY })).toEqual([]);
  });
});
