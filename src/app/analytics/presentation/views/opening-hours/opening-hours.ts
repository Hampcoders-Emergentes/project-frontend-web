import { Component, effect, inject, input } from '@angular/core';
import { type AbstractControl, NonNullableFormBuilder, ReactiveFormsModule, type ValidationErrors } from '@angular/forms';
import { TranslatePipe } from '@ngx-translate/core';
import { AnalyticsStore } from '@analytics/application/analytics.store';
import { DAYS_OF_WEEK, type DayOfWeek, isValidClockTime, type OpeningDay } from '@analytics/domain/model/energy';
import { ErrorNotice } from '@shared/presentation/components/error-notice/error-notice';
import { StatePanel } from '@shared/presentation/components/state-panel/state-panel';
import { whenChanged } from '@shared/presentation/routing/when-changed';

function dayValidator(group: AbstractControl): ValidationErrors | null {
  const value = group.value as { open: boolean; openTime: string; closeTime: string };
  return !value.open || (isValidClockTime(value.openTime) && isValidClockTime(value.closeTime)) ? null : { time: true };
}

/** Store opening hours (US26), in the store time zone; days left closed are not sent. */
@Component({
  imports: [ReactiveFormsModule, TranslatePipe, ErrorNotice, StatePanel],
  selector: 'app-opening-hours-view',
  styleUrl: './opening-hours.css',
  templateUrl: './opening-hours.html',
})
export class OpeningHoursView {
  readonly storeId = input.required<string>();
  protected readonly store = inject(AnalyticsStore);
  protected readonly days = DAYS_OF_WEEK;
  private readonly fb = inject(NonNullableFormBuilder);
  protected readonly form = this.fb.group({
    days: this.fb.array(
      DAYS_OF_WEEK.map(() => this.fb.group({ open: [false], openTime: ['08:00'], closeTime: ['22:00'] }, { validators: dayValidator })),
    ),
  });

  constructor() {
    whenChanged(this.storeId, (storeId) => this.store.loadOpeningHours(storeId));
    effect(() => {
      const hours = this.store.openingHours.data();
      if (hours === null) {
        return;
      }
      DAYS_OF_WEEK.forEach((name, index) => {
        const day = hours.days.find((item) => item.dayOfWeek === name);
        this.form.controls.days.at(index).setValue(
          day ? { open: true, openTime: day.openTime, closeTime: day.closeTime } : { open: false, openTime: '08:00', closeTime: '22:00' },
        );
      });
    });
  }

  protected save(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const days: OpeningDay[] = this.form.getRawValue().days.flatMap((day, index) => {
      const dayOfWeek: DayOfWeek | undefined = DAYS_OF_WEEK[index];
      return day.open && dayOfWeek ? [{ dayOfWeek, openTime: day.openTime, closeTime: day.closeTime }] : [];
    });
    this.store.saveOpeningHours(this.storeId(), days);
  }
}
