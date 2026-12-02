import { Component, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import type { DateRange } from '@shared/domain/date-range';
import { AnalyticsStore } from '@analytics/application/analytics.store';
import { DateRangeForm } from '@shared/presentation/components/date-range-form/date-range-form';
import { ErrorNotice } from '@shared/presentation/components/error-notice/error-notice';
import { StatePanel } from '@shared/presentation/components/state-panel/state-panel';
import { LocalizedCurrencyPipe } from '@shared/presentation/pipes/localized-currency.pipe';
import { LocalizedDatePipe } from '@shared/presentation/pipes/localized-date.pipe';
import { LocalizedNumberPipe } from '@shared/presentation/pipes/localized-number.pipe';
import { whenChanged } from '@shared/presentation/routing/when-changed';

/** Off-hours / standby consumption (US27); depends on configured opening hours. */
@Component({
  imports: [RouterLink, TranslatePipe, DateRangeForm, ErrorNotice, StatePanel, LocalizedCurrencyPipe, LocalizedDatePipe, LocalizedNumberPipe],
  selector: 'app-off-hours-view',
  styleUrl: './off-hours.css',
  templateUrl: './off-hours.html',
})
export class OffHoursView {
  readonly storeId = input.required<string>();
  protected readonly store = inject(AnalyticsStore);
  protected readonly threshold = signal(0.1);
  protected readonly range = signal<DateRange>((() => {
    const today = new Date(new Date().setHours(0, 0, 0, 0));
    return { from: new Date(today.getTime() - 6 * 86_400_000), to: new Date(today.getTime() + 86_400_000) };
  })());

  constructor() {
    whenChanged(this.storeId, (storeId) => {
      this.store.loadOpeningHours(storeId);
      this.load();
    });
  }

  protected setThreshold(event: Event): void {
    const value = Number((event.target as HTMLInputElement).value);
    if (Number.isFinite(value) && value >= 0) {
      this.threshold.set(value);
      this.load();
    }
  }

  protected load(): void {
    this.store.loadOffHours(this.storeId(), this.range(), this.threshold());
  }
}
