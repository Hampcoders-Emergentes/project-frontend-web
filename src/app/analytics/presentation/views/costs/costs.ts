import { Component, effect, inject, input } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { TranslatePipe } from '@ngx-translate/core';
import { AnalyticsStore } from '@analytics/application/analytics.store';
import { ErrorNotice } from '@shared/presentation/components/error-notice/error-notice';
import { StatePanel } from '@shared/presentation/components/state-panel/state-panel';
import { applyServerFieldErrors } from '@shared/presentation/forms/server-field-errors';
import { LocalizedCurrencyPipe } from '@shared/presentation/pipes/localized-currency.pipe';
import { LocalizedDatePipe } from '@shared/presentation/pipes/localized-date.pipe';
import { LocalizedNumberPipe } from '@shared/presentation/pipes/localized-number.pipe';
import { whenChanged } from '@shared/presentation/routing/when-changed';

/** End-of-month cost projection (US28) and monthly energy budget (US28). */
@Component({
  imports: [ReactiveFormsModule, TranslatePipe, ErrorNotice, StatePanel, LocalizedCurrencyPipe, LocalizedDatePipe, LocalizedNumberPipe],
  selector: 'app-costs-view',
  styleUrl: './costs.css',
  templateUrl: './costs.html',
})
export class CostsView {
  readonly storeId = input.required<string>();
  protected readonly store = inject(AnalyticsStore);
  private readonly now = new Date();
  protected readonly form = inject(NonNullableFormBuilder).group({
    year: [this.now.getFullYear(), [Validators.required, Validators.min(2000)]],
    month: [this.now.getMonth() + 1, [Validators.required, Validators.min(1), Validators.max(12)]],
    targetKWh: [null as number | null, [Validators.required, Validators.min(0.0001)]],
    alertThresholdPercentage: [null as number | null, [Validators.min(0), Validators.max(100)]],
  });

  constructor() {
    whenChanged(this.storeId, () => this.load());
    effect(() => applyServerFieldErrors(this.form, this.store.budgetState.error()));
  }

  protected load(): void {
    this.store.loadCosts(this.storeId(), this.now.getFullYear(), this.now.getMonth() + 1);
  }

  protected save(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const raw = this.form.getRawValue();
    this.store.saveBudget(this.storeId(), {
      year: Number(raw.year),
      month: Number(raw.month),
      targetKWh: Number(raw.targetKWh),
      alertThresholdPercentage: raw.alertThresholdPercentage === null ? null : Number(raw.alertThresholdPercentage),
    });
  }
}
