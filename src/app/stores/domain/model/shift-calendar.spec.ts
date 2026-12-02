import {
  addDays,
  dayKey,
  dayLanes,
  monthWeeks,
  overlapsDay,
  shiftsByDay,
  shiftsOnDay,
  startOfMonth,
} from '@stores/domain/model/shift-calendar';
import type { ShiftAssignment } from '@stores/domain/model/shift-roster';

function shift(code: string, name: string, start: Date, end: Date): ShiftAssignment {
  return { id: `${code}-${start.toISOString()}`, workerCode: code, workerName: name, role: 'OPERATIONAL_STAFF', startsAt: start, endsAt: end, createdAt: start };
}

const dec2 = new Date(2026, 11, 2);

describe('overlapsDay / shiftsOnDay', () => {
  const morning = shift('1', 'Ana', new Date(2026, 11, 2, 6), new Date(2026, 11, 2, 14));
  const night = shift('2', 'Beto', new Date(2026, 11, 1, 22), new Date(2026, 11, 2, 6));
  const next = shift('3', 'Cris', new Date(2026, 11, 3, 6), new Date(2026, 11, 3, 14));

  it('includes a shift that crosses midnight into the day and excludes the next day', () => {
    expect(shiftsOnDay([next, morning, night], dec2).map((s) => s.workerCode)).toEqual(['2', '1']);
  });

  it('treats the day as half-open: a shift ending exactly at 00:00 does not belong to it', () => {
    expect(overlapsDay(shift('4', 'D', new Date(2026, 11, 1, 18), new Date(2026, 11, 2, 0)), dec2)).toBe(false);
    expect(overlapsDay(shift('4', 'D', new Date(2026, 11, 2, 0), new Date(2026, 11, 2, 1)), dec2)).toBe(true);
  });
});

describe('dayLanes', () => {
  it('draws one lane per worker with positions as a percentage of the day', () => {
    const lanes = dayLanes([shift('1', 'Ana', new Date(2026, 11, 2, 6), new Date(2026, 11, 2, 18))], dec2);

    expect(lanes).toHaveLength(1);
    expect(lanes[0].blocks[0].left).toBeCloseTo(25);
    expect(lanes[0].blocks[0].width).toBeCloseTo(50);
    expect(lanes[0].blocks[0].continuesFromPrevious).toBe(false);
  });

  it('clips a night shift to each day it touches and flags the open ends', () => {
    const night = shift('2', 'Beto', new Date(2026, 11, 1, 22), new Date(2026, 11, 2, 6));

    const first = dayLanes([night], new Date(2026, 11, 1))[0].blocks[0];
    const second = dayLanes([night], dec2)[0].blocks[0];

    expect([first.continuesToNext, first.continuesFromPrevious]).toEqual([true, false]);
    expect(first.left).toBeCloseTo((22 / 24) * 100);
    expect(first.left + first.width).toBeCloseTo(100);
    expect([second.continuesFromPrevious, second.continuesToNext]).toEqual([true, false]);
    expect(second.left).toBe(0);
    expect(second.width).toBeCloseTo(25);
  });

  it('puts several shifts of the same worker in one lane and orders lanes by name', () => {
    const lanes = dayLanes(
      [
        shift('2', 'Beto', new Date(2026, 11, 2, 6), new Date(2026, 11, 2, 10)),
        shift('1', 'Ana', new Date(2026, 11, 2, 6), new Date(2026, 11, 2, 10)),
        shift('2', 'Beto', new Date(2026, 11, 2, 14), new Date(2026, 11, 2, 18)),
      ],
      dec2,
    );

    expect(lanes.map((lane) => lane.workerName)).toEqual(['Ana', 'Beto']);
    expect(lanes[1].blocks).toHaveLength(2);
  });
});

describe('monthWeeks', () => {
  it('starts on Monday and covers the whole month in complete weeks', () => {
    const weeks = monthWeeks(new Date(2026, 11, 15)); // December 2026 starts on a Tuesday

    expect(weeks.every((week) => week.length === 7)).toBe(true);
    expect(weeks[0][0]).toEqual(new Date(2026, 10, 30)); // Monday Nov 30
    expect(weeks.flat().some((d) => dayKey(d) === '2026-12-31')).toBe(true);
    expect(weeks.at(-1)?.at(-1)).toEqual(new Date(2027, 0, 3)); // Sunday Jan 3
  });

  it('uses only the rows the month needs: four, five or six', () => {
    expect(monthWeeks(new Date(2027, 1, 1))).toHaveLength(4); // Feb 2027: Monday the 1st, 28 days
    expect(monthWeeks(new Date(2026, 11, 1))).toHaveLength(5); // Dec 2026
    expect(monthWeeks(new Date(2026, 7, 1))).toHaveLength(6); // Aug 2026: Saturday the 1st, 31 days
  });

});

describe('shiftsByDay / helpers', () => {
  it('keys the shifts by every day they touch', () => {
    const night = shift('2', 'Beto', new Date(2026, 11, 1, 22), new Date(2026, 11, 2, 6));

    const map = shiftsByDay([night], [new Date(2026, 11, 1), dec2, new Date(2026, 11, 3)]);

    expect(map.get('2026-12-01')).toHaveLength(1);
    expect(map.get('2026-12-02')).toHaveLength(1);
    expect(map.get('2026-12-03')).toHaveLength(0);
  });

  it('adds days across month ends and finds the first day of a month', () => {
    expect(addDays(new Date(2026, 11, 31), 1)).toEqual(new Date(2027, 0, 1));
    expect(startOfMonth(new Date(2026, 11, 17, 13))).toEqual(new Date(2026, 11, 1));
  });
});
