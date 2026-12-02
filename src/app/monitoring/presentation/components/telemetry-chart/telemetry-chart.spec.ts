import { TestBed } from '@angular/core/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { of, Subject } from 'rxjs';
import { PageVisibilityPort } from '@shared/application/polling';
import { MonitoringPort } from '@monitoring/application/ports/monitoring.port';
import { EquipmentAlertsPort } from '@monitoring/application/ports/equipment-alerts.port';
import { TelemetryStreamPort } from '@monitoring/application/ports/telemetry-stream.port';
import { MonitoringStore } from '@monitoring/application/monitoring.store';
import type { MeasurementSeries, SeriesBucket, SeriesStat } from '@monitoring/domain/model/monitoring';
import { TelemetryChart } from './telemetry-chart';

const FROM = new Date('2026-12-01T00:00:00Z');
const BUCKET_SECONDS = 3600;

function stat(avg: number, spread = 0): SeriesStat {
  return { avg, min: avg - spread, max: avg + spread };
}

/** A bucket `hour` hours after the start of the range. */
function bucket(hour: number, current: number, anomalyCount = 0, count = 10): SeriesBucket {
  const startAt = new Date(FROM.getTime() + hour * BUCKET_SECONDS * 1000);
  return {
    startAt,
    lastCapturedAt: new Date(startAt.getTime() + 59 * 60 * 1000),
    count,
    anomalyCount,
    anomalyType: anomalyCount > 0 ? 'OVERCURRENT' : null,
    voltage: stat(220, 2),
    current: stat(current, 1),
    powerFactor: stat(0.95),
    frequency: stat(60),
    temperatureCelsius: null,
  };
}

function seriesOf(...buckets: SeriesBucket[]): MeasurementSeries {
  return {
    from: FROM,
    to: new Date(FROM.getTime() + 24 * BUCKET_SECONDS * 1000),
    bucketSeconds: BUCKET_SECONDS,
    totalReadings: buckets.reduce((sum, b) => sum + b.count, 0),
    buckets,
  };
}

describe('TelemetryChart', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TelemetryChart],
      providers: [provideTranslateService()],
    }).compileComponents();
  });

  it('renders SVG chart, KPIs, and anomaly markers for the aggregated buckets', () => {
    const fixture = TestBed.createComponent(TelemetryChart);
    fixture.componentRef.setInput('preset', '24h');
    fixture.componentRef.setInput('series', seriesOf(bucket(1, 0.12), bucket(2, 11.82, 3), bucket(3, 9.9)));
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('svg path.tc-line')).not.toBeNull();
    expect(el.querySelector('svg path.tc-area')).not.toBeNull();
    expect(el.querySelectorAll('svg circle.tc-anomaly-dot').length).toBe(1);
    expect(el.querySelectorAll('.tc-metric-tab').length).toBe(4);
  });

  it('uses the real bucket minimum and maximum for the KPIs, not the bucket averages', () => {
    const fixture = TestBed.createComponent(TelemetryChart);
    fixture.componentRef.setInput('preset', '24h');
    fixture.componentRef.setInput('series', seriesOf(bucket(1, 5), bucket(2, 6)));
    fixture.detectChanges();

    // current spread is ±1 per bucket: min 4 (bucket 1), max 7 (bucket 2)
    const kpis = (fixture.nativeElement as HTMLElement).querySelector('.tc-kpis')?.textContent ?? '';
    expect(kpis).toContain('4');
    expect(kpis).toContain('7');
  });

  it('breaks the line at a gap of missing buckets instead of connecting across it', () => {
    const fixture = TestBed.createComponent(TelemetryChart);
    fixture.componentRef.setInput('preset', '24h');
    fixture.componentRef.setInput('series', seriesOf(bucket(1, 5), bucket(2, 6), bucket(10, 7), bucket(11, 8)));
    fixture.detectChanges();

    const line = (fixture.nativeElement as HTMLElement).querySelector('svg path.tc-line')?.getAttribute('d') ?? '';
    expect(line.match(/M /g)?.length).toBe(2);
  });

  it('draws the alerts inside the window as markers and counts them, ignoring the ones outside', () => {
    const fixture = TestBed.createComponent(TelemetryChart);
    fixture.componentRef.setInput('preset', '24h');
    fixture.componentRef.setInput('series', seriesOf(bucket(1, 5), bucket(2, 6)));
    const at = (hour: number): Date => new Date(FROM.getTime() + hour * BUCKET_SECONDS * 1000);
    fixture.componentRef.setInput('alerts', [
      { id: 'a1', equipmentId: 'e1', severity: 'CRITICAL', anomalyType: 'OVERCURRENT', status: 'OPEN', capturedAt: at(2) },
      { id: 'a2', equipmentId: 'e1', severity: 'NON_CRITICAL', anomalyType: 'LOW_POWER_FACTOR', status: 'RESOLVED', capturedAt: at(3) },
      { id: 'a3', equipmentId: 'e1', severity: 'CRITICAL', anomalyType: 'OVERCURRENT', status: 'OPEN', capturedAt: at(-5) },
    ]);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelectorAll('svg g.tc-alert').length).toBe(2);
    expect(el.querySelectorAll('svg g.tc-alert--critical').length).toBe(1);
    expect(el.querySelectorAll('svg g.tc-alert--resolved').length).toBe(1);
    expect(el.querySelector('.tc-alerts')?.textContent).toContain('alertsInPeriod'); // counts are interpolated by the translation
  });

  it('says when the window was zoomed onto the period with data', () => {
    const fixture = TestBed.createComponent(TelemetryChart);
    fixture.componentRef.setInput('preset', '24h');
    fixture.componentRef.setInput('series', { ...seriesOf(bucket(1, 5), bucket(2, 6)), zoomed: true });
    fixture.detectChanges();

    expect((fixture.nativeElement as HTMLElement).textContent).toContain('monitoring.equipment.chartZoomed');
  });

  it('switches metrics when another electrical tab is clicked', () => {
    const fixture = TestBed.createComponent(TelemetryChart);
    fixture.componentRef.setInput('preset', '7d');
    fixture.componentRef.setInput('series', seriesOf(bucket(1, 0.12), bucket(2, 11.82)));
    fixture.detectChanges();

    const tabs = fixture.nativeElement.querySelectorAll('.tc-metric-tab') as NodeListOf<HTMLButtonElement>;
    tabs[1].click(); // Voltage (V)
    fixture.detectChanges();

    expect(tabs[1].classList.contains('tc-metric-tab--active')).toBe(true);
    expect(fixture.nativeElement.querySelector('.tc-readout__primary')?.textContent).toContain('220');
  });
});

describe('MonitoringStore.loadHistorySeries', () => {
  it('asks the backend for one aggregated series, whatever the window', () => {
    const requests: { range: { from: Date; to: Date }; buckets: number }[] = [];
    let rawPageCalls = 0;
    const mockPort: Partial<MonitoringPort> = {
      getMeasurementSeries: (_storeId, _areaId, _eqId, range, buckets) => {
        requests.push({ range, buckets });
        return of(seriesOf(bucket(1, 5), bucket(2, 5), bucket(3, 5), bucket(4, 5)));
      },
      getMeasurements: () => {
        rawPageCalls++;
        throw new Error('raw pages must not be used for the chart');
      },
    };

    TestBed.configureTestingModule({
      providers: [
        { provide: MonitoringPort, useValue: mockPort },
        { provide: TelemetryStreamPort, useValue: { updates$: new Subject(), reconnected$: new Subject(), live$: of(true) } },
        { provide: EquipmentAlertsPort, useValue: { live$: new Subject(), reconnected$: new Subject(), forEquipment: () => of([]) } },
        { provide: PageVisibilityPort, useValue: { visible$: of(true), isVisible: () => true } },
      ],
    });

    const store = TestBed.inject(MonitoringStore);
    const now = new Date('2026-12-02T00:00:00Z');
    store.loadHistorySeries('s1', 'a1', 'e1', '1y', { from: new Date(now.getTime() - 365 * 86_400_000), to: now });

    expect(requests.length).toBe(1);
    expect(requests[0].buckets).toBe(120);
    expect(rawPageCalls).toBe(0);
    expect(store.historySeries.data()?.buckets.length).toBe(4);
  });

  it('zooms onto the data when the readings are too few to draw a line', () => {
    const requests: { from: Date; to: Date }[] = [];
    const mockPort: Partial<MonitoringPort> = {
      getMeasurementSeries: (_s, _a, _e, range) => {
        requests.push(range);
        // first call: a wide window with one filled bucket; second call: the zoomed window
        return of(requests.length === 1 ? seriesOf(bucket(20, 5)) : { ...seriesOf(bucket(20, 5), bucket(21, 6)), from: range.from, to: range.to });
      },
    };
    TestBed.configureTestingModule({
      providers: [
        { provide: MonitoringPort, useValue: mockPort },
        { provide: TelemetryStreamPort, useValue: { updates$: new Subject(), reconnected$: new Subject(), live$: of(true) } },
        { provide: EquipmentAlertsPort, useValue: { live$: new Subject(), reconnected$: new Subject(), forEquipment: () => of([]) } },
        { provide: PageVisibilityPort, useValue: { visible$: of(true), isVisible: () => true } },
      ],
    });

    const store = TestBed.inject(MonitoringStore);
    store.loadHistorySeries('s1', 'a1', 'e1', '24h', { from: FROM, to: new Date(FROM.getTime() + 86_400_000) });

    expect(requests).toHaveLength(2);
    expect(requests[1].from).toEqual(bucket(20, 5).startAt);
    expect(requests[1].to.getTime() - requests[1].from.getTime()).toBeGreaterThanOrEqual(120_000);
    expect(store.historySeries.data()?.zoomed).toBe(true);
  });
});
