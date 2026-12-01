/** Risk level shown on the floor plan (worse = higher). */
export type LayoutRiskLevel = 'SAFE' | 'WARNING' | 'CRITICAL_RISK' | 'DISCONNECTED' | 'UNKNOWN';

const RISK_LEVELS: readonly LayoutRiskLevel[] = ['SAFE', 'WARNING', 'CRITICAL_RISK', 'DISCONNECTED', 'UNKNOWN'];

/** Narrows an API risk string; anything unrecognized is `UNKNOWN`, never healthy. */
export function toLayoutRiskLevel(value: string): LayoutRiskLevel {
  return RISK_LEVELS.find((level) => level === value) ?? 'UNKNOWN';
}

/** Rectangle of a placed equipment on the canvas (canvas units). */
export interface PlacementBox {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly zIndex: number;
}

/** An equipment on the floor plan, placed or not. */
export interface EquipmentPlacement {
  readonly equipmentId: string;
  readonly name: string;
  readonly areaId: string;
  readonly areaName: string;
  readonly riskLevel: LayoutRiskLevel;
  readonly box: PlacementBox | null;
}

/** The floor-plan layout of a store (US39). */
export interface StoreLayout {
  readonly canvasWidth: number;
  readonly canvasHeight: number;
  readonly equipment: readonly EquipmentPlacement[];
}

/** Default size of a newly placed equipment, in canvas units. */
export const DEFAULT_PLACEMENT_SIZE = { width: 180, height: 100 } as const;

/** Smallest side the editor lets a box be resized or typed to. */
export const MIN_PLACEMENT_SIDE = 60;

/** Layers accepted by the API. */
export const Z_INDEX_BOUNDS = { min: 0, max: 100 } as const;

/** Allowed canvas dimension bounds (backend allows 1–100 000; UI keeps practical floor-plan bounds). */
export const CANVAS_BOUNDS = { minWidth: 400, maxWidth: 4000, minHeight: 300, maxHeight: 4000 } as const;

/**
 * Keeps a box inside the canvas (positive size, fully visible).
 * @param box - The candidate box.
 * @param canvasWidth - Canvas width.
 * @param canvasHeight - Canvas height.
 */
export function clampToCanvas(box: PlacementBox, canvasWidth: number, canvasHeight: number): PlacementBox {
  const width = Math.max(1, Math.min(Math.round(box.width), canvasWidth));
  const height = Math.max(1, Math.min(Math.round(box.height), canvasHeight));
  return {
    width,
    height,
    x: Math.max(0, Math.min(Math.round(box.x), canvasWidth - width)),
    y: Math.max(0, Math.min(Math.round(box.y), canvasHeight - height)),
    zIndex: Math.max(0, Math.min(100, Math.round(box.zIndex))),
  };
}

/**
 * Returns the set of `equipmentId`s whose boxes overlap another equipment on the same `zIndex` layer.
 * Touching edges are allowed (matches backend validation).
 */
export function findOverlappingEquipmentIds(equipment: readonly EquipmentPlacement[]): ReadonlySet<string> {
  const placed = equipment.filter((item): item is EquipmentPlacement & { readonly box: PlacementBox } => item.box !== null);
  const conflicts = new Set<string>();
  for (let i = 0; i < placed.length; i++) {
    const a = placed[i];
    for (let j = i + 1; j < placed.length; j++) {
      const b = placed[j];
      if (a.box.zIndex !== b.box.zIndex) {
        continue;
      }
      const overlapsX = a.box.x < b.box.x + b.box.width && a.box.x + a.box.width > b.box.x;
      const overlapsY = a.box.y < b.box.y + b.box.height && a.box.y + a.box.height > b.box.y;
      if (overlapsX && overlapsY) {
        conflicts.add(a.equipmentId);
        conflicts.add(b.equipmentId);
      }
    }
  }
  return conflicts;
}

/** A layer on which at least two footprints overlap, which the API rejects. */
export interface LayerConflict {
  readonly zIndex: number;
  readonly names: readonly string[];
}

/** Groups the overlapping equipment by the layer they collide on, lowest layer first. */
export function findLayerConflicts(equipment: readonly EquipmentPlacement[]): readonly LayerConflict[] {
  const ids = findOverlappingEquipmentIds(equipment);
  const layers = new Map<number, string[]>();
  for (const item of equipment) {
    if (item.box !== null && ids.has(item.equipmentId)) {
      layers.set(item.box.zIndex, [...(layers.get(item.box.zIndex) ?? []), item.name]);
    }
  }
  return [...layers].sort(([a], [b]) => a - b).map(([zIndex, names]) => ({ zIndex, names }));
}

/** Swaps width and height (a 90 degree turn around the center), keeping the box inside the canvas. */
export function rotateBox(box: PlacementBox, canvasWidth: number, canvasHeight: number): PlacementBox {
  return clampToCanvas(
    {
      ...box,
      x: box.x + (box.width - box.height) / 2,
      y: box.y + (box.height - box.width) / 2,
      width: box.height,
      height: box.width,
    },
    canvasWidth,
    canvasHeight,
  );
}

/**
 * Moves an equipment to a layer above (`front`) or below (`back`) every other placed one. When there is
 * no free layer below, the others move up one; layers stay within the API range.
 */
export function restack(
  equipment: readonly EquipmentPlacement[],
  equipmentId: string,
  direction: 'front' | 'back',
): readonly EquipmentPlacement[] {
  const target = equipment.find((item) => item.equipmentId === equipmentId)?.box;
  const others = equipment.flatMap((item) => (item.box && item.equipmentId !== equipmentId ? [item.box.zIndex] : []));
  if (!target || others.length === 0) {
    return equipment;
  }
  const front = direction === 'front';
  const edge = front ? Math.max(...others) : Math.min(...others);
  if (front ? target.zIndex > edge : target.zIndex < edge) {
    return equipment;
  }
  const shift = !front && edge === Z_INDEX_BOUNDS.min ? 1 : 0;
  const next = front ? Math.min(Z_INDEX_BOUNDS.max, edge + 1) : Math.max(Z_INDEX_BOUNDS.min, edge - 1);
  return equipment.map((item) => {
    if (item.box === null) {
      return item;
    }
    const zIndex = item.equipmentId === equipmentId ? next : Math.min(Z_INDEX_BOUNDS.max, item.box.zIndex + shift);
    return zIndex === item.box.zIndex ? item : { ...item, box: { ...item.box, zIndex } };
  });
}

/**
 * First position, scanning the canvas in grid steps, where a box overlaps no placed footprint.
 * Returns null when the canvas has no room left.
 */
export function findOpenSlot(
  layout: StoreLayout,
  width: number,
  height: number,
  step = 20,
): { readonly x: number; readonly y: number } | null {
  const boxes = layout.equipment.flatMap((item) => (item.box ? [item.box] : []));
  for (let y = step; y + height <= layout.canvasHeight; y += step) {
    for (let x = step; x + width <= layout.canvasWidth; x += step) {
      const taken = boxes.some((b) => x < b.x + b.width && x + width > b.x && y < b.y + b.height && y + height > b.y);
      if (!taken) {
        return { x, y };
      }
    }
  }
  return null;
}

/** Visual kitchen zone derived from equipment sharing the same `areaId`. */
export interface AreaZone {
  readonly areaId: string;
  readonly areaName: string;
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly colorIndex: number;
}

/**
 * Computes bounding zone rectangles for each area that has at least one placed equipment.
 */
export function computeAreaZones(
  equipment: readonly EquipmentPlacement[],
  canvasWidth: number,
  canvasHeight: number,
  padding = 24,
): readonly AreaZone[] {
  const grouped = new Map<string, { areaName: string; boxes: PlacementBox[] }>();
  for (const item of equipment) {
    if (item.box === null) {
      continue;
    }
    const existing = grouped.get(item.areaId);
    if (existing) {
      existing.boxes.push(item.box);
    } else {
      grouped.set(item.areaId, { areaName: item.areaName, boxes: [item.box] });
    }
  }

  let index = 0;
  const zones: AreaZone[] = [];
  for (const [areaId, group] of grouped) {
    const minX = Math.max(0, Math.min(...group.boxes.map((b) => b.x)) - padding);
    const minY = Math.max(0, Math.min(...group.boxes.map((b) => b.y)) - padding);
    const maxX = Math.min(canvasWidth, Math.max(...group.boxes.map((b) => b.x + b.width)) + padding);
    const maxY = Math.min(canvasHeight, Math.max(...group.boxes.map((b) => b.y + b.height)) + padding);
    zones.push({
      areaId,
      areaName: group.areaName,
      x: minX,
      y: minY,
      width: Math.max(0, maxX - minX),
      height: Math.max(0, maxY - minY),
      colorIndex: index % 6,
    });
    index++;
  }
  return zones;
}

/** Alignment guide line shown while dragging an equipment box. */
export interface SnapGuide {
  readonly orientation: 'vertical' | 'horizontal';
  readonly position: number;
}

/**
 * Finds alignment guides when edges or centers of `target` align within `threshold` px of other placed boxes.
 */
export function computeSnapGuides(
  targetId: string,
  target: PlacementBox,
  equipment: readonly EquipmentPlacement[],
  threshold = 6,
): readonly SnapGuide[] {
  const guides: SnapGuide[] = [];
  const seen = new Set<string>();
  const targetXs = [target.x, target.x + target.width / 2, target.x + target.width];
  const targetYs = [target.y, target.y + target.height / 2, target.y + target.height];

  for (const item of equipment) {
    if (item.equipmentId === targetId || item.box === null) {
      continue;
    }
    const b = item.box;
    const otherXs = [b.x, b.x + b.width / 2, b.x + b.width];
    const otherYs = [b.y, b.y + b.height / 2, b.y + b.height];

    for (const tx of targetXs) {
      for (const ox of otherXs) {
        if (Math.abs(tx - ox) <= threshold) {
          const key = `v:${ox}`;
          if (!seen.has(key)) {
            seen.add(key);
            guides.push({ orientation: 'vertical', position: ox });
          }
        }
      }
    }
    for (const ty of targetYs) {
      for (const oy of otherYs) {
        if (Math.abs(ty - oy) <= threshold) {
          const key = `h:${oy}`;
          if (!seen.has(key)) {
            seen.add(key);
            guides.push({ orientation: 'horizontal', position: oy });
          }
        }
      }
    }
  }
  return guides;
}

/** Changes to send: placed boxes plus equipment removed from the plan. */
export interface LayoutChanges {
  readonly canvasWidth: number;
  readonly canvasHeight: number;
  readonly placements: readonly { readonly equipmentId: string; readonly box: PlacementBox }[];
  readonly removedEquipmentIds: readonly string[];
}

/**
 * Computes the full layout update (last-write-wins `PUT`) between the loaded and edited layouts.
 * @param original - The layout as loaded.
 * @param edited - The layout as edited.
 */
export function layoutChanges(original: StoreLayout, edited: StoreLayout): LayoutChanges {
  const wasPlaced = new Set(original.equipment.filter((item) => item.box !== null).map((item) => item.equipmentId));
  const placements = edited.equipment.flatMap((item) =>
    item.box === null ? [] : [{ equipmentId: item.equipmentId, box: item.box }],
  );
  const removedEquipmentIds = edited.equipment
    .filter((item) => item.box === null && wasPlaced.has(item.equipmentId))
    .map((item) => item.equipmentId);
  return { canvasWidth: edited.canvasWidth, canvasHeight: edited.canvasHeight, placements, removedEquipmentIds };
}
