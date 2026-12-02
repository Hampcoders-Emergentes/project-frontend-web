import { afterNextRender, Component, computed, DestroyRef, ElementRef, inject, input, signal } from '@angular/core';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import type { HistoryPreset } from '@monitoring/application/monitoring.store';
import type { ChartAlert, MeasurementSeries, SeriesBucket, SeriesStat } from '@monitoring/domain/model/monitoring';
import { AnomalyLabelPipe } from '@shared/presentation/pipes/anomaly-label.pipe';
import { LocalizedDatePipe } from '@shared/presentation/pipes/localized-date.pipe';
import { LocalizedNumberPipe } from '@shared/presentation/pipes/localized-number.pipe';

export type TelemetryMetricKey = 'current' | 'voltage' | 'powerFactor' | 'frequency' | 'temperature';

interface MetricConfig {
  readonly key: TelemetryMetricKey;
  readonly labelKey: string;
  readonly unit: string;
  readonly digits: number;
  readonly extract: (bucket: SeriesBucket) => SeriesStat | null;
}

const METRICS: readonly MetricConfig[] = [
  { key: 'current', labelKey: 'monitoring.reading.current', unit: 'A', digits: 2, extract: (b) => b.current },
  { key: 'voltage', labelKey: 'monitoring.reading.voltage', unit: 'V', digits: 1, extract: (b) => b.voltage },
  { key: 'powerFactor', labelKey: 'monitoring.reading.powerFactor', unit: '', digits: 2, extract: (b) => b.powerFactor },
  { key: 'frequency', labelKey: 'monitoring.reading.frequency', unit: 'Hz', digits: 1, extract: (b) => b.frequency },
  { key: 'temperature', labelKey: 'monitoring.reading.temperature', unit: '°C', digits: 1, extract: (b) => b.temperatureCelsius },
];

/** A gap wider than this many buckets is drawn as a break in the line, never interpolated. */
const GAP_BUCKETS = 1.5;

/** Narrowest chart drawn; below this the card scrolls instead of crushing the axes. */
const MIN_WIDTH = 320;

export interface ChartPoint {
  readonly x: number;
  readonly y: number;
  readonly value: number;
  readonly capturedAt: Date;
  readonly representative: SeriesBucket;
  readonly hasAnomaly: boolean;
  readonly anomalyType: string | null;
}

export interface AlertMarker {
  readonly x: number;
  readonly alert: ChartAlert;
  readonly critical: boolean;
  readonly resolved: boolean;
}

interface ChartSample {
  readonly value: number;
  readonly bucket: SeriesBucket;
}

/**
 * Stock-market-style interactive SVG area/line chart for historical equipment telemetry.
 * Draws the buckets aggregated by the backend (one value per bucket, never raw readings), keeps real gaps as
 * breaks, and supports metric switching, period KPIs, anomaly markers and pointer crosshair inspection.
 */
@Component({
  imports: [TranslatePipe, AnomalyLabelPipe, LocalizedDatePipe, LocalizedNumberPipe],
  selector: 'app-telemetry-chart',
  styleUrl: './telemetry-chart.css',
  templateUrl: './telemetry-chart.html',
})
export class TelemetryChart {
  private readonly translate = inject(TranslateService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  constructor() {
    afterNextRender(() => {
      const canvas = this.host.nativeElement.querySelector('.tc-canvas');
      if (canvas === null || typeof ResizeObserver === 'undefined') {
        return;
      }
      const observer = new ResizeObserver((entries) => {
        const width = Math.round(entries[0]?.contentRect.width ?? 0);
        if (width > 0) {
          this.svgWidth.set(Math.max(MIN_WIDTH, width));
        }
      });
      observer.observe(canvas);
      inject(DestroyRef).onDestroy(() => observer.disconnect());
    });
  }

  readonly series = input.required<MeasurementSeries>();
  /** Alerts of the equipment; only those inside the series window are drawn. */
  readonly alerts = input<readonly ChartAlert[]>([]);
  readonly preset = input.required<HistoryPreset>();

  protected readonly selectedMetric = signal<TelemetryMetricKey>('current');
  protected readonly hoveredIndex = signal<number | null>(null);

  /**
   * The SVG is drawn in real pixels: its viewBox always equals the width of the card, so text, dots and
   * diamonds are never stretched (a fixed viewBox squeezed into a wide card distorts everything).
   */
  protected readonly svgWidth = signal(MIN_WIDTH);
  protected readonly svgHeight = 272;
  protected readonly padLeft = 56;
  protected readonly padRight = 16;
  protected readonly padTop = 18;
  protected readonly padBottom = 32;

  protected readonly availableMetrics = computed<readonly MetricConfig[]>(() => {
    const buckets = this.series().buckets;
    return METRICS.filter((metric) => metric.key !== 'temperature' || buckets.some((b) => metric.extract(b) !== null));
  });

  protected readonly activeMetric = computed<MetricConfig>(() => {
    const available = this.availableMetrics();
    return available.find((m) => m.key === this.selectedMetric()) ?? available[0] ?? METRICS[0];
  });

  private readonly samples = computed<readonly ChartSample[]>(() => {
    const metric = this.activeMetric();
    const samples: ChartSample[] = [];
    for (const bucket of this.series().buckets) {
      const stat = metric.extract(bucket);
      if (stat !== null && Number.isFinite(stat.avg)) {
        samples.push({ value: stat.avg, bucket });
      }
    }
    return samples;
  });

  /** Period KPIs from the real per-bucket min/max and the reading-weighted average. */
  protected readonly summary = computed(() => {
    const metric = this.activeMetric();
    const used = this.series().buckets.flatMap((bucket) => {
      const stat = metric.extract(bucket);
      return stat === null ? [] : [{ bucket, stat }];
    });
    if (used.length === 0) {
      return null;
    }
    let min = used[0].stat.min;
    let max = used[0].stat.max;
    let weighted = 0;
    let count = 0;
    let anomalyCount = 0;
    for (const { bucket, stat } of used) {
      min = Math.min(min, stat.min);
      max = Math.max(max, stat.max);
      weighted += stat.avg * bucket.count;
      count += bucket.count;
      anomalyCount += bucket.anomalyCount;
    }
    const first = used[0];
    const latest = used[used.length - 1];
    const delta = latest.stat.avg - first.stat.avg;
    return {
      latest: latest.stat.avg,
      latestAt: latest.bucket.lastCapturedAt,
      delta,
      deltaPercent: first.stat.avg !== 0 ? (delta / Math.abs(first.stat.avg)) * 100 : null,
      min,
      max,
      avg: weighted / count,
      count,
      anomalyCount,
    };
  });

  protected readonly chartGeometry = computed(() => {
    const samples = this.samples();
    const { from, to, bucketSeconds } = this.series();
    const plotW = this.svgWidth() - this.padLeft - this.padRight;
    const plotH = this.svgHeight - this.padTop - this.padBottom;
    const baseY = this.padTop + plotH;
    const t0 = from.getTime();
    const span = Math.max(1, to.getTime() - t0);
    const xAt = (time: number): number => this.padLeft + Math.min(1, Math.max(0, (time - t0) / span)) * plotW;

    const xTicks = [0, 0.25, 0.5, 0.75, 1].map((ratio) => ({
      x: this.padLeft + ratio * plotW,
      anchor: ratio === 0 ? 'start' : ratio === 1 ? 'end' : 'middle',
      label: this.formatAxisTime(new Date(t0 + ratio * span)),
    }));

    if (samples.length === 0) {
      return {
        points: [] as readonly ChartPoint[],
        linePath: '',
        areaPath: '',
        yTicks: [] as readonly { y: number; value: number }[],
        xTicks,
      };
    }

    let minVal = samples[0].value;
    let maxVal = samples[0].value;
    for (const s of samples) {
      minVal = Math.min(minVal, s.value);
      maxVal = Math.max(maxVal, s.value);
    }
    const valueSpan = maxVal - minVal;
    const pad = valueSpan === 0 ? Math.max(1, Math.abs(maxVal) * 0.1) : valueSpan * 0.1;
    const yMin = Math.max(0, minVal - pad);
    const yMax = maxVal + pad;
    const ySpan = yMax - yMin || 1;

    // Time-based x so empty stretches stay empty; the point sits in the middle of its bucket.
    const points: ChartPoint[] = samples.map(({ value, bucket }) => ({
      x: xAt(bucket.startAt.getTime() + (bucketSeconds * 1000) / 2),
      y: this.padTop + plotH - ((value - yMin) / ySpan) * plotH,
      value,
      capturedAt: bucket.startAt,
      representative: bucket,
      hasAnomaly: bucket.anomalyCount > 0,
      anomalyType: bucket.anomalyType,
    }));

    // A gap of missing buckets breaks the line and the area instead of drawing a false connection.
    const segments: ChartPoint[][] = [];
    for (const [index, point] of points.entries()) {
      const previous = points[index - 1];
      const gapMs = previous === undefined ? 0 : point.capturedAt.getTime() - previous.capturedAt.getTime();
      if (previous === undefined || gapMs > bucketSeconds * 1000 * GAP_BUCKETS) {
        segments.push([point]);
      } else {
        segments[segments.length - 1].push(point);
      }
    }
    const coords = (p: ChartPoint): string => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`;
    const linePath = segments
      .map((seg) => seg.map((p, i) => `${i === 0 ? 'M' : 'L'} ${coords(p)}`).join(' '))
      .join(' ');
    const areaPath = segments
      .filter((seg) => seg.length > 1)
      .map((seg) => {
        const line = seg.map((p, i) => `${i === 0 ? 'M' : 'L'} ${coords(p)}`).join(' ');
        return `${line} L ${seg[seg.length - 1].x.toFixed(1)} ${baseY} L ${seg[0].x.toFixed(1)} ${baseY} Z`;
      })
      .join(' ');

    const yTicks = [0, 0.33, 0.66, 1].map((ratio) => ({
      y: this.padTop + plotH * (1 - ratio),
      value: yMin + ySpan * ratio,
    }));

    return { points, linePath, areaPath, yTicks, xTicks };
  });

  /** Alerts inside the window, placed on the same time axis as the line. */
  protected readonly alertMarkers = computed<readonly AlertMarker[]>(() => {
    const { from, to } = this.series();
    const t0 = from.getTime();
    const span = Math.max(1, to.getTime() - t0);
    const plotW = this.svgWidth() - this.padLeft - this.padRight;
    return this.alerts()
      .filter((alert) => alert.capturedAt.getTime() >= t0 && alert.capturedAt.getTime() < to.getTime())
      .map((alert) => ({
        x: this.padLeft + ((alert.capturedAt.getTime() - t0) / span) * plotW,
        alert,
        critical: alert.severity === 'CRITICAL',
        resolved: alert.status === 'RESOLVED',
      }))
      .sort((a, b) => a.x - b.x);
  });

  protected readonly alertSummary = computed(() => {
    const markers = this.alertMarkers();
    return {
      total: markers.length,
      critical: markers.filter((m) => m.critical).length,
      open: markers.filter((m) => !m.resolved).length,
    };
  });

  protected readonly activePoint = computed<ChartPoint | null>(() => {
    const pts = this.chartGeometry().points;
    if (pts.length === 0) return null;
    const idx = this.hoveredIndex();
    if (idx !== null && idx >= 0 && idx < pts.length) {
      return pts[idx];
    }
    return pts[pts.length - 1];
  });

  protected selectMetric(key: TelemetryMetricKey): void {
    this.selectedMetric.set(key);
    this.hoveredIndex.set(null);
  }

  protected onPointerMove(event: MouseEvent): void {
    const pts = this.chartGeometry().points;
    if (pts.length === 0) return;
    const target = event.currentTarget as SVGSVGElement | null;
    if (!target) return;
    const rect = target.getBoundingClientRect();
    if (rect.width <= 0) return;
    const svgX = ((event.clientX - rect.left) / rect.width) * this.svgWidth();

    let nearestIdx = 0;
    let nearestDist = Math.abs(pts[0].x - svgX);
    for (let i = 1; i < pts.length; i++) {
      const dist = Math.abs(pts[i].x - svgX);
      if (dist < nearestDist) {
        nearestDist = dist;
        nearestIdx = i;
      }
    }
    this.hoveredIndex.set(nearestIdx);
  }

  protected onPointerLeave(): void {
    this.hoveredIndex.set(null);
  }

  private formatAxisTime(date: Date): string {
    const locale = this.translate.getCurrentLang() || 'es';
    // The label follows the length of the window actually drawn (a zoomed window is minutes, not the preset's day).
    const { from, to } = this.series();
    const spanMs = to.getTime() - from.getTime();
    if (spanMs <= 3_600_000) {
      return new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit', second: '2-digit' }).format(date);
    }
    if (spanMs <= 2 * 86_400_000) {
      return new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit' }).format(date);
    }
    if (spanMs > 200 * 86_400_000) {
      return new Intl.DateTimeFormat(locale, { month: 'short', year: '2-digit' }).format(date);
    }
    return new Intl.DateTimeFormat(locale, { month: 'short', day: 'numeric' }).format(date);
  }
}
