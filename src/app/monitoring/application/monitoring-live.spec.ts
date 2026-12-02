import { TestBed } from '@angular/core/testing';
import { of, Subject } from 'rxjs';
import { PageVisibilityPort } from '@shared/application/polling';
import { MonitoringPort } from '@monitoring/application/ports/monitoring.port';
import { EquipmentAlertsPort } from '@monitoring/application/ports/equipment-alerts.port';
import { TelemetryStreamPort } from '@monitoring/application/ports/telemetry-stream.port';
import { MonitoringStore } from '@monitoring/application/monitoring.store';
import type {
  ChartAlert,
  ElectricalReading,
  EquipmentRisk,
  EquipmentTelemetry,
  LiveTelemetry,
  RiskLevel,
  TelemetryState,
} from '@monitoring/domain/model/monitoring';
import { toLiveTelemetry } from '@monitoring/infrastructure/realtime/telemetry-stream.adapter';

function reading(iso: string, anomaly: string | null = null): ElectricalReading {
  return {
    capturedAt: new Date(iso),
    voltage: 220,
    current: 5,
    powerFactor: 0.95,
    frequency: 60,
    activePowerKw: 1,
    leakageCurrentAmps: null,
    temperatureCelsius: null,
    detectedAnomalyType: anomaly,
  };
}

function risk(level: RiskLevel): EquipmentRisk {
  return {
    equipmentId: 'e1',
    name: 'Plancha',
    areaName: 'Cocina',
    riskLevel: level,
    operationalState: 'NORMAL',
    reasons: [],
    reasonDetails: [],
    openCriticalAlerts: 0,
    openNonCriticalAlerts: 0,
    lastReading: null,
    evaluatedAt: new Date(),
  };
}

describe('MonitoringStore realtime telemetry', () => {
  let updates$: Subject<LiveTelemetry>;
  let reconnected$: Subject<void>;
  let alerts$: Subject<ChartAlert>;
  let alertsReconnected$: Subject<void>;
  let alertHistory: ChartAlert[];
  let seriesCalls: number;
  let riskCalls: number;
  let initialTelemetry: EquipmentTelemetry;
  let riskLevel: RiskLevel;

  function setup(): MonitoringStore {
    updates$ = new Subject<LiveTelemetry>();
    reconnected$ = new Subject<void>();
    alerts$ = new Subject<ChartAlert>();
    alertsReconnected$ = new Subject<void>();
    alertHistory = [];
    seriesCalls = 0;
    riskCalls = 0;
    const port: Partial<MonitoringPort> = {
      getRiskLevel: () => {
        riskCalls++;
        return of(risk(riskLevel));
      },
      getTelemetry: () => of(initialTelemetry),
      getMeasurementSeries: () => {
        seriesCalls++;
        return of({ from: new Date(), to: new Date(), bucketSeconds: 60, totalReadings: 0, buckets: [] });
      },
    };
    TestBed.configureTestingModule({
      providers: [
        { provide: MonitoringPort, useValue: port },
        { provide: TelemetryStreamPort, useValue: { updates$, reconnected$, live$: of(true) } },
        {
          provide: EquipmentAlertsPort,
          useValue: { live$: alerts$, reconnected$: alertsReconnected$, forEquipment: () => of(alertHistory) },
        },
        { provide: PageVisibilityPort, useValue: { visible$: of(true), isVisible: () => true } },
      ],
    });
    return TestBed.inject(MonitoringStore);
  }

  function telemetry(state: TelemetryState, iso: string): EquipmentTelemetry {
    return { state, sensorSerialNumber: 'ESP32-1', lastMeasurement: reading(iso) };
  }

  beforeEach(() => {
    initialTelemetry = telemetry('NORMAL', '2026-12-02T10:00:00Z');
    riskLevel = 'SAFE';
  });

  it('shows a pushed reading at once and keeps the sensor serial', () => {
    const store = setup();
    const watch = store.watchEquipment('s1', 'a1', 'e1');

    updates$.next({ equipmentId: 'e1', reading: reading('2026-12-02T10:00:05Z') });

    expect(store.telemetry.data()?.lastMeasurement?.capturedAt.toISOString()).toBe('2026-12-02T10:00:05.000Z');
    expect(store.telemetry.data()?.sensorSerialNumber).toBe('ESP32-1');
    watch.unsubscribe();
  });

  it('ignores readings of other equipment and out-of-order or repeated readings', () => {
    const store = setup();
    const watch = store.watchEquipment('s1', 'a1', 'e1');

    updates$.next({ equipmentId: 'other', reading: reading('2026-12-02T10:05:00Z') });
    updates$.next({ equipmentId: 'e1', reading: reading('2026-12-02T09:59:00Z') });
    updates$.next({ equipmentId: 'e1', reading: reading('2026-12-02T10:00:00Z') });

    expect(store.telemetry.data()?.lastMeasurement?.capturedAt.toISOString()).toBe('2026-12-02T10:00:00.000Z');
    watch.unsubscribe();
  });

  it('flags an anomalous reading and refreshes the risk when the state flips', () => {
    const store = setup();
    const watch = store.watchEquipment('s1', 'a1', 'e1');
    const callsBefore = riskCalls;
    riskLevel = 'CRITICAL_RISK';

    updates$.next({ equipmentId: 'e1', reading: reading('2026-12-02T10:00:05Z', 'OVERCURRENT') });

    expect(store.telemetry.data()?.state).toBe('ANOMALY');
    expect(riskCalls).toBe(callsBefore + 1);
    expect(store.risk.data()?.riskLevel).toBe('CRITICAL_RISK');
    watch.unsubscribe();
  });

  it('does not refetch the risk for every healthy reading', () => {
    const store = setup();
    const watch = store.watchEquipment('s1', 'a1', 'e1');
    const callsBefore = riskCalls;

    updates$.next({ equipmentId: 'e1', reading: reading('2026-12-02T10:00:05Z') });
    updates$.next({ equipmentId: 'e1', reading: reading('2026-12-02T10:00:06Z') });

    expect(riskCalls).toBe(callsBefore);
    watch.unsubscribe();
  });

  it('refetches risk and telemetry after a reconnect', () => {
    const store = setup();
    const watch = store.watchEquipment('s1', 'a1', 'e1');
    const callsBefore = riskCalls;
    initialTelemetry = telemetry('NORMAL', '2026-12-02T10:30:00Z');

    reconnected$.next();

    expect(riskCalls).toBe(callsBefore + 1);
    expect(store.telemetry.data()?.lastMeasurement?.capturedAt.toISOString()).toBe('2026-12-02T10:30:00.000Z');
    watch.unsubscribe();
  });
});

function chartAlert(id: string, status: ChartAlert['status'] = 'OPEN', equipmentId = 'e1'): ChartAlert {
  return {
    id,
    equipmentId,
    severity: 'CRITICAL',
    anomalyType: 'OVERCURRENT',
    status,
    capturedAt: new Date('2026-12-02T10:00:00Z'),
  };
}

describe('MonitoringStore live alerts and history', () => {
  let updates$: Subject<LiveTelemetry>;
  let alerts$: Subject<ChartAlert>;
  let alertsReconnected$: Subject<void>;
  let alertHistory: ChartAlert[];
  let seriesCalls: number;
  let riskCalls: number;

  function setup(): MonitoringStore {
    updates$ = new Subject<LiveTelemetry>();
    alerts$ = new Subject<ChartAlert>();
    alertsReconnected$ = new Subject<void>();
    alertHistory = [chartAlert('a-old', 'RESOLVED')];
    seriesCalls = 0;
    riskCalls = 0;
    const port: Partial<MonitoringPort> = {
      getRiskLevel: () => {
        riskCalls++;
        return of(risk('WARNING'));
      },
      getTelemetry: () => of({ state: 'NORMAL', sensorSerialNumber: 'ESP32-1', lastMeasurement: reading('2026-12-02T10:00:00Z') }),
      getMeasurementSeries: () => {
        seriesCalls++;
        return of({ from: new Date(), to: new Date(), bucketSeconds: 60, totalReadings: 0, buckets: [] });
      },
    };
    TestBed.configureTestingModule({
      providers: [
        { provide: MonitoringPort, useValue: port },
        { provide: TelemetryStreamPort, useValue: { updates$, reconnected$: new Subject<void>(), live$: of(true) } },
        {
          provide: EquipmentAlertsPort,
          useValue: { live$: alerts$, reconnected$: alertsReconnected$, forEquipment: () => of(alertHistory) },
        },
        { provide: PageVisibilityPort, useValue: { visible$: of(true), isVisible: () => true } },
      ],
    });
    return TestBed.inject(MonitoringStore);
  }

  afterEach(() => vi.useRealTimers());

  it('loads the series and the alerts of the window when the history is followed', () => {
    const store = setup();
    const follow = store.followHistory('s1', 'a1', 'e1', '24h', { from: new Date(), to: new Date() });

    expect(seriesCalls).toBe(1);
    expect(store.historyAlerts.data()?.map((a) => a.id)).toEqual(['a-old']);
    follow.unsubscribe();
  });

  it('adds a live alert of the equipment to the overlay and updates it in place, ignoring other equipment', () => {
    const store = setup();
    const follow = store.followHistory('s1', 'a1', 'e1', '24h', { from: new Date(), to: new Date() });

    alerts$.next(chartAlert('a-new'));
    alerts$.next(chartAlert('a-other', 'OPEN', 'other'));
    alerts$.next(chartAlert('a-new', 'ACKNOWLEDGED'));

    const list = store.historyAlerts.data() ?? [];
    expect(list.map((a) => a.id)).toEqual(['a-old', 'a-new']);
    expect(list.find((a) => a.id === 'a-new')?.status).toBe('ACKNOWLEDGED');
    follow.unsubscribe();
  });

  it('refreshes a rolling window as readings arrive, at most once per window interval', () => {
    vi.useFakeTimers();
    const store = setup();
    const follow = store.followHistory('s1', 'a1', 'e1', '24h', { from: new Date(), to: new Date() });
    const initial = seriesCalls;

    updates$.next({ equipmentId: 'e1', reading: reading('2026-12-02T10:00:01Z') });
    updates$.next({ equipmentId: 'e1', reading: reading('2026-12-02T10:00:02Z') });
    updates$.next({ equipmentId: 'other', reading: reading('2026-12-02T10:00:03Z') });
    expect(seriesCalls).toBe(initial);
    vi.advanceTimersByTime(15_000);

    expect(seriesCalls).toBe(initial + 1);
    follow.unsubscribe();
  });

  it('never slides a custom range', () => {
    vi.useFakeTimers();
    const store = setup();
    const follow = store.followHistory('s1', 'a1', 'e1', 'custom', {
      from: new Date('2026-12-01T00:00:00Z'),
      to: new Date('2026-12-01T12:00:00Z'),
    });
    const initial = seriesCalls;

    updates$.next({ equipmentId: 'e1', reading: reading('2026-12-02T10:00:01Z') });
    vi.advanceTimersByTime(600_000);

    expect(seriesCalls).toBe(initial);
    follow.unsubscribe();
  });

  it('reloads the overlay after an alerts reconnect', () => {
    const store = setup();
    const follow = store.followHistory('s1', 'a1', 'e1', '24h', { from: new Date(), to: new Date() });
    alertHistory = [chartAlert('a-old', 'RESOLVED'), chartAlert('a-missed')];

    alertsReconnected$.next();

    expect(store.historyAlerts.data()?.map((a) => a.id)).toEqual(['a-old', 'a-missed']);
    follow.unsubscribe();
  });

  it('refreshes the risk card when a live alert of the watched equipment arrives', () => {
    const store = setup();
    const watch = store.watchEquipment('s1', 'a1', 'e1');
    const before = riskCalls;

    alerts$.next(chartAlert('a-new', 'OPEN', 'other'));
    expect(riskCalls).toBe(before);
    alerts$.next(chartAlert('a-new'));

    expect(riskCalls).toBe(before + 1);
    watch.unsubscribe();
  });
});

describe('toLiveTelemetry', () => {
  const valid = {
    equipmentId: 'equipment-1',
    reading: {
      readingId: 'rd-1',
      capturedAtUtc: '2026-12-02T10:00:00Z',
      voltage: 220.4,
      current: 5.1,
      powerFactor: 0.95,
      frequency: 60,
      activePowerKw: 1.07,
      detectedAnomalyType: null,
      leakageCurrentAmps: null,
      temperatureCelsius: 41.5,
    },
  };

  it('maps a valid payload', () => {
    const live = toLiveTelemetry(valid);

    expect(live?.equipmentId).toBe('equipment-1');
    expect(live?.reading.current).toBe(5.1);
    expect(live?.reading.temperatureCelsius).toBe(41.5);
    expect(live?.reading.detectedAnomalyType).toBeNull();
  });

  it.each([
    ['null', null],
    ['a string', 'x'],
    ['no reading', { equipmentId: 'e1' }],
    ['a non-numeric metric', { ...valid, reading: { ...valid.reading, current: '5' } }],
    ['a missing metric', { ...valid, reading: { ...valid.reading, voltage: undefined } }],
    ['an invalid date', { ...valid, reading: { ...valid.reading, capturedAtUtc: 'nope' } }],
    ['no equipment id', { reading: valid.reading }],
  ])('drops a malformed payload (%s) instead of showing it', (_label, payload) => {
    expect(toLiveTelemetry(payload)).toBeNull();
  });
});
