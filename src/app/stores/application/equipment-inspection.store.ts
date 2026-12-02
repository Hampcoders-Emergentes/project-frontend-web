import { inject, Injectable } from '@angular/core';
import type { Subscription } from 'rxjs';
import { AsyncResource } from '@shared/application/async-resource';
import { PageVisibilityPort, pollWhileVisible } from '@shared/application/polling';
import type { ElectricalThresholds, SafetyStatus, ShutdownProtocol } from '@stores/domain/model/equipment-safety';
import {
  GetEquipmentThresholdUseCase,
  GetSafetyStatusUseCase,
  GetShutdownProtocolUseCase,
} from '@stores/application/use-cases/equipment-safety-use-cases';

/** How often the safe-to-clean evaluation of the inspected equipment is refreshed. */
const SAFETY_POLL_MS = 15_000;

/** Operational sheet of the equipment inspected on the floor plan (US11, US12, US18), keyed by equipment. */
@Injectable({ providedIn: 'root' })
export class EquipmentInspectionStore {
  private readonly visibility = inject(PageVisibilityPort);
  private readonly getSafety = inject(GetSafetyStatusUseCase);
  private readonly getProtocol = inject(GetShutdownProtocolUseCase);
  private readonly getThresholds = inject(GetEquipmentThresholdUseCase);

  readonly safety = new AsyncResource<SafetyStatus>();
  readonly protocol = new AsyncResource<ShutdownProtocol>();
  readonly thresholds = new AsyncResource<ElectricalThresholds>();

  /** Polls the safety status; the caller ends the returned subscription. */
  watchSafety(storeId: string, areaId: string, equipmentId: string): Subscription {
    return this.safety.follow(
      `${storeId}/${equipmentId}`,
      pollWhileVisible(this.visibility, SAFETY_POLL_MS, () => this.getSafety.execute(storeId, areaId, equipmentId)),
    );
  }

  loadProtocol(storeId: string, areaId: string, equipmentId: string): void {
    this.protocol.load(`${storeId}/${equipmentId}`, this.getProtocol.execute(storeId, areaId, equipmentId));
  }

  loadThresholds(storeId: string, areaId: string, equipmentId: string): void {
    this.thresholds.load(`${storeId}/${equipmentId}`, this.getThresholds.execute(storeId, areaId, equipmentId));
  }
}
