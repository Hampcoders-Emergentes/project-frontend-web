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
 * A photo a worker attached to a manual report. Both links are signed and temporary: every read of the
 * alert returns fresh ones. They are `null` when the server has no photo storage configured.
 */
export interface ReportPhoto {
  readonly photoId: string;
  readonly url: string | null;
  readonly thumbnailUrl: string | null;
  readonly uploadedAt: Date;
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
    readonly photos: readonly ReportPhoto[];
  }[];
  /** Photos of the report that opened a manual incident; empty for telemetry alerts. */
  readonly photos: readonly ReportPhoto[];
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

function activeTotals(items: readonly Alert[]): Pick<ActiveAlerts, 'openCritical' | 'openNonCritical' | 'hasCriticalLeakage'> {
  return {
    openCritical: items.filter((item) => item.severity === 'CRITICAL').length,
    openNonCritical: items.filter((item) => item.severity !== 'CRITICAL').length,
    hasCriticalLeakage: items.some((item) => item.isCriticalLeakage),
  };
}

/** Counts from a complete active list, including alerts beyond the first server page. */
export function recountActiveAlerts(active: ActiveAlerts): ActiveAlerts {
  return { ...active, ...activeTotals(active.items) };
}

function activeOrder(a: Alert, b: Alert): number {
  if (a.severity !== b.severity) return a.severity === 'CRITICAL' ? -1 : 1;
  const byCreatedAt = b.createdAt.getTime() - a.createdAt.getTime();
  return byCreatedAt || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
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
  return recountActiveAlerts({ ...active, items: items.sort(activeOrder) });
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
