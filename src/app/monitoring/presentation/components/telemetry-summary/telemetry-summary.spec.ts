import { TestBed } from '@angular/core/testing';
import { provideTranslateService } from '@ngx-translate/core';
import type { ElectricalReading, EquipmentTelemetry, TelemetryState } from '@monitoring/domain/model/monitoring';
import { TelemetrySummary } from './telemetry-summary';

const reading: ElectricalReading = {
  capturedAt: new Date('2026-12-02T10:00:00Z'),
  voltage: 220,
  current: 7.77,
  powerFactor: 0.95,
  frequency: 60,
  activePowerKw: null,
  leakageCurrentAmps: null,
  temperatureCelsius: 41.5,
  detectedAnomalyType: null,
};

function telemetry(state: TelemetryState, last: ElectricalReading | null = reading): EquipmentTelemetry {
  return { state, sensorSerialNumber: 'ESP32-1', lastMeasurement: last };
}

describe('TelemetrySummary', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [TelemetrySummary], providers: [provideTranslateService()] }).compileComponents();
  });

  function render(value: EquipmentTelemetry, live = false): HTMLElement {
    const fixture = TestBed.createComponent(TelemetrySummary);
    fixture.componentRef.setInput('telemetry', value);
    fixture.componentRef.setInput('live', live);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('shows one tile per available metric, skipping the sensors the panel does not have', () => {
    const el = render(telemetry('NORMAL'));

    // current, voltage, power factor, frequency, temperature (no active power, no leakage)
    expect(el.querySelectorAll('.ts__tile').length).toBe(5);
    expect(el.querySelector('.ts__stale')).toBeNull();
  });

  it('never shows values of stale telemetry: only when the last reading arrived', () => {
    const el = render(telemetry('STALE'));

    expect(el.querySelectorAll('.ts__tile').length).toBe(0);
    expect(el.querySelector('.ts__stale')?.textContent).toContain('monitoring.reading.noFreshData');
  });

  it('says there is no data when nothing was ever reported', () => {
    const el = render(telemetry('UNKNOWN', null));

    expect(el.querySelector('.ts__stale')?.textContent).toContain('monitoring.reading.noData');
  });

  it('flags an anomalous reading', () => {
    const el = render(telemetry('ANOMALY', { ...reading, detectedAnomalyType: 'OVERCURRENT' }));

    expect(el.querySelector('.ts__anomaly')).not.toBeNull();
    expect(el.querySelector('.ts')?.getAttribute('data-state')).toBe('ANOMALY');
  });

  it('tells live delivery apart from periodic refresh with a text label', () => {
    expect(render(telemetry('NORMAL'), true).querySelector('.ts__live')?.textContent).toContain('monitoring.equipment.live');
    expect(render(telemetry('NORMAL'), false).querySelector('.ts__live')).toBeNull();
  });
});
