/** Alert workflow status. */
export type AlertStatus = 'OPEN' | 'ACKNOWLEDGED' | 'ASSIGNED' | 'RESOLVED';
/** Presentation severity. */
export type AlertSeverity = 'CRITICAL' | 'NON_CRITICAL';
/** Alert origin. */
export type AlertSource = 'TELEMETRY' | 'MANUAL_REPORT';

export const ALERT_STATUSES: readonly AlertStatus[] = ['OPEN', 'ACKNOWLEDGED', 'ASSIGNED', 'RESOLVED'];
export const ALERT_SEVERITIES: readonly AlertSeverity[] = ['CRITICAL', 'NON_CRITICAL'];

/** Maximum length of resolution notes. */
export const RESOLUTION_NOTES_MAX_LENGTH = 1000;

/** A worker attribution snapshot (code and name), from a roster entry, account, or manual attribution. */
export interface Worker {
  readonly workerCode: string;
  readonly workerName: string;
}

/**
 * One alert. Repeated live detections can fold into one alert (`repeatCount`), while several alerts can
 * still refer to the same equipment and anomaly. `sequence` is the store's change sequence of the alert's
 * latest change (`0` for alerts changed before sequencing was deployed).
 */
export interface Alert {
  readonly id: string;
  readonly equipmentId: string;
  readonly anomalyType: string;
  readonly severity: AlertSeverity;
  readonly detectionSeverity: string;
  readonly status: AlertStatus;
  readonly source: AlertSource;
  readonly capturedAt: Date;
  readonly createdAt: Date;
  readonly isCriticalLeakage: boolean;
  readonly reportCategory: string | null;
  readonly description: string | null;
  readonly reportedBy: Worker | null;
  readonly onDutyWorker: Worker | null;
  readonly acknowledgedAt: Date | null;
  readonly assignedTechnicianId: string | null;
  readonly assignedTechnicianName: string | null;
  readonly assignedAt: Date | null;
  readonly resolvedAt: Date | null;
  readonly resolutionNotes: string | null;
  readonly sequence: number;
  readonly repeatCount: number;
  readonly lastDetectedAt: Date | null;
  readonly usesDefaultThresholds: boolean;
  readonly attachedReports: readonly {
    readonly category: string;
    readonly description: string | null;
    readonly reportedBy: Worker | null;
    readonly reportedAt: Date;
  }[];
}

export interface AlertDeliveries {
  readonly noExternalRoute: boolean;
  readonly channels: readonly { readonly channel: string; readonly status: string; readonly attempts: number }[];
}

/**
 * The active alerts of a store. `latestSequence` is the cursor: changes after it are fetched on catch-up.
 */
export interface ActiveAlerts {
  readonly generatedAt: Date;
  readonly openCritical: number;
  readonly openNonCritical: number;
  readonly hasCriticalLeakage: boolean;
  readonly latestSequence: number;
  readonly items: readonly Alert[];
}

/** One page of alert changes after a cursor (`alerts/changes`). Items are the current state of each alert. */
export interface AlertChanges {
  readonly items: readonly Alert[];
  readonly latestSequence: number;
  readonly hasMore: boolean;
}

/**
 * Applies a realtime alert. The change-feed cursor is deliberately untouched by pushes.
 * @param active - The current active alerts.
 * @param alert - The received alert.
 */
export function withReceivedAlert(active: ActiveAlerts, alert: Alert): ActiveAlerts {
  const existing = active.items.find((item) => item.id === alert.id);
  if (existing !== undefined && existing.sequence >= alert.sequence) return active;
  if (alert.status === 'RESOLVED' && existing === undefined) return active;
  const items = alert.status === 'RESOLVED'
    ? active.items.filter((item) => item.id !== alert.id)
    : existing === undefined
      ? [alert, ...active.items]
      : active.items.map((item) => (item.id === alert.id ? alert : item));
  const oldCritical = existing?.severity === 'CRITICAL' ? 1 : 0;
  const oldNonCritical = existing !== undefined && existing.severity !== 'CRITICAL' ? 1 : 0;
  const newCritical = alert.status !== 'RESOLVED' && alert.severity === 'CRITICAL' ? 1 : 0;
  const newNonCritical = alert.status !== 'RESOLVED' && alert.severity !== 'CRITICAL' ? 1 : 0;
  return {
    ...active, items,
    openCritical: Math.max(0, active.openCritical - oldCritical + newCritical),
    openNonCritical: Math.max(0, active.openNonCritical - oldNonCritical + newNonCritical),
    // A server-side list limit may hide another critical leakage alert. A full read reconciles this flag.
    hasCriticalLeakage: active.hasCriticalLeakage || items.some((item) => item.isCriticalLeakage),
  };
}

/**
 * Merges a page of changes into the active list by alert id. A change is applied only when its sequence
 * is newer than the copy held; a resolved alert leaves the list. Counters follow the merged active items.
 * @param active - The current active alerts.
 * @param changes - One page of changes.
 */
export function mergeAlertChanges(active: ActiveAlerts, changes: AlertChanges): ActiveAlerts {
  let merged = active;
  for (const change of changes.items) {
    merged = withReceivedAlert(merged, change);
  }
  return { ...merged, latestSequence: Math.max(merged.latestSequence, changes.latestSequence) };
}

/** Filters of the alert history; dates filter `createdAt` (`[from, to)`, both or neither). */
export interface AlertHistoryFilter {
  readonly status: AlertStatus | null;
  readonly severity: AlertSeverity | null;
  readonly equipmentId: string | null;
  readonly from: Date | null;
  readonly to: Date | null;
}
