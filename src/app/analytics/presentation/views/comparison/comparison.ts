import { Component, inject, input, signal } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import type { DateRange } from '@shared/domain/date-range';
import { AnalyticsStore } from '@analytics/application/analytics.store';
import { DateRangeForm } from '@shared/presentation/components/date-range-form/date-range-form';
import { DataQualityTag } from '@shared/presentation/components/data-quality/data-quality';
import { ErrorNotice } from '@shared/presentation/components/error-notice/error-notice';
import { StatePanel } from '@shared/presentation/components/state-panel/state-panel';
import { LocalizedCurrencyPipe } from '@shared/presentation/pipes/localized-currency.pipe';
import { LocalizedDatePipe } from '@shared/presentation/pipes/localized-date.pipe';
import { LocalizedNumberPipe } from '@shared/presentation/pipes/localized-number.pipe';
import { whenChanged } from '@shared/presentation/routing/when-changed';

const DAY = 86_400_000;

/** Compares two periods (US25). A zero baseline shows the change as "not available". */
@Component({
  imports: [TranslatePipe, DateRangeForm, DataQualityTag, ErrorNotice, StatePanel, LocalizedCurrencyPipe, LocalizedDatePipe, LocalizedNumberPipe],
  selector: 'app-comparison-view',
  styleUrl: './comparison.css',
  templateUrl: './comparison.html',
})
export class ComparisonView {
  readonly storeId = input.required<string>();
  protected readonly store = inject(AnalyticsStore);
  private readonly today = new Date(new Date().setHours(0, 0, 0, 0));
  protected readonly period2 = signal<DateRange>({ from: new Date(this.today.getTime() - 6 * DAY), to: new Date(this.today.getTime() + DAY) });
  protected readonly period1 = signal<DateRange>({ from: new Date(this.today.getTime() - 13 * DAY), to: new Date(this.today.getTime() - 6 * DAY) });

  constructor() {
    whenChanged(this.storeId, () => this.compare());
  }

  protected compare(): void {
    this.store.compare(this.storeId(), this.period1(), this.period2());
  }
}
