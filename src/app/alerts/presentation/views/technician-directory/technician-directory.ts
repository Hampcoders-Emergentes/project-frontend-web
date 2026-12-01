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
  template: `
    <div class="ui-stack">
      <header class="ui-page-header">
        <div>
          <p class="text-meta ui-flush"><a [routerLink]="['/stores', storeId(), 'alerts']">{{ 'alerts.title' | translate }}</a></p>
          <h1 class="ui-page-header__title">{{ 'alerts.technicians.title' | translate }}</h1>
          <p class="ui-page-header__subtitle">{{ 'alerts.technicians.subtitle' | translate }}</p>
        </div>
        <button class="ui-button" type="button" (click)="openCreate()">{{ 'alerts.technicians.add' | translate }}</button>
      </header>
      @if (directory.mutation.error(); as failure) { <app-error-notice [error]="failure" /> }
      @if (directory.technicians.initialLoading()) {
        <app-state-panel kind="loading" [heading]="'shared.states.loading' | translate" />
      } @else if (directory.technicians.error(); as failure) {
        <app-error-notice [error]="failure" [retryable]="true" (retry)="directory.load(storeId())" />
      } @else if (directory.technicians.data(); as technicians) {
        @if (technicians.length === 0) {
          <app-state-panel kind="empty" [heading]="'alerts.technicians.empty' | translate" [message]="'alerts.technicians.emptyMessage' | translate">
            <button class="ui-button" type="button" (click)="openCreate()">{{ 'alerts.technicians.add' | translate }}</button>
          </app-state-panel>
        } @else {
          <div class="ui-table-wrap" role="region" tabindex="0" [attr.aria-label]="'alerts.technicians.title' | translate">
            <table class="ui-table">
              <thead><tr>
                <th scope="col">{{ 'alerts.technicians.name' | translate }}</th>
                <th scope="col">{{ 'alerts.technicians.specialty' | translate }}</th>
                <th scope="col">{{ 'alerts.technicians.contact' | translate }}</th>
                <th scope="col">{{ 'alerts.technicians.availability' | translate }}</th>
                <th scope="col"><span class="sr-only">{{ 'shared.labels.actions' | translate }}</span></th>
              </tr></thead>
              <tbody>
                @for (technician of technicians; track technician.id) {
                  <tr>
                    <th scope="row">{{ technician.fullName }}@if (technician.company) { <br /><span class="text-meta">{{ technician.company }}</span> }</th>
                    <td>{{ 'alerts.technicians.specialties.' + technician.specialty | translate }}</td>
                    <td>
                      @if (technician.phone; as phone) { <a [href]="'tel:' + phone">{{ phone }}</a> }
                      @if (technician.phone && technician.email) { <br /> }
                      @if (technician.email; as email) { <a [href]="'mailto:' + email">{{ email }}</a> }
                    </td>
                    <td>
                      <app-status-tag [label]="(technician.isAvailable ? 'alerts.technicians.available' : 'alerts.technicians.unavailable') | translate"
                        [appearance]="technician.isAvailable ? availableAppearance : unavailableAppearance" />
                    </td>
                    <td>
                      <div class="ui-actions">
                        <button class="ui-button ui-button--ghost ui-button--small" type="button" (click)="edit(technician)">{{ 'alerts.technicians.edit' | translate }}<span class="sr-only"> {{ technician.fullName }}</span></button>
                        <button class="ui-button ui-button--ghost ui-button--small" type="button" [disabled]="directory.mutation.submitting()" (click)="directory.setAvailability(storeId(), technician.id, !technician.isAvailable)">{{ (technician.isAvailable ? 'alerts.technicians.markUnavailable' : 'alerts.technicians.markAvailable') | translate }}<span class="sr-only"> {{ technician.fullName }}</span></button>
                        <button class="ui-button ui-button--ghost ui-button--small" type="button" (click)="removing.set(technician)">{{ 'alerts.technicians.remove' | translate }}<span class="sr-only"> {{ technician.fullName }}</span></button>
                      </div>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }
      }

      @if (formOpen()) {
        <app-dialog [heading]="(editingId() ? 'alerts.technicians.edit' : 'alerts.technicians.add') | translate" (closed)="cancelEdit()">
          <form class="ui-form" id="technician-form" [formGroup]="form" (ngSubmit)="save()" novalidate>
            <div class="ui-form-grid">
              <div class="ui-field"><label class="ui-field__label" for="tech-name">{{ 'alerts.technicians.name' | translate }}</label>
                <input class="ui-input" id="tech-name" formControlName="fullName" [attr.aria-invalid]="form.controls.fullName.invalid && form.controls.fullName.touched || null" /></div>
              <div class="ui-field"><label class="ui-field__label" for="tech-specialty">{{ 'alerts.technicians.specialty' | translate }}</label>
                <select class="ui-input" id="tech-specialty" formControlName="specialty">
                  @for (specialty of specialties; track specialty) { <option [value]="specialty">{{ 'alerts.technicians.specialties.' + specialty | translate }}</option> }
                </select></div>
              <div class="ui-field"><label class="ui-field__label" for="tech-phone">{{ 'alerts.technicians.phone' | translate }}</label>
                <input class="ui-input" id="tech-phone" formControlName="phone" type="tel" autocomplete="off" aria-describedby="tech-contact-hint" /></div>
              <div class="ui-field"><label class="ui-field__label" for="tech-email">{{ 'alerts.technicians.email' | translate }}</label>
                <input class="ui-input" id="tech-email" formControlName="email" type="email" autocomplete="off" aria-describedby="tech-contact-hint" /></div>
              <p class="ui-field__hint ui-field--full" id="tech-contact-hint">{{ 'alerts.technicians.contactHint' | translate }}</p>
              <div class="ui-field"><label class="ui-field__label" for="tech-company">{{ 'alerts.technicians.company' | translate }}</label>
                <input class="ui-input" id="tech-company" formControlName="company" /></div>
              <div class="ui-field"><label class="ui-field__label" for="tech-cert">{{ 'alerts.technicians.certificationNumber' | translate }}</label>
                <input class="ui-input" id="tech-cert" formControlName="certificationNumber" /></div>
              <div class="ui-field"><label class="ui-field__label" for="tech-expiry">{{ 'alerts.technicians.certificationExpiresOn' | translate }}</label>
                <input class="ui-input" id="tech-expiry" formControlName="certificationExpiresOn" type="date" /></div>
            </div>
            @if (form.touched && (form.invalid || !hasContact())) { <p class="ui-field__error" role="alert">{{ 'alerts.technicians.invalid' | translate }}</p> }
          </form>
          <button dialogActions class="ui-button ui-button--secondary" type="button" (click)="cancelEdit()">{{ 'shared.actions.cancel' | translate }}</button>
          <button dialogActions class="ui-button" type="submit" form="technician-form" [disabled]="directory.mutation.submitting()">{{ 'shared.actions.save' | translate }}</button>
        </app-dialog>
      }
      @if (removing(); as technician) {
        <app-dialog [heading]="'alerts.technicians.removeNamed' | translate: { name: technician.fullName }" [description]="'alerts.technicians.removeHint' | translate" (closed)="removing.set(null)">
          <button dialogActions class="ui-button ui-button--secondary" type="button" (click)="removing.set(null)">{{ 'shared.actions.cancel' | translate }}</button>
          <button dialogActions class="ui-button" type="button" (click)="directory.remove(storeId(), technician.id); removing.set(null)">{{ 'alerts.technicians.remove' | translate }}</button>
        </app-dialog>
      }
    </div>
  `,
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
