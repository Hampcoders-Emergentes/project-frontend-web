// ElectroLink API models. camelCase JSON; date-times are ISO-8601 UTC strings.
export interface ApiProblem {
  type: string; title: string; status: number; detail: string; instance: string; traceId: string; errorCode: string;
  errors?: Record<string, string[]>; errorMessages?: Record<string, string[]>; retryAfterSeconds?: number;
  [extension: string]: unknown;
}
/**
 * The single envelope of every paginated list. Query ?page=1&pageSize=20; out-of-range values are clamped
 * (page >= 1, 1 <= pageSize <= 100). totalPages is 0 when there are no items; more pages exist while page < totalPages.
 */
export interface PagedResult<T> { items: T[]; page: number; pageSize: number; totalItems: number; totalPages: number; }
export interface PageQuery { page?: number; pageSize?: number; }

export interface ManagerSession { userId: string; email: string; token: string; refreshToken: string; }
/** GET /stores/{storeId}/worker-invite and POST .../rotate (web, Turnos view). */
export interface StoreWorkerInvite { storeId: string; storeName: string; inviteCode: string; qrPayload: string; expiresAtUtc: string; isActive: boolean; }
/** GET /auth/workers/invite/{inviteCode} (anonymous). */
export interface WorkerInvitePreview { valid: true; storeId: string; storeName: string; expiresAtUtc: string; }
/** POST /auth/workers/join body. */
export interface JoinStoreAsWorker { inviteCode: string; fullName: string; email: string; dni: string; pin: string; roleLabel?: string; }
/** POST /auth/workers/join 201: a WorkerSession plus the standard token fields. `expiresIn` is in seconds. */
export interface WorkerJoinSession extends WorkerSession {
  accessToken: string; expiresIn: number; tokenType: 'Bearer';
  user: { id: string; email: string; role: 'WORKER' };
  worker: { userId: string; dni: string; fullName: string; email: string; storeId: string; storeName: string; roleLabel: string | null };
}
/** SignalR `WorkerJoined`. */
export interface WorkerJoinedEvent { storeId: string; workerId: string; fullName: string; roleLabel: string | null; joinedAtUtc: string; }
export interface WorkerSession { userId: string; fullName: string; storeId: string; role: 'WORKER'; token: string; refreshToken: string; }

export interface Store { id: string; name: string; address: string; ownerUserId: string; lastEdgeSyncAtUtc: string | null; }
export interface Area { id: string; storeId: string; name: string; }
export interface Equipment { id: string; areaId: string; name: string; }

export type AlertStatus = 'OPEN' | 'ACKNOWLEDGED' | 'ASSIGNED' | 'RESOLVED';
export type AlertSeverity = 'CRITICAL' | 'NON_CRITICAL';
/** One vocabulary for telemetry readings, grid status, alerts, SignalR events and n8n webhooks. MANUAL_REPORT: alerts only. */
export type AnomalyType = 'CURRENT_LEAKAGE' | 'OVERCURRENT' | 'VOLTAGE_SAG' | 'VOLTAGE_SWELL' | 'HIGH_TEMPERATURE'
  | 'MOISTURE_HAZARD' | 'CONNECTION_LOST' | 'UNUSUAL_CONSUMPTION' | 'SHORT_CIRCUIT_RISK' | 'OVERCONSUMPTION'
  | 'LOW_POWER_FACTOR' | 'ABNORMAL_FREQUENCY' | 'MANUAL_REPORT';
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
  /** The equipment still used the system default thresholds when the alert was raised. */
  usesDefaultThresholds: boolean;
  /** Set when a manager completed onDutyWorker (PUT .../alerts/{alertId}/on-duty-worker). */
  onDutyShiftId: string | null; onDutyAssignedByUserId: string | null; onDutyAssignedAtUtc: string | null;
  /** Report that opened a manual incident; null for telemetry alerts. */
  reportId: string | null;
  /** Photos of the opening report, oldest first ([] when none). */
  photos: ReportPhoto[];
}
/** Photo of an anomaly report. `url` is temporary: read the alert again when `urlExpiresAtUtc` is near. */
export interface ReportPhoto {
  photoId: string;
  /** Null when photo storage is not configured on the server. */
  url: string | null; urlExpiresAtUtc: string | null;
  /** Signed 400x300 rendition. */
  thumbnailUrl: string | null;
  format: 'jpg' | 'jpeg' | 'png' | 'webp'; sizeBytes: number; width: number | null; height: number | null;
  uploadedAtUtc: string;
}
/** PUT /api/v1/stores/{storeId}/alerts/{alertId}/on-duty-worker: exactly one source. */
export type AssignOnDutyWorker = { workerId: string } | { shiftId: string } | { workerCode: string; workerName: string };
export type NotificationChannel = 'EMAIL' | 'SMS' | 'DASHBOARD_PUSH' | 'WEBHOOK';
export type ChannelProvider = 'SMTP' | 'SMS_GATEWAY' | 'N8N' | 'SIGNALR' | 'HTTPS_WEBHOOK' | 'NONE';
/** GET /api/v1/notification-channels → { items }. EMAIL/SMS are DELIVERED through n8n when no direct provider exists. */
export interface ChannelReadiness { channel: NotificationChannel; deliveryMode: 'DELIVERED' | 'LOG_ONLY'; configured: boolean; provider: ChannelProvider; legacy: boolean; }
/** POST /api/v1/stores/{storeId}/notification-routes/test (Manager/Admin/SuperAdmin). Recipient defaults to the caller's email / profile phone. */
export interface TestNotificationRequest { channel: 'EMAIL' | 'SMS'; recipientEmail?: string; recipientPhone?: string; }
/** 202. QUEUED = handed to n8n; SENT = delivered directly (SMTP / SMS gateway). `recipient` is masked. */
export interface TestNotificationResult { dispatchId: string; storeId: string; channel: 'EMAIL' | 'SMS'; provider: 'SMTP' | 'SMS_GATEWAY' | 'N8N'; status: 'QUEUED' | 'SENT'; recipient: string; }
/** n8n event `notification.dispatch.requested`, the `data` object. */
export interface NotificationDispatchRequestedData {
  dispatchId: string; storeId: string; alertId: string | null; channel: 'EMAIL' | 'SMS';
  recipient: { userId: string | null; name: string | null; role: string | null; email: string | null; phone: string | null };
  alert: { alertId: string; storeId: string; storeName: string; areaName: string; equipmentId: string; equipmentName: string; anomalyType: string; severity: AlertSeverity; isCriticalLeakage: boolean; occurredAtUtc: string } | null;
  subject: string; text: string; test: boolean;
}
export type DeliveryChannel = 'DASHBOARD_PUSH' | 'EMAIL' | 'SMS' | 'WEBHOOK' | 'N8N';
export type DeliveryStatus = 'SENT' | 'PENDING' | 'STANDBY' | 'FAILED' | 'SKIPPED_UNCONFIGURED';
export interface AlertChannelDelivery {
  channel: DeliveryChannel; status: DeliveryStatus; destination: string | null; tier: number | null; attempts: number;
  createdAtUtc: string | null; sentAtUtc: string | null; lastError: string | null; rerouteReason: string | null; event: string | null;
}
/** GET /api/v1/stores/{storeId}/alerts/{alertId}/deliveries */
export interface AlertDeliveries {
  alertId: string; storeId: string; severity: AlertSeverity; usesDefaultThresholds: boolean; noExternalRoute: boolean;
  channels: AlertChannelDelivery[];
}
/** GET/PUT .../equipment/{equipmentId}/thresholds (PUT: temperature limits optional, isDefault/customizedAtUtc read-only). */
export interface EquipmentThresholds {
  nominalVoltage: number; maxConsumptionWatts: number; maxCurrentAmps: number; minPowerFactor: number; nominalFrequency: number;
  disconnectionThresholdMin: number; normalLimitAmps: number; alertLimitAmps: number;
  warningTemperatureCelsius: number; maxTemperatureCelsius: number; isDefault: boolean; customizedAtUtc: string | null;
}
/** GET/POST/PUT /api/v1/stores/{storeId}/compliance/inspectors (GET returns a plain array, at most 50). */
export interface ChecklistInspector {
  id: string; storeId: string; staffCode: string; fullName: string; jobTitle: string | null; isDefault: boolean;
  createdAtUtc: string; updatedAtUtc: string;
}
/** POST/PUT inspector body. `staffCode` is unique per store (case-insensitive); the first inspector saved is the default. */
export interface SaveChecklistInspectorRequest { staffCode: string; fullName: string; jobTitle?: string | null; isDefault?: boolean; }
/** POST /api/v1/stores/{storeId}/compliance/checklists response. */
export interface WeeklyChecklist {
  id: string; storeId: string; inspectorStaffId: string; inspectorName: string; weekStartDate: string; week: string;
  status: 'DRAFT' | 'SUBMITTED'; score: number; observations: string | null;
  items: { code: string; label: string; result: 'PASS' | 'FAIL' | 'NOT_APPLICABLE'; notes: string | null }[];
  createdAtUtc: string; updatedAtUtc: string; submittedAtUtc: string | null;
  /** Unanswered item codes, then "<CODE>.notes" for failed items without notes; [] once submitted. */
  missingFields: string[];
  /** true when the request asked to submit; with status DRAFT the submission was incomplete. */
  submissionRequested: boolean;
}
export interface AttachedReport {
  /** This report; photos are registered against it. Null only for reports attached before report ids existed. */
  reportId: string | null;
  category: ReportCategory; description: string; reportedBy: WorkerRef | null; reportedAtUtc: string;
  photos: ReportPhoto[];
}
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
  /** More pages of the same snapshot follow: pass nextCursor as ?cursor=. Counters and hasCriticalLeakage are live totals. */
  hasMore: boolean; nextCursor: string | null;
}
/** Cursor feed (not a page): call again with latestSequence while hasMore is true. */
export interface AlertChanges { items: Alert[]; latestSequence: number; hasMore: boolean; }
/** `reportId` identifies this submission (opening or attached). Photos can only be added from the mobile app. */
export interface ManualReportResult { alert: Alert; attachedToExistingIncident: boolean; confirmation: string; reportId: string; }

/** Item of GET .../measurements */
export interface Measurement {
  readingId: string; capturedAtUtc: string; receivedAtUtc: string; timestampBasis: 'EXPLICIT_OFFSET' | 'EDGE_UTC_ASSUMED';
  voltage: number; current: number; powerFactor: number; frequency: number; source: 'EdgeDevice' | 'EdgeBufferReplay' | 'EDGE';
  /** Same code as Alert.anomalyType (e.g. "CURRENT_LEAKAGE"); null when the reading was normal. */
  detectedAnomalyType: AnomalyType | null; detectedSeverity: 'Low' | 'Medium' | 'High' | 'Critical' | null;
}
export type RiskLevel = 'SAFE' | 'WARNING' | 'CRITICAL_RISK' | 'DISCONNECTED' | 'UNKNOWN';
export type OperationalState = 'UNMONITORED' | 'UNKNOWN' | 'STALE' | 'NORMAL' | 'ANOMALY';
export interface PanelPause {
  storeId: string; status: 'INACTIVE' | 'ACTIVE' | 'EXPIRED' | 'ENDED' | 'OVERRIDDEN'; isInputLocked: boolean; remainingSeconds: number;
  pauseId: string | null; panelId: string | null; startedAtUtc: string | null; endsAtUtc: string | null; endedAtUtc: string | null;
  endReason: 'MANUAL' | 'CRITICAL_ALERT_OVERRIDE' | null; overridingAlertId: string | null;
}

/** GET /api/v1/devices/me/thresholds (X-Device-Key): same field names as EquipmentThresholds. */
export interface DeviceThresholds {
  deviceId: string;
  thresholds: Omit<EquipmentThresholds, 'isDefault' | 'customizedAtUtc'>;
}

// ---- Store audit log: GET /api/v1/stores/{storeId}/audit-logs -> PagedResult<AuditLogEntry>
export type AuditCategory = 'SECURITY' | 'ALERTS' | 'CONFIGURATION' | 'COMPLIANCE' | 'OPERATIONS' | 'HTTP_READ';
export type AuditStatus = 'SUCCESS' | 'UNAUTHORIZED' | 'FORBIDDEN' | 'FAILED';
export type AuditActorRole = 'Manager' | 'Worker' | 'Admin' | 'System';
export type AuditClientChannel = 'Web' | 'Mobile' | 'IoT' | 'System';
/** Open list; the most common values. Generic CRUD calls are recorded as <TARGET>_CREATED | _UPDATED | _DELETED. */
export type AuditEventType = 'ALERT_ACKNOWLEDGED' | 'ALERT_ASSIGNED' | 'ALERT_RESOLVED' | 'ANOMALY_REPORTED' | 'ON_DUTY_WORKER_CHANGED'
  | 'THRESHOLD_UPDATED' | 'SHUTDOWN_PROTOCOL_UPDATED' | 'PANEL_PAUSED' | 'PANEL_RESUMED' | 'PANEL_PAUSE_OVERRIDDEN'
  | 'SENSOR_BOUND' | 'SENSOR_UNBOUND' | 'WORKER_CREATED' | 'WORKER_UPDATED' | 'WORKER_DEACTIVATED' | 'WORKER_REACTIVATED'
  | 'WORKER_PIN_RESET' | 'WORKER_JOINED_VIA_QR' | 'WORKER_INVITE_ROTATED' | 'WORKER_DELETED' | 'COMPLIANCE_SUBMITTED' | 'CHECKLIST_DRAFT_SAVED' | 'CERTIFICATE_REGISTERED'
  | 'SIGNATURE_REGISTERED' | 'INSPECTOR_CREATED' | 'INSPECTOR_UPDATED' | 'INSPECTOR_DELETED' | 'REPORT_REQUESTED' | 'REPORT_GENERATED' | 'REPORT_FAILED' | 'REPORT_EXPORTED'
  | 'SHIFT_HANDOVER_RECORDED' | 'SIGN_IN' | 'SIGN_IN_FAILED' | 'SIGN_OUT' | 'ACCESS_DENIED' | 'RESOURCE_READ' | (string & {});
export interface AuditChange { old: unknown; new: unknown; }
export interface AuditLogEntry {
  id: number; timestampUtc: string;
  eventType: AuditEventType; category: AuditCategory;
  /** e.g. "Thresholds updated on Horno 1 (leakage max 0.50A -> 0.60A)" */
  summary: string;
  userId: string | null;
  /** Name when the action happened ("System" for background jobs; null for unauthenticated calls). */
  actorName: string | null; actorRole: AuditActorRole | null;
  targetType: string | null; targetId: string | null; targetName: string | null;
  /** { field: { old, new } } for configuration and state changes. */
  changes: Record<string, AuditChange> | null;
  clientChannel: AuditClientChannel; ipAddress: string | null;
  status: AuditStatus; statusCode: number;
  /** Kept for backward compatibility. */
  action: 'AUTHENTICATE' | 'READ' | 'CREATE' | 'UPDATE' | 'DELETE'; httpMethod: string; path: string; resource: string; storeId: string | null;
}
export interface AuditLogQuery extends PageQuery {
  from?: string; to?: string; category?: AuditCategory; eventType?: string; includeReads?: boolean;
  action?: AuditLogEntry['action']; status?: AuditStatus; operatorId?: string; resource?: string;
}

// ---- Cost projection: GET /api/v1/stores/{storeId}/analytics/cost-projection
export interface StoreCostForecast {
  storeId: string; currency: string; timeZone: string; monthStartUtc: string; monthEndUtc: string; generatedAtUtc: string;
  monthToDateKwh: number; monthToDateCost: number; elapsedDays: number; daysInMonth: number;
  method: 'MOVING_AVERAGE_7D' | 'LINEAR'; projectedKwh: number; projectedCost: number; linearProjectedCost: number;
  movingAverageProjectedCost: number | null;
  daily: { date: string; kwh: number; cost: number }[];
  equipment: { equipmentId: string; equipmentName: string; monthToDateKwh: number; monthToDateCost: number; projectedCost: number }[];
  /** Fewer than 3 finished days of the month have readings: show "preliminary estimate". */
  isPreliminary: boolean;
  /** yyyy-MM-dd (store time zone) from which to query again; null when not preliminary. */
  recommendedRequeryDate: string | null;
  /** Rates never dated or older than the review period: show "tariff update pending". The estimate still uses them. */
  isStaleTariff: boolean;
  tariffLastUpdatedUtc: string | null;
}

// ---- Compliance score: GET /api/v1/stores/{storeId}/compliance/score
export interface ComplianceScore {
  storeId: string; score: number; grade: string;
  components: { name: string; weight: number; score: number; explanation: string }[];
  checklistWeeks: { weekStartDate: string; bestSubmittedScore: number | null }[];
  alarmWindowFromUtc: string; evaluatedAtUtc: string;
  /** Share (0-100) of the store's equipment whose sensor currently reports. */
  sensorCoveragePercent: number; monitoredEquipmentCount: number; totalEquipmentCount: number;
  /** Partial monitoring coverage notice; null at 100 %. */
  coverageWarning: string | null;
  unmonitoredEquipment: { equipmentId: string; name: string; areaName: string; reason: 'NO_SENSOR' | 'SILENT' }[];
}

// ---- Maintenance certificates
export interface MaintenanceCertificate {
  id: string; storeId: string; equipmentId: string; equipmentName: string; areaName: string; technicianName: string;
  certificationNumber: string; workDescription: string | null; issuedAtUtc: string; expiresAtUtc: string;
  /** https URL of the stored file (multipart upload) or the URL given on JSON registration. */
  documentFileUrl: string | null;
  urgency: 'VALID' | 'EXPIRES_WITHIN_30_DAYS' | 'EXPIRES_WITHIN_15_DAYS' | 'EXPIRED'; daysUntilExpiry: number; registeredAtUtc: string;
}
/**
 * POST /api/v1/stores/{storeId}/equipment/{equipmentId}/certificates as multipart/form-data. Build a FormData with these
 * fields plus `file` (PDF, JPEG, PNG or WebP, max 10 MB). JSON registration with documentFileUrl still works.
 */
export interface CertificateUploadFields {
  technicianName: string; certificationNumber: string; workDescription?: string; issuedAt: string; expiresAt: string;
}

// ---- Queued reports: POST .../analytics/report-jobs, POST .../compliance/report-jobs, GET .../report-jobs/{jobId}
export type ReportJobStatus = 'QUEUED' | 'PROCESSING' | 'COMPLETED' | 'FAILED';
export interface ReportJob {
  jobId: string; kind: 'ENERGY' | 'OHS'; storeId: string; status: ReportJobStatus; format: 'csv' | 'pdf';
  fromUtc: string; toUtc: string; attempts: number; createdAtUtc: string; startedAtUtc: string | null; completedAtUtc: string | null;
  /** When a QUEUED job will be (re)tried. */
  nextAttemptAtUtc: string | null;
  reportId: string | null;
  /** Set once COMPLETED; same bearer token. */
  downloadUrl: string | null;
  statusUrl: string; error: string | null; message: string;
}
export interface QueueEnergyReport { from: string; to: string; format: 'csv' | 'pdf'; }
export interface QueueOhsReport { from?: string; to?: string; }

// ---- Worker history and environment
/** GET /api/v1/workers/me/shift-handovers -> PagedResult<ShiftHandover> (also the manager list). */
export interface ShiftHandover {
  id: string; storeId: string; workerId: string; workerName: string; shiftDate: string; recordedAtUtc: string;
  gridStatus: string; activeCriticalAlerts: number; activeNonCriticalAlerts: number; notes: string | null; managerNotified: boolean;
  equipment: { equipmentId: string; name: string; areaId: string; areaName: string; riskLevel: RiskLevel; operationalState: OperationalState }[];
}
/** GET /api/v1/workers/me/areas/{areaId}/environment */
export type EnvironmentStatus = 'HAZARD' | 'WARNING' | 'NORMAL' | 'UNMONITORED';
export interface AreaEnvironment {
  storeId: string; areaId: string; areaName: string; status: EnvironmentStatus;
  /** false: unknown state, advise caution. */
  isMonitored: boolean;
  /** true on HAZARD: wet surface warning, avoid touching panels, plugs and switches. */
  avoidElectricalContact: boolean;
  maxRelativeHumidityPercent: number | null; surfaceMoistureDetected: boolean; recommendation: string;
  warningHumidityPercent: number; severeHumidityPercent: number;
  sensors: { equipmentId: string; name: string; status: EnvironmentStatus; relativeHumidityPercent: number | null;
    panelSurfaceMoistureDetected: boolean | null; capturedAtUtc: string | null; reason: string }[];
  evaluatedAtUtc: string;
}

/** GET /api/v1/subscriptions/me/payment-history -> PagedResult<PaymentRecord> (was { page, pageSize, payments }). */
export interface PaymentRecord {
  paymentRecordId: string; stripeInvoiceId: string; amountDecimal: number; currency: string; status: string; processedAt: string;
}
