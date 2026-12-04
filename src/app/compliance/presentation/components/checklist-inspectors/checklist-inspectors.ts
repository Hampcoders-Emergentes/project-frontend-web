import { Component, effect, inject, input, output, signal, untracked } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { TranslatePipe } from '@ngx-translate/core';
import type { ErrorCodeMessages } from '@shared/application/app-error';
import { Dialog } from '@shared/presentation/components/dialog/dialog';
import { INSPECTOR_LIMITS, type ChecklistInspector, type ChecklistInspectorDraft } from '@compliance/domain/model/compliance';

/** Translated messages of the inspector-specific error codes. */
export const INSPECTOR_ERROR_MESSAGES: ErrorCodeMessages = {
  INSPECTOR_ALREADY_REGISTERED: 'compliance.inspectors.errors.INSPECTOR_ALREADY_REGISTERED',
  INSPECTOR_LIMIT_REACHED: 'compliance.inspectors.errors.INSPECTOR_LIMIT_REACHED',
};

/** What the form asks to save: `id` null creates an inspector, otherwise replaces it. */
export interface InspectorSaveRequest {
  readonly id: string | null;
  readonly draft: ChecklistInspectorDraft;
}

/**
 * Lists the store's saved inspectors and lets the manager add, edit, set as default and remove them, so the weekly
 * checklist can be filled with one choice. It only renders and emits intent; the parent owns the requests.
 */
@Component({
  imports: [ReactiveFormsModule, TranslatePipe, Dialog],
  selector: 'app-checklist-inspectors',
  styleUrl: './checklist-inspectors.css',
  templateUrl: './checklist-inspectors.html',
})
export class ChecklistInspectors {
  readonly inspectors = input.required<readonly ChecklistInspector[]>();
  readonly submitting = input(false);
  /** Changes whenever a save or removal succeeds, so the form can reset. */
  readonly succeededAt = input<Date | null>(null);
  readonly saveRequested = output<InspectorSaveRequest>();
  readonly makeDefaultRequested = output<ChecklistInspector>();
  readonly removeRequested = output<ChecklistInspector>();

  protected readonly limits = INSPECTOR_LIMITS;
  protected readonly editingId = signal<string | null>(null);
  protected readonly removing = signal<ChecklistInspector | null>(null);
  protected readonly submitted = signal(false);

  protected readonly form = inject(NonNullableFormBuilder).group({
    staffCode: ['', [Validators.required, Validators.pattern(/\S/), Validators.maxLength(INSPECTOR_LIMITS.staffCodeMax)]],
    fullName: ['', [Validators.required, Validators.pattern(/\S/), Validators.minLength(INSPECTOR_LIMITS.fullNameMin), Validators.maxLength(INSPECTOR_LIMITS.fullNameMax)]],
    jobTitle: ['', Validators.maxLength(INSPECTOR_LIMITS.jobTitleMax)],
    isDefault: [false],
  });

  constructor() {
    effect(() => {
      this.succeededAt();
      untracked(() => {
        this.removing.set(null);
        this.resetForm();
      });
    });
  }

  protected edit(inspector: ChecklistInspector): void {
    this.editingId.set(inspector.id);
    this.submitted.set(false);
    this.form.reset({ staffCode: inspector.staffCode, fullName: inspector.fullName, jobTitle: inspector.jobTitle ?? '', isDefault: inspector.isDefault });
  }

  protected cancelEdit(): void {
    this.resetForm();
  }

  protected submit(): void {
    this.submitted.set(true);
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const raw = this.form.getRawValue();
    this.saveRequested.emit({
      id: this.editingId(),
      draft: { staffCode: raw.staffCode, fullName: raw.fullName, jobTitle: raw.jobTitle.trim() === '' ? null : raw.jobTitle, isDefault: raw.isDefault },
    });
  }

  protected confirmRemoval(): void {
    const inspector = this.removing();
    if (inspector !== null) {
      this.removeRequested.emit(inspector);
    }
  }

  private resetForm(): void {
    this.editingId.set(null);
    this.submitted.set(false);
    this.form.reset({ staffCode: '', fullName: '', jobTitle: '', isDefault: false });
  }
}
