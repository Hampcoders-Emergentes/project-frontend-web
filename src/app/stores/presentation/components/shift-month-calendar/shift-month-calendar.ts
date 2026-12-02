import { Component, computed, input, output } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { dayKey, startOfMonth } from '@stores/domain/model/shift-calendar';
import { type ShiftAssignment, shiftStatus } from '@stores/domain/model/shift-roster';
import { LocalizedDatePipe } from '@shared/presentation/pipes/localized-date.pipe';

/** Shifts listed inside a day cell before "+N more". */
const VISIBLE_PER_DAY = 3;

/**
 * Month grid of the roster (Monday first). Each day shows how many shifts it holds and the first few;
 * selecting a day emits it so the parent can open that day's timeline. Days outside the month complete
 * the first and last weeks and are dimmed.
 */
@Component({
  imports: [TranslatePipe, LocalizedDatePipe],
  selector: 'app-shift-month-calendar',
  styleUrl: './shift-month-calendar.css',
  templateUrl: './shift-month-calendar.html',
})
export class ShiftMonthCalendar {
  readonly weeks = input.required<readonly (readonly Date[])[]>();
  readonly shiftsByDay = input.required<ReadonlyMap<string, readonly ShiftAssignment[]>>();
  /** The day highlighted as selected; its month is the month shown. */
  readonly selectedDay = input.required<Date>();
  readonly now = input.required<Date>();
  readonly dayOpened = output<Date>();

  protected readonly visiblePerDay = VISIBLE_PER_DAY;
  protected readonly shownMonth = computed(() => startOfMonth(this.selectedDay()).getTime());
  protected readonly todayKey = computed(() => dayKey(this.now()));
  protected readonly selectedKey = computed(() => dayKey(this.selectedDay()));

  protected shiftsOf(day: Date): readonly ShiftAssignment[] {
    return this.shiftsByDay().get(dayKey(day)) ?? [];
  }

  protected key(day: Date): string {
    return dayKey(day);
  }

  protected inMonth(day: Date): boolean {
    return startOfMonth(day).getTime() === this.shownMonth();
  }

  protected ongoing(shift: ShiftAssignment): boolean {
    return shiftStatus(shift, this.now()) === 'ONGOING';
  }
}
