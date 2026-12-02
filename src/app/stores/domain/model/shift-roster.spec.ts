import {
  overlappingShifts,
  presetForHour,
  presetWindow,
  type ShiftAssignment,
  shiftHours,
  shiftStatus,
} from '@stores/domain/model/shift-roster';

const at = (iso: string): Date => new Date(iso);

function shift(code: string, start: string, end: string): ShiftAssignment {
  return {
    id: `us-${code}-${start}`,
    workerCode: code,
    workerName: 'Worker',
    role: 'OPERATIONAL_STAFF',
    startsAt: at(start),
    endsAt: at(end),
    createdAt: at(start),
  };
}

describe('shiftStatus', () => {
  const window = { startsAt: at('2026-12-02T08:00:00'), endsAt: at('2026-12-02T16:00:00') };

  it('is upcoming before, ongoing during and finished from the end (half-open)', () => {
    expect(shiftStatus(window, at('2026-12-02T07:59:59'))).toBe('UPCOMING');
    expect(shiftStatus(window, at('2026-12-02T08:00:00'))).toBe('ONGOING');
    expect(shiftStatus(window, at('2026-12-02T15:59:59'))).toBe('ONGOING');
    expect(shiftStatus(window, at('2026-12-02T16:00:00'))).toBe('FINISHED');
  });
});

describe('shiftHours', () => {
  it('measures the shift length in hours with one decimal', () => {
    expect(shiftHours({ startsAt: at('2026-12-02T06:00:00'), endsAt: at('2026-12-02T14:00:00') })).toBe(8);
    expect(shiftHours({ startsAt: at('2026-12-02T06:00:00'), endsAt: at('2026-12-02T14:30:00') })).toBe(8.5);
  });
});

describe('presetWindow', () => {
  const day = new Date(2026, 11, 2, 15, 30);

  it('places the morning and afternoon shifts on the same day', () => {
    expect(presetWindow('MORNING', day)).toEqual({ startsAt: new Date(2026, 11, 2, 6), endsAt: new Date(2026, 11, 2, 14) });
    expect(presetWindow('AFTERNOON', day)).toEqual({ startsAt: new Date(2026, 11, 2, 14), endsAt: new Date(2026, 11, 2, 22) });
  });

  it('ends the night shift the next day, even across a month end', () => {
    expect(presetWindow('NIGHT', day)).toEqual({ startsAt: new Date(2026, 11, 2, 22), endsAt: new Date(2026, 11, 3, 6) });
    expect(presetWindow('NIGHT', new Date(2026, 11, 31, 9))).toEqual({
      startsAt: new Date(2026, 11, 31, 22),
      endsAt: new Date(2027, 0, 1, 6),
    });
  });
});

describe('presetForHour', () => {
  it.each([
    [5, 'NIGHT'],
    [6, 'MORNING'],
    [13, 'MORNING'],
    [14, 'AFTERNOON'],
    [21, 'AFTERNOON'],
    [22, 'NIGHT'],
    [0, 'NIGHT'],
  ])('hour %i opens on %s', (hour, preset) => {
    expect(presetForHour(hour)).toBe(preset);
  });
});

describe('overlappingShifts', () => {
  const existing = [
    shift('111', '2026-12-02T06:00:00', '2026-12-02T14:00:00'),
    shift('222', '2026-12-02T06:00:00', '2026-12-02T14:00:00'),
  ];

  it('finds a shift of the same worker that overlaps, ignoring other workers', () => {
    const found = overlappingShifts(
      { workerCode: '111', startsAt: at('2026-12-02T12:00:00'), endsAt: at('2026-12-02T20:00:00') },
      existing,
    );

    expect(found.map((s) => s.workerCode)).toEqual(['111']);
  });

  it('does not count a shift that ends exactly when the draft starts', () => {
    expect(
      overlappingShifts({ workerCode: '111', startsAt: at('2026-12-02T14:00:00'), endsAt: at('2026-12-02T22:00:00') }, existing),
    ).toEqual([]);
  });

  it('finds nothing without a worker code', () => {
    expect(overlappingShifts({ workerCode: ' ', startsAt: at('2026-12-02T06:00:00'), endsAt: at('2026-12-02T14:00:00') }, existing)).toEqual([]);
  });
});
