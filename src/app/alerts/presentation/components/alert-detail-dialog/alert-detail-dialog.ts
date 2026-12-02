import { Component, inject, input, output } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { TranslatePipe } from '@ngx-translate/core';
import type { AppError } from '@shared/application/app-error';
import { type Alert, type AlertDeliveries, RESOLUTION_NOTES_MAX_LENGTH } from '@alerts/domain/model/alert';
import type { Technician } from '@alerts/domain/model/technician';
import type { AlertEquipmentRef } from '@alerts/application/ports/alert-equipment-directory.port';
import { SEVERITY_APPEARANCE, STATUS_APPEARANCE } from '@alerts/presentation/components/alert-table/alert-table';
import { ReportPhotos } from '@alerts/presentation/components/report-photos/report-photos';
import { Dialog } from '@shared/presentation/components/dialog/dialog';
import { ErrorNotice } from '@shared/presentation/components/error-notice/error-notice';
import { StatusTag } from '@shared/presentation/components/status-tag/status-tag';
import { LocalizedDatePipe } from '@shared/presentation/pipes/localized-date.pipe';
import { AnomalyLabelPipe } from '@shared/presentation/pipes/anomaly-label.pipe';

/** Intent to assign a technician. */
export interface AssignIntent {
  readonly technicianId: string;
}

/**
 * Alert detail and actions allowed for any unresolved alert.
 */
@Component({
  imports: [ReactiveFormsModule, TranslatePipe, Dialog, ErrorNotice, StatusTag, LocalizedDatePipe, AnomalyLabelPipe, ReportPhotos],
  selector: 'app-alert-detail-dialog',
  styleUrl: './alert-detail-dialog.css',
  templateUrl: './alert-detail-dialog.html',
})
export class AlertDetailDialog {
  readonly alert = input.required<Alert>();
  readonly equipment = input<AlertEquipmentRef | null>(null);
  readonly technicians = input<readonly Technician[]>([]);
  readonly deliveries = input<AlertDeliveries | null>(null);
  readonly submitting = input(false);
  readonly error = input<AppError | null>(null);
  readonly closed = output<void>();
  readonly acknowledge = output<void>();
  readonly assign = output<AssignIntent>();
  readonly resolve = output<string>();
  /** Asks to read the alert again, which returns fresh photo links. */
  readonly reloadPhotos = output<void>();
  readonly onDutyChange = output<{ workerCode: string; workerName: string }>();

  protected readonly notesMax = RESOLUTION_NOTES_MAX_LENGTH;
  protected readonly severityAppearance = SEVERITY_APPEARANCE;
  protected readonly statusAppearance = STATUS_APPEARANCE;

  private readonly fb = inject(NonNullableFormBuilder);
  protected readonly assignForm = this.fb.group({
    technicianId: ['', [Validators.required, Validators.pattern(/\S/)]],
  });
  protected readonly resolveForm = this.fb.group({
    notes: ['', Validators.maxLength(RESOLUTION_NOTES_MAX_LENGTH)],
  });
  protected readonly onDutyForm = this.fb.group({ workerCode: ['', [Validators.required, Validators.pattern(/\S/)]],
    workerName: ['', [Validators.required, Validators.pattern(/\S/)]] });

  protected submitOnDuty(): void {
    this.onDutyForm.markAllAsTouched();
    if (this.onDutyForm.invalid) return;
    const raw = this.onDutyForm.getRawValue();
    this.onDutyChange.emit({ workerCode: raw.workerCode.trim(), workerName: raw.workerName.trim() });
  }

  protected submitAssign(): void {
    if (this.assignForm.invalid) {
      this.assignForm.markAllAsTouched();
      return;
    }
    this.assign.emit(this.assignForm.getRawValue());
  }

  protected submitResolve(): void {
    if (this.resolveForm.invalid) {
      this.resolveForm.markAllAsTouched();
      return;
    }
    this.resolve.emit(this.resolveForm.getRawValue().notes);
  }
}
