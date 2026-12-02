import { TestBed } from '@angular/core/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { of } from 'rxjs';
import type { Page } from '@shared/application/page';
import { PageVisibilityPort } from '@shared/application/polling';
import { dateRangeProblem } from '@shared/domain/date-range';
import { MonitoringPort } from '@monitoring/application/ports/monitoring.port';
import { MonitoringStore } from '@monitoring/application/monitoring.store';
import type { Measurement } from '@monitoring/domain/model/monitoring';
import { TelemetryChart } from './telemetry-chart';

function makeMeasurement(id: string, iso: string, current: number, anomaly: string | null = null): Measurement {
  return {
    readingId: id,
    capturedAt: new Date(iso),
    voltage: 220,
    current,
    powerFactor: 0.95,
    frequency: 60,
    activePowerKw: null,
    leakageCurrentAmps: null,
    temperatureCelsius: null,
    detectedAnomalyType: anomaly,
    detectedSeverity: anomaly ? 'WARNING' : null,
  };
}

describe('TelemetryChart', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TelemetryChart],
      providers: [provideTranslateService()],
    }).compileComponents();
  });

  it('renders SVG chart, KPIs, and anomaly markers for historical readings', () => {
    const fixture = TestBed.createComponent(TelemetryChart);
    fixture.componentRef.setInput('preset', '24h');
    fixture.componentRef.setInput('measurements', [
      makeMeasurement('r1', '2026-12-01T08:00:00Z', 0.12),
      makeMeasurement('r2', '2026-12-01T09:00:00Z', 11.82, 'OVERCURRENT'),
      makeMeasurement('r3', '2026-12-01T10:00:00Z', 9.9),
    ]);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('svg path.tc-line')).not.toBeNull();
    expect(el.querySelector('svg path.tc-area')).not.toBeNull();
    expect(el.querySelectorAll('svg circle.tc-anomaly-dot').length).toBe(1);
    expect(el.querySelectorAll('.tc-metric-tab').length).toBe(4);
  });

  it('switches metrics when another electrical tab is clicked', () => {
    const fixture = TestBed.createComponent(TelemetryChart);
    fixture.componentRef.setInput('preset', '7d');
    fixture.componentRef.setInput('measurements', [
      makeMeasurement('r1', '2026-12-01T08:00:00Z', 0.12),
      makeMeasurement('r2', '2026-12-01T09:00:00Z', 11.82),
    ]);
    fixture.detectChanges();

    const tabs = fixture.nativeElement.querySelectorAll('.tc-metric-tab') as NodeListOf<HTMLButtonElement>;
    tabs[1].click(); // Voltage (V)
    fixture.detectChanges();

    expect(tabs[1].classList.contains('tc-metric-tab--active')).toBe(true);
    expect(fixture.nativeElement.querySelector('.tc-readout__primary')?.textContent).toContain('220');
  });
});

describe('MonitoringStore.loadHistorySeries', () => {
  it('splits 1-year queries into 12 valid <=31-day slices and sorts chronologically', () => {
    const requestedRanges: { from: Date; to: Date }[] = [];
    const mockPort: Partial<MonitoringPort> = {
      getMeasurements: (_storeId, _areaId, _eqId, range, page): ReturnType<MonitoringPort['getMeasurements']> => {
        requestedRanges.push(range);
        const item = makeMeasurement(`r-${requestedRanges.length}`, range.from.toISOString(), requestedRanges.length);
        const result: Page<Measurement> = {
          items: [item],
          page,
          pageSize: 50,
          totalCount: 1,
          totalPages: 1,
          hasMore: false,
        };
        return of(result);
      },
    };

    TestBed.configureTestingModule({
      providers: [
        { provide: MonitoringPort, useValue: mockPort },
        { provide: PageVisibilityPort, useValue: { visible$: of(true), isVisible: () => true } },
      ],
    });

    const store = TestBed.inject(MonitoringStore);
    const now = new Date('2026-12-02T00:00:00Z');
    store.loadHistorySeries('s1', 'a1', 'e1', '1y', {
      from: new Date(now.getTime() - 365 * 86_400_000),
      to: now,
    });

    expect(requestedRanges.length).toBe(12);
    for (const r of requestedRanges) {
      expect(dateRangeProblem(r)).toBeNull();
    }

    const data = store.historySeries.data();
    expect(data?.length).toBe(12);
    expect(data![0].capturedAt.getTime()).toBeLessThan(data![11].capturedAt.getTime());
  });
});
