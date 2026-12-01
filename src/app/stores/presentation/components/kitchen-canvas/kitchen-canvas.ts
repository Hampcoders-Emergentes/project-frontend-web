import { Component, computed, ElementRef, input, output, signal, viewChild } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import {
  clampToCanvas,
  computeAreaZones,
  computeSnapGuides,
  DEFAULT_PLACEMENT_SIZE,
  type EquipmentPlacement,
  type LayerConflict,
  MIN_PLACEMENT_SIDE,
  type PlacementBox,
  type SnapGuide,
  type StoreLayout,
} from '@stores/domain/model/store-layout';
import { EquipmentNode } from '@stores/presentation/components/equipment-node/equipment-node';

/** Drag-and-drop data type of an equipment dragged from the unplaced list. */
export const EQUIPMENT_DRAG_TYPE = 'application/x-electrolink-equipment';

export type CanvasAction = 'rotate' | 'front' | 'back' | 'remove';

export interface BoxChange {
  readonly equipmentId: string;
  readonly box: PlacementBox;
}

const ZOOM_LEVELS = [0.5, 0.75, 1, 1.25, 1.5] as const;
const DEFAULT_ZOOM_INDEX = 2;
const GRID_STEP = 20;
const KEY_STEP = 10;
const FINE_KEY_STEP = 1;
const PAN_KEY_STEP = 60;
const INITIAL_PAN = { x: 32, y: 48 } as const;
const TOOLBAR_CLEARANCE = 56;
const ARROWS: Readonly<Record<string, readonly [number, number]>> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};

interface Gesture {
  readonly mode: 'drag' | 'resize' | 'pan';
  readonly pointerId: number;
  readonly pointerX: number;
  readonly pointerY: number;
  readonly equipmentId: string | null;
  /** The box being edited, or the pan offset (in `x`/`y`) when panning. */
  readonly origin: PlacementBox;
  readonly clearsSelection: boolean;
  moved: boolean;
}

/**
 * Pannable and zoomable kitchen floor. The stage is scaled with CSS inside a fixed viewport; drag,
 * resize and pan use pointer events captured by the viewport. It emits intent and never keeps the layout.
 */
@Component({
  selector: 'app-kitchen-canvas',
  imports: [TranslatePipe, EquipmentNode],
  templateUrl: './kitchen-canvas.html',
  styleUrl: './kitchen-canvas.css',
  host: {
    '(window:keydown)': 'onSpaceDown($event)',
    '(window:keyup)': 'onSpaceUp($event)',
    '(window:blur)': 'spaceHeld.set(false)',
  },
})
export class KitchenCanvas {
  readonly layout = input.required<StoreLayout>();
  readonly editable = input.required<boolean>();
  readonly selectedId = input<string | null>(null);
  readonly conflicts = input<readonly LayerConflict[]>([]);
  readonly conflictIds = input<ReadonlySet<string>>(new Set<string>());
  readonly activeAreaId = input<string | null>(null);
  readonly snapToGrid = input(true);

  readonly selectionChange = output<string | null>();
  /** Intermediate boxes of a drag or resize. */
  readonly boxPreview = output<BoxChange>();
  readonly gestureStart = output<void>();
  readonly gestureEnd = output<void>();
  /** A complete change (keyboard move or drop from the unplaced list). */
  readonly boxCommit = output<BoxChange>();
  readonly dropped = output<{ equipmentId: string; x: number; y: number }>();
  readonly action = output<{ equipmentId: string; action: CanvasAction }>();

  private readonly viewport = viewChild.required<ElementRef<HTMLElement>>('viewport');
  private gesture: Gesture | null = null;

  protected readonly zoomIndex = signal(DEFAULT_ZOOM_INDEX);
  protected readonly zoom = computed(() => ZOOM_LEVELS[this.zoomIndex()] ?? 1);
  protected readonly maxZoomIndex = ZOOM_LEVELS.length - 1;
  protected readonly pan = signal<{ readonly x: number; readonly y: number }>(INITIAL_PAN);
  protected readonly spaceHeld = signal(false);
  protected readonly activeMode = signal<Gesture['mode'] | null>(null);
  protected readonly snapGuides = signal<readonly SnapGuide[]>([]);
  protected readonly dragOver = signal(false);

  protected readonly placed = computed(() => this.layout().equipment.filter((item) => item.box !== null));
  protected readonly zones = computed(() =>
    computeAreaZones(this.layout().equipment, this.layout().canvasWidth, this.layout().canvasHeight),
  );
  protected readonly stageTransform = computed(
    () => `translate(${this.pan().x}px, ${this.pan().y}px) scale(${this.zoom()})`,
  );

  /** Screen position of the floating toolbar and the resize handle of the selected equipment. */
  protected readonly overlay = computed(() => {
    const box = this.placed().find((item) => item.equipmentId === this.selectedId())?.box;
    if (!this.editable() || !box) {
      return null;
    }
    const { x, y } = this.pan();
    const zoom = this.zoom();
    const top = y + box.y * zoom;
    const bottom = top + box.height * zoom;
    return {
      centerX: x + (box.x + box.width / 2) * zoom,
      toolbarTop: top >= TOOLBAR_CLEARANCE ? top - TOOLBAR_CLEARANCE + 4 : bottom + 12,
      handleX: x + (box.x + box.width) * zoom,
      handleY: bottom,
    };
  });

  protected changeZoom(offset: -1 | 1): void {
    this.zoomTo(Math.max(0, Math.min(this.maxZoomIndex, this.zoomIndex() + offset)));
  }

  protected resetView(): void {
    this.zoomIndex.set(DEFAULT_ZOOM_INDEX);
    this.pan.set(INITIAL_PAN);
  }

  /** Zooms around the center of the viewport. */
  private zoomTo(index: number): void {
    const { clientWidth, clientHeight } = this.viewport().nativeElement;
    const ratio = (ZOOM_LEVELS[index] ?? 1) / this.zoom();
    this.pan.update(({ x, y }) => ({
      x: clientWidth / 2 - (clientWidth / 2 - x) * ratio,
      y: clientHeight / 2 - (clientHeight / 2 - y) * ratio,
    }));
    this.zoomIndex.set(index);
  }

  protected onSpaceDown(event: KeyboardEvent): void {
    const target = event.target;
    if (event.code !== 'Space' || !(target instanceof HTMLElement)) {
      return;
    }
    const onCanvas = this.viewport().nativeElement.contains(target) && target.closest('button') === null;
    if (onCanvas || target === document.body) {
      event.preventDefault();
      this.spaceHeld.set(true);
    }
  }

  protected onSpaceUp(event: KeyboardEvent): void {
    if (event.code === 'Space') {
      this.spaceHeld.set(false);
    }
  }

  /** Background presses and every pan press (middle button or space) end up here. */
  protected onViewportPointerDown(event: PointerEvent): void {
    if (event.button !== 0 && event.button !== 1) {
      return;
    }
    event.preventDefault();
    this.viewport().nativeElement.focus({ preventScroll: true });
    const { x, y } = this.pan();
    this.begin(event, 'pan', null, { x, y, width: 0, height: 0, zIndex: 0 }, event.button === 0 && !this.spaceHeld());
  }

  protected onNodePointerDown(event: PointerEvent, item: EquipmentPlacement): void {
    if (event.button !== 0 || this.spaceHeld()) {
      return;
    }
    event.stopPropagation();
    if (!this.editable() || !item.box) {
      return;
    }
    event.preventDefault();
    (event.currentTarget as HTMLElement).focus({ preventScroll: true });
    this.selectionChange.emit(item.equipmentId);
    this.begin(event, 'drag', item.equipmentId, item.box);
  }

  protected onResizePointerDown(event: PointerEvent): void {
    event.stopPropagation();
    const item = this.placed().find((entry) => entry.equipmentId === this.selectedId());
    if (event.button === 0 && item?.box) {
      event.preventDefault();
      this.begin(event, 'resize', item.equipmentId, item.box);
    }
  }

  private begin(
    event: PointerEvent,
    mode: Gesture['mode'],
    equipmentId: string | null,
    origin: PlacementBox,
    clearsSelection = false,
  ): void {
    if (this.gesture !== null) {
      return;
    }
    this.viewport().nativeElement.setPointerCapture(event.pointerId);
    this.gesture = {
      mode,
      equipmentId,
      origin,
      clearsSelection,
      pointerId: event.pointerId,
      pointerX: event.clientX,
      pointerY: event.clientY,
      moved: false,
    };
    this.activeMode.set(mode);
  }

  protected onPointerMove(event: PointerEvent): void {
    const gesture = this.gesture;
    if (gesture === null || event.pointerId !== gesture.pointerId) {
      return;
    }
    const screenX = event.clientX - gesture.pointerX;
    const screenY = event.clientY - gesture.pointerY;
    if (!gesture.moved && Math.abs(screenX) < 3 && Math.abs(screenY) < 3) {
      return;
    }
    if (gesture.mode === 'pan') {
      gesture.moved = true;
      this.pan.set({ x: gesture.origin.x + screenX, y: gesture.origin.y + screenY });
      return;
    }
    if (!gesture.moved) {
      gesture.moved = true;
      this.gestureStart.emit();
    }
    const dx = screenX / this.zoom();
    const dy = screenY / this.zoom();
    const snap = (value: number) =>
      this.snapToGrid() && !event.altKey ? Math.round(value / GRID_STEP) * GRID_STEP : value;
    const { origin } = gesture;
    const { canvasWidth, canvasHeight } = this.layout();
    const box = clampToCanvas(
      gesture.mode === 'drag'
        ? { ...origin, x: snap(origin.x + dx), y: snap(origin.y + dy) }
        : {
            ...origin,
            // Resizing stops at the canvas edge instead of pushing the box back.
            width: Math.max(MIN_PLACEMENT_SIDE, Math.min(canvasWidth - origin.x, snap(origin.width + dx))),
            height: Math.max(MIN_PLACEMENT_SIDE, Math.min(canvasHeight - origin.y, snap(origin.height + dy))),
          },
      canvasWidth,
      canvasHeight,
    );
    const equipmentId = gesture.equipmentId!;
    this.boxPreview.emit({ equipmentId, box });
    this.snapGuides.set(gesture.mode === 'drag' ? computeSnapGuides(equipmentId, box, this.placed()) : []);
  }

  /** Handles release, cancel and lost capture; safe to run twice. */
  protected endGesture(event: PointerEvent): void {
    const gesture = this.gesture;
    // Touch pointers lose their implicit capture on the pressed child when the viewport takes over.
    const childLostCapture = event.type === 'lostpointercapture' && event.target !== this.viewport().nativeElement;
    if (gesture === null || event.pointerId !== gesture.pointerId || childLostCapture) {
      return;
    }
    this.gesture = null;
    this.activeMode.set(null);
    this.snapGuides.set([]);
    if (gesture.mode !== 'pan' && gesture.moved) {
      this.gestureEnd.emit();
    } else if (gesture.mode === 'pan' && gesture.clearsSelection && !gesture.moved && event.type === 'pointerup') {
      this.selectionChange.emit(null);
    }
  }

  protected onViewportKeydown(event: KeyboardEvent): void {
    const direction = ARROWS[event.key];
    if (direction && event.target === event.currentTarget) {
      event.preventDefault();
      this.pan.update(({ x, y }) => ({ x: x - direction[0] * PAN_KEY_STEP, y: y - direction[1] * PAN_KEY_STEP }));
    }
  }

  protected onNodeKeydown(event: KeyboardEvent, item: EquipmentPlacement): void {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      this.selectionChange.emit(item.equipmentId);
      return;
    }
    if (!this.editable() || !item.box) {
      return;
    }
    const direction = ARROWS[event.key];
    if (direction) {
      event.preventDefault();
      const step = event.shiftKey ? FINE_KEY_STEP : KEY_STEP;
      const { canvasWidth, canvasHeight } = this.layout();
      const moved = { ...item.box, x: item.box.x + direction[0] * step, y: item.box.y + direction[1] * step };
      this.boxCommit.emit({ equipmentId: item.equipmentId, box: clampToCanvas(moved, canvasWidth, canvasHeight) });
    } else if (event.key === 'Delete') {
      event.preventDefault();
      this.action.emit({ equipmentId: item.equipmentId, action: 'remove' });
    }
  }

  /** Selects while editing and brings a keyboard-focused equipment into view. */
  protected onNodeFocus(event: FocusEvent, item: EquipmentPlacement): void {
    if (this.editable()) {
      this.selectionChange.emit(item.equipmentId);
    }
    if (!(event.target as HTMLElement).matches(':focus-visible') || !item.box) {
      return;
    }
    const { clientWidth, clientHeight } = this.viewport().nativeElement;
    const zoom = this.zoom();
    const { x, y } = this.pan();
    const left = x + item.box.x * zoom;
    const top = y + item.box.y * zoom;
    const outside =
      left < 0 || top < 0 || left + item.box.width * zoom > clientWidth || top + item.box.height * zoom > clientHeight;
    if (outside) {
      this.pan.set({
        x: clientWidth / 2 - (item.box.x + item.box.width / 2) * zoom,
        y: clientHeight / 2 - (item.box.y + item.box.height / 2) * zoom,
      });
    }
  }

  protected onDragOver(event: DragEvent): void {
    if (this.editable() && event.dataTransfer?.types.includes(EQUIPMENT_DRAG_TYPE)) {
      event.preventDefault();
      this.dragOver.set(true);
    }
  }

  protected onDrop(event: DragEvent): void {
    this.dragOver.set(false);
    const equipmentId = event.dataTransfer?.getData(EQUIPMENT_DRAG_TYPE);
    if (!this.editable() || !equipmentId) {
      return;
    }
    event.preventDefault();
    const rect = this.viewport().nativeElement.getBoundingClientRect();
    const toCanvas = (screen: number, offset: number, size: number) => {
      const value = (screen - offset) / this.zoom() - size / 2;
      return this.snapToGrid() ? Math.round(value / GRID_STEP) * GRID_STEP : value;
    };
    this.dropped.emit({
      equipmentId,
      x: toCanvas(event.clientX, rect.left + this.pan().x, DEFAULT_PLACEMENT_SIZE.width),
      y: toCanvas(event.clientY, rect.top + this.pan().y, DEFAULT_PLACEMENT_SIZE.height),
    });
  }
}
