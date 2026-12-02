/**
 * A shift-roster entry (US23, US35). Workers are roster entries identified by a worker code; they are
 * not IAM login accounts.
 */
export interface ShiftAssignment {
  readonly id: string;
  readonly workerCode: string;
  readonly workerName: string;
  readonly role: string;
  readonly startsAt: Date;
  readonly endsAt: Date;
  readonly createdAt: Date;
}

/** Who is on duty at a moment, and who is accountable. */
export interface OnDutyStaff {
  readonly at: Date;
  readonly accountable: ShiftAssignment | null;
  readonly onDuty: readonly ShiftAssignment[];
}

/** Input of a new roster entry. */
export interface ShiftDraft {
  readonly workerCode: string;
  readonly workerName: string;
  readonly role: string;
  readonly startsAt: Date;
  readonly endsAt: Date;
}

/**
 * A shift must end after it starts.
 * @param draft - The shift draft.
 */
export function isValidShiftWindow(draft: Pick<ShiftDraft, 'startsAt' | 'endsAt'>): boolean {
  return draft.endsAt.getTime() > draft.startsAt.getTime();
}

/** A shift-handover notice received in realtime; its payload is informational only. */
export interface ShiftHandoverNotice {
  readonly receivedAt: Date;
}

export interface ShiftHandover {
  readonly id: string;
  readonly workerId: string;
  readonly workerName: string;
  readonly recordedAt: Date;
  readonly shiftDate: string;
  readonly gridStatus: string;
  readonly activeCriticalAlerts: number;
  readonly notes: string | null;
}

/** Where a shift stands relative to a moment. */
export type ShiftStatus = 'ONGOING' | 'UPCOMING' | 'FINISHED';

/**
 * The status of a shift at `now`: ongoing while `startsAt <= now < endsAt`.
 * @param shift - The shift window.
 * @param now - The reference moment.
 */
export function shiftStatus(shift: Pick<ShiftDraft, 'startsAt' | 'endsAt'>, now: Date): ShiftStatus {
  if (now.getTime() < shift.startsAt.getTime()) {
    return 'UPCOMING';
  }
  return now.getTime() < shift.endsAt.getTime() ? 'ONGOING' : 'FINISHED';
}

/** Length of a shift in hours, rounded to one decimal. */
export function shiftHours(shift: Pick<ShiftDraft, 'startsAt' | 'endsAt'>): number {
  return Math.round(((shift.endsAt.getTime() - shift.startsAt.getTime()) / 3_600_000) * 10) / 10;
}

/** Quick shift templates; the night shift ends the next day. */
export type ShiftPresetId = 'MORNING' | 'AFTERNOON' | 'NIGHT';

interface ShiftPresetDefinition {
  readonly id: ShiftPresetId;
  readonly startHour: number;
  readonly endHour: number;
}

export const SHIFT_PRESETS: readonly ShiftPresetDefinition[] = [
  { id: 'MORNING', startHour: 6, endHour: 14 },
  { id: 'AFTERNOON', startHour: 14, endHour: 22 },
  { id: 'NIGHT', startHour: 22, endHour: 6 },
];

/**
 * The window of a preset on a calendar day (local time). A preset that ends at an earlier hour than it
 * starts, such as the night shift, ends the following day.
 * @param preset - The preset id.
 * @param day - Any instant of the day the shift starts.
 */
export function presetWindow(preset: ShiftPresetId, day: Date): Pick<ShiftDraft, 'startsAt' | 'endsAt'> {
  const definition = SHIFT_PRESETS.find((candidate) => candidate.id === preset) ?? SHIFT_PRESETS[0];
  const startsAt = new Date(day.getFullYear(), day.getMonth(), day.getDate(), definition.startHour);
  const endDay = definition.endHour <= definition.startHour ? day.getDate() + 1 : day.getDate();
  const endsAt = new Date(day.getFullYear(), day.getMonth(), endDay, definition.endHour);
  return { startsAt, endsAt };
}

/** The preset whose hours contain `now`, so the form opens on the shift most likely being scheduled. */
export function presetForHour(hour: number): ShiftPresetId {
  if (hour >= 6 && hour < 14) {
    return 'MORNING';
  }
  return hour >= 14 && hour < 22 ? 'AFTERNOON' : 'NIGHT';
}

/**
 * The shifts of the same worker that overlap a draft window (half-open: a shift that ends exactly when
 * the draft starts does not overlap). Used as a soft warning; the server remains the authority.
 */
export function overlappingShifts(
  draft: Pick<ShiftDraft, 'workerCode' | 'startsAt' | 'endsAt'>,
  existing: readonly ShiftAssignment[],
): readonly ShiftAssignment[] {
  const code = draft.workerCode.trim();
  if (code === '') {
    return [];
  }
  return existing.filter(
    (shift) =>
      shift.workerCode === code &&
      shift.startsAt.getTime() < draft.endsAt.getTime() &&
      draft.startsAt.getTime() < shift.endsAt.getTime(),
  );
}
