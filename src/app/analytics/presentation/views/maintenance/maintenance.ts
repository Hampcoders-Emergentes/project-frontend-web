import { Component, inject, input, signal } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { AnalyticsStore } from '@analytics/application/analytics.store';
import { ErrorNotice } from '@shared/presentation/components/error-notice/error-notice';
import { StatePanel } from '@shared/presentation/components/state-panel/state-panel';
import { LocalizedDatePipe } from '@shared/presentation/pipes/localized-date.pipe';
import { whenChanged } from '@shared/presentation/routing/when-changed';

/**
 * Predictive maintenance warnings (US29). Equipment with insufficient telemetry is listed apart: no
 * prediction is not the same as healthy.
 */
@Component({
  imports: [TranslatePipe, ErrorNotice, StatePanel, LocalizedDatePipe],
  selector: 'app-maintenance-view',
  styleUrl: './maintenance.css',
  templateUrl: './maintenance.html',
})
export class MaintenanceView {
  readonly storeId = input.required<string>();
  protected readonly store = inject(AnalyticsStore);
  protected readonly days = signal(14);

  constructor() {
    whenChanged(this.storeId, () => this.load());
  }

  protected setDays(event: Event): void {
    this.days.set(Number((event.target as HTMLSelectElement).value) || 14);
    this.load();
  }

  protected load(): void {
    this.store.loadPredictions(this.storeId(), this.days());
  }
}
