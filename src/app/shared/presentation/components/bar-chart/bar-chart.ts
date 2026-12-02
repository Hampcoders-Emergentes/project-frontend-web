import { Component, computed, input } from '@angular/core';
import { LocalizedNumberPipe } from '@shared/presentation/pipes/localized-number.pipe';

/** One bar: a translated/formatted label and a value; `null` is a gap (missing data), never zero. */
export interface BarDatum {
  readonly label: string;
  readonly value: number | null;
}

/**
 * Minimal accessible bar chart (SVG). It has an accessible name, states its unit, draws missing values
 * as gaps (no interpolation), and always renders an equivalent data table for assistive technologies
 * and for exact values. Colors carry no meaning on their own.
 */
@Component({
  imports: [LocalizedNumberPipe],
  selector: 'app-bar-chart',
  styleUrl: './bar-chart.css',
  templateUrl: './bar-chart.html',
})
export class BarChart {
  readonly data = input.required<readonly BarDatum[]>();
  /** Translated accessible name of the chart. */
  readonly caption = input.required<string>();
  readonly unit = input.required<string>();
  /** Translated header of the label column and the toggle of the data table. */
  readonly labelHeader = input.required<string>();
  readonly tableLabel = input.required<string>();
  /** Translated text shown for missing values. */
  readonly gapLabel = input.required<string>();
  readonly fractionDigits = input(1);

  protected readonly width = 600;
  protected readonly height = 180;

  protected readonly bars = computed(() => {
    const data = this.data();
    const max = Math.max(0, ...data.map((datum) => datum.value ?? 0));
    const slot = data.length === 0 ? 0 : this.width / data.length;
    return data.map((datum, index) => ({
      label: datum.label,
      value: datum.value,
      x: index * slot + slot * 0.1,
      width: Math.max(1, slot * 0.8),
      height: datum.value === null || max === 0 ? 0 : Math.max(1, (datum.value / max) * (this.height - 4)),
    }));
  });
}
