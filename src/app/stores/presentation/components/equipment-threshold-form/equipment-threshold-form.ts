import { Component, effect, inject, input, output } from '@angular/core';
import { type AbstractControl, NonNullableFormBuilder, ReactiveFormsModule, type ValidationErrors } from '@angular/forms';
import { TranslatePipe } from '@ngx-translate/core';
import type { AppError } from '@shared/application/app-error';
import {
  type ElectricalThresholds,
  type ThresholdValues,
  THRESHOLD_FIELDS,
  type ThresholdField,
  thresholdProblem,
} from '@stores/domain/model/equipment-safety';
import { ErrorNotice } from '@shared/presentation/components/error-notice/error-notice';
import { applyServerFieldErrors } from '@shared/presentation/forms/server-field-errors';

function thresholdValidator(field: ThresholdField) {
  return (control: AbstractControl<number | null>): ValidationErrors | null => {
    const problem = thresholdProblem(field, control.value);
    return problem === null ? null : { [problem]: true };
  };
}

/**
 * Electrical and temperature thresholds; response-only default metadata stays out of PUT bodies.
 */
@Component({
  imports: [ReactiveFormsModule, TranslatePipe, ErrorNotice],
  selector: 'app-equipment-threshold-form',
  styleUrl: './equipment-threshold-form.css',
  templateUrl: './equipment-threshold-form.html',
})
export class EquipmentThresholdForm {
  readonly thresholds = input<ElectricalThresholds | null>(null);
  readonly submitting = input(false);
  readonly error = input<AppError | null>(null);
  readonly saved = input(false);
  readonly save = output<ThresholdValues>();

  protected readonly fields = THRESHOLD_FIELDS;
  private readonly fb = inject(NonNullableFormBuilder);
  private control(field: ThresholdField) {
    return this.fb.control<number | null>(null, thresholdValidator(field));
  }

  protected readonly form = this.fb.group({
    nominalVoltage: this.control('nominalVoltage'),
    maxConsumptionWatts: this.control('maxConsumptionWatts'),
    maxCurrentAmps: this.control('maxCurrentAmps'),
    minPowerFactor: this.control('minPowerFactor'),
    nominalFrequency: this.control('nominalFrequency'),
    disconnectionThresholdMin: this.control('disconnectionThresholdMin'),
    normalLimitAmps: this.control('normalLimitAmps'),
    alertLimitAmps: this.control('alertLimitAmps'),
    warningTemperatureCelsius: this.control('warningTemperatureCelsius'),
    maxTemperatureCelsius: this.control('maxTemperatureCelsius'),
  });

  constructor() {
    effect(() => {
      const thresholds = this.thresholds();
      if (thresholds !== null) {
        this.form.reset({ ...thresholds });
      }
    });
    effect(() => applyServerFieldErrors(this.form, this.error()));
  }

  protected invalid(field: ThresholdField): boolean {
    const control = this.form.controls[field];
    return control.invalid && control.touched;
  }

  protected errorText(field: ThresholdField): string {
    const control = this.form.controls[field];
    if (control.hasError('server')) {
      return 'stores.thresholds.serverRejected';
    }
    if (control.hasError('range')) {
      return field === 'minPowerFactor' ? 'stores.thresholds.powerFactorRange'
        : field === 'warningTemperatureCelsius' || field === 'maxTemperatureCelsius'
          ? 'stores.thresholds.temperatureRange' : 'stores.thresholds.nonNegative';
    }
    return 'shared.validation.required';
  }

  protected submit(): void {
    if (this.form.invalid || this.temperatureOrderInvalid()) {
      this.form.markAllAsTouched();
      return;
    }
    const raw = this.form.getRawValue();
    this.save.emit({
      nominalVoltage: Number(raw.nominalVoltage),
      maxConsumptionWatts: Number(raw.maxConsumptionWatts),
      maxCurrentAmps: Number(raw.maxCurrentAmps),
      minPowerFactor: Number(raw.minPowerFactor),
      nominalFrequency: Number(raw.nominalFrequency),
      disconnectionThresholdMin: Number(raw.disconnectionThresholdMin),
      normalLimitAmps: Number(raw.normalLimitAmps),
      alertLimitAmps: Number(raw.alertLimitAmps),
      warningTemperatureCelsius: Number(raw.warningTemperatureCelsius),
      maxTemperatureCelsius: Number(raw.maxTemperatureCelsius),
    });
  }

  protected temperatureOrderInvalid(): boolean {
    const warning = this.form.controls.warningTemperatureCelsius.value;
    const maximum = this.form.controls.maxTemperatureCelsius.value;
    return warning !== null && maximum !== null && maximum <= warning;
  }
}
