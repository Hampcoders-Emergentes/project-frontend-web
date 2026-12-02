import { inject, Injectable, signal } from '@angular/core';
import { AsyncResource, MutationState } from '@shared/application/async-resource';
import type { DeviceCredential, Device } from '@stores/domain/model/device';
import { DeviceRegistryPort } from '@stores/application/ports/device-registry.port';

/** Store-scoped registry. Credentials exist in memory only until dismissed, expired or the view is left. */
@Injectable({ providedIn: 'root' })
export class DeviceRegistryStore {
  private readonly registry = inject(DeviceRegistryPort);
  readonly devices = new AsyncResource<readonly Device[]>();
  readonly mutation = new MutationState();
  private readonly credentialSignal = signal<DeviceCredential | null>(null);
  readonly credential = this.credentialSignal.asReadonly();

  load(storeId: string): void {
    this.dismissKey();
    this.devices.load(storeId, this.registry.list(storeId));
  }

  register(storeId: string, serialNumber: string, firmwareVersion: string): void {
    this.mutation.run(this.registry.register(storeId, serialNumber.trim(), firmwareVersion.trim() || null), (result) => {
      this.credentialSignal.set(result);
      this.devices.patch((items) => [...items, result.device]);
    });
  }

  rotateKey(storeId: string, deviceId: string): void {
    this.mutation.run(this.registry.rotateKey(storeId, deviceId), (result) => this.credentialSignal.set(result));
  }

  /** Explicit user action only: the backend audits every reveal. */
  revealKey(storeId: string, deviceId: string): void {
    this.mutation.run(this.registry.revealKey(storeId, deviceId), (result) => this.credentialSignal.set(result));
  }

  decommission(storeId: string, deviceId: string): void {
    this.mutation.run(this.registry.decommission(storeId, deviceId), (result) => {
      this.devices.patch((items) => items.map((item) => item.id === result.id ? result : item));
    });
  }

  dismissKey(): void {
    this.credentialSignal.set(null);
  }
}
