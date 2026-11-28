// ElectroLink API models. camelCase JSON; date-times are ISO-8601 UTC strings.
export interface ApiProblem {
  type: string; title: string; status: number; detail: string; instance: string; traceId: string; errorCode: string;
  errors?: Record<string, string[]>; errorMessages?: Record<string, string[]>; retryAfterSeconds?: number;
  [extension: string]: unknown;
}
export interface HierarchyPage<T> { items: T[]; page: number; pageSize: number; hasMore: boolean; }
export interface PagedResponse<T> extends HierarchyPage<T> { totalCount: number; totalPages: number; }

export interface ManagerSession { userId: string; email: string; token: string; refreshToken: string; }
export interface WorkerSession { userId: string; fullName: string; storeId: string; role: 'WORKER'; token: string; refreshToken: string; }

export interface Store { id: string; name: string; address: string; ownerUserId: string; lastEdgeSyncAtUtc: string | null; }
export interface Area { id: string; storeId: string; name: string; }
export interface Equipment { id: string; areaId: string; name: string; }

export type AlertStatus = 'OPEN' | 'ACKNOWLEDGED' | 'ASSIGNED' | 'RESOLVED';
export type AlertSeverity = 'CRITICAL' | 'NON_CRITICAL';
export type AnomalyType = 'CURRENT_LEAKAGE' | 'OVERCURRENT' | 'VOLTAGE_SAG' | 'SHORT_CIRCUIT_RISK' | 'OVERVOLTAGE'
  | 'OVERCONSUMPTION' | 'LOW_POWER_FACTOR' | 'ABNORMAL_FREQUENCY' | 'CONNECTION_LOST' | 'UNUSUAL_CONSUMPTION'
  | 'MOISTURE_HAZARD' | 'MANUAL_REPORT';
export type ReportCategory = 'ABNORMAL_NOISE' | 'SPARKS' | 'BURNING_SMELL' | 'OVERHEATING' | 'FLICKERING_LIGHTS' | 'SMOKE' | 'OTHER';
export interface WorkerRef { workerCode: string; workerName: string; }
export interface Alert {
  id: string; bindingId: string | null; readingId: string | null; equipmentId: string; anomalyType: AnomalyType;
  detectionSeverity: 'Low' | 'Medium' | 'High' | 'Critical'; severity: AlertSeverity; capturedAtUtc: string; createdAtUtc: string;
  status: AlertStatus; acknowledgedByUserId: string | null; acknowledgedAtUtc: string | null; isCriticalLeakage: boolean;
  source: 'TELEMETRY' | 'MANUAL_REPORT'; reportCategory: ReportCategory | null; description: string | null;
  reportedBy: WorkerRef | null; onDutyWorker: WorkerRef | null; assignedTechnicianId: string | null;
  assignedTechnicianName: string | null; assignedByUserId: string | null; assignedAtUtc: string | null;
  resolvedByUserId: string | null; resolvedAtUtc: string | null; resolutionNotes: string | null; sequence: number;
  /** Later detections folded into this active alert during the cooldown (0 = none). */
  repeatCount: number;
  /** Capture time of the latest folded detection, or null. */
  lastDetectedAtUtc: string | null;
  /** Further staff reports attached to a manual incident, oldest first. */
  attachedReports: AttachedReport[];
}
export interface AttachedReport { category: ReportCategory; description: string; reportedBy: WorkerRef | null; reportedAtUtc: string; }
/** POST /api/v1/profiles/me/photo/upload-url */
export interface SignedUpload {
  url: string; signature: string; timestamp: number; apiKey: string; folder: string; allowedFormats: string | null; maxBytes: number | null;
}
export interface WorkerEquipmentItem { equipmentId: string; name: string; }
export interface WorkerArea { areaId: string; name: string; equipment: WorkerEquipmentItem[]; }
/** GET /api/v1/workers/me/areas */
export interface WorkerStoreLayout { storeId: string; storeName: string; areas: WorkerArea[]; }
export interface WorkerEquipment { equipmentId: string; name: string; areaId: string; areaName: string; }
/** GET /api/v1/workers/me/equipment */
export interface WorkerEquipmentList { storeId: string; storeName: string; items: WorkerEquipment[]; }
export interface ActiveAlerts {
  storeId: string; generatedAtUtc: string; openCritical: number; openNonCritical: number;
  hasCriticalLeakage: boolean; items: Alert[]; latestSequence: number;
}
export interface AlertChanges { items: Alert[]; latestSequence: number; hasMore: boolean; }
export interface ManualReportResult { alert: Alert; attachedToExistingIncident: boolean; confirmation: string; }

/** Item of GET .../measurements */
export interface Measurement {
  readingId: string; capturedAtUtc: string; receivedAtUtc: string; timestampBasis: 'EXPLICIT_OFFSET' | 'EDGE_UTC_ASSUMED';
  voltage: number; current: number; powerFactor: number; frequency: number; source: 'EdgeDevice' | 'EdgeBufferReplay' | 'EDGE';
  detectedAnomalyType: string | null; detectedSeverity: string | null; // PascalCase, e.g. "CurrentLeakage"
}
export type RiskLevel = 'SAFE' | 'WARNING' | 'CRITICAL_RISK' | 'DISCONNECTED' | 'UNKNOWN';
export type OperationalState = 'UNMONITORED' | 'UNKNOWN' | 'STALE' | 'NORMAL' | 'ANOMALY';
export interface PanelPause {
  storeId: string; status: 'INACTIVE' | 'ACTIVE' | 'EXPIRED' | 'ENDED' | 'OVERRIDDEN'; isInputLocked: boolean; remainingSeconds: number;
  pauseId: string | null; panelId: string | null; startedAtUtc: string | null; endsAtUtc: string | null; endedAtUtc: string | null;
  endReason: 'MANUAL' | 'CRITICAL_ALERT_OVERRIDE' | null; overridingAlertId: string | null;
}
