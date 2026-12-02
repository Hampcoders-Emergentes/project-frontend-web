import { Component, computed, DestroyRef, inject, input, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import type { Subscription } from 'rxjs';
import { dateRangeProblem, type DateRange, lastDays } from '@shared/domain/date-range';
import { type HistoryPreset, MonitoringStore } from '@monitoring/application/monitoring.store';
import { presetRange } from '@monitoring/domain/model/history-range';
import { RiskSummary } from '@monitoring/presentation/components/risk-summary/risk-summary';
import { TelemetrySummary } from '@monitoring/presentation/components/telemetry-summary/telemetry-summary';
import { TelemetryChart } from '@monitoring/presentation/components/telemetry-chart/telemetry-chart';
import { ErrorNotice } from '@shared/presentation/components/error-notice/error-notice';
import { Icon } from '@shared/presentation/components/icon/icon';
import { Pagination } from '@shared/presentation/components/pagination/pagination';
import { StatePanel } from '@shared/presentation/components/state-panel/state-panel';
import { fromLocalInputValue, toDateTimeLocalValue } from '@shared/presentation/forms/date-input';
import { LocalizedDatePipe } from '@shared/presentation/pipes/localized-date.pipe';
import { LocalizedNumberPipe } from '@shared/presentation/pipes/localized-number.pipe';
import { AnomalyLabelPipe } from '@shared/presentation/pipes/anomaly-label.pipe';
import { redirectOnStoreNotFound } from '@shared/presentation/routing/store-not-found';
import { whenChanged } from '@shared/presentation/routing/when-changed';

interface PresetOption {
  readonly id: HistoryPreset;
  readonly labelKey: string;
}

const PRESET_OPTIONS: readonly PresetOption[] = [
  { id: '15m', labelKey: 'monitoring.equipment.preset15m' },
  { id: '1h', labelKey: 'monitoring.equipment.preset1h' },
  { id: '24h', labelKey: 'monitoring.equipment.preset24h' },
  { id: '7d', labelKey: 'monitoring.equipment.preset7d' },
  { id: '1m', labelKey: 'monitoring.equipment.preset1m' },
  { id: '1y', labelKey: 'monitoring.equipment.preset1y' },
  { id: 'custom', labelKey: 'monitoring.equipment.presetCustom' },
];

/** Equipment monitoring: risk level, latest telemetry (polled) and stock-style historical dashboard. */
@Component({
  imports: [
    ReactiveFormsModule, RouterLink, TranslatePipe, ErrorNotice, Icon, StatePanel, RiskSummary, TelemetrySummary,
    TelemetryChart, LocalizedDatePipe, LocalizedNumberPipe, AnomalyLabelPipe, Pagination],
  selector: 'app-equipment-monitoring-view',
  styleUrl: './equipment-monitoring.css',
  templateUrl: './equipment-monitoring.html',
})
export class EquipmentMonitoringView {
  readonly storeId = input.required<string>();
  readonly areaId = input.required<string>();
  readonly equipmentId = input.required<string>();
  protected readonly monitoring = inject(MonitoringStore);
  protected readonly risk = this.monitoring.risk;
  protected readonly telemetry = this.monitoring.telemetry;
  protected readonly history = this.monitoring.history;
  protected readonly historySeries = this.monitoring.historySeries;
  protected readonly historyAlerts = this.monitoring.historyAlerts;
  private historySubscription: Subscription | null = null;
  protected readonly live = this.monitoring.live;
  protected readonly presets = PRESET_OPTIONS;

  /** Opens on the last hour: with live readings it is the window where a line visibly moves. */
  private readonly initialRange = presetRange('1h', new Date());
  protected readonly activePreset = signal<HistoryPreset>('1h');
  /** The raw table is only fetched while its section is open: the chart never needs raw rows. */
  private readonly tableOpen = signal(false);
  protected readonly rangeForm = inject(NonNullableFormBuilder).group({
    from: [toDateTimeLocalValue(this.initialRange.from)],
    to: [toDateTimeLocalValue(this.initialRange.to)],
  });
  protected readonly range = signal<DateRange>(this.initialRange);
  protected readonly page = signal(1);
  protected readonly rangeProblem = signal<string | null>(null);
  protected readonly address = computed(() => ({ storeId: this.storeId(), areaId: this.areaId(), equipmentId: this.equipmentId() }));

  constructor() {
    let subscription: Subscription | null = null;
    whenChanged(this.address, ({ storeId, areaId, equipmentId }) => {
      subscription?.unsubscribe();
      subscription = this.monitoring.watchEquipment(storeId, areaId, equipmentId);
      this.loadHistory();
    });
    inject(DestroyRef).onDestroy(() => {
      subscription?.unsubscribe();
      this.historySubscription?.unsubscribe();
    });
    redirectOnStoreNotFound(this.risk.error);
  }

  protected selectPreset(preset: HistoryPreset): void {
    this.activePreset.set(preset);
    this.rangeProblem.set(null);
    if (preset === 'custom') {
      return;
    }

    const nextRange: DateRange = presetRange(preset, new Date());

    this.range.set(nextRange);
    this.page.set(1);
    if (preset !== '1y') {
      this.rangeForm.setValue({
        from: toDateTimeLocalValue(nextRange.from),
        to: toDateTimeLocalValue(nextRange.to),
      });
    }
    this.loadHistory();
  }

  protected applyRange(): void {
    const from = fromLocalInputValue(this.rangeForm.controls.from.value);
    const to = fromLocalInputValue(this.rangeForm.controls.to.value);
    const problem = from === null || to === null ? 'invalid' : dateRangeProblem({ from, to });
    this.rangeProblem.set(problem === null ? null : `shared.dateRange.${problem}`);
    if (problem === null && from !== null && to !== null) {
      this.activePreset.set('custom');
      this.range.set({ from, to });
      this.page.set(1);
      this.loadHistory();
    }
  }

  protected goToPage(page: number): void {
    this.page.set(page);
    this.loadTable();
  }

  protected onTableToggle(event: Event): void {
    const open = (event.target as HTMLDetailsElement).open;
    this.tableOpen.set(open);
    if (open) {
      this.loadTable();
    }
  }

  protected loadHistory(): void {
    this.loadSeries();
    if (this.tableOpen()) {
      this.loadTable();
    }
  }

  protected loadSeries(): void {
    const { storeId, areaId, equipmentId } = this.address();
    // The chart stays live: rolling windows refresh as readings arrive and alerts join as they are raised.
    this.historySubscription?.unsubscribe();
    this.historySubscription = this.monitoring.followHistory(storeId, areaId, equipmentId, this.activePreset(), this.range());
  }

  protected loadTable(): void {
    const { storeId, areaId, equipmentId } = this.address();
    this.monitoring.loadHistory(storeId, areaId, equipmentId, this.tableRange(), this.page());
  }

  private tableRange(): DateRange {
    // The paginated table endpoint enforces <= 31 days; for 1Y chart mode, table shows the latest 30 days.
    return this.activePreset() === '1y' ? lastDays(30, this.range().to) : this.range();
  }
}
