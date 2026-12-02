import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideTranslateService } from '@ngx-translate/core';
import type { EquipmentRisk, RiskLevel } from '@monitoring/domain/model/monitoring';
import { RiskSummary } from './risk-summary';

function risk(
  level: RiskLevel,
  critical = 0,
  nonCritical = 0,
  reasons: string[] = [],
  reasonDetails: EquipmentRisk['reasonDetails'] = [],
): EquipmentRisk {
  return {
    equipmentId: 'equipment-1',
    name: 'Plancha',
    areaName: 'Cocina',
    riskLevel: level,
    operationalState: 'NORMAL',
    reasons,
    reasonDetails,
    openCriticalAlerts: critical,
    openNonCriticalAlerts: nonCritical,
    lastReading: null,
    evaluatedAt: new Date(),
  };
}

describe('RiskSummary', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [RiskSummary],
      providers: [provideRouter([]), provideTranslateService()],
    }).compileComponents();
  });

  function render(value: EquipmentRisk): HTMLElement {
    const fixture = TestBed.createComponent(RiskSummary);
    fixture.componentRef.setInput('risk', value);
    fixture.componentRef.setInput('storeId', 'store-1');
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('pairs the tone with an icon, the level label and a sentence about what it means', () => {
    const el = render(risk('CRITICAL_RISK', 1, 0));

    expect(el.querySelector('.rs')?.getAttribute('data-tone')).toBe('critical');
    expect(el.querySelector('.rs__badge app-icon')).not.toBeNull();
    expect(el.querySelector('.rs__label')?.textContent).toContain('monitoring.risk.CRITICAL_RISK');
    expect(el.querySelector('.rs__desc')?.textContent).toContain('monitoring.risk.desc.CRITICAL_RISK');
  });

  it('links open alerts to the alert center of the equipment', () => {
    const el = render(risk('WARNING', 0, 2));

    const link = el.querySelector('.rs__alerts a');
    expect(link?.getAttribute('href')).toContain('/stores/store-1/alerts');
    expect(link?.getAttribute('href')).toContain('equipmentId=equipment-1');
  });

  it('says there are no open alerts instead of showing zero counters', () => {
    const el = render(risk('SAFE'));

    expect(el.querySelector('.rs__alerts a')).toBeNull();
    expect(el.querySelector('.rs__alerts .ui-tag--success')).not.toBeNull();
  });

  it('translates a reason by its code, with its values', () => {
    const el = render(
      risk('WARNING', 0, 0, ['Power factor 0.6 is below 0.85.'], [{ code: 'POWER_FACTOR_LOW', values: { value: '0.6', limit: '0.85' } }]),
    );

    const text = el.querySelector('.rs__why')?.textContent ?? '';
    expect(text).toContain('monitoring.risk.reason.POWER_FACTOR_LOW');
    expect(text).not.toContain('Power factor 0.6 is below 0.85.');
  });

  it('falls back to the server text for a code the interface does not know', () => {
    const el = render(
      risk('WARNING', 0, 0, ['A brand new rule fired.'], [{ code: 'SOMETHING_NEW', values: {} }]),
    );

    expect(el.querySelector('.rs__why')?.textContent).toContain('A brand new rule fired.');
  });

  it('falls back to the server text when the server sends no codes at all', () => {
    const el = render(risk('WARNING', 0, 1, ['1 open non-critical alert(s).']));

    expect(el.querySelector('.rs__why')?.textContent).toContain('1 open non-critical alert(s).');
  });
});
