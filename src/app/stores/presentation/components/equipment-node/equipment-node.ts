import { Component, computed, input } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { Icon } from '@shared/presentation/components/icon/icon';
import { StatusTag } from '@shared/presentation/components/status-tag/status-tag';
import type { EquipmentPlacement } from '@stores/domain/model/store-layout';
import { KitchenEquipmentIcon } from '@stores/presentation/components/kitchen-equipment-icon/kitchen-equipment-icon';
import { LAYOUT_RISK_APPEARANCE } from '@stores/presentation/components/layout-risk-appearance';

/**
 * Face of a placed equipment inside the scaled floor plan. It counter-scales its content so the
 * container queries see the size on screen and text keeps a readable size at any zoom. Positioning and
 * interaction belong to the canvas.
 */
@Component({
  selector: 'app-equipment-node',
  imports: [TranslatePipe, Icon, StatusTag, KitchenEquipmentIcon],
  templateUrl: './equipment-node.html',
  styleUrl: './equipment-node.css',
})
export class EquipmentNode {
  readonly item = input.required<EquipmentPlacement>();
  readonly zoom = input.required<number>();
  readonly live = input.required<boolean>();
  readonly selected = input(false);
  readonly conflict = input(false);

  protected readonly appearance = computed(() => LAYOUT_RISK_APPEARANCE[this.item().riskLevel]);
}
