import { Component, input, output } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import type { TimelineLane } from '@stores/domain/model/shift-calendar';
import { type ShiftAssignment, shiftHours, shiftStatus } from '@stores/domain/model/shift-roster';
import { highlightMatch } from '@stores/presentation/views/shift-roster/highlight-match';
import { LocalizedDatePipe } from '@shared/presentation/pipes/localized-date.pipe';

const HOUR_MARKS = [0, 3, 6, 9, 12, 15, 18, 21] as const;

/**
 * One day of the roster as a 24 h timeline with a lane per worker. Shifts that cross midnight are drawn
 * open on that side; the current time is a vertical line when the day shown is today. Selecting a block
 * emits the shift; the parent decides what to do with it.
 */
@Component({
  imports: [TranslatePipe, LocalizedDatePipe],
  selector: 'app-shift-day-timeline',
  styleUrl: './shift-day-timeline.css',
  templateUrl: './shift-day-timeline.html',
})
export class ShiftDayTimeline {
  readonly lanes = input.required<readonly TimelineLane[]>();
  /** Position of "now" as a percentage of the day, or null when another day is shown. */
  readonly nowPercent = input<number | null>(null);
  readonly now = input.required<Date>();
  /** The search text, to highlight the matching part of each worker. */
  readonly query = input('');
  readonly shiftSelected = output<ShiftAssignment>();

  protected readonly hourMarks = HOUR_MARKS;

  protected highlight(text: string): readonly { text: string; match: boolean }[] {
    return highlightMatch(text, this.query());
  }

  protected ongoing(shift: ShiftAssignment): boolean {
    return shiftStatus(shift, this.now()) === 'ONGOING';
  }

  protected hours(shift: ShiftAssignment): number {
    return shiftHours(shift);
  }
}
