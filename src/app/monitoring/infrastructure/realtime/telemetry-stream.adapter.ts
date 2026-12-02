import { inject, Injectable } from '@angular/core';
import { filter, map, type Observable } from 'rxjs';
import { RealtimeConnectionPort } from '@shared/application/realtime-connection.port';
import type { LiveTelemetry } from '@monitoring/domain/model/monitoring';
import type { TelemetryStreamPort } from '@monitoring/application/ports/telemetry-stream.port';

/** Hub event owned by the monitoring context. */
const RECEIVE_TELEMETRY = 'ReceiveTelemetry';

type Raw = Readonly<Record<string, unknown>>;

const isRecord = (value: unknown): value is Raw => typeof value === 'object' && value !== null;
const num = (value: unknown): number | null => (typeof value === 'number' && Number.isFinite(value) ? value : null);
const str = (value: unknown): string | null => (typeof value === 'string' ? value : null);

/**
 * Maps the untrusted payload of `ReceiveTelemetry` to the application model. Anything malformed is
 * dropped (null) instead of being shown, so a bad event can never render as zero or healthy.
 */
export function toLiveTelemetry(payload: unknown): LiveTelemetry | null {
  if (!isRecord(payload) || !isRecord(payload['reading'])) {
    return null;
  }
  const r = payload['reading'];
  const equipmentId = str(payload['equipmentId']);
  const capturedAt = str(r['capturedAtUtc']);
  const voltage = num(r['voltage']);
  const current = num(r['current']);
  const powerFactor = num(r['powerFactor']);
  const frequency = num(r['frequency']);
  if (equipmentId === null || capturedAt === null || voltage === null || current === null || powerFactor === null || frequency === null) {
    return null;
  }
  const at = new Date(capturedAt);
  if (Number.isNaN(at.getTime())) {
    return null;
  }
  return {
    equipmentId,
    reading: {
      capturedAt: at,
      voltage,
      current,
      powerFactor,
      frequency,
      activePowerKw: num(r['activePowerKw']),
      leakageCurrentAmps: num(r['leakageCurrentAmps']),
      temperatureCelsius: num(r['temperatureCelsius']),
      detectedAnomalyType: str(r['detectedAnomalyType']),
    },
  };
}

/** `ReceiveTelemetry` on the shared `/hubs/alerts` connection; the stores context already joins the active store. */
@Injectable({ providedIn: 'root' })
export class TelemetryStreamAdapter implements TelemetryStreamPort {
  private readonly connection = inject(RealtimeConnectionPort);

  readonly updates$: Observable<LiveTelemetry> = this.connection.on(RECEIVE_TELEMETRY).pipe(
    map(toLiveTelemetry),
    filter((update): update is LiveTelemetry => update !== null),
  );
  readonly live$: Observable<boolean> = this.connection.status$.pipe(map((status) => status === 'connected'));
  readonly reconnected$: Observable<void> = this.connection.reconnected$;
}
