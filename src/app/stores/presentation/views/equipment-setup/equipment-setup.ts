import { Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { type EquipmentAddress, EquipmentSetupStore } from '@stores/application/equipment-setup.store';
import { DeviceRegistryStore } from '@stores/application/device-registry.store';
import type { ThresholdValues } from '@stores/domain/model/equipment-safety';
import {
  type BindingRequest,
  DeviceBindingPanel,
} from '@stores/presentation/components/device-binding-panel/device-binding-panel';
import { EquipmentThresholdForm } from '@stores/presentation/components/equipment-threshold-form/equipment-threshold-form';
import {
  ShutdownProtocolForm,
  type ShutdownProtocolDraft,
} from '@stores/presentation/components/shutdown-protocol-form/shutdown-protocol-form';
import { ErrorNotice } from '@shared/presentation/components/error-notice/error-notice';
import { Icon } from '@shared/presentation/components/icon/icon';
import { StatePanel } from '@shared/presentation/components/state-panel/state-panel';
import { redirectOnStoreNotFound } from '@shared/presentation/routing/store-not-found';
import { whenChanged } from '@shared/presentation/routing/when-changed';

/** Equipment configuration: sensor binding, electrical thresholds and shutdown protocol. */
@Component({
  imports: [RouterLink, TranslatePipe, DeviceBindingPanel, EquipmentThresholdForm, ShutdownProtocolForm, ErrorNotice, Icon, StatePanel],
  selector: 'app-equipment-setup-view',
  styleUrl: './equipment-setup.css',
  templateUrl: './equipment-setup.html',
})
export class EquipmentSetupView {
  readonly storeId = input.required<string>();
  readonly areaId = input.required<string>();
  readonly equipmentId = input.required<string>();
  protected readonly setup = inject(EquipmentSetupStore);
  protected readonly devices = inject(DeviceRegistryStore);
  protected readonly address = computed<EquipmentAddress>(() => ({
    storeId: this.storeId(),
    areaId: this.areaId(),
    equipmentId: this.equipmentId(),
  }));

  constructor() {
    whenChanged(this.address, (address) => {
      this.setup.load(address);
      this.devices.load(address.storeId);
    });
    redirectOnStoreNotFound(this.setup.equipment.error);
  }

  protected bind(request: BindingRequest): void {
    this.setup.bind(this.address(), request.deviceId, () => undefined);
  }

  protected saveThresholds(thresholds: ThresholdValues): void {
    this.setup.saveThresholds(this.address(), thresholds);
  }

  protected saveProtocol(draft: ShutdownProtocolDraft): void {
    this.setup.saveProtocol(this.address(), draft);
  }
}
