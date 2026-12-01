import { Component, input, output } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import type { EquipmentPlacement, PlacementBox } from '@stores/domain/model/store-layout';
import { KitchenEquipmentIcon } from '@stores/presentation/components/kitchen-equipment-icon/kitchen-equipment-icon';
import { type CanvasAction, EQUIPMENT_DRAG_TYPE } from '@stores/presentation/components/kitchen-canvas/kitchen-canvas';

export type BoxField = keyof PlacementBox;

/** Edit-mode side panel: properties of the selected equipment and the list of unplaced ones. */
@Component({
  selector: 'app-equipment-editor-panel',
  imports: [TranslatePipe, KitchenEquipmentIcon],
  templateUrl: './equipment-editor-panel.html',
  styleUrl: './equipment-editor-panel.css',
})
export class EquipmentEditorPanel {
  readonly item = input<EquipmentPlacement | null>(null);
  readonly unplaced = input.required<readonly EquipmentPlacement[]>();

  readonly fieldChange = output<{ equipmentId: string; field: BoxField; value: number }>();
  readonly action = output<{ equipmentId: string; action: CanvasAction }>();
  readonly place = output<string>();
  readonly placeAll = output<void>();

  protected readonly boxFields: readonly BoxField[] = ['x', 'y', 'width', 'height', 'zIndex'];

  protected onFieldChange(equipmentId: string, field: BoxField, event: Event): void {
    const raw = (event.target as HTMLInputElement).value;
    const value = Number(raw);
    if (raw.trim() !== '' && Number.isFinite(value)) {
      this.fieldChange.emit({ equipmentId, field, value });
    }
  }

  protected onDragStart(event: DragEvent, item: EquipmentPlacement): void {
    if (event.dataTransfer) {
      event.dataTransfer.setData(EQUIPMENT_DRAG_TYPE, item.equipmentId);
      event.dataTransfer.effectAllowed = 'move';
    }
  }
}
