import type { CertificateExpirations, ChecklistStatus } from '@compliance/domain/model/compliance';

/** Something the manager still has to do to stay compliant. */
export type PendingTaskKind =
  | 'CHECKLIST_MISSING'
  | 'CHECKLIST_DRAFT'
  | 'CERTIFICATES_EXPIRED'
  | 'CERTIFICATES_EXPIRING'
  | 'CERTIFICATES_MISSING'
  | 'SIGNATURE_MISSING';

/** Section of the compliance area where the task is resolved. */
export type PendingTaskTab = 'checklist' | 'certificates' | 'signature';

export interface PendingTask {
  readonly kind: PendingTaskKind;
  /** How many items the task covers (1 for single tasks). */
  readonly count: number;
  readonly tab: PendingTaskTab;
}

/** What is known so far; `null` means not loaded yet (or failed), so nothing is claimed about it. */
export interface PendingTaskInput {
  readonly checklists: readonly { readonly weekStartDate: string; readonly status: ChecklistStatus }[] | null;
  readonly expirations: Pick<CertificateExpirations, 'items' | 'equipmentWithoutCertificate'> | null;
  readonly signature: 'registered' | 'none' | null;
  readonly now: Date;
}

/**
 * The Monday of the week of `date` as `yyyy-MM-dd` (local calendar), the week key used by checklists.
 * @param date - Any day of the week.
 */
export function weekStartOf(date: Date): string {
  const monday = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
  const pad = (n: number) => `${n}`.padStart(2, '0');
  return `${monday.getFullYear()}-${pad(monday.getMonth() + 1)}-${pad(monday.getDate())}`;
}

/**
 * Tasks still pending, most urgent first: the current week's checklist, certificates (expired, expiring, missing)
 * and the signature. A source that is not loaded contributes nothing, so a gap is never reported as "up to date".
 * @param input - The loaded compliance data.
 */
export function pendingTasks(input: PendingTaskInput): readonly PendingTask[] {
  const tasks: PendingTask[] = [];
  if (input.checklists !== null) {
    const thisWeek = input.checklists.filter((c) => c.weekStartDate === weekStartOf(input.now));
    if (!thisWeek.some((c) => c.status === 'SUBMITTED')) {
      tasks.push({ kind: thisWeek.length > 0 ? 'CHECKLIST_DRAFT' : 'CHECKLIST_MISSING', count: 1, tab: 'checklist' });
    }
  }
  if (input.expirations !== null) {
    const expired = input.expirations.items.filter((c) => c.urgency === 'EXPIRED').length;
    const expiring = input.expirations.items.filter((c) => c.urgency === 'EXPIRES_WITHIN_15_DAYS' || c.urgency === 'EXPIRES_WITHIN_30_DAYS').length;
    const missing = input.expirations.equipmentWithoutCertificate.length;
    if (expired > 0) tasks.push({ kind: 'CERTIFICATES_EXPIRED', count: expired, tab: 'certificates' });
    if (expiring > 0) tasks.push({ kind: 'CERTIFICATES_EXPIRING', count: expiring, tab: 'certificates' });
    if (missing > 0) tasks.push({ kind: 'CERTIFICATES_MISSING', count: missing, tab: 'certificates' });
  }
  if (input.signature === 'none') {
    tasks.push({ kind: 'SIGNATURE_MISSING', count: 1, tab: 'signature' });
  }
  return tasks;
}
