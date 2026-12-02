import { MIN_BUCKETS_FOR_LINE, presetRange, zoomRange } from '@monitoring/domain/model/history-range';

const at = (iso: string): Date => new Date(iso);

function bucket(start: string, last: string): { startAt: Date; lastCapturedAt: Date } {
  return { startAt: at(start), lastCapturedAt: at(last) };
}

describe('zoomRange', () => {
  it('frames a burst of readings, padded to at least two minutes', () => {
    const range = zoomRange({ totalReadings: 9, buckets: [bucket('2026-12-02T05:24:00Z', '2026-12-02T05:24:40Z')] });

    expect(range?.from).toEqual(at('2026-12-02T05:24:00Z'));
    expect(range?.to).toEqual(at('2026-12-02T05:26:00Z'));
  });

  it('ends just after the last reading when the data already spans more than two minutes', () => {
    const range = zoomRange({
      totalReadings: 40,
      buckets: [bucket('2026-12-02T05:00:00Z', '2026-12-02T05:01:00Z'), bucket('2026-12-02T05:24:00Z', '2026-12-02T05:30:00Z')],
    });

    expect(range?.from).toEqual(at('2026-12-02T05:00:00Z'));
    expect(range?.to).toEqual(at('2026-12-02T05:30:01Z'));
  });

  it('leaves a series alone when it is dense enough to draw a line', () => {
    const buckets = Array.from({ length: MIN_BUCKETS_FOR_LINE }, (_, i) => bucket(`2026-12-02T0${i}:00:00Z`, `2026-12-02T0${i}:30:00Z`));

    expect(zoomRange({ totalReadings: 50, buckets })).toBeNull();
  });

  it('does not zoom an empty series or a single reading', () => {
    expect(zoomRange({ totalReadings: 0, buckets: [] })).toBeNull();
    expect(zoomRange({ totalReadings: 1, buckets: [bucket('2026-12-02T05:24:00Z', '2026-12-02T05:24:00Z')] })).toBeNull();
  });
});

describe('presetRange', () => {
  const now = at('2026-12-02T12:00:00Z');

  it.each([
    ['15m', '2026-12-02T11:45:00Z'],
    ['1h', '2026-12-02T11:00:00Z'],
    ['24h', '2026-12-01T12:00:00Z'],
    ['7d', '2026-11-25T12:00:00Z'],
    ['1m', '2026-11-02T12:00:00Z'],
    ['1y', '2025-12-02T12:00:00Z'],
  ] as const)('the %s window ends now and starts the right time before', (preset, from) => {
    const range = presetRange(preset, now);

    expect(range.to).toEqual(now);
    expect(range.from).toEqual(at(from));
  });
});
