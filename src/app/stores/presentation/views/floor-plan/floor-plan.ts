import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import type { AsyncResource } from '@shared/application/async-resource';
import { ErrorNotice } from '@shared/presentation/components/error-notice/error-notice';
import { Freshness } from '@shared/presentation/components/freshness/freshness';
import { StatePanel } from '@shared/presentation/components/state-panel/state-panel';
import { StatusTag } from '@shared/presentation/components/status-tag/status-tag';
import { redirectOnStoreNotFound } from '@shared/presentation/routing/store-not-found';
import { whenChanged } from '@shared/presentation/routing/when-changed';
import { EquipmentInspectionStore } from '@stores/application/equipment-inspection.store';
import { LayoutDraft } from '@stores/application/layout-draft';
import { StoreLayoutStore } from '@stores/application/store-layout.store';
import {
  CANVAS_BOUNDS,
  clampToCanvas,
  computeAreaZones,
  DEFAULT_PLACEMENT_SIZE,
  type EquipmentPlacement,
  findLayerConflicts,
  findOpenSlot,
  findOverlappingEquipmentIds,
  type LayoutRiskLevel,
  MIN_PLACEMENT_SIDE,
  type PlacementBox,
  restack,
  rotateBox,
  type StoreLayout,
  Z_INDEX_BOUNDS,
} from '@stores/domain/model/store-layout';
import {
  EquipmentEditorPanel,
  type BoxField,
} from '@stores/presentation/components/equipment-editor-panel/equipment-editor-panel';
import {
  EquipmentLiveDrawer,
  type SheetSection,
} from '@stores/presentation/components/equipment-live-drawer/equipment-live-drawer';
import { type BoxChange, type CanvasAction, KitchenCanvas } from '@stores/presentation/components/kitchen-canvas/kitchen-canvas';
import { KitchenEquipmentIcon } from '@stores/presentation/components/kitchen-equipment-icon/kitchen-equipment-icon';
import { LAYOUT_RISK_APPEARANCE } from '@stores/presentation/components/layout-risk-appearance';

export type FloorPlanMode = 'live' | 'edit';

const GRID_GAP = 20;

function withBox(layout: StoreLayout, equipmentId: string, box: PlacementBox | null): StoreLayout {
  return {
    ...layout,
    equipment: layout.equipment.map((item) => (item.equipmentId === equipmentId ? { ...item, box } : item)),
  };
}

/** Puts a box in a free spot on the base layer, or on a new top layer when the canvas is full. */
function placeInFreeSpot(layout: StoreLayout, equipmentId: string): StoreLayout {
  const { width, height } = DEFAULT_PLACEMENT_SIZE;
  const slot = findOpenSlot(layout, width, height);
  const topLayer = Math.max(0, ...layout.equipment.map((item) => (item.box ? item.box.zIndex + 1 : 0)));
  const box = clampToCanvas(
    { ...(slot ?? { x: 0, y: 0 }), width, height, zIndex: slot ? 0 : Math.min(Z_INDEX_BOUNDS.max, topLayer) },
    layout.canvasWidth,
    layout.canvasHeight,
  );
  return withBox(layout, equipmentId, box);
}

/**
 * Kitchen floor plan (US39). The live view paints the saved layout with each equipment's risk and opens
 * its operational sheet (US11, US12, US18); the edit mode changes a draft with undo and redo.
 */
@Component({
  selector: 'app-floor-plan-view',
  imports: [
    TranslatePipe,
    ErrorNotice,
    Freshness,
    StatePanel,
    StatusTag,
    KitchenCanvas,
    KitchenEquipmentIcon,
    EquipmentEditorPanel,
    EquipmentLiveDrawer,
  ],
  templateUrl: './floor-plan.html',
  styleUrl: './floor-plan.css',
  host: { '(window:keydown)': 'onHistoryShortcut($event)' },
})
export class FloorPlanView {
  readonly storeId = input.required<string>();

  protected readonly layoutStore = inject(StoreLayoutStore);
  protected readonly inspection = inject(EquipmentInspectionStore);
  protected readonly resource = this.layoutStore.layout;
  protected readonly draft = new LayoutDraft();

  protected readonly mode = signal<FloorPlanMode>('live');
  protected readonly selectedId = signal<string | null>(null);
  protected readonly activeAreaId = signal<string | null>(null);
  protected readonly snapToGrid = signal(true);
  protected readonly canvasBounds = CANVAS_BOUNDS;
  protected readonly riskLevels = Object.keys(LAYOUT_RISK_APPEARANCE) as LayoutRiskLevel[];
  protected readonly riskAppearance = LAYOUT_RISK_APPEARANCE;

  private gestureSnapshot: StoreLayout | null = null;
  private draftStoreId: string | null = null;

  protected readonly editing = computed(() => this.mode() === 'edit');

  /** What is drawn: the draft while editing; otherwise the saved plan, with no risk shown once outdated. */
  protected readonly layout = computed<StoreLayout | null>(() => {
    if (this.editing()) {
      return this.draft.layout();
    }
    const saved = this.resource.data();
    if (saved === null || !this.resource.stale()) {
      return saved;
    }
    return { ...saved, equipment: saved.equipment.map((item) => ({ ...item, riskLevel: 'UNKNOWN' as const })) };
  });

  protected readonly placed = computed(() => this.layout()?.equipment.filter((item) => item.box !== null) ?? []);
  protected readonly unplaced = computed(() => this.layout()?.equipment.filter((item) => item.box === null) ?? []);
  protected readonly selected = computed(
    () => this.layout()?.equipment.find((item) => item.equipmentId === this.selectedId()) ?? null,
  );
  protected readonly areas = computed(() => {
    const layout = this.layout();
    return layout ? computeAreaZones(layout.equipment, layout.canvasWidth, layout.canvasHeight) : [];
  });

  /** Collisions of the draft; they block saving whichever mode is shown. */
  protected readonly draftConflicts = computed(() => findLayerConflicts(this.draft.layout()?.equipment ?? []));
  protected readonly conflicts = computed(() => (this.editing() ? this.draftConflicts() : []));
  protected readonly conflictIds = computed<ReadonlySet<string>>(() =>
    findOverlappingEquipmentIds(this.editing() ? this.placed() : []),
  );

  /** The inspected equipment, as a stable value so a layout refresh does not restart its requests. */
  private readonly inspected = computed(
    () => {
      const item = this.editing() ? null : this.selected();
      return item ? { storeId: this.storeId(), areaId: item.areaId, equipmentId: item.equipmentId } : null;
    },
    {
      equal: (a, b) =>
        a?.storeId === b?.storeId && a?.areaId === b?.areaId && a?.equipmentId === b?.equipmentId,
    },
  );

  protected readonly safetySection = computed(() => this.section(this.inspection.safety));
  protected readonly protocolSection = computed(() => this.section(this.inspection.protocol));
  protected readonly thresholdsSection = computed(() => this.section(this.inspection.thresholds));
  /** Restarts the safety polling after a manual retry (polling ends on 401, 403 and 404). */
  private readonly safetyAttempt = signal(0);

  constructor() {
    whenChanged(this.storeId, () => {
      this.layoutStore.saveState.clear();
      this.mode.set('live');
      this.selectedId.set(null);
      this.activeAreaId.set(null);
    });

    // Only the live view polls: a refresh must never move equipment while it is being edited.
    effect((onCleanup) => {
      const storeId = this.storeId();
      if (this.mode() === 'live') {
        const subscription = untracked(() => this.layoutStore.watch(storeId));
        onCleanup(() => subscription.unsubscribe());
      }
    });

    // A loaded layout replaces the draft unless there are unsaved changes to the same store.
    effect(() => {
      const data = this.resource.data();
      const key = this.resource.key();
      untracked(() => {
        if (data === null || !this.draft.dirty() || key !== this.draftStoreId) {
          this.draft.reset(data);
          this.draftStoreId = key;
        }
      });
    });

    effect((onCleanup) => {
      const target = this.inspected();
      this.safetyAttempt();
      if (target) {
        const subscription = untracked(() =>
          this.inspection.watchSafety(target.storeId, target.areaId, target.equipmentId),
        );
        onCleanup(() => subscription.unsubscribe());
      }
    });

    effect(() => {
      if (this.inspected()) {
        untracked(() => {
          this.loadProtocol();
          this.loadThresholds();
        });
      }
    });

    redirectOnStoreNotFound(this.resource.error);
  }

  protected setMode(mode: FloorPlanMode): void {
    this.gestureSnapshot = null;
    this.mode.set(mode);
  }

  protected toggleAreaFilter(areaId: string | null): void {
    this.activeAreaId.update((current) => (current === areaId ? null : areaId));
  }

  protected retrySafety(): void {
    this.safetyAttempt.update((attempt) => attempt + 1);
  }

  protected loadProtocol(): void {
    const target = this.inspected();
    if (target) {
      this.inspection.loadProtocol(target.storeId, target.areaId, target.equipmentId);
    }
  }

  protected loadThresholds(): void {
    const target = this.inspected();
    if (target) {
      this.inspection.loadThresholds(target.storeId, target.areaId, target.equipmentId);
    }
  }

  protected onHistoryShortcut(event: KeyboardEvent): void {
    const target = event.target;
    const typing = target instanceof HTMLElement && target.closest('input, textarea, select') !== null;
    const key = event.key.toLowerCase();
    if (!this.editing() || typing || !(event.ctrlKey || event.metaKey) || (key !== 'z' && key !== 'y')) {
      return;
    }
    event.preventDefault();
    if (key === 'y' || event.shiftKey) {
      this.redo();
    } else {
      this.undo();
    }
  }

  protected undo(): void {
    if (this.gestureSnapshot === null) {
      this.draft.undo();
    }
  }

  protected redo(): void {
    if (this.gestureSnapshot === null) {
      this.draft.redo();
    }
  }

  protected onGestureStart(): void {
    this.gestureSnapshot = this.draft.layout();
  }

  protected onBoxPreview({ equipmentId, box }: BoxChange): void {
    this.draft.preview((layout) => withBox(layout, equipmentId, box));
  }

  protected onGestureEnd(): void {
    if (this.gestureSnapshot) {
      this.draft.endGesture(this.gestureSnapshot);
      this.gestureSnapshot = null;
    }
  }

  protected onBoxCommit({ equipmentId, box }: BoxChange): void {
    this.draft.commit((layout) => withBox(layout, equipmentId, box));
  }

  /** Drops on the base layer, so a collision is reported instead of silently stacking. */
  protected onDropped({ equipmentId, x, y }: { equipmentId: string; x: number; y: number }): void {
    this.draft.commit((layout) =>
      withBox(
        layout,
        equipmentId,
        clampToCanvas({ x, y, ...DEFAULT_PLACEMENT_SIZE, zIndex: 0 }, layout.canvasWidth, layout.canvasHeight),
      ),
    );
    this.selectedId.set(equipmentId);
  }

  protected place(equipmentId: string): void {
    this.draft.commit((layout) => placeInFreeSpot(layout, equipmentId));
    this.selectedId.set(equipmentId);
  }

  protected placeAll(): void {
    const ids = this.unplaced().map((item) => item.equipmentId);
    this.draft.commit((layout) => ids.reduce(placeInFreeSpot, layout));
  }

  protected onAction({ equipmentId, action }: { equipmentId: string; action: CanvasAction }): void {
    this.draft.commit((layout) => {
      const box = layout.equipment.find((item) => item.equipmentId === equipmentId)?.box;
      if (!box) {
        return layout;
      }
      switch (action) {
        case 'rotate':
          return withBox(layout, equipmentId, rotateBox(box, layout.canvasWidth, layout.canvasHeight));
        case 'remove':
          return withBox(layout, equipmentId, null);
        default: {
          const equipment = restack(layout.equipment, equipmentId, action);
          return equipment === layout.equipment ? layout : { ...layout, equipment };
        }
      }
    });
    if (action === 'remove' && this.selectedId() === equipmentId) {
      this.selectedId.set(null);
    }
  }

  protected setBoxField({ equipmentId, field, value }: { equipmentId: string; field: BoxField; value: number }): void {
    this.draft.commit((layout) => {
      const box = layout.equipment.find((item) => item.equipmentId === equipmentId)?.box;
      if (!box) {
        return layout;
      }
      const next = { ...box, [field]: value };
      if (field === 'width' || field === 'height') {
        next[field] = Math.max(MIN_PLACEMENT_SIDE, value);
      }
      return withBox(layout, equipmentId, clampToCanvas(next, layout.canvasWidth, layout.canvasHeight));
    });
  }

  protected setCanvasDimension(dimension: 'canvasWidth' | 'canvasHeight', event: Event): void {
    const field = event.target as HTMLInputElement;
    const value = Math.round(Number(field.value));
    const [min, max] =
      dimension === 'canvasWidth'
        ? [CANVAS_BOUNDS.minWidth, CANVAS_BOUNDS.maxWidth]
        : [CANVAS_BOUNDS.minHeight, CANVAS_BOUNDS.maxHeight];
    this.draft.commit((layout) => {
      const clamped = Math.max(min, Math.min(max, value || layout[dimension]));
      field.value = String(clamped);
      if (clamped === layout[dimension]) {
        return layout;
      }
      const next = { ...layout, [dimension]: clamped };
      return {
        ...next,
        equipment: next.equipment.map((item) =>
          item.box ? { ...item, box: clampToCanvas(item.box, next.canvasWidth, next.canvasHeight) } : item,
        ),
      };
    });
  }

  /** Lines the placed equipment up in rows, grouped by area. */
  protected tidyPlaced(): void {
    this.draft.commit((layout) => {
      const ordered = layout.equipment
        .filter((item) => item.box !== null)
        .sort((a, b) => a.areaName.localeCompare(b.areaName) || a.name.localeCompare(b.name));
      const { width, height } = DEFAULT_PLACEMENT_SIZE;
      // Rows leave room for the area zones and their labels.
      const gap = GRID_GAP * 3;
      const columns = Math.max(1, Math.floor((layout.canvasWidth - gap) / (width + gap)));
      return ordered.reduce(
        (result: StoreLayout, item: EquipmentPlacement, index) =>
          withBox(
            result,
            item.equipmentId,
            clampToCanvas(
              {
                x: GRID_GAP * 2 + (index % columns) * (width + gap),
                y: GRID_GAP * 2 + Math.floor(index / columns) * (height + gap),
                width,
                height,
                zIndex: 0,
              },
              result.canvasWidth,
              result.canvasHeight,
            ),
          ),
        layout,
      );
    });
  }

  protected save(): void {
    const layout = this.draft.layout();
    if (layout !== null && this.draftConflicts().length === 0) {
      this.gestureSnapshot = null;
      this.layoutStore.save(this.storeId(), layout, (saved) => {
        // Edits made while the request was in flight stay in the draft.
        if (this.draft.layout() === layout) {
          this.draft.reset(saved);
        }
      });
    }
  }

  protected discard(): void {
    this.layoutStore.saveState.clear();
    // The loaded copy may be newer than the one the draft started from.
    this.draft.reset(this.resource.data());
  }

  /** Data of a sheet section, only while it belongs to the inspected equipment. */
  private section<T>(resource: AsyncResource<T>): SheetSection<T> {
    const target = this.inspected();
    return target && resource.key() === `${target.storeId}/${target.equipmentId}`
      ? { data: resource.data(), error: resource.error(), lastUpdatedAt: resource.lastUpdatedAt() }
      : { data: null, error: null, lastUpdatedAt: null };
  }
}
