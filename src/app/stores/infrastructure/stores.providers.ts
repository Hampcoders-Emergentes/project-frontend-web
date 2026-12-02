import { type EnvironmentProviders, makeEnvironmentProviders } from '@angular/core';
import { AlertEquipmentDirectoryPort } from '@alerts/application/ports/alert-equipment-directory.port';
import { AnalyticsEquipmentPort } from '@analytics/application/ports/analytics-equipment.port';
import { ComplianceEquipmentPort } from '@compliance/application/ports/compliance-equipment.port';
import { EquipmentCatalogFacade } from '@stores/application/facades/equipment-catalog.facade';
import { DeviceRegistryPort } from '@stores/application/ports/device-registry.port';
import { DeviceRegistryApi } from '@stores/infrastructure/api/device-registry.api';
import { WorkerAccountsPort } from '@stores/application/ports/worker-accounts.port';
import { WorkerAccountsApi } from '@stores/infrastructure/api/worker-accounts.api';
import { QrCodePort, WorkerInvitePort } from '@stores/application/ports/worker-invite.port';
import { WorkerInviteApi } from '@stores/infrastructure/api/worker-invite.api';
import { QrCodeAdapter } from '@stores/infrastructure/qr/qrcode.adapter';
import {
  EquipmentSafetyPort,
  ShiftRosterPort,
  StoreChannelPort,
  StoreDirectoryPort,
  StoreHierarchyPort,
  StoreLayoutPort,
} from '@stores/application/ports/stores-ports';
import { StoresApi } from '@stores/infrastructure/api/stores-api';
import { StoreChannelAdapter } from '@stores/infrastructure/realtime/store-channel.adapter';

/**
 * Binds the stores ports to their adapters, and the narrow equipment ports of the consuming contexts
 * (alerts, analytics, compliance) to the stores-owned `EquipmentCatalogFacade`.
 */
export function provideStores(): EnvironmentProviders {
  return makeEnvironmentProviders([
    { provide: StoreDirectoryPort, useExisting: StoresApi },
    { provide: DeviceRegistryPort, useExisting: DeviceRegistryApi },
    { provide: WorkerAccountsPort, useExisting: WorkerAccountsApi },
    { provide: WorkerInvitePort, useExisting: WorkerInviteApi },
    { provide: QrCodePort, useExisting: QrCodeAdapter },
    { provide: StoreHierarchyPort, useExisting: StoresApi },
    { provide: EquipmentSafetyPort, useExisting: StoresApi },
    { provide: StoreLayoutPort, useExisting: StoresApi },
    { provide: ShiftRosterPort, useExisting: StoresApi },
    { provide: StoreChannelPort, useExisting: StoreChannelAdapter },
    { provide: AlertEquipmentDirectoryPort, useExisting: EquipmentCatalogFacade },
    { provide: AnalyticsEquipmentPort, useExisting: EquipmentCatalogFacade },
    { provide: ComplianceEquipmentPort, useExisting: EquipmentCatalogFacade },
  ]);
}
