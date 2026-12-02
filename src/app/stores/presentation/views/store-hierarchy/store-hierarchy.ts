import { Component, computed, inject, input, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { StoreHierarchyStore } from '@stores/application/store-hierarchy.store';
import { StoreDirectoryStore } from '@stores/application/store-directory.store';
import { ErrorNotice } from '@shared/presentation/components/error-notice/error-notice';
import { Icon } from '@shared/presentation/components/icon/icon';
import { StatePanel } from '@shared/presentation/components/state-panel/state-panel';
import { redirectOnStoreNotFound } from '@shared/presentation/routing/store-not-found';
import { whenChanged } from '@shared/presentation/routing/when-changed';
import { Dialog } from '@shared/presentation/components/dialog/dialog';
import {
  DEFAULT_TEMPLATE_AREAS,
  FAST_FOOD_AREA_PRESETS,
  nameKey,
  type TemplateAreaPlan,
  templateStepCount,
} from '@stores/domain/model/kitchen-presets';
import type { Area, Equipment } from '@stores/domain/model/store-hierarchy';

/** Areas and equipment of a store: the store -> area -> equipment hierarchy (US08 setup). */
@Component({
  imports: [ReactiveFormsModule, RouterLink, TranslatePipe, ErrorNotice, Icon, StatePanel, Dialog],
  selector: 'app-store-hierarchy-view',
  styleUrl: './store-hierarchy.css',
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

  protected readonly presets = FAST_FOOD_AREA_PRESETS;
  protected readonly templateOpen = signal(false);
  /** Template selection: area preset id -> selected equipment preset ids. */
  protected readonly selection = signal<Readonly<Record<string, readonly string[]>>>({});

  private readonly translate = inject(TranslateService);
  /** The active language (a signal), so the translated suggestions re-evaluate when it changes. */
  private readonly language = this.translate.currentLang;

  /** Area names offered by the combobox: the presets whose name is not already an area of this store. */
  protected readonly areaSuggestions = computed(() => {
    this.language();
    const existing = new Set((this.tree.data() ?? []).map((node) => nameKey(node.area.name)));
    return FAST_FOOD_AREA_PRESETS.map((preset) => this.areaLabel(preset.id)).filter((name) => !existing.has(nameKey(name)));
  });

  /** What the selected template would create right now, skipping areas and equipment that already exist. */
  protected readonly templatePlan = computed<readonly TemplateAreaPlan[]>(() => {
    this.language();
    const nodes = this.tree.data() ?? [];
    const selection = this.selection();
    return FAST_FOOD_AREA_PRESETS.flatMap((preset): TemplateAreaPlan[] => {
      const chosen = selection[preset.id];
      if (chosen === undefined) {
        return [];
      }
      const name = this.areaLabel(preset.id);
      const existing = nodes.find((node) => nameKey(node.area.name) === nameKey(name));
      const have = new Set((existing?.equipment ?? []).map((item) => nameKey(item.name)));
      const equipment = preset.equipment.filter((id) => chosen.includes(id)).map((id) => this.equipmentLabel(id)).filter((label) => !have.has(nameKey(label)));
      return existing !== undefined && equipment.length === 0 ? [] : [{ name, existingAreaId: existing?.area.id ?? null, equipment }];
    });
  });
  protected readonly templateSteps = computed(() => templateStepCount(this.templatePlan()));

  private readonly fb = inject(NonNullableFormBuilder);
  protected readonly areaForm = this.fb.group({ name: ['', [Validators.required, Validators.pattern(/\S/)]] });
  protected readonly equipmentForm = this.fb.group({ name: ['', [Validators.required, Validators.pattern(/\S/)]] });
  protected readonly manageForm = this.fb.group({ name: ['', [Validators.required, Validators.pattern(/\S/)]] });

  constructor() {
    whenChanged(this.storeId, (storeId) => this.hierarchy.load(storeId));
    redirectOnStoreNotFound(this.tree.error);
  }

  protected areaLabel(id: string): string {
    return this.translate.instant(`stores.presets.area.${id}`);
  }

  protected equipmentLabel(id: string): string {
    return this.translate.instant(`stores.presets.equipment.${id}`);
  }

  /**
   * Equipment names offered when adding to an area: those of the matching preset area when the area is
   * named like one, otherwise every preset, without the ones the area already has.
   */
  protected equipmentSuggestions(node: { readonly area: Area; readonly equipment: readonly Equipment[] }): readonly string[] {
    this.language();
    const preset = FAST_FOOD_AREA_PRESETS.find((candidate) => nameKey(this.areaLabel(candidate.id)) === nameKey(node.area.name));
    const ids = preset?.equipment ?? [...new Set(FAST_FOOD_AREA_PRESETS.flatMap((candidate) => candidate.equipment))];
    const have = new Set(node.equipment.map((item) => nameKey(item.name)));
    return ids.map((id) => this.equipmentLabel(id)).filter((name) => !have.has(nameKey(name)));
  }

  protected openTemplate(): void {
    this.hierarchy.templateState.clear();
    this.selection.set(
      Object.fromEntries(FAST_FOOD_AREA_PRESETS.filter((p) => DEFAULT_TEMPLATE_AREAS.includes(p.id)).map((p) => [p.id, [...p.equipment]])),
    );
    this.templateOpen.set(true);
  }

  protected closeTemplate(): void {
    if (!this.hierarchy.templateState.submitting()) {
      this.templateOpen.set(false);
    }
  }

  protected areaSelected(id: string): boolean {
    return this.selection()[id] !== undefined;
  }

  protected equipmentSelected(areaId: string, equipmentId: string): boolean {
    return this.selection()[areaId]?.includes(equipmentId) ?? false;
  }

  protected toggleArea(id: string): void {
    this.selection.update((current) => {
      const { [id]: removed, ...rest } = current;
      const preset = FAST_FOOD_AREA_PRESETS.find((p) => p.id === id);
      return removed === undefined && preset !== undefined ? { ...rest, [id]: [...preset.equipment] } : rest;
    });
  }

  protected toggleEquipment(areaId: string, equipmentId: string): void {
    this.selection.update((current) => {
      const chosen = current[areaId] ?? [];
      return { ...current, [areaId]: chosen.includes(equipmentId) ? chosen.filter((id) => id !== equipmentId) : [...chosen, equipmentId] };
    });
  }

  protected applyTemplate(): void {
    const plan = this.templatePlan();
    if (plan.length > 0) {
      this.hierarchy.applyTemplate(this.storeId(), plan, () => this.templateOpen.set(false));
    }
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
