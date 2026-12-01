import { Component, computed, DestroyRef, inject, input, output, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import type { AppError } from '@shared/application/app-error';
import { ErrorNotice } from '@shared/presentation/components/error-notice/error-notice';
import { Freshness } from '@shared/presentation/components/freshness/freshness';
import { Icon } from '@shared/presentation/components/icon/icon';
import { StatusTag, type StatusAppearance } from '@shared/presentation/components/status-tag/status-tag';
import { LocalizedDatePipe } from '@shared/presentation/pipes/localized-date.pipe';
import {
  type ElectricalThresholds,
  presentableSafetyState,
  SAFETY_CONFIRMATION_MAX_AGE_MS,
  type SafetyReading,
  type SafetyState,
  type SafetyStatus,
  type ShutdownProtocol,
} from '@stores/domain/model/equipment-safety';
import type { EquipmentPlacement } from '@stores/domain/model/store-layout';
import { KitchenEquipmentIcon } from '@stores/presentation/components/kitchen-equipment-icon/kitchen-equipment-icon';
import { LAYOUT_RISK_APPEARANCE } from '@stores/presentation/components/layout-risk-appearance';

/** One loaded section of the sheet. The view passes data only when it belongs to the shown equipment. */
export interface SheetSection<T> {
  readonly data: T | null;
  readonly error: AppError | null;
  readonly lastUpdatedAt: Date | null;
}

const SAFETY_APPEARANCE: Readonly<Record<SafetyState, StatusAppearance>> = {
  SAFE_TO_CLEAN: { tone: 'success', icon: 'shield-check' },
  ENERGIZED: { tone: 'warning', icon: 'bolt' },
  HAZARD: { tone: 'critical', icon: 'alert-octagon' },
  UNVERIFIED: { tone: 'warning', icon: 'alert-triangle' },
};

const ANOMALY_TYPES = new Set([
  'ABNORMAL_FREQUENCY',
  'CONNECTION_LOST',
  'CURRENT_LEAKAGE',
  'LOW_POWER_FACTOR',
  'MANUAL_REPORT',
  'MOISTURE_HAZARD',
  'OVERCONSUMPTION',
  'OVERCURRENT',
  'VOLTAGE_SWELL',
  'HIGH_TEMPERATURE',
  'SHORT_CIRCUIT_RISK',
  'UNUSUAL_CONSUMPTION',
  'VOLTAGE_SAG',
]);

const METRICS: readonly { readonly key: keyof SafetyReading; readonly label: string; readonly unit: string }[] = [
  { key: 'voltage', label: 'voltage', unit: 'V' },
  { key: 'current', label: 'current', unit: 'A' },
  { key: 'activePowerKw', label: 'activePower', unit: 'kW' },
  { key: 'leakageCurrentAmps', label: 'leakage', unit: 'A' },
];

/** How often the age of the safety evaluation is re-checked. */
const CLOCK_TICK_MS = 5_000;

/** Operational sheet shown next to the live floor plan. */
@Component({
  selector: 'app-equipment-live-drawer',
  imports: [RouterLink, TranslatePipe, ErrorNotice, Freshness, Icon, StatusTag, LocalizedDatePipe, KitchenEquipmentIcon],
  templateUrl: './equipment-live-drawer.html',
  styleUrl: './equipment-live-drawer.css',
})
export class EquipmentLiveDrawer {
  readonly storeId = input.required<string>();
  readonly item = input.required<EquipmentPlacement>();
  readonly safety = input.required<SheetSection<SafetyStatus>>();
  readonly protocol = input.required<SheetSection<ShutdownProtocol>>();
  readonly thresholds = input.required<SheetSection<ElectricalThresholds>>();

  readonly closed = output<void>();
  readonly retrySafety = output<void>();
  readonly retryProtocol = output<void>();
  readonly retryThresholds = output<void>();

  private readonly now = signal(Date.now());

  protected readonly metrics = METRICS;
  protected readonly riskAppearance = computed(() => LAYOUT_RISK_APPEARANCE[this.item().riskLevel]);

  protected readonly state = computed<SafetyState | null>(() => {
    const { data, error, lastUpdatedAt } = this.safety();
    if (data === null) {
      return null;
    }
    const confirmed =
      error === null &&
      lastUpdatedAt !== null &&
      this.now() - lastUpdatedAt.getTime() <= SAFETY_CONFIRMATION_MAX_AGE_MS;
    return presentableSafetyState(data, confirmed);
  });

  protected readonly stateAppearance = computed(() => SAFETY_APPEARANCE[this.state() ?? 'UNVERIFIED']);

  /** A safe evaluation that can no longer be confirmed: its reasons must not read as reassurance. */
  protected readonly outdatedSafe = computed(
    () => this.safety().data?.status === 'SAFE_TO_CLEAN' && this.state() !== 'SAFE_TO_CLEAN',
  );

  constructor() {
    const timer = setInterval(() => this.now.set(Date.now()), CLOCK_TICK_MS);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
  }

  protected metricValue(reading: SafetyReading, key: keyof SafetyReading): string {
    const value = reading[key];
    return typeof value === 'number' ? String(Math.round(value * 1000) / 1000) : '—';
  }

  protected isKnownSeverity(severity: string | null): boolean {
    return severity !== null && ['Critical', 'High', 'Medium', 'Low'].includes(severity);
  }

  protected isKnownAnomaly(type: string): boolean {
    return ANOMALY_TYPES.has(type);
  }
}
