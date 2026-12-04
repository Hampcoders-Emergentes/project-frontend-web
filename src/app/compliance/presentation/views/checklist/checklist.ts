import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { type FormControl, type FormGroup, NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { ComplianceStore } from '@compliance/application/compliance.store';
import {
  CHECKLIST_LIMITS,
  CHECKLIST_RESULTS,
  checklistItemProblem,
  INSPECTOR_LIMITS,
  type ChecklistInspector,
  type ChecklistResult,
  type ChecklistStatus,
  type WeeklyChecklist,
} from '@compliance/domain/model/compliance';
import { ChecklistInspectors, INSPECTOR_ERROR_MESSAGES, type InspectorSaveRequest } from '@compliance/presentation/components/checklist-inspectors/checklist-inspectors';
import { Dialog } from '@shared/presentation/components/dialog/dialog';
import { ErrorNotice } from '@shared/presentation/components/error-notice/error-notice';
import { Pagination } from '@shared/presentation/components/pagination/pagination';
import { StatePanel } from '@shared/presentation/components/state-panel/state-panel';
import { toDateInputValue } from '@shared/presentation/forms/date-input';
import { LocalizedDatePipe } from '@shared/presentation/pipes/localized-date.pipe';
import { redirectOnStoreNotFound } from '@shared/presentation/routing/store-not-found';
import { whenChanged } from '@shared/presentation/routing/when-changed';

/** Value of the inspector selector for "someone not saved yet". */
const OTHER_INSPECTOR = '__other__';

type ItemGroup = FormGroup<{ code: FormControl<string>; label: FormControl<string>; result: FormControl<ChecklistResult | ''>; notes: FormControl<string> }>;

/**
 * Weekly 13-point OHS checklist (US30): save a draft (re-saving updates it) or submit, which locks it.
 * Every save carries an `Idempotency-Key`, reused only when the same submission is retried.
 */
@Component({
  imports: [ReactiveFormsModule, TranslatePipe, ChecklistInspectors, Dialog, ErrorNotice, StatePanel, LocalizedDatePipe, Pagination],
  selector: 'app-compliance-checklist-view',
  styleUrl: './checklist.css',
  templateUrl: './checklist.html',
})
export class ComplianceChecklistView {
  readonly storeId = input.required<string>();
  protected readonly store = inject(ComplianceStore);
  private readonly translate = inject(TranslateService);
  protected readonly results = CHECKLIST_RESULTS;

  /** Items with a result, so the inspector sees what is left before submitting. */
  protected answeredCount(): number {
    return this.form.controls.items.controls.filter((item) => item.controls.result.value !== '').length;
  }
  protected readonly limits = CHECKLIST_LIMITS;
  protected readonly inspectorLimits = INSPECTOR_LIMITS;
  protected readonly inspectorErrorMessages = INSPECTOR_ERROR_MESSAGES;
  protected readonly otherInspector = OTHER_INSPECTOR;
  protected readonly inspectors = computed(() => this.store.inspectors.data() ?? []);
  /** Whether the inspector is typed by hand instead of chosen from the saved ones. */
  protected readonly manualInspector = signal(true);
  protected readonly draftId = signal<string | null>(null);
  protected readonly confirmingSubmit = signal(false);
  protected readonly incompleteSubmission = signal<readonly string[]>([]);
  protected readonly page = signal(1);

  private readonly fb = inject(NonNullableFormBuilder);
  protected readonly form = this.fb.group({
    inspector: [OTHER_INSPECTOR],
    inspectorStaffId: ['', [Validators.required, Validators.pattern(/\S/), Validators.maxLength(INSPECTOR_LIMITS.staffCodeMax)]],
    inspectorName: ['', [Validators.required, Validators.pattern(/\S/), Validators.minLength(INSPECTOR_LIMITS.fullNameMin), Validators.maxLength(INSPECTOR_LIMITS.fullNameMax)]],
    weekOf: [toDateInputValue(new Date())],
    observations: ['', Validators.maxLength(CHECKLIST_LIMITS.observationsMax)],
    items: this.fb.array<ItemGroup>([]),
  });

  constructor() {
    whenChanged(this.storeId, (storeId) => {
      this.setDraft(null);
      this.incompleteSubmission.set([]);
      this.form.controls.inspector.markAsPristine();
      this.store.loadChecklistData(storeId);
    });
    effect(() => {
      const template = this.store.template.data();
      if (template !== null && this.form.controls.items.length === 0) {
        template.forEach((item) =>
          this.form.controls.items.push(
            this.fb.group({
              code: [item.code],
              label: [item.label],
              result: this.fb.control<ChecklistResult | ''>(''),
              notes: [''],
            }),
          ),
        );
      }
    });
    redirectOnStoreNotFound(this.store.template.error);

    this.form.controls.inspector.valueChanges.pipe(takeUntilDestroyed()).subscribe((choice) => this.syncManualInspector(choice));
    // Starts on the store's default inspector (or the first saved one) until the user chooses someone else.
    effect(() => {
      const saved = this.inspectors();
      if (this.draftId() !== null || this.form.controls.inspector.dirty) {
        return;
      }
      const preferred = saved.find((inspector) => inspector.isDefault) ?? saved[0];
      this.form.controls.inspector.setValue(preferred?.id ?? OTHER_INSPECTOR);
    });
  }

  /** The week is fixed once a draft exists: the API applies `weekOf` only when a checklist is created. */
  private setDraft(id: string | null): void {
    this.draftId.set(id);
    if (id === null) {
      this.form.controls.weekOf.enable({ emitEvent: false });
    } else {
      this.form.controls.weekOf.disable({ emitEvent: false });
    }
  }

  /** Only a hand-typed inspector needs its code and name to be valid. */
  private syncManualInspector(choice: string): void {
    const manual = choice === OTHER_INSPECTOR;
    this.manualInspector.set(manual);
    for (const control of [this.form.controls.inspectorStaffId, this.form.controls.inspectorName]) {
      if (manual) {
        control.enable({ emitEvent: false });
      } else {
        control.disable({ emitEvent: false });
      }
    }
  }

  private selectInspector(choice: string): void {
    this.form.controls.inspector.setValue(choice);
    this.form.controls.inspector.markAsDirty();
  }

  /** Saves the hand-typed inspector so it can be chosen in later checklists, and selects it. */
  protected saveTypedInspector(): void {
    const { inspectorStaffId, inspectorName } = this.form.controls;
    if (inspectorStaffId.invalid || inspectorName.invalid) {
      inspectorStaffId.markAsTouched();
      inspectorName.markAsTouched();
      return;
    }
    this.store.saveInspector(
      this.storeId(),
      null,
      { staffCode: inspectorStaffId.value, fullName: inspectorName.value, jobTitle: null, isDefault: false },
      (saved) => this.selectInspector(saved.id),
    );
  }

  protected saveInspector(request: InspectorSaveRequest): void {
    this.store.saveInspector(this.storeId(), request.id, request.draft, () => undefined);
  }

  protected makeDefault(inspector: ChecklistInspector): void {
    this.store.saveInspector(
      this.storeId(),
      inspector.id,
      { staffCode: inspector.staffCode, fullName: inspector.fullName, jobTitle: inspector.jobTitle, isDefault: true },
      () => undefined,
    );
  }

  protected removeInspector(inspector: ChecklistInspector): void {
    this.store.deleteInspector(this.storeId(), inspector.id, () => {
      if (this.form.controls.inspector.value === inspector.id) {
        this.form.controls.inspector.reset(OTHER_INSPECTOR);
      }
    });
  }

  /** The item text in the active language; the API's English label is only the fallback for an unknown code. */
  protected itemLabel(group: ItemGroup): string {
    const key = `compliance.checklist.items.${group.controls.code.value}`;
    const translated = this.translate.instant(key);
    return translated === key ? group.controls.label.value : translated;
  }

  protected itemProblem(group: ItemGroup): string | null {
    const value = group.getRawValue();
    const problem = checklistItemProblem({ code: value.code, result: value.result === '' ? null : value.result, notes: value.notes });
    return problem === null ? null : `compliance.checklist.problems.${problem}`;
  }

  protected showItemProblem(group: ItemGroup): boolean {
    return (group.touched || this.incompleteSubmission().includes(group.controls.code.value) || this.incompleteSubmission().includes(`${group.controls.code.value}.notes`)) && this.itemProblem(group) !== null;
  }

  /** Continues editing an existing draft. */
  protected editDraft(checklist: WeeklyChecklist): void {
    this.setDraft(checklist.id);
    this.form.patchValue({
      inspectorStaffId: checklist.inspectorStaffId,
      inspectorName: checklist.inspectorName,
      weekOf: checklist.weekStartDate,
      observations: checklist.observations ?? '',
    });
    // A draft keeps the inspector it was signed with: the matching saved one, or typed by hand.
    const match = this.inspectors().find((inspector) => inspector.staffCode.toLowerCase() === checklist.inspectorStaffId.toLowerCase());
    this.selectInspector(match?.id ?? OTHER_INSPECTOR);
    this.form.controls.items.controls.forEach((group) => {
      const saved = checklist.items.find((item) => item.code === group.controls.code.value);
      const result = CHECKLIST_RESULTS.find((r) => r === saved?.result) ?? '';
      group.patchValue({ result, notes: saved?.notes ?? '' });
    });
  }

  protected save(status: ChecklistStatus): void {
    this.incompleteSubmission.set([]);
    const invalidItems = this.form.controls.items.controls.some((group) => this.itemProblem(group) === 'notesTooLong');
    if (this.form.invalid || invalidItems) {
      this.form.markAllAsTouched();
      return;
    }
    if (status === 'SUBMITTED' && !this.confirmingSubmit()) {
      this.confirmingSubmit.set(true);
      return;
    }
    this.confirmingSubmit.set(false);
    const raw = this.form.getRawValue();
    const savedInspectorId = raw.inspector === OTHER_INSPECTOR ? null : raw.inspector;
    this.store.saveChecklist(
      this.storeId(),
      {
        checklistId: this.draftId(),
        inspectorId: savedInspectorId,
        inspectorStaffId: savedInspectorId === null ? raw.inspectorStaffId.trim() : null,
        inspectorName: savedInspectorId === null ? raw.inspectorName.trim() : null,
        weekOf: raw.weekOf === '' ? null : raw.weekOf,
        observations: raw.observations.trim() === '' ? null : raw.observations.trim(),
        status,
        items: raw.items.filter((item) => item.result !== '').map((item) => ({
          code: item.code,
          result: item.result as ChecklistResult,
          notes: item.notes.trim() === '' ? null : item.notes.trim(),
        })),
      },
      (saved) => {
        this.setDraft(saved.status === 'DRAFT' ? saved.id : null);
        this.incompleteSubmission.set(saved.submissionRequested && saved.status === 'DRAFT' ? saved.missingFields : []);
      },
    );
  }

  protected goToPage(page: number): void {
    this.page.set(page);
    this.store.loadChecklists(this.storeId(), this.page());
  }
}
