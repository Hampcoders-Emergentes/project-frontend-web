import { Component, inject, input, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { StoreHierarchyStore } from '@stores/application/store-hierarchy.store';
import { StoreDirectoryStore } from '@stores/application/store-directory.store';
import { ErrorNotice } from '@shared/presentation/components/error-notice/error-notice';
import { Icon } from '@shared/presentation/components/icon/icon';
import { StatePanel } from '@shared/presentation/components/state-panel/state-panel';
import { redirectOnStoreNotFound } from '@shared/presentation/routing/store-not-found';
import { whenChanged } from '@shared/presentation/routing/when-changed';
import { Dialog } from '@shared/presentation/components/dialog/dialog';
import type { Area, Equipment } from '@stores/domain/model/store-hierarchy';

/** Areas and equipment of a store: the store -> area -> equipment hierarchy (US08 setup). */
@Component({
  imports: [ReactiveFormsModule, RouterLink, TranslatePipe, ErrorNotice, Icon, StatePanel, Dialog],
  selector: 'app-store-hierarchy-view',
  templateUrl: './store-hierarchy.html',
})
export class StoreHierarchyView {
  readonly storeId = input.required<string>();
  protected readonly hierarchy = inject(StoreHierarchyStore);
  protected readonly directory = inject(StoreDirectoryStore);
  protected readonly tree = this.hierarchy.tree;
  /** The area whose "add equipment" form is open. */
  protected readonly addingToArea = signal<string | null>(null);
  protected readonly editing = signal<{ area: Area; equipment: Equipment | null } | null>(null);
  protected readonly removing = signal<{ area: Area; equipment: Equipment | null } | null>(null);

  private readonly fb = inject(NonNullableFormBuilder);
  protected readonly areaForm = this.fb.group({ name: ['', [Validators.required, Validators.pattern(/\S/)]] });
  protected readonly equipmentForm = this.fb.group({ name: ['', [Validators.required, Validators.pattern(/\S/)]] });
  protected readonly manageForm = this.fb.group({ name: ['', [Validators.required, Validators.pattern(/\S/)]] });

  constructor() {
    whenChanged(this.storeId, (storeId) => this.hierarchy.load(storeId));
    redirectOnStoreNotFound(this.tree.error);
  }

  protected createArea(): void {
    if (this.areaForm.invalid) {
      this.areaForm.markAllAsTouched();
      return;
    }
    this.hierarchy.createArea(this.storeId(), this.areaForm.getRawValue().name, () => this.areaForm.reset());
  }

  protected openEquipmentForm(areaId: string): void {
    this.equipmentForm.reset();
    this.hierarchy.createEquipmentState.clear();
    this.addingToArea.set(areaId);
  }

  protected createEquipment(areaId: string): void {
    if (this.equipmentForm.invalid) {
      this.equipmentForm.markAllAsTouched();
      return;
    }
    this.hierarchy.createEquipment(this.storeId(), areaId, this.equipmentForm.getRawValue().name, () => {
      this.equipmentForm.reset();
      this.addingToArea.set(null);
    });
  }

  protected openEdit(area: Area, equipment: Equipment | null): void {
    this.editing.set({ area, equipment }); this.manageForm.setValue({ name: equipment?.name ?? area.name });
  }
  protected saveEdit(target: { area: Area; equipment: Equipment | null }): void {
    this.manageForm.markAllAsTouched(); if (this.manageForm.invalid) return;
    const name = this.manageForm.controls.name.value.trim();
    if (target.equipment) this.hierarchy.renameEquipment(this.storeId(), target.area.id, target.equipment.id, name, () => this.editing.set(null));
    else this.hierarchy.renameArea(this.storeId(), target.area.id, name, () => this.editing.set(null));
  }
  protected remove(target: { area: Area; equipment: Equipment | null }): void {
    if (target.equipment) this.hierarchy.deleteEquipment(this.storeId(), target.area.id, target.equipment.id, () => this.removing.set(null));
    else this.hierarchy.deleteArea(this.storeId(), target.area.id, () => this.removing.set(null));
  }
}
