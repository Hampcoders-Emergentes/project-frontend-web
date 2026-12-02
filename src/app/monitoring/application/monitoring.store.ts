import { inject, Injectable } from '@angular/core';
import { catchError, EMPTY, expand, forkJoin, map, of, reduce, throwError, type Observable, type Subscription } from 'rxjs';
import { AsyncResource } from '@shared/application/async-resource';
import type { Page } from '@shared/application/page';
import { PageVisibilityPort, pollWhileVisible } from '@shared/application/polling';
import type { DateRange } from '@shared/domain/date-range';
import type {
  DashboardSummary,
  EquipmentRisk,
  EquipmentTelemetry,
  GridStatusSnapshot,
  Measurement,
  StoreConnectivity,
} from '@monitoring/domain/model/monitoring';
import {
  GetEquipmentRiskLevelUseCase,
  GetGridStatusUseCase,
  GetLatestTelemetryUseCase,
  GetMeasurementHistoryUseCase,
  GetSensorConnectivityUseCase,
  GetStoreDashboardSummaryUseCase,
} from '@monitoring/application/use-cases/monitoring-use-cases';

/** Preset time windows for the stock-style historical telemetry dashboard. */
export type HistoryPreset = '24h' | '7d' | '1m' | '1y' | 'custom';

const DAY_MS = 86_400_000;
const YEAR_SLICES = 12;

function dedupeAndSortMeasurements(items: readonly Measurement[]): readonly Measurement[] {
  const byId = new Map<string, Measurement>();
  for (const item of items) {
    byId.set(item.readingId, item);
  }
  return [...byId.values()].sort((a, b) => a.capturedAt.getTime() - b.capturedAt.getTime());
}

function yearSlices(now: Date = new Date()): readonly DateRange[] {
  const endMs = now.getTime();
  const totalMs = 365 * DAY_MS;
  const sliceMs = Math.floor(totalMs / YEAR_SLICES); // ~30.4 days, always <= MAX_RANGE_DAYS (31)
  const slices: DateRange[] = [];
  for (let i = 0; i < YEAR_SLICES; i++) {
    const fromMs = i === 0 ? endMs - totalMs : endMs - totalMs + i * sliceMs;
    const toMs = i === YEAR_SLICES - 1 ? endMs : endMs - totalMs + (i + 1) * sliceMs;
    slices.push({ from: new Date(fromMs), to: new Date(toMs) });
  }
  return slices;
}

/** Polling cadences (ms): dashboard/grid 15-30 s, risk/connectivity ~30 s, telemetry 10-30 s. */
export const MONITORING_POLL_MS = { dashboard: 20_000, risk: 30_000, telemetry: 15_000, connectivity: 30_000 } as const;

/**
 * Kitchen monitoring state. Polled sections pause in hidden tabs and stop on `401`/`403`/`404`;
 * views own the returned subscriptions. Every section is keyed by store (and equipment) id.
 */
@Injectable({ providedIn: 'root' })
export class MonitoringStore {
  private readonly visibility = inject(PageVisibilityPort);
  private readonly summaryUseCase = inject(GetStoreDashboardSummaryUseCase);
  private readonly gridUseCase = inject(GetGridStatusUseCase);
  private readonly riskUseCase = inject(GetEquipmentRiskLevelUseCase);
  private readonly telemetryUseCase = inject(GetLatestTelemetryUseCase);
  private readonly historyUseCase = inject(GetMeasurementHistoryUseCase);
  private readonly connectivityUseCase = inject(GetSensorConnectivityUseCase);

  readonly summary = new AsyncResource<DashboardSummary>();
  readonly grid = new AsyncResource<GridStatusSnapshot>();
  readonly risk = new AsyncResource<EquipmentRisk>();
  readonly telemetry = new AsyncResource<EquipmentTelemetry>();
  readonly history = new AsyncResource<Page<Measurement>>();
  readonly historySeries = new AsyncResource<readonly Measurement[]>();
  readonly connectivity = new AsyncResource<StoreConnectivity>();

  watchDashboard(storeId: string): Subscription {
    const summary = this.summary.follow(
      storeId,
      pollWhileVisible(this.visibility, MONITORING_POLL_MS.dashboard, () => this.summaryUseCase.execute(storeId)),
    );
    summary.add(
      this.grid.follow(
        storeId,
        pollWhileVisible(this.visibility, MONITORING_POLL_MS.dashboard, () => this.gridUseCase.execute(storeId)),
      ),
    );
    return summary;
  }

  watchEquipment(storeId: string, areaId: string, equipmentId: string): Subscription {
    const key = `${storeId}|${areaId}|${equipmentId}`;
    const risk = this.risk.follow(
      key,
      pollWhileVisible(this.visibility, MONITORING_POLL_MS.risk, () => this.riskUseCase.execute(storeId, areaId, equipmentId)),
    );
    risk.add(
      this.telemetry.follow(
        key,
        pollWhileVisible(this.visibility, MONITORING_POLL_MS.telemetry, () =>
          this.telemetryUseCase.execute(storeId, areaId, equipmentId),
        ),
      ),
    );
    return risk;
  }

  /** Measurement history is loaded on demand only. */
  loadHistory(storeId: string, areaId: string, equipmentId: string, range: DateRange, page: number): void {
    this.history.load(
      `${storeId}|${equipmentId}|${range.from.toISOString()}|${range.to.toISOString()}|${page}`,
      this.historyUseCase.execute(storeId, areaId, equipmentId, range, page),
    );
  }

  /**
   * Loads a chronological series of measurements for the historical dashboard chart.
   * For 1-year windows, queries 12 <=31-day slices in parallel to respect the API's 31-day limit.
   */
  loadHistorySeries(
    storeId: string,
    areaId: string,
    equipmentId: string,
    preset: HistoryPreset,
    range: DateRange,
  ): void {
    const key =
      preset === 'custom'
        ? `${storeId}|${equipmentId}|custom|${range.from.toISOString()}|${range.to.toISOString()}`
        : `${storeId}|${equipmentId}|${preset}`;

    const source$: Observable<readonly Measurement[]> =
      preset === '1y'
        ? this.fetchYearSeries(storeId, areaId, equipmentId, range.to)
        : this.fetchRangeSeries(storeId, areaId, equipmentId, range, preset === '24h' ? 6 : preset === '7d' ? 10 : 12);

    this.historySeries.load(key, source$);
  }

  private fetchRangeSeries(
    storeId: string,
    areaId: string,
    equipmentId: string,
    range: DateRange,
    maxPages: number,
  ): Observable<readonly Measurement[]> {
    return this.historyUseCase.execute(storeId, areaId, equipmentId, range, 1).pipe(
      expand((res) =>
        res.hasMore && res.page < maxPages
          ? this.historyUseCase.execute(storeId, areaId, equipmentId, range, res.page + 1)
          : EMPTY,
      ),
      reduce((acc, res) => acc.concat(res.items), [] as Measurement[]),
      map(dedupeAndSortMeasurements),
    );
  }

  private fetchYearSeries(
    storeId: string,
    areaId: string,
    equipmentId: string,
    now: Date,
  ): Observable<readonly Measurement[]> {
    let firstError: unknown = null;
    const requests = yearSlices(now).map((slice) =>
      this.historyUseCase.execute(storeId, areaId, equipmentId, slice, 1).pipe(
        map((page) => page.items as readonly Measurement[]),
        catchError((err: unknown) => {
          firstError ??= err;
          return of<readonly Measurement[] | null>(null);
        }),
      ),
    );
    return forkJoin(requests).pipe(
      map((results) => {
        const successful = results.filter((items): items is readonly Measurement[] => items !== null);
        if (successful.length === 0 && firstError !== null) {
          throw firstError;
        }
        return dedupeAndSortMeasurements(successful.flat());
      }),
      catchError((err: unknown) => throwError(() => err)),
    );
  }

  watchConnectivity(storeId: string): Subscription {
    return this.connectivity.follow(
      storeId,
      pollWhileVisible(this.visibility, MONITORING_POLL_MS.connectivity, () => this.connectivityUseCase.execute(storeId)),
    );
  }
}
