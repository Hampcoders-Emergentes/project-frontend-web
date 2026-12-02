import { inject, Injectable } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { auditTime, catchError, EMPTY, filter, forkJoin, map, type Observable, of, Subscription, switchMap } from 'rxjs';
import { AsyncResource } from '@shared/application/async-resource';
import type { Page } from '@shared/application/page';
import { PageVisibilityPort, pollAdaptive, pollWhileVisible } from '@shared/application/polling';
import type { DateRange } from '@shared/domain/date-range';
import type {
  DashboardSummary,
  EquipmentRisk,
  EquipmentTelemetry,
  ChartAlert,
  GridStatusSnapshot,
  LiveTelemetry,
  Measurement,
  MeasurementSeries,
  StoreConnectivity,
  TelemetryState,
} from '@monitoring/domain/model/monitoring';
import { alertWindow, type HistoryPreset, presetRange, zoomRange } from '@monitoring/domain/model/history-range';
import { EquipmentAlertsPort } from '@monitoring/application/ports/equipment-alerts.port';
import { TelemetryStreamPort } from '@monitoring/application/ports/telemetry-stream.port';
import {
  GetEquipmentRiskLevelUseCase,
  GetGridStatusUseCase,
  GetLatestTelemetryUseCase,
  GetMeasurementHistoryUseCase,
  GetMeasurementSeriesUseCase,
  GetSensorConnectivityUseCase,
  GetStoreDashboardSummaryUseCase,
} from '@monitoring/application/use-cases/monitoring-use-cases';

export type { HistoryPreset };

/** Buckets requested for the chart: enough for a smooth line, small enough for one cheap query. */
const SERIES_BUCKETS = 120;

/** How often a live reading may refresh a rolling history window: short windows move fast, long ones barely. */
const SERIES_REFRESH_MS: Readonly<Record<Exclude<HistoryPreset, 'custom'>, number>> = {
  '15m': 5_000,
  '1h': 10_000,
  '24h': 15_000,
  '7d': 60_000,
  '1m': 120_000,
  '1y': 300_000,
};

/** Live events refresh the store-wide aggregates (dashboard, grid) at most this often. */
const AGGREGATE_REFRESH_MS = 5_000;

/** Polling cadences (ms): dashboard/grid 15-30 s, risk/connectivity ~30 s, telemetry 10-30 s. */
export const MONITORING_POLL_MS = { dashboard: 20_000, risk: 30_000, telemetry: 15_000, connectivity: 30_000 } as const;

/** Safety-net cadence while realtime events are delivered: events carry the changes, the poll only reconciles. */
export const MONITORING_LIVE_POLL_MS = { dashboard: 40_000, risk: 45_000, telemetry: 60_000 } as const;

/**
 * Kitchen monitoring state. Polled sections pause in hidden tabs and stop on `401`/`403`/`404`;
 * views own the returned subscriptions. Every section is keyed by store (and equipment) id.
 */
@Injectable({ providedIn: 'root' })
export class MonitoringStore {
  private readonly visibility = inject(PageVisibilityPort);
  private readonly stream = inject(TelemetryStreamPort);
  private readonly equipmentAlerts = inject(EquipmentAlertsPort);
  private riskRefreshing = false;
  private readonly summaryUseCase = inject(GetStoreDashboardSummaryUseCase);
  private readonly gridUseCase = inject(GetGridStatusUseCase);
  private readonly riskUseCase = inject(GetEquipmentRiskLevelUseCase);
  private readonly telemetryUseCase = inject(GetLatestTelemetryUseCase);
  private readonly historyUseCase = inject(GetMeasurementHistoryUseCase);
  private readonly seriesUseCase = inject(GetMeasurementSeriesUseCase);
  private readonly connectivityUseCase = inject(GetSensorConnectivityUseCase);

  /** True while live events are delivered; otherwise the sections poll at the shorter fallback cadence. */
  readonly live = toSignal(this.stream.live$, { initialValue: false });

  readonly summary = new AsyncResource<DashboardSummary>();
  readonly grid = new AsyncResource<GridStatusSnapshot>();
  readonly risk = new AsyncResource<EquipmentRisk>();
  readonly telemetry = new AsyncResource<EquipmentTelemetry>();
  readonly history = new AsyncResource<Page<Measurement>>();
  readonly historySeries = new AsyncResource<MeasurementSeries>();
  readonly historyAlerts = new AsyncResource<readonly ChartAlert[]>();
  readonly connectivity = new AsyncResource<StoreConnectivity>();

  watchDashboard(storeId: string): Subscription {
    const summary = this.summary.follow(
      storeId,
      this.poll('dashboard', () => this.summaryUseCase.execute(storeId)),
    );
    summary.add(
      this.grid.follow(
        storeId,
        this.poll('dashboard', () => this.gridUseCase.execute(storeId)),
      ),
    );
    // Live readings pull the aggregates forward: the server computes them, so refresh (throttled) instead of patching.
    summary.add(
      this.stream.updates$
        .pipe(
          auditTime(AGGREGATE_REFRESH_MS),
          switchMap(() =>
            forkJoin([this.summaryUseCase.execute(storeId), this.gridUseCase.execute(storeId)]).pipe(
              catchError(() => EMPTY),
            ),
          ),
        )
        .subscribe(([summaryData, gridData]) => {
          this.summary.accept(storeId, summaryData);
          this.grid.accept(storeId, gridData);
        }),
    );
    summary.add(this.stream.reconnected$.subscribe(() => this.refreshAggregates(storeId)));
    return summary;
  }

  /** Adaptive poll: slow while realtime delivers, at the regular cadence when it does not. */
  private poll<T>(section: keyof typeof MONITORING_LIVE_POLL_MS, load: () => Observable<T>): ReturnType<typeof pollAdaptive<T>> {
    return pollAdaptive(
      this.visibility,
      this.stream.live$,
      { liveMs: MONITORING_LIVE_POLL_MS[section], fallbackMs: MONITORING_POLL_MS[section] },
      load,
    );
  }

  private refreshAggregates(storeId: string): void {
    forkJoin([this.summaryUseCase.execute(storeId), this.gridUseCase.execute(storeId)])
      .pipe(catchError(() => EMPTY))
      .subscribe(([summaryData, gridData]) => {
        this.summary.accept(storeId, summaryData);
        this.grid.accept(storeId, gridData);
      });
  }

  watchEquipment(storeId: string, areaId: string, equipmentId: string): Subscription {
    const key = `${storeId}|${areaId}|${equipmentId}`;
    const risk = this.risk.follow(
      key,
      this.poll('risk', () => this.riskUseCase.execute(storeId, areaId, equipmentId)),
    );
    risk.add(
      this.telemetry.follow(
        key,
        this.poll('telemetry', () => this.telemetryUseCase.execute(storeId, areaId, equipmentId)),
      ),
    );
    // Realtime on top of the polls: the pushed reading shows within about a second, the polls stay as the safety net.
    risk.add(
      this.stream.updates$
        .pipe(filter((update) => update.equipmentId === equipmentId))
        .subscribe((update) => this.applyLiveTelemetry(key, storeId, areaId, equipmentId, update)),
    );
    // A live alert changes the open-alert counts of the risk card.
    risk.add(
      this.equipmentAlerts.live$
        .pipe(filter((alert) => alert.equipmentId === equipmentId))
        .subscribe(() => this.refreshRisk(key, storeId, areaId, equipmentId)),
    );
    // Events are not replayed: after a reconnect fetch what was missed.
    risk.add(this.stream.reconnected$.subscribe(() => this.refreshEquipment(key, storeId, areaId, equipmentId)));
    return risk;
  }

  private applyLiveTelemetry(key: string, storeId: string, areaId: string, equipmentId: string, update: LiveTelemetry): void {
    if (this.telemetry.key() !== key) {
      return;
    }
    const previous = this.telemetry.data();
    const shownAt = previous?.lastMeasurement?.capturedAt;
    if (shownAt !== undefined && update.reading.capturedAt.getTime() <= shownAt.getTime()) {
      return; // out of order or repeated: never move the view back in time
    }
    const state: TelemetryState = update.reading.detectedAnomalyType === null ? 'NORMAL' : 'ANOMALY';
    this.telemetry.accept(key, {
      state,
      sensorSerialNumber: previous?.sensorSerialNumber ?? null,
      lastMeasurement: update.reading,
    });
    // Risk comes from thresholds and open alerts, so it is fetched, not guessed: when the state flipped or
    // the equipment was not reporting.
    const level = this.risk.data()?.riskLevel;
    if (previous?.state !== state || level === 'DISCONNECTED' || level === 'UNKNOWN') {
      this.refreshRisk(key, storeId, areaId, equipmentId);
    }
  }

  /** Fetches the risk once at a time; concurrent triggers collapse into the call in flight. */
  private refreshRisk(key: string, storeId: string, areaId: string, equipmentId: string): void {
    if (this.riskRefreshing) {
      return;
    }
    this.riskRefreshing = true;
    this.riskUseCase
      .execute(storeId, areaId, equipmentId)
      .pipe(catchError(() => EMPTY))
      .subscribe({
        next: (risk) => {
          if (this.risk.key() === key) {
            this.risk.accept(key, risk);
          }
        },
        complete: () => (this.riskRefreshing = false),
      });
  }

  private refreshEquipment(key: string, storeId: string, areaId: string, equipmentId: string): void {
    forkJoin([this.riskUseCase.execute(storeId, areaId, equipmentId), this.telemetryUseCase.execute(storeId, areaId, equipmentId)])
      .pipe(catchError(() => EMPTY))
      .subscribe(([risk, telemetry]) => {
        if (this.risk.key() === key) {
          this.risk.accept(key, risk);
          this.telemetry.accept(key, telemetry);
        }
      });
  }

  /** Measurement history is loaded on demand only. */
  loadHistory(storeId: string, areaId: string, equipmentId: string, range: DateRange, page: number): void {
    this.history.load(
      `${storeId}|${equipmentId}|${range.from.toISOString()}|${range.to.toISOString()}|${page}`,
      this.historyUseCase.execute(storeId, areaId, equipmentId, range, page),
    );
  }

  /**
   * Keeps the history chart alive: loads the series and the equipment's alerts, then, for rolling presets,
   * refreshes the series as live readings arrive (throttled per window) and merges live alerts into the
   * overlay. A custom range is loaded once and never slides. The caller owns the subscription.
   */
  followHistory(storeId: string, areaId: string, equipmentId: string, preset: HistoryPreset, customRange: DateRange): Subscription {
    const rangeNow = (): DateRange => (preset === 'custom' ? customRange : presetRange(preset, new Date()));
    const alertsKey = `${storeId}|${equipmentId}|alerts`;
    const loadSeries = (): void => this.loadHistorySeries(storeId, areaId, equipmentId, preset, rangeNow());
    const loadAlerts = (): void =>
      this.historyAlerts.load(alertsKey, this.equipmentAlerts.forEquipment(storeId, equipmentId, alertWindow(rangeNow())));

    loadSeries();
    loadAlerts();
    const subscription = new Subscription();
    if (preset !== 'custom') {
      subscription.add(
        this.stream.updates$.pipe(filter((update) => update.equipmentId === equipmentId), auditTime(SERIES_REFRESH_MS[preset])).subscribe(loadSeries),
      );
    }
    subscription.add(
      this.equipmentAlerts.live$.pipe(filter((alert) => alert.equipmentId === equipmentId)).subscribe((alert) => this.upsertHistoryAlert(alertsKey, alert)),
    );
    subscription.add(
      this.equipmentAlerts.reconnected$.subscribe(() => {
        loadAlerts();
        if (preset !== 'custom') {
          loadSeries();
        }
      }),
    );
    return subscription;
  }

  private upsertHistoryAlert(key: string, alert: ChartAlert): void {
    if (this.historyAlerts.key() !== key) {
      return;
    }
    this.historyAlerts.patch((list) =>
      list.some((item) => item.id === alert.id) ? list.map((item) => (item.id === alert.id ? alert : item)) : [...list, alert],
    );
  }

  /**
   * Loads the downsampled history for the chart: one aggregated request whatever the window (24 hours to
   * one year), instead of paging raw readings.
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
    this.historySeries.load(
      key,
      this.seriesUseCase.execute(storeId, areaId, equipmentId, range, SERIES_BUCKETS).pipe(
        // A burst of readings in a wide window fills one or two buckets and draws no line: frame the data instead.
        switchMap((series) => {
          const zoom = zoomRange(series);
          return zoom === null
            ? of(series)
            : this.seriesUseCase.execute(storeId, areaId, equipmentId, zoom, SERIES_BUCKETS).pipe(
                map((zoomed) => ({ ...zoomed, zoomed: true })),
                catchError(() => of(series)),
              );
        }),
      ),
    );
  }

  watchConnectivity(storeId: string): Subscription {
    return this.connectivity.follow(
      storeId,
      pollWhileVisible(this.visibility, MONITORING_POLL_MS.connectivity, () => this.connectivityUseCase.execute(storeId)),
    );
  }
}
