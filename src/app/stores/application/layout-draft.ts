import { computed, signal, type WritableSignal } from '@angular/core';
import type { StoreLayout } from '@stores/domain/model/store-layout';

const MAX_HISTORY = 30;

/**
 * Editable copy of a floor plan with undo and redo. `preview` applies the intermediate states of a
 * gesture; `endGesture` records the whole gesture as a single history step.
 */
export class LayoutDraft {
  private readonly base = signal<StoreLayout | null>(null);
  private readonly current = signal<StoreLayout | null>(null);
  private readonly past = signal<readonly StoreLayout[]>([]);
  private readonly future = signal<readonly StoreLayout[]>([]);

  readonly layout = this.current.asReadonly();
  readonly dirty = computed(() => this.current() !== this.base());
  readonly canUndo = computed(() => this.past().length > 0);
  readonly canRedo = computed(() => this.future().length > 0);

  /** Starts over from a loaded layout, dropping the history. */
  reset(layout: StoreLayout | null): void {
    this.base.set(layout);
    this.current.set(layout);
    this.past.set([]);
    this.future.set([]);
  }

  discard(): void {
    this.reset(this.base());
  }

  /** Applies one change; a transform that returns the same layout records nothing. */
  commit(transform: (layout: StoreLayout) => StoreLayout): void {
    const before = this.current();
    if (before !== null) {
      this.preview(transform);
      this.endGesture(before);
    }
  }

  preview(transform: (layout: StoreLayout) => StoreLayout): void {
    this.current.update((layout) => (layout === null ? layout : transform(layout)));
  }

  endGesture(before: StoreLayout): void {
    if (this.current() !== before) {
      this.past.update((past) => [...past.slice(1 - MAX_HISTORY), before]);
      this.future.set([]);
    }
  }

  undo(): void {
    this.travel(this.past, this.future);
  }

  redo(): void {
    this.travel(this.future, this.past);
  }

  private travel(from: WritableSignal<readonly StoreLayout[]>, to: WritableSignal<readonly StoreLayout[]>): void {
    const target = from().at(-1);
    const current = this.current();
    if (target && current) {
      from.update((stack) => stack.slice(0, -1));
      to.update((stack) => [...stack, current]);
      this.current.set(target);
    }
  }
}
