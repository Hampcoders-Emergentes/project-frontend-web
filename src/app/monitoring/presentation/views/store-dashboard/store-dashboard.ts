import { Component, computed, DestroyRef, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import type { Subscription } from 'rxjs';
import { MONITORING_POLL_MS, MonitoringStore } from '@monitoring/application/monitoring.store';
import {
  type ElectricalReading,
  hasFreshTelemetry,
  type OperationalState,
  type RiskLevel,
  riskRank,
} from '@monitoring/domain/model/monitoring';
import { GRID_APPEARANCE, RISK_APPEARANCE } from '@monitoring/presentation/risk-appearance';
import { ErrorNotice } from '@shared/presentation/components/error-notice/error-notice';
import { Freshness } from '@shared/presentation/components/freshness/freshness';
import { Icon } from '@shared/presentation/components/icon/icon';
import { Skeleton } from '@shared/presentation/components/skeleton/skeleton';
import { StatePanel } from '@shared/presentation/components/state-panel/state-panel';
import { StatusTag } from '@shared/presentation/components/status-tag/status-tag';
import { LocalizedDatePipe } from '@shared/presentation/pipes/localized-date.pipe';
import { RelativeTimePipe } from '@shared/presentation/pipes/relative-time.pipe';
import { LocalizedNumberPipe } from '@shared/presentation/pipes/localized-number.pipe';
import { redirectOnStoreNotFound } from '@shared/presentation/routing/store-not-found';
import { whenChanged } from '@shared/presentation/routing/when-changed';

/** One equipment card: dashboard status merged with its grid risk and last reading. */
interface EquipmentCard {
  readonly equipmentId: string;
  readonly areaId: string;
  readonly name: string;
  readonly areaName: string;
  readonly state: OperationalState;
  readonly riskLevel: RiskLevel;
  readonly reading: ElectricalReading | null;
  /** Whether the reading may be shown as current values. */
  readonly fresh: boolean;
  readonly openCriticalAlerts: number;
  readonly openNonCriticalAlerts: number;
}

/**
 * Store monitoring dashboard (US08, US16, US21): grid KPIs and one card per equipment. Each card shows a
 * single status (its risk level), so stale data is stated once; equipment can be filtered by risk.
 */
@Component({
  imports: [RouterLink, TranslatePipe, ErrorNotice, Freshness, Icon, Skeleton, StatePanel, StatusTag, LocalizedDatePipe, LocalizedNumberPipe, RelativeTimePipe],
  selector: 'app-store-dashboard-view',
  styleUrl: './store-dashboard.css',
  templateUrl: './store-dashboard.html',
})
export class StoreDashboardView {
  readonly storeId = input.required<string>();
  protected readonly monitoring = inject(MonitoringStore);
  protected readonly summary = this.monitoring.summary;
  protected readonly grid = this.monitoring.grid;
  protected readonly riskAppearance = RISK_APPEARANCE;
  protected readonly gridAppearance = GRID_APPEARANCE;
  protected readonly pollSeconds = MONITORING_POLL_MS.dashboard / 1000;
  protected readonly riskLevels: readonly RiskLevel[] = ['CRITICAL_RISK', 'WARNING', 'DISCONNECTED', 'UNKNOWN', 'SAFE'];

  protected readonly cards = computed<EquipmentCard[]>(() => {
    const summary = this.summary.data();
    const grid = this.grid.data();
    if (summary === null) {
      return [];
    }
    const gridById = new Map((grid?.equipment ?? []).map((item) => [item.equipmentId, item]));
    return summary.equipment
      .map((item) => {
        const gridItem = gridById.get(item.equipmentId);
        return {
          equipmentId: item.equipmentId,
          areaId: item.areaId,
          name: item.name,
          areaName: item.areaName,
          state: item.state,
          // Without grid data the risk is unknown, never assumed safe.
          riskLevel: gridItem?.riskLevel ?? 'UNKNOWN',
          reading: gridItem?.lastReading ? { ...gridItem.lastReading, temperatureCelsius: gridItem.temperatureCelsius } : null,
          fresh: hasFreshTelemetry(item.state),
          openCriticalAlerts: item.openCriticalAlerts,
          openNonCriticalAlerts: item.openNonCriticalAlerts,
        };
      })
      .sort((a, b) => riskRank(b.riskLevel) - riskRank(a.riskLevel) || a.name.localeCompare(b.name));
  });

  /** The risk level shown, or `null` for every equipment. */
  protected readonly filter = signal<RiskLevel | null>(null);

  protected readonly riskCounts = computed(() => {
    const counts: Record<RiskLevel, number> = { CRITICAL_RISK: 0, WARNING: 0, DISCONNECTED: 0, UNKNOWN: 0, SAFE: 0 };
    for (const card of this.cards()) counts[card.riskLevel] += 1;
    return counts;
  });

  protected readonly visibleCards = computed(() => {
    const level = this.filter();
    // A filter whose last equipment changed level falls back to every equipment.
    return level === null || this.riskCounts()[level] === 0
      ? this.cards()
      : this.cards().filter((card) => card.riskLevel === level);
  });

  /**
   * When every equipment with a sensor has gone silent, one notice replaces the repeated per-card
   * message; `time` is the latest capture of any of them.
   */
  protected readonly silentStore = computed(() => {
    const withSensor = this.cards().filter((card) => card.state !== 'UNMONITORED');
    if (withSensor.length === 0 || withSensor.some((card) => card.fresh)) return null;
    const times = withSensor.flatMap((card) => (card.reading ? [card.reading.capturedAt.getTime()] : []));
    return { time: times.length > 0 ? new Date(Math.max(...times)) : null };
  });

  constructor() {
    let subscription: Subscription | null = null;
    whenChanged(this.storeId, (storeId) => {
      subscription?.unsubscribe();
      subscription = this.monitoring.watchDashboard(storeId);
    });
    inject(DestroyRef).onDestroy(() => subscription?.unsubscribe());
    redirectOnStoreNotFound(this.summary.error);
  }
}
