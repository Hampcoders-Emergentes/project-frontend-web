import { Component, effect, inject, input, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { DeviceRegistryStore } from '@stores/application/device-registry.store';
import type { Device } from '@stores/domain/model/device';
import { StatusTag, type StatusAppearance } from '@shared/presentation/components/status-tag/status-tag';
import { LocalizedDatePipe } from '@shared/presentation/pipes/localized-date.pipe';
import { RelativeTimePipe } from '@shared/presentation/pipes/relative-time.pipe';
import { ErrorNotice } from '@shared/presentation/components/error-notice/error-notice';
import { StatePanel } from '@shared/presentation/components/state-panel/state-panel';
import { Dialog } from '@shared/presentation/components/dialog/dialog';
import { whenChanged } from '@shared/presentation/routing/when-changed';

@Component({
  selector: 'app-device-registry-view',
  imports: [ReactiveFormsModule, RouterLink, TranslatePipe, ErrorNotice, StatePanel, Dialog, StatusTag, LocalizedDatePipe, RelativeTimePipe],
  styles: `
    .device-key { border-color: var(--color-warning); }
    .device-key__value { display: block; padding: var(--space-1) var(--space-2); overflow-wrap: anywhere; background: var(--canvas-bg); border-radius: var(--radius-control); }
  `,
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
        <section class="ui-card ui-stack device-key" role="status">
          <h2>{{ 'stores.devices.keyTitle' | translate }}</h2>
          <p class="ui-flush">{{ 'stores.devices.keyHint' | translate }}</p>
          <p class="text-meta ui-flush">{{ 'stores.devices.keyFor' | translate: { serial: credential.device.serialNumber } }}</p>
          <code class="device-key__value">{{ credential.deviceKey }}</code>
          <div class="ui-actions">
            <button class="ui-button" type="button" (click)="copyKey(credential.deviceKey)">{{ (copied() ? 'stores.devices.copied' : 'stores.devices.copyKey') | translate }}</button>
            <button class="ui-button ui-button--secondary" type="button" (click)="registry.dismissKey()">{{ 'stores.devices.dismiss' | translate }}</button>
          </div>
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
        @if (devices.length === 0) {
          <app-state-panel kind="empty" [heading]="'stores.devices.empty' | translate" [message]="'stores.devices.emptyMessage' | translate" />
        } @else {
          <div class="ui-table-wrap" role="region" tabindex="0" [attr.aria-label]="'stores.devices.title' | translate">
            <table class="ui-table">
              <thead><tr>
                <th scope="col">{{ 'stores.devices.serial' | translate }}</th>
                <th scope="col">{{ 'stores.devices.state' | translate }}</th>
                <th scope="col">{{ 'stores.devices.lastSeen' | translate }}</th>
                <th scope="col">{{ 'stores.devices.firmwareShort' | translate }}</th>
                <th scope="col"><span class="sr-only">{{ 'shared.labels.actions' | translate }}</span></th>
              </tr></thead>
              <tbody>
                @for (device of sorted(devices); track device.id) {
                  <tr>
                    <th scope="row">{{ device.serialNumber }}</th>
                    <td>
                      @if (device.status === 'DECOMMISSIONED') {
                        <app-status-tag [label]="'stores.devices.status.DECOMMISSIONED' | translate" [appearance]="appearance.DECOMMISSIONED" />
                      } @else {
                        <app-status-tag [label]="'stores.devices.connection.' + device.connectionState | translate" [appearance]="appearance[device.connectionState]" />
                      }
                    </td>
                    <td>
                      @if (device.lastSeenAt; as at) {
                        <time [attr.datetime]="at.toISOString()" [title]="at | localizedDate: 'dateTime'">{{ at | relativeTime }}</time>
                      } @else { — }
                    </td>
                    <td>{{ device.firmwareVersion ?? '—' }}</td>
                    <td>
                      @if (device.status === 'ACTIVE') {
                        <div class="ui-actions">
                          <button class="ui-button ui-button--ghost ui-button--small" type="button" [disabled]="registry.mutation.submitting() || registry.credential() !== null" (click)="rotating.set(device)">{{ 'stores.devices.rotate' | translate }}<span class="sr-only"> {{ device.serialNumber }}</span></button>
                          <button class="ui-button ui-button--ghost ui-button--small" type="button" [disabled]="registry.mutation.submitting()" (click)="decommissioning.set(device)">{{ 'stores.devices.decommission' | translate }}<span class="sr-only"> {{ device.serialNumber }}</span></button>
                        </div>
                      }
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }
      }
      @if (decommissioning(); as device) {
        <app-dialog [heading]="'stores.devices.decommissionNamed' | translate: { serial: device.serialNumber }" [description]="'stores.devices.decommissionHint' | translate" (closed)="decommissioning.set(null)">
          <button dialogActions class="ui-button ui-button--secondary" type="button" (click)="decommissioning.set(null)">{{ 'shared.actions.cancel' | translate }}</button>
          <button dialogActions class="ui-button" type="button" (click)="registry.decommission(storeId(), device.id); decommissioning.set(null)">{{ 'stores.devices.decommission' | translate }}</button>
        </app-dialog>
      }
      @if (rotating(); as device) {
        <app-dialog [heading]="'stores.devices.rotateNamed' | translate: { serial: device.serialNumber }" [description]="'stores.devices.rotateHint' | translate" (closed)="rotating.set(null)">
          <button dialogActions class="ui-button ui-button--secondary" type="button" (click)="rotating.set(null)">{{ 'shared.actions.cancel' | translate }}</button>
          <button dialogActions class="ui-button" type="button" (click)="registry.rotateKey(storeId(), device.id); rotating.set(null)">{{ 'stores.devices.rotate' | translate }}</button>
        </app-dialog>
      }
    </div>
  `,
})
export class DeviceRegistryView {
  readonly storeId = input.required<string>();
  protected readonly registry = inject(DeviceRegistryStore);
  protected readonly decommissioning = signal<Device | null>(null);
  protected readonly rotating = signal<Device | null>(null);
  protected readonly appearance: Readonly<Record<Device['connectionState'] | 'DECOMMISSIONED', StatusAppearance>> = {
    ONLINE: { tone: 'success', icon: 'wifi' },
    OFFLINE: { tone: 'warning', icon: 'wifi-off' },
    NEVER_SEEN: { tone: 'neutral', icon: 'info-circle' },
    DECOMMISSIONED: { tone: 'neutral', icon: 'x' },
  };

  /** Active devices first, offline ones before online, so problems are at the top. */
  protected sorted(devices: readonly Device[]): Device[] {
    const rank = (d: Device): number => (d.status === 'DECOMMISSIONED' ? 3 : d.connectionState === 'OFFLINE' ? 0 : d.connectionState === 'NEVER_SEEN' ? 1 : 2);
    return [...devices].sort((a, b) => rank(a) - rank(b) || a.serialNumber.localeCompare(b.serialNumber));
  }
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
