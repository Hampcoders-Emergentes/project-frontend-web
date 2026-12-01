import { Component, inject, input, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { TechnicianDirectoryStore } from '@alerts/application/technician-directory.store';
import { TECHNICIAN_SPECIALTIES, type Technician, type TechnicianDraft } from '@alerts/domain/model/technician';
import { ErrorNotice } from '@shared/presentation/components/error-notice/error-notice';
import { StatePanel } from '@shared/presentation/components/state-panel/state-panel';
import { whenChanged } from '@shared/presentation/routing/when-changed';

@Component({
  selector: 'app-technician-directory-view',
  imports: [ReactiveFormsModule, RouterLink, TranslatePipe, ErrorNotice, StatePanel],
  template: `
    <div class="ui-stack">
      <header class="ui-page-header">
        <div><h1 class="ui-page-header__title">{{ 'alerts.technicians.title' | translate }}</h1>
          <p class="ui-page-header__subtitle">{{ 'alerts.technicians.subtitle' | translate }}</p></div>
        <div class="ui-actions"><a class="ui-button ui-button--secondary" [routerLink]="['/stores', storeId(), 'alerts']">{{ 'alerts.title' | translate }}</a>
          <button class="ui-button" type="button" (click)="formOpen.set(true)">{{ 'alerts.technicians.add' | translate }}</button></div>
      </header>
      @if (directory.mutation.error(); as failure) { <app-error-notice [error]="failure" /> }
      @if (directory.technicians.initialLoading()) { <app-state-panel kind="loading" [heading]="'shared.states.loading' | translate" /> }
      @else if (directory.technicians.error(); as failure) { <app-error-notice [error]="failure" [retryable]="true" (retry)="directory.load(storeId())" /> }
      @else if (directory.technicians.data(); as technicians) {
        @if (technicians.length === 0) { <app-state-panel kind="empty" [heading]="'alerts.technicians.empty' | translate" /> }
        <ul class="ui-list ui-stack" role="list">
          @for (technician of technicians; track technician.id) {
            <li class="ui-card ui-stack">
              <h2>{{ technician.fullName }}</h2>
              <p>{{ 'alerts.technicians.specialties.' + technician.specialty | translate }} · {{ technician.phone || technician.email }}</p>
              <p>{{ (technician.isAvailable ? 'alerts.technicians.available' : 'alerts.technicians.unavailable') | translate }}</p>
              <div class="ui-actions">
                <button class="ui-button ui-button--secondary" type="button" (click)="edit(technician)">{{ 'alerts.technicians.edit' | translate }}</button>
                <button class="ui-button ui-button--secondary" type="button" [disabled]="directory.mutation.submitting()" (click)="directory.setAvailability(storeId(), technician.id, !technician.isAvailable)">{{ (technician.isAvailable ? 'alerts.technicians.markUnavailable' : 'alerts.technicians.markAvailable') | translate }}</button>
                <button class="ui-button ui-button--secondary" type="button" (click)="removingId.set(technician.id)">{{ 'alerts.technicians.remove' | translate }}</button>
              </div>
            </li>
          }
        </ul>
      }
      @if (formOpen()) {
      <section class="ui-card ui-stack">
        <h2>{{ (editingId() ? 'alerts.technicians.edit' : 'alerts.technicians.add') | translate }}</h2>
        <form class="ui-form" [formGroup]="form" (ngSubmit)="save()">
          <div class="ui-form-grid">
            <div class="ui-field"><label class="ui-field__label" for="tech-name">{{ 'alerts.technicians.name' | translate }}</label>
              <input class="ui-input" id="tech-name" formControlName="fullName" [attr.aria-invalid]="form.controls.fullName.invalid && form.controls.fullName.touched || null" /></div>
            <div class="ui-field"><label class="ui-field__label" for="tech-specialty">{{ 'alerts.technicians.specialty' | translate }}</label>
              <select class="ui-input" id="tech-specialty" formControlName="specialty">
                @for (specialty of specialties; track specialty) { <option [value]="specialty">{{ 'alerts.technicians.specialties.' + specialty | translate }}</option> }
              </select></div>
            <div class="ui-field"><label class="ui-field__label" for="tech-phone">{{ 'alerts.technicians.phone' | translate }}</label>
              <input class="ui-input" id="tech-phone" formControlName="phone" type="tel" /></div>
            <div class="ui-field"><label class="ui-field__label" for="tech-email">{{ 'alerts.technicians.email' | translate }}</label>
              <input class="ui-input" id="tech-email" formControlName="email" type="email" /></div>
            <div class="ui-field"><label class="ui-field__label" for="tech-company">{{ 'alerts.technicians.company' | translate }}</label>
              <input class="ui-input" id="tech-company" formControlName="company" /></div>
            <div class="ui-field"><label class="ui-field__label" for="tech-cert">{{ 'alerts.technicians.certificationNumber' | translate }}</label>
              <input class="ui-input" id="tech-cert" formControlName="certificationNumber" /></div>
            <div class="ui-field"><label class="ui-field__label" for="tech-expiry">{{ 'alerts.technicians.certificationExpiresOn' | translate }}</label>
              <input class="ui-input" id="tech-expiry" formControlName="certificationExpiresOn" type="date" /></div>
          </div>
          @if (form.invalid && form.touched) { <p class="ui-field__error">{{ 'alerts.technicians.invalid' | translate }}</p> }
          <div class="ui-actions">
            <button class="ui-button" type="submit" [disabled]="directory.mutation.submitting()">{{ 'shared.actions.save' | translate }}</button>
            @if (editingId()) { <button class="ui-button ui-button--secondary" type="button" (click)="cancelEdit()">{{ 'shared.actions.cancel' | translate }}</button> }
          </div>
        </form>
      </section>
      }
      @if (removingId(); as id) {
        <section class="ui-card ui-stack" role="alertdialog" aria-labelledby="tech-remove-title">
          <h2 id="tech-remove-title">{{ 'alerts.technicians.removeTitle' | translate }}</h2>
          <div class="ui-actions">
            <button class="ui-button ui-button--secondary" type="button" (click)="removingId.set(null)">{{ 'shared.actions.cancel' | translate }}</button>
            <button class="ui-button" type="button" (click)="directory.remove(storeId(), id); removingId.set(null)">{{ 'alerts.technicians.remove' | translate }}</button>
          </div>
        </section>
      }
    </div>
  `,
})
export class TechnicianDirectoryView {
  readonly storeId = input.required<string>();
  protected readonly directory = inject(TechnicianDirectoryStore);
  protected readonly specialties = TECHNICIAN_SPECIALTIES;
  protected readonly editingId = signal<string | null>(null);
  protected readonly removingId = signal<string | null>(null);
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
