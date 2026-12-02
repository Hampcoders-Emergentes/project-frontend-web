import type { DateRange } from '@shared/domain/date-range';

/** Preset time windows of the historical telemetry dashboard. */
export type HistoryPreset = '24h' | '7d' | '1m' | '1y' | 'custom';

const DAY_MS = 86_400_000;
const PRESET_DAYS: Readonly<Record<Exclude<HistoryPreset, 'custom'>, number>> = { '24h': 1, '7d': 7, '1m': 30, '1y': 365 };

/** The window of a rolling preset ending at `now`. */
export function presetRange(preset: Exclude<HistoryPreset, 'custom'>, now: Date): DateRange {
  return { from: new Date(now.getTime() - PRESET_DAYS[preset] * DAY_MS), to: now };
}

/** The alert history API accepts at most 31 days: the overlay covers the most recent 31 days of the window. */
export function alertWindow(range: DateRange): DateRange {
  const from = Math.max(range.from.getTime(), range.to.getTime() - 31 * DAY_MS);
  return { from: new Date(from), to: range.to };
}
