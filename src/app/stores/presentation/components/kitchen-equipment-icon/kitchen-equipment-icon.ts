import { Component, computed, input } from '@angular/core';

export type KitchenEquipmentKind =
  | 'fryer'
  | 'oven'
  | 'grill'
  | 'stove'
  | 'fridge'
  | 'freezer'
  | 'washer'
  | 'blender'
  | 'generic';

/** First match wins, so cold units are tested before the generic "cocina". */
const KIND_KEYWORDS: readonly (readonly [KitchenEquipmentKind, RegExp])[] = [
  ['fryer', /freidor|fryer/],
  ['grill', /plancha|grill|parrilla|griddle/],
  ['oven', /horno|oven|convector/],
  ['freezer', /congel|freezer/],
  ['fridge', /refrig|fridge|camara|helader|frigorif/],
  ['washer', /lavavajill|lavaplato|lavader|dishwasher|sink|tarja/],
  ['blender', /licuadora|batidora|procesador|blender|mixer|molino/],
  ['stove', /cocina|estufa|hornilla|stove|wok/],
];

export function inferKitchenEquipmentKind(name: string): KitchenEquipmentKind {
  const normalized = name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '');
  return KIND_KEYWORDS.find(([, pattern]) => pattern.test(normalized))?.[0] ?? 'generic';
}

/**
 * Decorative top-down silhouette of a kitchen station on brushed metal. The kind is guessed from the
 * equipment name; the host decides the size.
 */
@Component({
  selector: 'app-kitchen-equipment-icon',
  styleUrl: './kitchen-equipment-icon.css',
  templateUrl: './kitchen-equipment-icon.html',
})
export class KitchenEquipmentIcon {
  readonly equipmentName = input.required<string>();
  protected readonly kind = computed(() => inferKitchenEquipmentKind(this.equipmentName()));
  protected readonly burners = [
    { id: 1, x: 28, y: 18 },
    { id: 2, x: 68, y: 18 },
    { id: 3, x: 28, y: 46 },
    { id: 4, x: 68, y: 46 },
  ];
}
