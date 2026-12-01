import { Component, effect, inject, input, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { DeviceRegistryStore } from '@stores/application/device-registry.store';
import { ErrorNotice } from '@shared/presentation/components/error-notice/error-notice';
import { StatePanel } from '@shared/presentation/components/state-panel/state-panel';
import { Dialog } from '@shared/presentation/components/dialog/dialog';
import { whenChanged } from '@shared/presentation/routing/when-changed';

@Component({
  selector: 'app-device-registry-view',
  imports: [ReactiveFormsModule, RouterLink, TranslatePipe, ErrorNotice, StatePanel, Dialog],
  template: `
    <div class="ui-stack">
      <header class="ui-page-header">
        <div>
          <h1 class="ui-page-header__title">{{ 'stores.devices.title' | translate }}</h1>
          <p class="ui-page-header__subtitle">{{ 'stores.devices.subtitle' | translate }}</p>
        </div>
        <a class="ui-button ui-button--secondary" [routerLink]="['/stores', storeId(), 'setup', 'areas']">{{ 'stores.hierarchy.title' | translate }}</a>
      </header>

      @if (registry.credential(); as credential) {
        <section class="ui-card ui-stack" role="status">
          <h2>{{ 'stores.devices.keyTitle' | translate }}</h2>
          <p>{{ 'stores.devices.keyHint' | translate }}</p>
          <code>{{ credential.deviceKey }}</code>
          <button class="ui-button" type="button" (click)="copyKey(credential.deviceKey)">{{ 'stores.devices.copyKey' | translate }}</button>
          @if (copied()) { <p class="ui-notice ui-notice--success" role="status">{{ 'stores.devices.copied' | translate }}</p> }
          <button class="ui-button ui-button--secondary" type="button" (click)="registry.dismissKey()">{{ 'stores.devices.dismiss' | translate }}</button>
        </section>
      }

      <section class="ui-card ui-stack">
        <h2>{{ 'stores.devices.registerTitle' | translate }}</h2>
        <form class="ui-form" [formGroup]="form" (ngSubmit)="register()">
          <div class="ui-form-grid">
            <div class="ui-field">
              <label class="ui-field__label" for="device-serial">{{ 'stores.devices.serial' | translate }}</label>
              <input class="ui-input" id="device-serial" formControlName="serialNumber" [attr.aria-invalid]="form.controls.serialNumber.invalid && form.controls.serialNumber.touched || null" />
              @if (form.controls.serialNumber.invalid && form.controls.serialNumber.touched) { <p class="ui-field__error">{{ 'stores.devices.invalidSerial' | translate }}</p> }
            </div>
            <div class="ui-field">
              <label class="ui-field__label" for="device-firmware">{{ 'stores.devices.firmware' | translate }}</label>
              <input class="ui-input" id="device-firmware" formControlName="firmwareVersion" />
            </div>
          </div>
          <button class="ui-button" type="submit" [disabled]="registry.mutation.submitting() || registry.credential() !== null">{{ 'stores.devices.register' | translate }}</button>
        </form>
      </section>

      @if (registry.mutation.error(); as failure) { <app-error-notice [error]="failure" /> }
      @if (registry.devices.initialLoading()) {
        <app-state-panel kind="loading" [heading]="'stores.devices.loading' | translate" />
      } @else if (registry.devices.error(); as failure) {
        <app-error-notice [error]="failure" [retryable]="true" (retry)="registry.load(storeId())" />
      } @else if (registry.devices.data(); as devices) {
        @if (devices.length === 0) { <app-state-panel kind="empty" [heading]="'stores.devices.empty' | translate" /> }
        <ul class="ui-list ui-stack" role="list">
          @for (device of devices; track device.id) {
            <li class="ui-card ui-stack">
              <h2>{{ device.serialNumber }}</h2>
              <p>{{ 'stores.devices.status.' + device.status | translate }} · {{ 'stores.devices.connection.' + device.connectionState | translate }}</p>
              <p class="text-meta">{{ device.id }}</p>
              @if (device.status === 'ACTIVE') {
                <div class="ui-actions">
                  <button class="ui-button ui-button--secondary" type="button" [disabled]="registry.mutation.submitting() || registry.credential() !== null" (click)="rotatingId.set(device.id)">{{ 'stores.devices.rotate' | translate }}</button>
                  <button class="ui-button ui-button--secondary" type="button" [disabled]="registry.mutation.submitting()" (click)="decommissionId.set(device.id)">{{ 'stores.devices.decommission' | translate }}</button>
                </div>
              }
            </li>
          }
        </ul>
      }
      @if (decommissionId(); as deviceId) {
        <app-dialog [heading]="'stores.devices.decommissionTitle' | translate" [description]="'stores.devices.decommissionHint' | translate" (closed)="decommissionId.set(null)">
          <button dialogActions class="ui-button ui-button--secondary" type="button" (click)="decommissionId.set(null)">{{ 'shared.actions.cancel' | translate }}</button>
          <button dialogActions class="ui-button" type="button" (click)="registry.decommission(storeId(), deviceId); decommissionId.set(null)">{{ 'stores.devices.decommission' | translate }}</button>
        </app-dialog>
      }
      @if (rotatingId(); as deviceId) {
        <app-dialog [heading]="'stores.devices.rotateTitle' | translate" [description]="'stores.devices.rotateHint' | translate" (closed)="rotatingId.set(null)">
          <button dialogActions class="ui-button ui-button--secondary" type="button" (click)="rotatingId.set(null)">{{ 'shared.actions.cancel' | translate }}</button>
          <button dialogActions class="ui-button" type="button" (click)="registry.rotateKey(storeId(), deviceId); rotatingId.set(null)">{{ 'stores.devices.rotate' | translate }}</button>
        </app-dialog>
      }
    </div>
  `,
})
export class DeviceRegistryView {
  readonly storeId = input.required<string>();
  protected readonly registry = inject(DeviceRegistryStore);
  protected readonly decommissionId = signal<string | null>(null);
  protected readonly rotatingId = signal<string | null>(null);
  protected readonly copied = signal(false);
  protected readonly form = inject(NonNullableFormBuilder).group({
    serialNumber: ['', [Validators.required, Validators.pattern(/^[A-Za-z0-9._:-]{1,100}$/)]],
    firmwareVersion: ['', Validators.maxLength(40)],
  });

  constructor() {
    whenChanged(this.storeId, (storeId) => this.registry.load(storeId));
    effect(() => { this.registry.credential(); this.copied.set(false); });
  }

  protected register(): void {
    if (this.form.invalid || this.registry.credential() !== null) { this.form.markAllAsTouched(); return; }
    const { serialNumber, firmwareVersion } = this.form.getRawValue();
    this.registry.register(this.storeId(), serialNumber, firmwareVersion);
  }

  protected copyKey(key: string): void {
    void navigator.clipboard.writeText(key).then(() => this.copied.set(true)).catch(() => this.copied.set(false));
  }
}
