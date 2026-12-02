import { DestroyRef, inject, Injectable, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { EMPTY, expand, merge, reduce } from 'rxjs';
import { AsyncResource, MutationState } from '@shared/application/async-resource';
import type { Page } from '@shared/application/page';
import { startOfMonth } from '@stores/domain/model/shift-calendar';
import type { OnDutyStaff, ShiftAssignment, ShiftDraft, ShiftHandover, ShiftHandoverNotice } from '@stores/domain/model/shift-roster';
import { ShiftRosterPort, StoreChannelPort } from '@stores/application/ports/stores-ports';
import {
  GetOnDutyStaffUseCase,
  ListShiftAssignmentsUseCase,
  RemoveShiftUseCase,
  ScheduleShiftUseCase,
} from '@stores/application/use-cases/equipment-safety-use-cases';

/** A roster query window. */
export interface RosterWindow {
  readonly from: Date;
  readonly to: Date;
  readonly page: number;
}

/** The calendar never walks more than this many pages (100 shifts each) of one month. */
const CALENDAR_MAX_PAGES = 10;

/** Shift roster and on-duty staff (US23, US35); reloads on-duty data on `ShiftHandover`. */
@Injectable({ providedIn: 'root' })
export class ShiftRosterStore {
  private readonly listUseCase = inject(ListShiftAssignmentsUseCase);
  private readonly scheduleUseCase = inject(ScheduleShiftUseCase);
  private readonly removeUseCase = inject(RemoveShiftUseCase);
  private readonly onDutyUseCase = inject(GetOnDutyStaffUseCase);
  private readonly port = inject(ShiftRosterPort);

  readonly assignments = new AsyncResource<Page<ShiftAssignment>>();
  /** Every shift of the month shown by the day and calendar views (all pages). */
  readonly calendar = new AsyncResource<readonly ShiftAssignment[]>();
  readonly onDuty = new AsyncResource<OnDutyStaff>();
  readonly handovers = new AsyncResource<Page<ShiftHandover>>();
  readonly scheduleState = new MutationState();
  readonly removeState = new MutationState();
  private readonly handoverSignal = signal<ShiftHandoverNotice | null>(null);
  readonly lastHandover = this.handoverSignal.asReadonly();

  private storeId: string | null = null;
  private window: RosterWindow | null = null;
  private calendarMonth: Date | null = null;

  constructor() {
    const channel = inject(StoreChannelPort);
    merge(channel.shiftHandovers$, channel.reconnected$)
      .pipe(takeUntilDestroyed(inject(DestroyRef)))
      .subscribe(() => {
        if (this.storeId !== null) {
          this.handoverSignal.set({ receivedAt: new Date() });
          this.loadOnDuty(this.storeId);
          this.loadHandovers(this.storeId, 1);
        }
      });
  }

  loadOnDuty(storeId: string): void {
    this.storeId = storeId;
    this.onDuty.load(storeId, this.onDutyUseCase.execute(storeId));
  }

  loadHandovers(storeId: string, page: number): void {
    this.handovers.load(`${storeId}|${page}`, this.port.listHandovers(storeId, page));
  }

  loadAssignments(storeId: string, window: RosterWindow): void {
    this.storeId = storeId;
    this.window = window;
    this.assignments.load(
      `${storeId}|${window.from.toISOString()}|${window.to.toISOString()}|${window.page}`,
      this.listUseCase.execute(storeId, window.from, window.to, window.page),
    );
  }

  /** Loads all the shifts of the month containing `month` (the API allows at most 31 days per query). */
  loadCalendar(storeId: string, month: Date): void {
    this.storeId = storeId;
    const from = startOfMonth(month);
    const to = new Date(from.getFullYear(), from.getMonth() + 1, 1);
    this.calendarMonth = from;
    const fetchPage = (page: number) => this.port.listAssignments(storeId, from, to, { page, pageSize: 100 });
    this.calendar.load(
      `${storeId}|${from.toISOString()}`,
      fetchPage(1).pipe(
        expand((result) => (result.hasMore && result.page < CALENDAR_MAX_PAGES ? fetchPage(result.page + 1) : EMPTY)),
        reduce((all, result) => all.concat(result.items), [] as ShiftAssignment[]),
      ),
    );
  }

  schedule(storeId: string, draft: ShiftDraft, onDone: () => void): void {
    this.scheduleState.run(this.scheduleUseCase.execute(storeId, draft), () => {
      this.reload(storeId);
      onDone();
    });
  }

  remove(storeId: string, shiftId: string): void {
    this.removeState.run(
      this.removeUseCase.execute(storeId, shiftId),
      () => this.reload(storeId),
      (error) => {
        if (error.status === 404 || error.status === 409) {
          this.reload(storeId);
        }
      },
    );
  }

  private reload(storeId: string): void {
    this.loadOnDuty(storeId);
    if (this.window !== null) {
      this.loadAssignments(storeId, this.window);
    }
    if (this.calendarMonth !== null) {
      this.loadCalendar(storeId, this.calendarMonth);
    }
  }
}
