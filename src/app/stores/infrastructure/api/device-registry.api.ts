import { inject, Injectable } from '@angular/core';
import { map, type Observable } from 'rxjs';
import { ApiClient } from '@shared/infrastructure/api/api-client';
import { apiPath } from '@shared/infrastructure/api/api-url';
import type { Device, DeviceCredential } from '@stores/domain/model/device';
import { DeviceRegistryPort } from '@stores/application/ports/device-registry.port';

interface DeviceResponse {
  id: string;
  serialNumber: string;
  firmwareVersion: string | null;
  status: 'ACTIVE' | 'DECOMMISSIONED';
  connectionState: 'NEVER_SEEN' | 'ONLINE' | 'OFFLINE';
  lastSeenAtUtc: string | null;
}

interface CredentialResponse { device: DeviceResponse; deviceKey: string }

const toDevice = (r: DeviceResponse): Device => ({
  id: r.id,
  serialNumber: r.serialNumber,
  firmwareVersion: r.firmwareVersion,
  status: r.status,
  connectionState: r.connectionState,
  lastSeenAt: r.lastSeenAtUtc === null ? null : new Date(r.lastSeenAtUtc),
});

const toCredential = (r: CredentialResponse): DeviceCredential => ({ device: toDevice(r.device), deviceKey: r.deviceKey });

@Injectable({ providedIn: 'root' })
export class DeviceRegistryApi implements DeviceRegistryPort {
  private readonly api = inject(ApiClient);
  private path(storeId: string): string { return apiPath('stores', storeId, 'devices'); }

  list(storeId: string): Observable<readonly Device[]> {
    return this.api.get<DeviceResponse[]>(this.path(storeId)).pipe(map((items) => items.map(toDevice)));
  }

  register(storeId: string, serialNumber: string, firmwareVersion: string | null): Observable<DeviceCredential> {
    return this.api.post<CredentialResponse>(this.path(storeId), {
      serialNumber,
      ...(firmwareVersion === null ? {} : { firmwareVersion }),
    }).pipe(map(toCredential));
  }

  rotateKey(storeId: string, deviceId: string): Observable<DeviceCredential> {
    return this.api.post<CredentialResponse>(`${this.path(storeId)}/${encodeURIComponent(deviceId)}/key-rotation`, {}).pipe(map(toCredential));
  }

  revealKey(storeId: string, deviceId: string): Observable<DeviceCredential> {
    return this.api.get<CredentialResponse>(`${this.path(storeId)}/${encodeURIComponent(deviceId)}/key`).pipe(map(toCredential));
  }

  decommission(storeId: string, deviceId: string): Observable<Device> {
    return this.api.post<DeviceResponse>(`${this.path(storeId)}/${encodeURIComponent(deviceId)}/decommission`, {}).pipe(map(toDevice));
  }
}
