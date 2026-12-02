import type { Observable } from 'rxjs';
import type { LiveTelemetry } from '@monitoring/domain/model/monitoring';

/**
 * Live readings pushed by the backend for the active store. Best effort: events are throttled, not
 * replayed after a reconnect, and never authoritative over a fetch (the polls remain the safety net).
 * Store membership (`JoinStore`) belongs to the stores context; this port only listens.
 */
export abstract class TelemetryStreamPort {
  /** One event per freshly stored live reading, for every equipment of the joined store. */
  abstract readonly updates$: Observable<LiveTelemetry>;

  /** True while the realtime connection delivers events. */
  abstract readonly live$: Observable<boolean>;

  /** Emits after a reconnection: events sent while disconnected are lost, so consumers re-fetch. */
  abstract readonly reconnected$: Observable<void>;
}
