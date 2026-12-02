import { TestBed } from '@angular/core/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { monthWeeks, shiftsByDay } from '@stores/domain/model/shift-calendar';
import type { ShiftAssignment } from '@stores/domain/model/shift-roster';
import { ShiftMonthCalendar } from './shift-month-calendar';

function shift(code: string, name: string, start: Date, end: Date): ShiftAssignment {
  return { id: `${code}-${start.getTime()}`, workerCode: code, workerName: name, role: 'OPERATIONAL_STAFF', startsAt: start, endsAt: end, createdAt: start };
}

describe('ShiftMonthCalendar', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [ShiftMonthCalendar], providers: [provideTranslateService()] }).compileComponents();
  });

  function render(shifts: ShiftAssignment[], selected = new Date(2026, 11, 2), now = new Date(2026, 11, 2, 9)) {
    const weeks = monthWeeks(selected);
    const fixture = TestBed.createComponent(ShiftMonthCalendar);
    fixture.componentRef.setInput('weeks', weeks);
    fixture.componentRef.setInput('shiftsByDay', shiftsByDay(shifts, weeks.flat()));
    fixture.componentRef.setInput('selectedDay', selected);
    fixture.componentRef.setInput('now', now);
    fixture.detectChanges();
    return fixture;
  }

  it('lays the month out in complete Monday-first weeks and dims the days of other months', () => {
    const el = render([]).nativeElement as HTMLElement;

    expect(el.querySelectorAll('.smc__weekday')).toHaveLength(7);
    expect(el.querySelectorAll('.smc__day')).toHaveLength(35); // December 2026 needs five weeks
    expect(el.querySelectorAll('.smc__day--outside').length).toBe(35 - 31);
  });

  it('marks today and the selected day', () => {
    const el = render([]).nativeElement as HTMLElement;

    expect(el.querySelectorAll('.smc__day--today')).toHaveLength(1);
    expect(el.querySelector('.smc__day--today .smc__number')?.textContent).toBe('2');
    expect(el.querySelectorAll('.smc__day--selected')).toHaveLength(1);
  });

  it('shows the shift count of a day and only the first three shifts, then "more"', () => {
    const shifts = [6, 8, 10, 12, 14].map((hour, i) => shift(`${i}`, `Worker ${i}`, new Date(2026, 11, 5, hour), new Date(2026, 11, 5, hour + 2)));
    const el = render(shifts).nativeElement as HTMLElement;

    const cell = [...el.querySelectorAll<HTMLElement>('.smc__day')].find((c) => c.querySelector('.smc__number')?.textContent === '5');
    expect(cell?.querySelector('.smc__count')?.textContent).toBe('5');
    expect(cell?.querySelectorAll('.smc__shift')).toHaveLength(3);
    expect(cell?.querySelector('.smc__more')).not.toBeNull();
  });

  it('shows a night shift on both days it touches', () => {
    const el = render([shift('1', 'Ana', new Date(2026, 11, 9, 22), new Date(2026, 11, 10, 6))]).nativeElement as HTMLElement;

    const counts = [...el.querySelectorAll<HTMLElement>('.smc__day')]
      .filter((c) => c.querySelector('.smc__count') !== null)
      .map((c) => c.querySelector('.smc__number')?.textContent);
    expect(counts).toEqual(['9', '10']);
  });

  it('emits the day when it is selected', () => {
    const fixture = render([]);
    const opened: Date[] = [];
    fixture.componentInstance.dayOpened.subscribe((d) => opened.push(d));

    const buttons = (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLButtonElement>('.smc__button');
    buttons[4].click();

    expect(opened).toHaveLength(1);
    expect(opened[0]).toEqual(new Date(2026, 11, 4)); // week 1 starts Monday Nov 30: index 4 is Friday Dec 4
  });
});
