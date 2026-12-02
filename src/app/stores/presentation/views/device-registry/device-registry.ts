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
  styleUrl: './device-registry.css',
  templateUrl: './device-registry.html',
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
