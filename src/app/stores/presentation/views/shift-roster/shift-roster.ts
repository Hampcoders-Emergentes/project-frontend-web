import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { TranslatePipe } from '@ngx-translate/core';
import { dateRangeProblem } from '@shared/domain/date-range';
import { ShiftRosterStore } from '@stores/application/shift-roster.store';
import { WorkerAccountsStore } from '@stores/application/worker-accounts.store';
import { WorkerInviteStore } from '@stores/application/worker-invite.store';
import { FileSaverPort } from '@shared/application/file-saver.port';
import { ToastCenter } from '@shared/presentation/components/toast/toast-center';
import { isValidShiftWindow, type ShiftAssignment } from '@stores/domain/model/shift-roster';
import { Dialog } from '@shared/presentation/components/dialog/dialog';
import { ErrorNotice } from '@shared/presentation/components/error-notice/error-notice';
import { Freshness } from '@shared/presentation/components/freshness/freshness';
import { Icon } from '@shared/presentation/components/icon/icon';
import { Pagination } from '@shared/presentation/components/pagination/pagination';
import { StatePanel } from '@shared/presentation/components/state-panel/state-panel';
import { fromLocalInputValue, toDateInputValue, toDateTimeLocalValue } from '@shared/presentation/forms/date-input';
import { applyServerFieldErrors } from '@shared/presentation/forms/server-field-errors';
import { LocalizedDatePipe } from '@shared/presentation/pipes/localized-date.pipe';
import { redirectOnStoreNotFound } from '@shared/presentation/routing/store-not-found';
import { whenChanged } from '@shared/presentation/routing/when-changed';

const DAY_MS = 86_400_000;

/**
 * Shift roster and on-duty staff (US23, US35). Workers are roster entries (code, name, role), not
 * login accounts: no account is created here.
 */
@Component({
  imports: [ReactiveFormsModule, TranslatePipe, Dialog, ErrorNotice, Freshness, Icon, Pagination, StatePanel, LocalizedDatePipe],
  selector: 'app-shift-roster-view',
  styleUrl: './shift-roster.css',
  templateUrl: './shift-roster.html',
})
export class ShiftRosterView {
  readonly storeId = input.required<string>();
  protected readonly roster = inject(ShiftRosterStore);
  protected readonly pendingRemoval = signal<ShiftAssignment | null>(null);
  protected readonly rangeError = signal<string | null>(null);
  protected readonly invites = inject(WorkerInviteStore);
  protected readonly accounts = inject(WorkerAccountsStore);
  protected readonly confirmRotate = signal(false);
  /** Workers known when the scan dialog opened; null while it is closed. */
  protected readonly scanBaseline = signal<number | null>(null);
  protected readonly joinedWhileScanning = computed(() => {
    const baseline = this.scanBaseline();
    return baseline === null ? 0 : Math.max(0, (this.accounts.workers.data()?.length ?? 0) - baseline);
  });
  private readonly toasts = inject(ToastCenter);
  private readonly fileSaver = inject(FileSaverPort);

  /** Active worker accounts offered to pre-fill the shift form; manual entry stays possible. */
  protected readonly activeWorkers = computed(() =>
    (this.accounts.workers.data() ?? []).filter((worker) => worker.status === 'ACTIVE'),
  );

  private readonly fb = inject(NonNullableFormBuilder);
  private readonly today = new Date(new Date().setHours(0, 0, 0, 0));
  protected readonly windowForm = this.fb.group({
    from: [toDateInputValue(this.today), Validators.required],
    to: [toDateInputValue(new Date(this.today.getTime() + 7 * DAY_MS)), Validators.required],
  });
  protected readonly page = signal(1);
  protected readonly handoverPage = signal(1);

  /** Roster labels the API accepts; they are not login roles. */
  protected readonly roles = ['OPERATIONAL_STAFF', 'STORE_MANAGER', 'TECHNICIAN'] as const;
  protected readonly shiftForm = this.fb.group({
    workerCode: ['', [Validators.required, Validators.pattern(/\S/)]],
    workerName: ['', [Validators.required, Validators.pattern(/\S/)]],
    role: ['OPERATIONAL_STAFF', Validators.required],
    startsAt: [toDateTimeLocalValue(new Date()), Validators.required],
    endsAt: [toDateTimeLocalValue(new Date(Date.now() + 8 * 3_600_000)), Validators.required],
  });
  protected readonly windowInvalid = signal(false);

  constructor() {
    whenChanged(this.storeId, (storeId) => {
      this.roster.loadOnDuty(storeId);
      this.roster.loadHandovers(storeId, 1);
      this.loadWindow();
      this.invites.load(storeId);
      this.accounts.load(storeId);
    });
    effect(() => {
      const invite = this.invites.invite.data();
      if (invite !== null) {
        this.invites.render(invite);
      }
    });
    effect(() => applyServerFieldErrors(this.shiftForm, this.roster.scheduleState.error()));
    redirectOnStoreNotFound(this.roster.onDuty.error);
    redirectOnStoreNotFound(this.invites.invite.error);
  }

  /** Pre-fills the worker code (DNI) and name from an active worker account; empty keeps manual entry. */
  protected pickWorker(workerId: string): void {
    const worker = this.activeWorkers().find((candidate) => candidate.workerId === workerId);
    if (worker !== undefined) {
      this.shiftForm.patchValue({ workerCode: worker.dni, workerName: worker.fullName });
    }
  }

  protected openScan(): void {
    this.scanBaseline.set(this.accounts.workers.data()?.length ?? 0);
  }

  protected copyInvite(text: string): void {
    navigator.clipboard.writeText(text).then(
      () => this.toasts.show('stores.shifts.invite.copied'),
      () => this.toasts.show('stores.shifts.invite.copyFailed', {}, 'info'),
    );
  }

  protected downloadQr(code: string): void {
    const image = this.invites.qrImage();
    if (image !== null) {
      this.fileSaver.save({ blob: image.blob, fileName: `electrolink-invite-${code}.png`, contentType: 'image/png' });
    }
  }

  protected rotateInvite(): void {
    this.confirmRotate.set(false);
    this.invites.rotate(this.storeId(), () => this.toasts.show('stores.shifts.invite.rotated'));
  }

  protected applyWindow(): void {
    this.page.set(1);
    this.loadWindow();
  }

  protected goToPage(page: number): void {
    this.page.set(page);
    this.loadWindow();
  }

  protected goToHandoverPage(page: number): void {
    this.handoverPage.set(page);
    this.roster.loadHandovers(this.storeId(), page);
  }

  protected schedule(): void {
    const raw = this.shiftForm.getRawValue();
    const startsAt = fromLocalInputValue(raw.startsAt);
    const endsAt = fromLocalInputValue(raw.endsAt);
    const windowOk = startsAt !== null && endsAt !== null && isValidShiftWindow({ startsAt, endsAt });
    this.windowInvalid.set(!windowOk);
    if (this.shiftForm.invalid || !windowOk || startsAt === null || endsAt === null) {
      this.shiftForm.markAllAsTouched();
      return;
    }
    this.roster.schedule(
      this.storeId(),
      { workerCode: raw.workerCode, workerName: raw.workerName, role: raw.role, startsAt, endsAt },
      () => this.shiftForm.patchValue({ workerCode: '', workerName: '', role: 'OPERATIONAL_STAFF' }),
    );
  }

  protected confirmRemoval(): void {
    const shift = this.pendingRemoval();
    this.pendingRemoval.set(null);
    if (shift !== null) {
      this.roster.remove(this.storeId(), shift.id);
    }
  }

  private loadWindow(): void {
    const from = fromLocalInputValue(this.windowForm.controls.from.value);
    const toDay = fromLocalInputValue(this.windowForm.controls.to.value);
    const to = toDay === null ? null : new Date(toDay.getTime() + DAY_MS);
    const problem = from === null || to === null ? 'invalid' : dateRangeProblem({ from, to });
    this.rangeError.set(problem === null ? null : `shared.dateRange.${problem}`);
    if (problem === null && from !== null && to !== null) {
      this.roster.loadAssignments(this.storeId(), { from, to, page: this.page() });
    }
  }
}
