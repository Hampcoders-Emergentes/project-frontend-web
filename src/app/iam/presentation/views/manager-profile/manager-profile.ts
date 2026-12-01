import { Component, effect, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { TranslatePipe } from '@ngx-translate/core';
import { ManagerProfileStore } from '@iam/application/manager-profile.store';
import type { ChannelPreference } from '@iam/domain/model/manager-profile';
import { ProfilePhoto } from '@iam/presentation/components/profile-photo/profile-photo';
import { ErrorNotice } from '@shared/presentation/components/error-notice/error-notice';
import { StatePanel } from '@shared/presentation/components/state-panel/state-panel';

const FIELDS = ['firstName', 'lastName', 'phoneNumber', 'dni', 'dateOfBirth', 'street', 'number', 'district', 'city', 'country', 'postalCode'] as const;

@Component({
  selector: 'app-manager-profile-view',
  imports: [ReactiveFormsModule, TranslatePipe, ErrorNotice, StatePanel, ProfilePhoto],
  template: `
    @if (store.profile.data(); as profile) {
      <app-profile-photo
        [pictureUrl]="profile.profilePictureUrl"
        [submitting]="store.pictureMutation.submitting()"
        [error]="store.pictureMutation.error()"
        (upload)="store.uploadPicture($event, $event.name)"
        (remove)="store.removePicture()" />
    }
    <section class="ui-card ui-stack">
      <h2>{{ 'iam.profile.title' | translate }}</h2>
      @if (store.profile.initialLoading()) { <app-state-panel kind="loading" [heading]="'shared.states.loading' | translate" /> }
      @else if (store.profile.error(); as failure) { <app-error-notice [error]="failure" [retryable]="true" (retry)="store.load()" /> }
      @else if (store.profile.data(); as profile) {
        @if (profile.status === 'Incomplete') { <p class="ui-notice">{{ 'iam.profile.incomplete' | translate }}</p> }
        @if (store.mutation.error(); as failure) { <app-error-notice [error]="failure" /> }
        @if (store.mutation.succeededAt()) { <p class="ui-notice ui-notice--success" role="status">{{ 'iam.profile.saved' | translate }}</p> }
        <form class="ui-form" [formGroup]="form" (ngSubmit)="save()" novalidate>
          <div class="ui-form-grid">
            @for (field of fields; track field) {
              <div class="ui-field">
                <label class="ui-field__label" [for]="'profile-' + field">{{ 'iam.profile.fields.' + field | translate }}</label>
                <input class="ui-input" [id]="'profile-' + field" [formControlName]="field"
                  [type]="field === 'dateOfBirth' ? 'date' : field === 'phoneNumber' ? 'tel' : 'text'"
                  [readonly]="profile.status !== 'Incomplete' && (field === 'dni' || field === 'dateOfBirth')"
                  [attr.aria-invalid]="(form.get(field)?.invalid && form.get(field)?.touched) || null" />
              </div>
            }
          </div>
          @if (form.invalid && form.touched) { <p class="ui-field__error" role="alert">{{ 'iam.profile.invalid' | translate }}</p> }
          <button class="ui-button" type="submit" [disabled]="store.mutation.submitting()">{{ (profile.status === 'Incomplete' ? 'iam.profile.complete' : 'shared.actions.save') | translate }}</button>
        </form>
      }
    </section>
    <section class="ui-card ui-stack">
      <h2>{{ 'iam.profile.channelsTitle' | translate }}</h2>
      @if (store.channels.initialLoading()) { <app-state-panel kind="loading" [heading]="'shared.states.loading' | translate" /> }
      @else if (store.channels.error(); as failure) { <app-error-notice [error]="failure" [retryable]="true" (retry)="store.load()" /> }
      @else if (store.channels.data(); as channels) {
        @if (store.channelMutation.error(); as failure) { <app-error-notice [error]="failure" /> }
        @if (store.channelMutation.succeededAt()) { <p class="ui-notice ui-notice--success" role="status">{{ 'iam.profile.saved' | translate }}</p> }
        <form class="ui-form" [formGroup]="channelForm" (ngSubmit)="saveChannels()">
          <div class="ui-form-grid">
            <div class="ui-field"><label class="ui-field__label" for="profile-primary">{{ 'iam.profile.primaryChannel' | translate }}</label>
              <select class="ui-input" id="profile-primary" formControlName="primaryChannel">
                @for (channel of channels.availableChannels; track channel) { <option [value]="channel">{{ 'notifications.channels.' + channel | translate }}</option> }
              </select></div>
            <div class="ui-field"><label class="ui-field__label" for="profile-fallback">{{ 'iam.profile.fallbackChannel' | translate }}</label>
              <select class="ui-input" id="profile-fallback" formControlName="fallbackChannel"><option value="">{{ 'iam.profile.noFallback' | translate }}</option>
                @for (channel of channels.availableChannels; track channel) { @if (channel !== channelForm.controls.primaryChannel.value) { <option [value]="channel">{{ 'notifications.channels.' + channel | translate }}</option> } }
              </select></div>
          </div>
          <button class="ui-button" type="submit" [disabled]="store.channelMutation.submitting()">{{ 'shared.actions.save' | translate }}</button>
        </form>
      }
    </section>
  `,
})
export class ManagerProfileView {
  protected readonly store = inject(ManagerProfileStore);
  protected readonly fields = FIELDS;
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly initialized = signal(false);
  protected readonly form = this.fb.group({
    firstName: ['', Validators.required], lastName: ['', Validators.required],
    phoneNumber: ['', [Validators.required, Validators.pattern(/^\+[1-9]\d{7,14}$/)]],
    dni: ['', [Validators.required, Validators.pattern(/^\d{8}$/)]], dateOfBirth: ['', Validators.required],
    street: ['', Validators.required], number: [''], district: ['', Validators.required], city: ['', Validators.required],
    country: ['', Validators.required], postalCode: ['', Validators.required],
  });
  protected readonly channelForm = this.fb.group({ primaryChannel: ['EMAIL'], fallbackChannel: [''] });

  constructor() {
    this.store.load();
    effect(() => {
      const profile = this.store.profile.data();
      if (profile && !this.initialized()) {
        this.form.patchValue({ firstName: profile.firstName ?? '', lastName: profile.lastName ?? '', phoneNumber: profile.phoneNumber ?? '',
          dni: profile.dni ?? '', dateOfBirth: profile.dateOfBirth ?? '', street: profile.street ?? '', district: profile.district ?? '',
          city: profile.city ?? '', country: profile.country ?? '', postalCode: profile.postalCode ?? '' });
        this.initialized.set(true);
      }
    });
    effect(() => {
      const channels = this.store.channels.data();
      if (channels && !this.channelForm.dirty) this.channelForm.patchValue({ primaryChannel: channels.primaryChannel, fallbackChannel: channels.fallbackChannels[0] ?? '' });
    });
  }

  protected save(): void {
    const profile = this.store.profile.data(); if (!profile) return;
    this.form.markAllAsTouched();
    const birth = new Date(`${this.form.controls.dateOfBirth.value}T00:00:00`);
    const cutoff = new Date(); cutoff.setFullYear(cutoff.getFullYear() - 18);
    const adult = Number.isFinite(birth.getTime()) && birth <= cutoff;
    if (profile.status === 'Incomplete' && (this.form.invalid || !this.form.controls.number.value.trim() || !adult)) return;
    const raw = this.form.getRawValue();
    const data: Record<string, string> = {};
    for (const field of FIELDS) {
      if (profile.status !== 'Incomplete' && (field === 'dni' || field === 'dateOfBirth')) continue;
      const value = raw[field].trim(); if (value) data[field] = value;
    }
    this.store.save(data, profile.status === 'Incomplete');
  }

  protected saveChannels(): void {
    const raw = this.channelForm.getRawValue();
    const primary = (['EMAIL', 'SMS', 'WEBHOOK'] as const).find((value) => value === raw.primaryChannel) ?? 'EMAIL';
    this.store.saveChannels(primary, raw.fallbackChannel && raw.fallbackChannel !== primary ? [raw.fallbackChannel] : []);
  }
}
