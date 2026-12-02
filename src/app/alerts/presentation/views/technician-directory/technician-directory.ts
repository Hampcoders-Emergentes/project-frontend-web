import { Component, inject, input, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { TechnicianDirectoryStore } from '@alerts/application/technician-directory.store';
import { TECHNICIAN_SPECIALTIES, type Technician, type TechnicianDraft } from '@alerts/domain/model/technician';
import { ErrorNotice } from '@shared/presentation/components/error-notice/error-notice';
import { Dialog } from '@shared/presentation/components/dialog/dialog';
import { StatePanel } from '@shared/presentation/components/state-panel/state-panel';
import { StatusTag, type StatusAppearance } from '@shared/presentation/components/status-tag/status-tag';
import { whenChanged } from '@shared/presentation/routing/when-changed';

@Component({
  selector: 'app-technician-directory-view',
  imports: [ReactiveFormsModule, RouterLink, TranslatePipe, Dialog, ErrorNotice, StatePanel, StatusTag],
  styleUrl: './technician-directory.css',
  templateUrl: './technician-directory.html',
})
export class TechnicianDirectoryView {
  readonly storeId = input.required<string>();
  protected readonly directory = inject(TechnicianDirectoryStore);
  protected readonly specialties = TECHNICIAN_SPECIALTIES;
  protected readonly editingId = signal<string | null>(null);
  protected readonly removing = signal<Technician | null>(null);
  protected readonly availableAppearance: StatusAppearance = { tone: 'success', icon: 'circle-check' };
  protected readonly unavailableAppearance: StatusAppearance = { tone: 'neutral', icon: 'player-pause' };
  protected readonly formOpen = signal(false);
  protected readonly form = inject(NonNullableFormBuilder).group({
    fullName: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(120)]],
    specialty: ['ELECTRICAL'], phone: [''], email: [''], company: [''], certificationNumber: [''], certificationExpiresOn: [''],
  });

  constructor() { whenChanged(this.storeId, (storeId) => this.directory.load(storeId)); }

  protected edit(technician: Technician): void {
    this.formOpen.set(true);
    this.editingId.set(technician.id);
    this.form.setValue({ fullName: technician.fullName, specialty: technician.specialty,
      phone: technician.phone ?? '', email: technician.email ?? '', company: technician.company ?? '',
      certificationNumber: technician.certificationNumber ?? '', certificationExpiresOn: technician.certificationExpiresOn ?? '' });
  }

  protected openCreate(): void {
    this.editingId.set(null);
    this.form.reset();
    this.formOpen.set(true);
  }

  /** The API needs a phone or an email to reach the technician. */
  protected hasContact(): boolean {
    return this.form.controls.phone.value.trim() !== '' || this.form.controls.email.value.trim() !== '';
  }

  protected cancelEdit(): void { this.editingId.set(null); this.formOpen.set(false); this.form.reset(); }

  protected save(): void {
    if (this.form.invalid || (!this.form.controls.phone.value.trim() && !this.form.controls.email.value.trim())) {
      this.form.markAllAsTouched(); return;
    }
    const raw = this.form.getRawValue();
    const draft: TechnicianDraft = {
      fullName: raw.fullName.trim(),
      specialty: TECHNICIAN_SPECIALTIES.find((value) => value === raw.specialty) ?? 'ELECTRICAL',
      phone: raw.phone.trim() || null, email: raw.email.trim() || null, company: raw.company.trim() || null,
      certificationNumber: raw.certificationNumber.trim() || null,
      certificationExpiresOn: raw.certificationExpiresOn || null,
    };
    const id = this.editingId();
    if (id === null) this.directory.create(this.storeId(), draft, () => this.cancelEdit());
    else this.directory.update(this.storeId(), id, draft, () => this.cancelEdit());
  }
}
