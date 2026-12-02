import { Component, computed, DestroyRef, effect, ElementRef, inject, input, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { TranslatePipe } from '@ngx-translate/core';
import { dateRangeProblem } from '@shared/domain/date-range';
import { ShiftRosterStore } from '@stores/application/shift-roster.store';
import { WorkerAccountsStore } from '@stores/application/worker-accounts.store';
import { WorkerInviteStore } from '@stores/application/worker-invite.store';
import { FileSaverPort } from '@shared/application/file-saver.port';
import { ToastCenter } from '@shared/presentation/components/toast/toast-center';
import {
  addDays,
  dayKey,
  dayLanes,
  isSameDay,
  monthWeeks,
  shiftsByDay,
  startOfDay,
  startOfMonth,
} from '@stores/domain/model/shift-calendar';
import { highlightMatch, matchesQuery } from '@stores/presentation/views/shift-roster/highlight-match';
import {
  isValidShiftWindow,
  overlappingShifts,
  presetForHour,
  presetWindow,
  SHIFT_PRESETS,
  type ShiftAssignment,
  type ShiftPresetId,
  shiftHours,
  shiftStatus,
} from '@stores/domain/model/shift-roster';
import { ShiftDayTimeline } from '@stores/presentation/components/shift-day-timeline/shift-day-timeline';
import { ShiftMonthCalendar } from '@stores/presentation/components/shift-month-calendar/shift-month-calendar';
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
const MANUAL = '__manual__';
const DAY_LENGTH_MS = 86_400_000;

type RosterView = 'LIST' | 'DAY' | 'MONTH';

type WindowPreset = 'TODAY' | 'WEEK' | 'MONTH' | 'CUSTOM';
const WINDOW_DAYS: Readonly<Record<Exclude<WindowPreset, 'CUSTOM'>, number>> = { TODAY: 0, WEEK: 6, MONTH: 29 };
const hh = (hour: number): string => `${hour}`.padStart(2, '0') + ':00';

/**
 * Shift roster and on-duty staff (US23, US35). Workers are roster entries (code, name, role), not
 * login accounts: no account is created here.
 */
@Component({
  imports: [
    ReactiveFormsModule, TranslatePipe, Dialog, ErrorNotice, Freshness, Icon, Pagination, StatePanel, LocalizedDatePipe,
    ShiftDayTimeline, ShiftMonthCalendar,
  ],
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
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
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
    to: [toDateInputValue(new Date(this.today.getTime() + WINDOW_DAYS.WEEK * DAY_MS)), Validators.required],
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

  // ---- scheduling aids
  protected readonly manualValue = MANUAL;
  /** Worker chosen from the store's accounts; the manual fields only show when none fits. */
  protected readonly pickedWorkerId = signal('');
  protected readonly manualEntry = signal(false);
  protected readonly showManual = computed(() => this.activeWorkers().length === 0 || this.manualEntry());
  protected readonly shiftPresets = SHIFT_PRESETS.map((preset) => ({
    id: preset.id,
    hours: `${hh(preset.startHour)}–${hh(preset.endHour)}`,
  }));
  protected readonly shiftPreset = signal<ShiftPresetId | 'CUSTOM'>(presetForHour(new Date().getHours()));
  protected readonly shiftDay = signal(toDateInputValue(new Date()));
  private readonly shiftValue = toSignal(this.shiftForm.valueChanges, { initialValue: this.shiftForm.getRawValue() });
  /** The window being scheduled, with its length; null while the inputs are empty or inverted. */
  protected readonly draftWindow = computed(() => {
    const value = this.shiftValue();
    const startsAt = fromLocalInputValue(value.startsAt ?? '');
    const endsAt = fromLocalInputValue(value.endsAt ?? '');
    return startsAt !== null && endsAt !== null && isValidShiftWindow({ startsAt, endsAt })
      ? { startsAt, endsAt, hours: shiftHours({ startsAt, endsAt }) }
      : null;
  });
  /** Soft warning from the loaded roster; the server stays the authority. */
  protected readonly overlaps = computed(() => {
    const window = this.draftWindow();
    return window === null
      ? []
      : overlappingShifts({ workerCode: this.shiftValue().workerCode ?? '', ...window }, this.roster.assignments.data()?.items ?? []);
  });

  // ---- roster list aids
  protected readonly windowPreset = signal<WindowPreset>('WEEK');
  protected readonly query = signal('');
  /** Minute clock so ongoing/finished badges stay right without a reload. */
  protected readonly now = signal(new Date());
  protected readonly visibleShifts = computed(() =>
    (this.roster.assignments.data()?.items ?? []).filter((s) => this.matches(s)),
  );

  // ---- day and calendar views
  protected readonly view = signal<RosterView>('LIST');
  protected readonly selectedDay = signal(startOfDay(new Date()));
  protected readonly detailShift = signal<ShiftAssignment | null>(null);
  private loadedCalendar: string | null = null;
  /** Every loaded shift of the month, narrowed by the search so all views answer to the same box. */
  private readonly calendarShifts = computed(() => (this.roster.calendar.data() ?? []).filter((s) => this.matches(s)));
  protected readonly lanes = computed(() => dayLanes(this.calendarShifts(), this.selectedDay()));
  protected readonly weeks = computed(() => monthWeeks(this.selectedDay()));
  protected readonly byDay = computed(() => shiftsByDay(this.calendarShifts(), this.weeks().flat()));
  protected readonly todayDay = computed(() => startOfDay(this.now()));
  /** Position of "now" on the selected day's timeline; null when another day is shown. */
  protected readonly nowPercent = computed(() =>
    isSameDay(this.now(), this.selectedDay()) ? ((this.now().getTime() - this.todayDay().getTime()) / DAY_LENGTH_MS) * 100 : null,
  );

  constructor() {
    this.applyPreset(presetForHour(new Date().getHours()));
    const timer = setInterval(() => this.now.set(new Date()), 60_000);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
    whenChanged(this.storeId, (storeId) => {
      this.loadedCalendar = null;
      this.ensureCalendar();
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

  /** Pre-fills the worker code (DNI) and name from an active worker account; "manual" opens the fields. */
  protected pickWorker(workerId: string): void {
    this.pickedWorkerId.set(workerId);
    const worker = this.activeWorkers().find((candidate) => candidate.workerId === workerId);
    this.manualEntry.set(workerId === MANUAL);
    this.shiftForm.patchValue({ workerCode: worker?.dni ?? '', workerName: worker?.fullName ?? '' });
  }

  protected selectShiftPreset(preset: ShiftPresetId | 'CUSTOM'): void {
    this.shiftPreset.set(preset);
    this.windowInvalid.set(false);
    if (preset !== 'CUSTOM') {
      this.applyPreset(preset);
    }
  }

  protected changeShiftDay(value: string): void {
    this.shiftDay.set(value);
    const preset = this.shiftPreset();
    if (preset !== 'CUSTOM') {
      this.applyPreset(preset);
    }
  }

  protected selectWindowPreset(preset: Exclude<WindowPreset, 'CUSTOM'>): void {
    this.windowPreset.set(preset);
    this.windowForm.setValue({
      from: toDateInputValue(this.today),
      to: toDateInputValue(new Date(this.today.getTime() + WINDOW_DAYS[preset] * DAY_MS)),
    });
    this.applyWindow();
  }

  protected dayInput(): string {
    return toDateInputValue(this.selectedDay());
  }

  protected highlight(text: string): readonly { text: string; match: boolean }[] {
    return highlightMatch(text, this.query());
  }

  protected setView(view: RosterView): void {
    this.view.set(view);
    this.ensureCalendar();
  }

  protected goToDay(day: Date): void {
    this.selectedDay.set(startOfDay(day));
    this.ensureCalendar();
  }

  protected stepDay(days: number): void {
    this.goToDay(addDays(this.selectedDay(), days));
  }

  protected stepMonth(months: number): void {
    const day = this.selectedDay();
    this.goToDay(new Date(day.getFullYear(), day.getMonth() + months, 1));
  }

  protected pickDay(value: string): void {
    const parsed = fromLocalInputValue(value);
    if (parsed !== null) {
      this.goToDay(parsed);
    }
  }

  protected openDay(day: Date): void {
    this.goToDay(day);
    this.view.set('DAY');
  }

  protected reloadCalendar(): void {
    this.loadedCalendar = null;
    this.ensureCalendar();
  }

  /** Opens the schedule form on the given day, so a gap seen in the calendar is one click from a shift. */
  protected scheduleOnDay(day: Date): void {
    this.changeShiftDay(toDateInputValue(day));
    if (this.shiftPreset() === 'CUSTOM') {
      this.selectShiftPreset(presetForHour(new Date().getHours()));
    }
    const heading = this.host.nativeElement.querySelector<HTMLElement>('#schedule-title');
    heading?.scrollIntoView();
    heading?.focus();
  }

  protected removeFromDetail(shift: ShiftAssignment): void {
    this.detailShift.set(null);
    this.pendingRemoval.set(shift);
  }

  protected statusOf(shift: ShiftAssignment): 'ONGOING' | 'UPCOMING' | 'FINISHED' {
    return shiftStatus(shift, this.now());
  }

  protected hoursOf(shift: ShiftAssignment): number {
    return shiftHours(shift);
  }

  private matches(shift: ShiftAssignment): boolean {
    return matchesQuery(`${shift.workerName} ${shift.workerCode}`, this.query());
  }

  /** Loads the month of the selected day for the day and calendar views, once per store and month. */
  private ensureCalendar(): void {
    if (this.view() === 'LIST') {
      return;
    }
    const month = startOfMonth(this.selectedDay());
    const key = `${this.storeId()}|${dayKey(month)}`;
    if (key !== this.loadedCalendar) {
      this.loadedCalendar = key;
      this.roster.loadCalendar(this.storeId(), month);
    }
  }

  private applyPreset(preset: ShiftPresetId): void {
    const window = presetWindow(preset, fromLocalInputValue(this.shiftDay()) ?? new Date());
    this.shiftForm.patchValue({ startsAt: toDateTimeLocalValue(window.startsAt), endsAt: toDateTimeLocalValue(window.endsAt) });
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

  protected applyCustomWindow(): void {
    this.windowPreset.set('CUSTOM');
    this.applyWindow();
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
      () => {
        this.shiftForm.patchValue({ workerCode: '', workerName: '', role: 'OPERATIONAL_STAFF' });
        this.pickedWorkerId.set('');
        this.manualEntry.set(false);
      },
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
