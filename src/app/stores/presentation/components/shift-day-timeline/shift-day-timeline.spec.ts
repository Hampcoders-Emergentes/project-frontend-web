import { TestBed } from '@angular/core/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { dayLanes } from '@stores/domain/model/shift-calendar';
import type { ShiftAssignment } from '@stores/domain/model/shift-roster';
import { ShiftDayTimeline } from './shift-day-timeline';

function shift(code: string, name: string, start: Date, end: Date): ShiftAssignment {
  return { id: `${code}-${start.getTime()}`, workerCode: code, workerName: name, role: 'OPERATIONAL_STAFF', startsAt: start, endsAt: end, createdAt: start };
}

const day = new Date(2026, 11, 2);

describe('ShiftDayTimeline', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [ShiftDayTimeline], providers: [provideTranslateService()] }).compileComponents();
  });

  function render(shifts: ShiftAssignment[], query = '', now = new Date(2026, 11, 2, 9)) {
    const fixture = TestBed.createComponent(ShiftDayTimeline);
    fixture.componentRef.setInput('lanes', dayLanes(shifts, day));
    fixture.componentRef.setInput('now', now);
    fixture.componentRef.setInput('nowPercent', 37.5);
    fixture.componentRef.setInput('query', query);
    fixture.detectChanges();
    return fixture;
  }

  it('draws one lane per worker with a positioned block per shift', () => {
    const fixture = render([
      shift('1', 'Ana', new Date(2026, 11, 2, 6), new Date(2026, 11, 2, 14)),
      shift('2', 'Beto', new Date(2026, 11, 2, 14), new Date(2026, 11, 2, 22)),
    ]);
    const el = fixture.nativeElement as HTMLElement;

    expect(el.querySelectorAll('.sdt__lane')).toHaveLength(2);
    const block = el.querySelector<HTMLElement>('.sdt__block');
    expect(block?.style.left).toBe('25%');
    expect(block?.style.width).toContain('33.33');
    expect(el.querySelector('.sdt__now')).not.toBeNull();
  });

  it('draws a shift that crosses midnight open on the side that continues', () => {
    const el = render([shift('2', 'Beto', new Date(2026, 11, 1, 22), new Date(2026, 11, 2, 6))]).nativeElement as HTMLElement;

    expect(el.querySelector('.sdt__block--open-start')).not.toBeNull();
    expect(el.querySelector('.sdt__block--open-end')).toBeNull();
  });

  it('marks the shift in progress and emits the shift that is selected', () => {
    const fixture = render([shift('1', 'Ana', new Date(2026, 11, 2, 6), new Date(2026, 11, 2, 14))]);
    const selected: ShiftAssignment[] = [];
    fixture.componentInstance.shiftSelected.subscribe((s) => selected.push(s));
    const block = (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('.sdt__block');

    block?.click();

    expect(block?.classList.contains('sdt__block--ongoing')).toBe(true);
    expect(selected.map((s) => s.workerCode)).toEqual(['1']);
  });

  it('highlights the part of the worker name that matches the search, ignoring accents', () => {
    const el = render([shift('1', 'José Pérez', new Date(2026, 11, 2, 6), new Date(2026, 11, 2, 14))], 'jose').nativeElement as HTMLElement;

    expect(el.querySelector('.sdt__label mark')?.textContent).toBe('José');
  });
});
