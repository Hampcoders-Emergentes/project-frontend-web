import type { ShiftAssignment } from '@stores/domain/model/shift-roster';

const DAY_MS = 86_400_000;

/** Local midnight of the day containing `date`. */
export function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

/** The day `days` after `date` at local midnight (DST-safe: calendar arithmetic, not milliseconds). */
export function addDays(date: Date, days: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

/** First day of the month containing `date`, at local midnight. */
export function startOfMonth(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

/** `yyyy-MM-dd` of the local day, used to key shifts by day. */
export function dayKey(date: Date): string {
  const pad = (value: number): string => `${value}`.padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function isSameDay(a: Date, b: Date): boolean {
  return dayKey(a) === dayKey(b);
}

/** True when the shift overlaps the local day `[00:00, next 00:00)`. */
export function overlapsDay(shift: Pick<ShiftAssignment, 'startsAt' | 'endsAt'>, day: Date): boolean {
  const start = startOfDay(day).getTime();
  const end = addDays(day, 1).getTime();
  return shift.startsAt.getTime() < end && shift.endsAt.getTime() > start;
}

/** The shifts overlapping a day, ordered by start. */
export function shiftsOnDay(shifts: readonly ShiftAssignment[], day: Date): readonly ShiftAssignment[] {
  return shifts.filter((shift) => overlapsDay(shift, day)).sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime());
}

/** One shift drawn on a 24 h timeline, clipped to the day. Positions are percentages of the day. */
export interface TimelineBlock {
  readonly shift: ShiftAssignment;
  readonly left: number;
  readonly width: number;
  /** The shift began before this day (drawn open on the left). */
  readonly continuesFromPrevious: boolean;
  /** The shift ends after this day (drawn open on the right). */
  readonly continuesToNext: boolean;
}

/** All the blocks of one worker on a day. */
export interface TimelineLane {
  readonly workerCode: string;
  readonly workerName: string;
  readonly blocks: readonly TimelineBlock[];
}

/**
 * Lays the shifts of a day out as one lane per worker (by worker code), ordered by name. A shift that
 * crosses midnight is clipped to the day and flagged so it can be drawn open-ended.
 */
export function dayLanes(shifts: readonly ShiftAssignment[], day: Date): readonly TimelineLane[] {
  const dayStart = startOfDay(day).getTime();
  const dayEnd = addDays(day, 1).getTime();
  const span = dayEnd - dayStart;
  const lanes = new Map<string, { workerName: string; blocks: TimelineBlock[] }>();
  for (const shift of shiftsOnDay(shifts, day)) {
    const from = Math.max(shift.startsAt.getTime(), dayStart);
    const to = Math.min(shift.endsAt.getTime(), dayEnd);
    const lane = lanes.get(shift.workerCode) ?? { workerName: shift.workerName, blocks: [] };
    lane.blocks.push({
      shift,
      left: ((from - dayStart) / span) * 100,
      width: ((to - from) / span) * 100,
      continuesFromPrevious: shift.startsAt.getTime() < dayStart,
      continuesToNext: shift.endsAt.getTime() > dayEnd,
    });
    lanes.set(shift.workerCode, lane);
  }
  return [...lanes.entries()]
    .map(([workerCode, lane]) => ({ workerCode, workerName: lane.workerName, blocks: lane.blocks }))
    .sort((a, b) => a.workerName.localeCompare(b.workerName));
}

/**
 * The weeks (Monday first) that cover a month: every row has seven days, and rows stop once the month's
 * last day is covered. Days outside the month are included to complete the first and last weeks.
 */
export function monthWeeks(month: Date): readonly (readonly Date[])[] {
  const first = startOfMonth(month);
  const lead = (first.getDay() + 6) % 7; // Monday = 0
  const last = new Date(first.getFullYear(), first.getMonth() + 1, 0);
  const total = Math.ceil((lead + last.getDate()) / 7) * 7;
  const gridStart = addDays(first, -lead);
  const days = Array.from({ length: total }, (_, index) => addDays(gridStart, index));
  return Array.from({ length: total / 7 }, (_, week) => days.slice(week * 7, week * 7 + 7));
}

/** Groups the shifts by every local day they touch. */
export function shiftsByDay(shifts: readonly ShiftAssignment[], days: readonly Date[]): ReadonlyMap<string, readonly ShiftAssignment[]> {
  return new Map(days.map((day) => [dayKey(day), shiftsOnDay(shifts, day)]));
}

/** Whole days between two local days (positive when `b` is later). */
export function daysBetween(a: Date, b: Date): number {
  return Math.round((startOfDay(b).getTime() - startOfDay(a).getTime()) / DAY_MS);
}
