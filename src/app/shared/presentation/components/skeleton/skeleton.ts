import { Component, computed, input } from '@angular/core';

/** The shape of the content a skeleton stands in for. */
export type SkeletonVariant = 'cards' | 'rows';

/**
 * Shimmering placeholder for the first load of a card grid or a table, so the layout does not jump when
 * the data arrives. It is announced once as a busy status with the translated label; the placeholder
 * blocks are hidden from assistive technologies. The shimmer stops under `prefers-reduced-motion`.
 */
@Component({
  selector: 'app-skeleton',
  styleUrl: './skeleton.css',
  templateUrl: './skeleton.html',
})
export class Skeleton {
  readonly variant = input<SkeletonVariant>('cards');
  readonly count = input(3);
  /** The translated loading message announced to assistive technologies. */
  readonly label = input.required<string>();

  protected readonly items = computed(() => Array.from({ length: this.count() }, (_, index) => index));
}
