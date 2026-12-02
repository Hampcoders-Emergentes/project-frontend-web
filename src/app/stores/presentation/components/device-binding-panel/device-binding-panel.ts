import { Component, effect, inject, input, output, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import type { AppError } from '@shared/application/app-error';
import type { DeviceBinding } from '@stores/domain/model/store-hierarchy';
import type { Device } from '@stores/domain/model/device';
import { Dialog } from '@shared/presentation/components/dialog/dialog';
import { ErrorNotice } from '@shared/presentation/components/error-notice/error-notice';
import { Icon } from '@shared/presentation/components/icon/icon';
import { applyServerFieldErrors } from '@shared/presentation/forms/server-field-errors';
import { LocalizedDatePipe } from '@shared/presentation/pipes/localized-date.pipe';

/** Sensor link request: an active registered device id. */
export interface BindingRequest {
  readonly deviceId: string;
}

/**
 * Shows the current sensor binding or a form to create it.
 */
@Component({
  imports: [ReactiveFormsModule, RouterLink, TranslatePipe, Dialog, ErrorNotice, Icon, LocalizedDatePipe],
  selector: 'app-device-binding-panel',
  styleUrl: './device-binding-panel.css',
  templateUrl: './device-binding-panel.html',
})
export class DeviceBindingPanel {
  readonly storeId = input.required<string>();
  readonly binding = input<DeviceBinding | null>(null);
  readonly devices = input<readonly Device[]>([]);
  readonly submitting = input(false);
  readonly error = input<AppError | null>(null);
  /** Emits once the user confirmed the binding. */
  readonly bind = output<BindingRequest>();
  readonly unbind = output<void>();

  protected readonly confirming = signal(false);
  protected readonly confirmingUnbind = signal(false);
  protected readonly form = inject(NonNullableFormBuilder).group({
    deviceId: ['', [Validators.required, Validators.pattern(/\S/)]],
  });

  constructor() {
    effect(() => applyServerFieldErrors(this.form, this.error()));
    effect(() => {
      if (this.binding() !== null) {
        this.confirming.set(false);
      }
    });
  }

  protected requestConfirmation(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.confirming.set(true);
  }

  protected confirm(): void {
    const { deviceId } = this.form.getRawValue();
    this.confirming.set(false);
    this.bind.emit({ deviceId: deviceId.trim() });
  }

  /** Translated message of a binding failure that is specific to this workflow. */
  protected messageKey(failure: AppError): string | null {
    switch (failure.status) {
      case 403:
        return 'stores.binding.errors.forbidden';
      case 409:
        return 'stores.binding.errors.conflict';
      default:
        return null;
    }
  }
}
