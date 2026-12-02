import { Component, computed, inject, input, signal } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import type { DateRange } from '@shared/domain/date-range';
import { AnalyticsStore } from '@analytics/application/analytics.store';
import type { Granularity } from '@analytics/domain/model/energy';
import { BarChart, type BarDatum } from '@shared/presentation/components/bar-chart/bar-chart';
import { DateRangeForm } from '@shared/presentation/components/date-range-form/date-range-form';
import { ErrorNotice } from '@shared/presentation/components/error-notice/error-notice';
import { StatePanel } from '@shared/presentation/components/state-panel/state-panel';
import { LocalizedCurrencyPipe } from '@shared/presentation/pipes/localized-currency.pipe';
import { LocalizedDatePipe } from '@shared/presentation/pipes/localized-date.pipe';
import { LocalizedNumberPipe } from '@shared/presentation/pipes/localized-number.pipe';
import { redirectOnStoreNotFound } from '@shared/presentation/routing/store-not-found';
import { whenChanged } from '@shared/presentation/routing/when-changed';

/** Store and equipment energy consumption (US24) with CSV export. */
@Component({
  imports: [TranslatePipe, BarChart, DateRangeForm, ErrorNotice, StatePanel, LocalizedCurrencyPipe, LocalizedNumberPipe],
  selector: 'app-consumption-view',
  styleUrl: './consumption.css',
  templateUrl: './consumption.html',
})
export class ConsumptionView {
  readonly storeId = input.required<string>();
  protected readonly store = inject(AnalyticsStore);
  protected readonly granularity = signal<Granularity>('daily');
  private readonly range = signal<DateRange>(this.defaultRange());
  protected readonly selectedId = signal<string | null>(null);
  private readonly dateFormat = new LocalizedDatePipe();

  protected readonly chart = computed<BarDatum[]>(() =>
    (this.store.consumption.data()?.series ?? []).map((bucket) => ({
      label: this.dateFormat.transform(bucket.start, this.granularity() === 'hourly' ? 'dateTime' : 'date'),
      value: bucket.kwh,
    })),
  );

  constructor() {
    whenChanged(this.storeId, (storeId) => {
      this.store.loadEquipment(storeId);
      this.load();
    });
    redirectOnStoreNotFound(this.store.consumption.error);
  }

  protected setRange(range: DateRange): void {
    this.range.set(range);
    this.load();
    this.reloadEquipment();
  }

  protected setGranularity(event: Event): void {
    this.granularity.set((event.target as HTMLSelectElement).value === 'hourly' ? 'hourly' : 'daily');
    this.load();
  }

  protected load(): void {
    this.store.loadConsumption(this.storeId(), this.range(), this.granularity());
  }

  protected exportCsv(): void {
    this.store.exportCsv(this.storeId(), this.range(), this.granularity());
  }

  protected selectEquipment(event: Event): void {
    const id = (event.target as HTMLSelectElement).value;
    this.selectedId.set(id === '' ? null : id);
    this.reloadEquipment();
  }

  private reloadEquipment(): void {
    const ref = (this.store.equipment.data() ?? []).find((item) => item.equipmentId === this.selectedId());
    if (ref) {
      this.store.loadEquipmentConsumption(this.storeId(), ref, this.range());
    }
  }

  private defaultRange(): DateRange {
    const today = new Date(new Date().setHours(0, 0, 0, 0));
    return { from: new Date(today.getTime() - 6 * 86_400_000), to: new Date(today.getTime() + 86_400_000) };
  }
}
