import { Component, computed, input } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { type EquipmentTelemetry, hasFreshTelemetry } from '@monitoring/domain/model/monitoring';
import { Freshness } from '@shared/presentation/components/freshness/freshness';
import { Icon } from '@shared/presentation/components/icon/icon';
import { AnomalyLabelPipe } from '@shared/presentation/pipes/anomaly-label.pipe';
import { LocalizedDatePipe } from '@shared/presentation/pipes/localized-date.pipe';
import { LocalizedNumberPipe } from '@shared/presentation/pipes/localized-number.pipe';
import { RelativeTimePipe } from '@shared/presentation/pipes/relative-time.pipe';

interface Tile {
  readonly key: string;
  readonly labelKey: string;
  readonly value: number;
  readonly digits: number;
  readonly unit: string;
}

/**
 * Latest telemetry of one equipment as a grid of metric tiles. While the data is stale, unknown or
 * unverified it shows no values, only when the last reading arrived, so old numbers are never read as
 * current. The pill says whether the values arrive live or by periodic refresh.
 */
@Component({
  imports: [TranslatePipe, Icon, Freshness, AnomalyLabelPipe, LocalizedDatePipe, LocalizedNumberPipe, RelativeTimePipe],
  selector: 'app-telemetry-summary',
  styleUrl: './telemetry-summary.css',
  templateUrl: './telemetry-summary.html',
})
export class TelemetrySummary {
  readonly telemetry = input.required<EquipmentTelemetry>();
  /** True while realtime events deliver readings; otherwise the values refresh periodically. */
  readonly live = input(false);
  readonly lastUpdatedAt = input<Date | null>(null);
  readonly stale = input(false);
  readonly refreshing = input(false);

  protected readonly fresh = computed(() => hasFreshTelemetry(this.telemetry().state));
  protected readonly reading = computed(() => this.telemetry().lastMeasurement);

  protected readonly tiles = computed<readonly Tile[]>(() => {
    const r = this.reading();
    if (r === null || !this.fresh()) {
      return [];
    }
    const tiles: Tile[] = [
      { key: 'current', labelKey: 'monitoring.reading.current', value: r.current, digits: 2, unit: 'A' },
      { key: 'voltage', labelKey: 'monitoring.reading.voltage', value: r.voltage, digits: 1, unit: 'V' },
    ];
    if (r.activePowerKw !== null) {
      tiles.push({ key: 'power', labelKey: 'monitoring.reading.power', value: r.activePowerKw, digits: 2, unit: 'kW' });
    }
    tiles.push(
      { key: 'pf', labelKey: 'monitoring.reading.powerFactor', value: r.powerFactor, digits: 2, unit: '' },
      { key: 'freq', labelKey: 'monitoring.reading.frequency', value: r.frequency, digits: 1, unit: 'Hz' },
    );
    if (r.temperatureCelsius !== null) {
      tiles.push({ key: 'temp', labelKey: 'monitoring.reading.temperature', value: r.temperatureCelsius, digits: 1, unit: '°C' });
    }
    if (r.leakageCurrentAmps !== null) {
      tiles.push({ key: 'leak', labelKey: 'monitoring.reading.leakage', value: r.leakageCurrentAmps * 1000, digits: 1, unit: 'mA' });
    }
    return tiles;
  });
}
