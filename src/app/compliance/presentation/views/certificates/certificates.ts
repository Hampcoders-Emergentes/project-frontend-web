import { Component, computed, ElementRef, effect, inject, input, signal, viewChild } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { TranslatePipe } from '@ngx-translate/core';
import { EXPIRATION_WINDOW_DAYS, ComplianceStore } from '@compliance/application/compliance.store';
import {
  certificateDatesProblem,
  type CertificateUrgency,
  isDocumentUrl,
} from '@compliance/domain/model/compliance';
import { ErrorNotice } from '@shared/presentation/components/error-notice/error-notice';
import { StatePanel } from '@shared/presentation/components/state-panel/state-panel';
import { StatusTag, type StatusAppearance } from '@shared/presentation/components/status-tag/status-tag';
import { fromLocalInputValue } from '@shared/presentation/forms/date-input';
import { applyServerFieldErrors } from '@shared/presentation/forms/server-field-errors';
import { LocalizedDatePipe } from '@shared/presentation/pipes/localized-date.pipe';
import { whenChanged } from '@shared/presentation/routing/when-changed';

const URGENCY_APPEARANCE: Readonly<Record<CertificateUrgency, StatusAppearance>> = {
  VALID: { tone: 'success', icon: 'file-check' },
  EXPIRES_WITHIN_30_DAYS: { tone: 'warning', icon: 'clock' },
  EXPIRES_WITHIN_15_DAYS: { tone: 'warning', icon: 'alert-triangle' },
  EXPIRED: { tone: 'critical', icon: 'alert-octagon' },
};

/**
 * Maintenance certificates (US32) and upcoming expirations (US33).
 */
@Component({
  imports: [ReactiveFormsModule, TranslatePipe, ErrorNotice, StatePanel, StatusTag, LocalizedDatePipe],
  selector: 'app-certificates-view',
  styleUrl: './certificates.css',
  templateUrl: './certificates.html',
})
export class CertificatesView {
  readonly storeId = input.required<string>();
  protected readonly store = inject(ComplianceStore);
  protected readonly urgency = URGENCY_APPEARANCE;
  protected readonly windowDays = EXPIRATION_WINDOW_DAYS;
  protected readonly selectedEquipmentId = signal<string>('');
  protected readonly datesProblem = signal<string | null>(null);
  /** The document is either an uploaded file or a link, never both. */
  protected readonly documentSource = signal<'file' | 'url'>('file');
  private readonly certSection = viewChild<ElementRef<HTMLElement>>('certSection');
  protected readonly selectedFile = signal<File | null>(null);
  protected readonly fileProblem = signal<string | null>(null);
  private readonly fileInput = viewChild<ElementRef<HTMLInputElement>>('fileInput');

  /** Name of the equipment chosen in the selector, to say what the form registers a certificate for. */
  protected readonly selectedEquipmentName = computed(
    () => this.store.equipment.data()?.find((e) => e.equipmentId === this.selectedEquipmentId())?.equipmentName ?? null,
  );
  protected readonly limits = { technicianMax: 120, numberMax: 60, descriptionMax: 1000, urlMax: 500 } as const;

  protected readonly form = inject(NonNullableFormBuilder).group({
    technicianName: ['', [Validators.required, Validators.pattern(/\S/)]],
    certificationNumber: ['', [Validators.required, Validators.pattern(/\S/)]],
    workDescription: [''],
    issuedAt: ['', Validators.required],
    expiresAt: ['', Validators.required],
    documentFileUrl: [''],
  });

  constructor() {
    whenChanged(this.storeId, (storeId) => {
      this.store.loadEquipment(storeId);
      this.store.loadExpirations(storeId);
    });
    effect(() => applyServerFieldErrors(this.form, this.store.certificateState.error()));
  }

  protected selectEquipment(event: Event): void {
    this.showEquipment((event.target as HTMLSelectElement).value);
  }

  /** Opens the certificates of an equipment from the expirations list and moves the focus there. */
  protected chooseEquipment(id: string): void {
    this.showEquipment(id);
    const section = this.certSection()?.nativeElement;
    section?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    section?.querySelector<HTMLElement>('#cert-title')?.focus({ preventScroll: true });
  }

  protected setDocumentSource(source: 'file' | 'url'): void {
    this.documentSource.set(source);
    this.form.controls.documentFileUrl.setValue('');
    this.selectedFile.set(null);
    this.fileProblem.set(null);
  }

  private showEquipment(id: string): void {
    this.selectedEquipmentId.set(id);
    this.store.certificateState.clear();
    if (id !== '') {
      this.store.loadCertificates(this.storeId(), id, 1);
    }
  }

  protected urlInvalid(): boolean {
    const value = this.form.controls.documentFileUrl.value;
    return this.selectedFile() === null && value.trim() !== '' && !isDocumentUrl(value);
  }

  protected selectFile(event: Event): void {
    const file = (event.target as HTMLInputElement).files?.[0] ?? null;
    this.selectedFile.set(file);
    this.fileProblem.set(file === null ? null : file.size > 10 * 1024 * 1024 ? 'compliance.certificates.fileTooLarge' : !/^(application\/pdf|image\/(jpeg|png|webp))$/.test(file.type) || !/\.(pdf|jpe?g|png|webp)$/i.test(file.name) ? 'compliance.certificates.fileUnsupported' : null);
  }

  protected register(): void {
    const raw = this.form.getRawValue();
    const issuedAt = fromLocalInputValue(raw.issuedAt);
    const expiresAt = fromLocalInputValue(raw.expiresAt);
    const problem = issuedAt === null || expiresAt === null ? null : certificateDatesProblem(issuedAt, expiresAt);
    this.datesProblem.set(problem === null ? null : `compliance.certificates.problems.${problem}`);
    this.form.markAllAsTouched();
    if (this.form.invalid || problem !== null || this.urlInvalid() || this.fileProblem() !== null || (this.selectedFile() !== null && raw.documentFileUrl.trim() !== '') || issuedAt === null || expiresAt === null || this.selectedEquipmentId() === '') {
      return;
    }
    this.store.registerCertificate(
      this.storeId(),
      this.selectedEquipmentId(),
      {
        technicianName: raw.technicianName.trim(),
        certificationNumber: raw.certificationNumber.trim(),
        workDescription: raw.workDescription.trim() === '' ? null : raw.workDescription.trim(),
        issuedAt,
        expiresAt,
        documentFileUrl: raw.documentFileUrl.trim() === '' ? null : raw.documentFileUrl.trim(),
        file: this.selectedFile(),
      },
      () => { this.form.reset(); this.selectedFile.set(null); this.fileProblem.set(null); const input = this.fileInput(); if (input) input.nativeElement.value = ''; },
    );
  }
}
