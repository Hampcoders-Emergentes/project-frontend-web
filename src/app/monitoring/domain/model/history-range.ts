import type { DateRange } from '@shared/domain/date-range';

/** Preset time windows of the historical telemetry dashboard. */
export type HistoryPreset = '15m' | '1h' | '24h' | '7d' | '1m' | '1y' | 'custom';

const MINUTE_MS = 60_000;
const DAY_MINUTES = 1440;
const PRESET_MINUTES: Readonly<Record<Exclude<HistoryPreset, 'custom'>, number>> = {
  '15m': 15,
  '1h': 60,
  '24h': DAY_MINUTES,
  '7d': 7 * DAY_MINUTES,
  '1m': 30 * DAY_MINUTES,
  '1y': 365 * DAY_MINUTES,
};
const DAY_MS = DAY_MINUTES * MINUTE_MS;

/** The window of a rolling preset ending at `now`. */
export function presetRange(preset: Exclude<HistoryPreset, 'custom'>, now: Date): DateRange {
  return { from: new Date(now.getTime() - PRESET_MINUTES[preset] * MINUTE_MS), to: now };
}

/** The alert history API accepts at most 31 days: the overlay covers the most recent 31 days of the window. */
export function alertWindow(range: DateRange): DateRange {
  const from = Math.max(range.from.getTime(), range.to.getTime() - 31 * DAY_MS);
  return { from: new Date(from), to: range.to };
}

/** Fewer filled buckets than this cannot draw a line, so the window is zoomed onto the data. */
export const MIN_BUCKETS_FOR_LINE = 4;

/** The shortest window worth drawing; a burst of readings is padded to this length. */
const MIN_ZOOM_MS = 2 * 60_000;

/**
 * The window that frames the readings of a sparse series: from the start of its first filled bucket to just
 * after its last reading, never shorter than two minutes. Null when the series is dense enough (or empty,
 * or a single reading) and should be drawn as it is.
 */
export function zoomRange(series: {
  readonly totalReadings: number;
  readonly buckets: readonly { readonly startAt: Date; readonly lastCapturedAt: Date }[];
}): DateRange | null {
  const { buckets, totalReadings } = series;
  if (totalReadings < 2 || buckets.length === 0 || buckets.length >= MIN_BUCKETS_FOR_LINE) {
    return null;
  }
  const from = buckets[0].startAt.getTime();
  const lastReading = buckets[buckets.length - 1].lastCapturedAt.getTime();
  const to = Math.max(lastReading + 1000, from + MIN_ZOOM_MS);
  return { from: new Date(from), to: new Date(to) };
}
