import { BehaviorSubject, of } from 'rxjs';
import { type PageVisibilityPort, pollAdaptive } from '@shared/application/polling';

describe('pollAdaptive', () => {
  let visible$: BehaviorSubject<boolean>;
  let live$: BehaviorSubject<boolean>;
  let loads: number;
  const visibility = (): PageVisibilityPort => ({ visible$ });

  function start(): { stop: () => void } {
    const subscription = pollAdaptive(visibility(), live$, { liveMs: 60_000, fallbackMs: 10_000 }, () => {
      loads++;
      return of(loads);
    }).subscribe();
    return { stop: () => subscription.unsubscribe() };
  }

  beforeEach(() => {
    vi.useFakeTimers();
    visible$ = new BehaviorSubject(true);
    live$ = new BehaviorSubject(false);
    loads = 0;
  });

  afterEach(() => vi.useRealTimers());

  it('polls at the short fallback cadence while realtime is not live', () => {
    const run = start();

    expect(loads).toBe(1);
    vi.advanceTimersByTime(30_000);

    expect(loads).toBe(4);
    run.stop();
  });

  it('slows down to the safety-net cadence while live, instead of stopping', () => {
    live$.next(true);
    const run = start();
    expect(loads).toBe(1);

    vi.advanceTimersByTime(30_000);
    expect(loads).toBe(1);
    vi.advanceTimersByTime(30_000);

    expect(loads).toBe(2);
    run.stop();
  });

  it('loads at once whenever the connection state changes, then follows the new cadence', () => {
    const run = start();
    const before = loads;

    live$.next(true);
    expect(loads).toBe(before + 1);
    live$.next(false);
    expect(loads).toBe(before + 2);
    vi.advanceTimersByTime(10_000);

    expect(loads).toBe(before + 3);
    run.stop();
  });

  it('does not poll while the tab is hidden and resumes when it is visible again', () => {
    visible$.next(false);
    const run = start();

    vi.advanceTimersByTime(60_000);
    expect(loads).toBe(0);
    visible$.next(true);

    expect(loads).toBe(1);
    run.stop();
  });
});
