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
  styleUrl: './manager-profile.css',
  templateUrl: './manager-profile.html',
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
