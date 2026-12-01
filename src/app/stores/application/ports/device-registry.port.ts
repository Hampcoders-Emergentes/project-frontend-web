import type { Observable } from 'rxjs';
import type { Device, DeviceCredential } from '@stores/domain/model/device';

export abstract class DeviceRegistryPort {
  abstract list(storeId: string): Observable<readonly Device[]>;
  abstract register(storeId: string, serialNumber: string, firmwareVersion: string | null): Observable<DeviceCredential>;
  abstract rotateKey(storeId: string, deviceId: string): Observable<DeviceCredential>;
  abstract decommission(storeId: string, deviceId: string): Observable<Device>;
}
