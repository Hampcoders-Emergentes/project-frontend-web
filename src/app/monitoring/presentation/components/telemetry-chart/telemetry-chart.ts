import { Component, computed, inject, input, signal } from '@angular/core';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import type { HistoryPreset } from '@monitoring/application/monitoring.store';
import type { Measurement } from '@monitoring/domain/model/monitoring';
import { AnomalyLabelPipe } from '@shared/presentation/pipes/anomaly-label.pipe';
import { LocalizedDatePipe } from '@shared/presentation/pipes/localized-date.pipe';
import { LocalizedNumberPipe } from '@shared/presentation/pipes/localized-number.pipe';

export type TelemetryMetricKey = 'current' | 'voltage' | 'power' | 'powerFactor' | 'frequency' | 'temperature';

interface MetricConfig {
  readonly key: TelemetryMetricKey;
  readonly labelKey: string;
  readonly unit: string;
  readonly digits: number;
  readonly extract: (m: Measurement) => number | null;
}

const METRICS: readonly MetricConfig[] = [
  { key: 'current', labelKey: 'monitoring.reading.current', unit: 'A', digits: 2, extract: (m) => m.current },
  { key: 'voltage', labelKey: 'monitoring.reading.voltage', unit: 'V', digits: 1, extract: (m) => m.voltage },
  { key: 'power', labelKey: 'monitoring.reading.power', unit: 'kW', digits: 2, extract: (m) => m.activePowerKw },
  { key: 'powerFactor', labelKey: 'monitoring.reading.powerFactor', unit: '', digits: 2, extract: (m) => m.powerFactor },
  { key: 'frequency', labelKey: 'monitoring.reading.frequency', unit: 'Hz', digits: 1, extract: (m) => m.frequency },
  { key: 'temperature', labelKey: 'monitoring.reading.temperature', unit: '°C', digits: 1, extract: (m) => m.temperatureCelsius },
];

const MAX_PLOT_POINTS = 140;

export interface ChartPoint {
  readonly x: number;
  readonly y: number;
  readonly value: number;
  readonly capturedAt: Date;
  readonly representative: Measurement;
  readonly hasAnomaly: boolean;
  readonly anomalyType: string | null;
}

interface BucketedSample {
  readonly value: number;
  readonly capturedAt: Date;
  readonly representative: Measurement;
  readonly hasAnomaly: boolean;
  readonly anomalyType: string | null;
}

/**
 * Stock-market-style interactive SVG area/line chart for historical equipment telemetry.
 * Supports metric switching, period KPIs (latest, min, avg, max, anomalies), anomaly markers,
 * and pointer crosshair inspection.
 */
@Component({
  imports: [TranslatePipe, AnomalyLabelPipe, LocalizedDatePipe, LocalizedNumberPipe],
  selector: 'app-telemetry-chart',
  styleUrl: './telemetry-chart.css',
  templateUrl: './telemetry-chart.html',
})
export class TelemetryChart {
  private readonly translate = inject(TranslateService);

  readonly measurements = input.required<readonly Measurement[]>();
  readonly preset = input.required<HistoryPreset>();

  protected readonly selectedMetric = signal<TelemetryMetricKey>('current');
  protected readonly hoveredIndex = signal<number | null>(null);

  protected readonly svgWidth = 800;
  protected readonly svgHeight = 260;
  protected readonly padLeft = 56;
  protected readonly padRight = 16;
  protected readonly padTop = 18;
  protected readonly padBottom = 32;

  protected readonly availableMetrics = computed<readonly MetricConfig[]>(() => {
    const items = this.measurements();
    return METRICS.filter((metric) => {
      if (metric.key === 'power' || metric.key === 'temperature') {
        return items.some((m) => metric.extract(m) !== null);
      }
      return true;
    });
  });

  protected readonly activeMetric = computed<MetricConfig>(() => {
    const available = this.availableMetrics();
    return available.find((m) => m.key === this.selectedMetric()) ?? available[0] ?? METRICS[0];
  });

  protected readonly summary = computed(() => {
    const items = this.measurements();
    const metric = this.activeMetric();
    const valid: { value: number; measurement: Measurement }[] = [];
    let anomalyCount = 0;

    for (const m of items) {
      if (m.detectedAnomalyType !== null) {
        anomalyCount++;
      }
      const value = metric.extract(m);
      if (value !== null && Number.isFinite(value)) {
        valid.push({ value, measurement: m });
      }
    }

    if (valid.length === 0) {
      return null;
    }

    let min = valid[0];
    let max = valid[0];
    let sum = 0;
    for (const entry of valid) {
      sum += entry.value;
      if (entry.value < min.value) min = entry;
      if (entry.value > max.value) max = entry;
    }

    const first = valid[0];
    const latest = valid[valid.length - 1];
    const delta = latest.value - first.value;
    const deltaPercent = first.value !== 0 ? (delta / Math.abs(first.value)) * 100 : null;

    return {
      latest: latest.value,
      latestAt: latest.measurement.capturedAt,
      delta,
      deltaPercent,
      min: min.value,
      minAt: min.measurement.capturedAt,
      max: max.value,
      maxAt: max.measurement.capturedAt,
      avg: sum / valid.length,
      count: valid.length,
      anomalyCount,
    };
  });

  private readonly samples = computed<readonly BucketedSample[]>(() => {
    const items = this.measurements();
    const metric = this.activeMetric();
    const valid = items
      .map((m) => ({ m, value: metric.extract(m) }))
      .filter((entry): entry is { m: Measurement; value: number } => entry.value !== null && Number.isFinite(entry.value));

    if (valid.length <= MAX_PLOT_POINTS) {
      return valid.map(({ m, value }) => ({
        value,
        capturedAt: m.capturedAt,
        representative: m,
        hasAnomaly: m.detectedAnomalyType !== null,
        anomalyType: m.detectedAnomalyType,
      }));
    }

    const bucketSize = valid.length / MAX_PLOT_POINTS;
    const bucketed: BucketedSample[] = [];
    for (let i = 0; i < MAX_PLOT_POINTS; i++) {
      const start = Math.floor(i * bucketSize);
      const end = Math.min(valid.length, Math.floor((i + 1) * bucketSize));
      if (start >= end) continue;
      const slice = valid.slice(start, end);
      const avg = slice.reduce((acc, item) => acc + item.value, 0) / slice.length;
      const anomalyItem = slice.find((item) => item.m.detectedAnomalyType !== null);
      const last = slice[slice.length - 1];
      bucketed.push({
        value: avg,
        capturedAt: last.m.capturedAt,
        representative: anomalyItem?.m ?? last.m,
        hasAnomaly: anomalyItem !== undefined,
        anomalyType: anomalyItem?.m.detectedAnomalyType ?? null,
      });
    }
    return bucketed;
  });

  protected readonly chartGeometry = computed(() => {
    const pts = this.samples();
    const plotW = this.svgWidth - this.padLeft - this.padRight;
    const plotH = this.svgHeight - this.padTop - this.padBottom;
    const baseY = this.padTop + plotH;

    if (pts.length === 0) {
      return {
        points: [] as readonly ChartPoint[],
        linePath: '',
        areaPath: '',
        yTicks: [] as readonly { y: number; value: number }[],
        xTicks: [] as readonly { x: number; label: string }[],
      };
    }

    let minVal = pts[0].value;
    let maxVal = pts[0].value;
    for (const p of pts) {
      if (p.value < minVal) minVal = p.value;
      if (p.value > maxVal) maxVal = p.value;
    }

    const span = maxVal - minVal;
    const pad = span === 0 ? Math.max(1, Math.abs(maxVal) * 0.1) : span * 0.1;
    const yMin = Math.max(0, minVal - pad);
    const yMax = maxVal + pad;
    const ySpan = yMax - yMin || 1;

    const points: ChartPoint[] = pts.map((p, index) => {
      const x =
        pts.length === 1
          ? this.padLeft + plotW / 2
          : this.padLeft + (index / (pts.length - 1)) * plotW;
      const y = this.padTop + plotH - ((p.value - yMin) / ySpan) * plotH;
      return {
        x,
        y,
        value: p.value,
        capturedAt: p.capturedAt,
        representative: p.representative,
        hasAnomaly: p.hasAnomaly,
        anomalyType: p.anomalyType,
      };
    });

    const linePath = points
      .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
      .join(' ');

    const areaPath =
      points.length > 1
        ? `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${baseY} L ${points[0].x.toFixed(1)} ${baseY} Z`
        : '';

    const yTicks = [0, 0.33, 0.66, 1].map((ratio) => ({
      y: this.padTop + plotH * (1 - ratio),
      value: yMin + ySpan * ratio,
    }));

    const tickCount = Math.min(5, points.length);
    const xTicks: { x: number; label: string }[] = [];
    if (tickCount === 1) {
      xTicks.push({ x: points[0].x, label: this.formatAxisTime(points[0].capturedAt) });
    } else {
      for (let i = 0; i < tickCount; i++) {
        const idx = Math.round((i / (tickCount - 1)) * (points.length - 1));
        xTicks.push({ x: points[idx].x, label: this.formatAxisTime(points[idx].capturedAt) });
      }
    }

    return { points, linePath, areaPath, yTicks, xTicks };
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
    const svgX = ((event.clientX - rect.left) / rect.width) * this.svgWidth;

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
    const preset = this.preset();
    if (preset === '24h') {
      return new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit' }).format(date);
    }
    if (preset === '1y') {
      return new Intl.DateTimeFormat(locale, { month: 'short', year: '2-digit' }).format(date);
    }
    return new Intl.DateTimeFormat(locale, { month: 'short', day: 'numeric' }).format(date);
  }
}
