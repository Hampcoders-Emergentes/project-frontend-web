import type { ErrorCodeMessages } from '@shared/application/app-error';

/**
 * Translation keys of the `errorCode`s every context can receive (throttling, optimistic concurrency and
 * report jobs). Context-specific codes live in each context's presentation folder.
 */
export const SHARED_ERROR_CODE_MESSAGES: ErrorCodeMessages = {
  RATE_LIMITED: 'shared.errorCodes.RATE_LIMITED',
  STALE_STATE: 'shared.errorCodes.STALE_STATE',
  REPORT_IN_PROGRESS: 'shared.errorCodes.REPORT_IN_PROGRESS',
  PLAN_LIMIT_REACHED: 'shared.errorCodes.PLAN_LIMIT_REACHED',
  HAS_DEPENDENTS: 'shared.errorCodes.HAS_DEPENDENTS',
  SENSOR_BOUND: 'shared.errorCodes.SENSOR_BOUND',
  SENSOR_NOT_BOUND: 'shared.errorCodes.SENSOR_NOT_BOUND',
  ACTIVE_CRITICAL_ALERTS: 'shared.errorCodes.ACTIVE_CRITICAL_ALERTS',
  ALERT_ALREADY_RESOLVED: 'shared.errorCodes.ALERT_ALREADY_RESOLVED',
  TECHNICIAN_UNAVAILABLE: 'shared.errorCodes.TECHNICIAN_UNAVAILABLE',
  TECHNICIAN_ASSIGNED: 'shared.errorCodes.TECHNICIAN_ASSIGNED',
  PAYLOAD_TOO_LARGE: 'shared.errorCodes.PAYLOAD_TOO_LARGE',
  WORKER_ALREADY_REGISTERED: 'shared.errorCodes.WORKER_ALREADY_REGISTERED',
  PHOTO_LIMIT_REACHED: 'shared.errorCodes.PHOTO_LIMIT_REACHED',
  PHOTO_WINDOW_CLOSED: 'shared.errorCodes.PHOTO_WINDOW_CLOSED',
  IDEMPOTENCY_KEY_REUSED: 'shared.errorCodes.IDEMPOTENCY_KEY_REUSED',
  RECIPIENT_NOT_CONFIGURED: 'shared.errorCodes.RECIPIENT_NOT_CONFIGURED',
  REPORT_GENERATION_TIMEOUT: 'shared.errorCodes.REPORT_GENERATION_TIMEOUT',
  UNSUPPORTED_MEDIA_TYPE: 'shared.errorCodes.UNSUPPORTED_MEDIA_TYPE',
};
