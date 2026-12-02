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
  styles: `
    :host {
      display: block;
      flex-shrink: 0;
      width: 2.5rem;
      height: 1.75rem;
    }
    svg {
      display: block;
      width: 100%;
      height: 100%;
    }
    .body {
      fill: #cbd5e1;
      stroke: #475569;
      stroke-width: 2;
    }
    .shine {
      fill: #f1f5f9;
      opacity: 0.65;
    }
    .well {
      fill: #64748b;
      stroke: #334155;
      stroke-width: 1.5;
    }
    .dark {
      fill: #1e293b;
    }
    .line {
      fill: none;
      stroke: #334155;
      stroke-width: 2;
      stroke-linecap: round;
    }
    .light {
      fill: none;
      stroke: #e2e8f0;
      stroke-width: 1.5;
      stroke-linecap: round;
    }
  `,
  template: `
    <svg viewBox="0 0 96 64" preserveAspectRatio="xMidYMid meet" aria-hidden="true" focusable="false">
      <rect class="body" x="2" y="2" width="92" height="60" rx="6" />
      <path class="shine" d="M8 4h22L12 60H4V8z" />
      @switch (kind()) {
        @case ('fryer') {
          <rect class="well" x="10" y="14" width="34" height="42" rx="4" />
          <rect class="well" x="52" y="14" width="34" height="42" rx="4" />
          <path class="light" d="M17 18v34M24 18v34M31 18v34M38 18v34M59 18v34M66 18v34M73 18v34M80 18v34" />
          <path class="line" d="M27 6v9M69 6v9" />
        }
        @case ('grill') {
          <rect class="dark" x="8" y="8" width="80" height="40" rx="3" />
          <path class="light" d="M16 40l22-26M34 40l22-26" opacity="0.45" />
          <rect class="well" x="8" y="51" width="80" height="6" rx="3" />
        }
        @case ('stove') {
          @for (burner of burners; track burner.id) {
            <circle class="dark" [attr.cx]="burner.x" [attr.cy]="burner.y" r="11" />
            <circle class="light" [attr.cx]="burner.x" [attr.cy]="burner.y" r="6" />
          }
        }
        @case ('oven') {
          <rect class="well" x="10" y="8" width="76" height="36" rx="3" />
          <path class="light" d="M18 18h60M18 26h60M18 34h60" />
          <path class="line" d="M24 50h48" />
          <circle class="dark" cx="14" cy="55" r="3" />
          <circle class="dark" cx="82" cy="55" r="3" />
        }
        @case ('fridge') {
          <path class="line" d="M48 6v46M8 52h80" />
          <path class="line" d="M42 20v20M54 20v20" />
          <path class="light" d="M16 57h24M56 57h24" />
        }
        @case ('freezer') {
          <rect class="shine" x="9" y="9" width="78" height="46" rx="5" />
          <path class="line" d="M48 18v28M36 25l24 14M60 25L36 39M30 52h36" />
        }
        @case ('washer') {
          <rect class="well" x="14" y="9" width="68" height="46" rx="8" />
          <circle class="light" cx="48" cy="32" r="17" />
          <path class="light" d="M48 15v34M31 32h34" />
          <circle class="dark" cx="48" cy="32" r="4" />
        }
        @case ('blender') {
          <circle class="well" cx="48" cy="32" r="24" />
          <circle class="light" cx="48" cy="32" r="16" />
          <path class="line" d="M38 22l20 20M58 22L38 42" />
          <path class="line" d="M72 22h8v20h-8" />
        }
        @default {
          <rect class="well" x="14" y="12" width="68" height="40" rx="4" />
          <path class="light" d="M52 18L40 34h10l-6 12 16-18H50z" />
        }
      }
    </svg>
  `,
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
