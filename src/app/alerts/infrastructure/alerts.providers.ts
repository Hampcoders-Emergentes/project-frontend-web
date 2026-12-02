import { type EnvironmentProviders, inject, Injectable, makeEnvironmentProviders } from '@angular/core';
import { filter, map, merge, type Observable } from 'rxjs';
import { RealtimeConnectionPort } from '@shared/application/realtime-connection.port';
import type { Alert } from '@alerts/domain/model/alert';
import { AlertsPort, AlertStreamPort } from '@alerts/application/ports/alerts.port';
import { AlertsApi } from '@alerts/infrastructure/alerts-api';
import { isAlertResponse, toAlert } from '@alerts/infrastructure/alert-assembler';
import { EquipmentAlertsPort } from '@monitoring/application/ports/equipment-alerts.port';
import { EquipmentAlertsFacade } from '@alerts/application/facades/equipment-alerts.facade';
import { TechnicianDirectoryPort } from '@alerts/application/ports/technician-directory.port';
import { TechnicianDirectoryApi } from '@alerts/infrastructure/technician-directory.api';

/** Maps new and updated alert hub events to application alerts. */
@Injectable({ providedIn: 'root' })
export class ReceiveAlertAdapter implements AlertStreamPort {
  private readonly connection = inject(RealtimeConnectionPort);
  readonly received$: Observable<Alert> = merge(
    this.connection.on('ReceiveAlert'),
    this.connection.on('ReceiveAlertUpdated'),
  ).pipe(filter(isAlertResponse), map(toAlert));
  readonly reconnected$: Observable<void> = this.connection.reconnected$;
  readonly live$: Observable<boolean> = this.connection.status$.pipe(map((status) => status === 'connected'));
}

/** Binds the alerts ports to their adapters. */
export function provideAlerts(): EnvironmentProviders {
  return makeEnvironmentProviders([
    { provide: AlertsPort, useExisting: AlertsApi },
    { provide: TechnicianDirectoryPort, useExisting: TechnicianDirectoryApi },
    { provide: AlertStreamPort, useExisting: ReceiveAlertAdapter },
    { provide: EquipmentAlertsPort, useExisting: EquipmentAlertsFacade },
  ]);
}
