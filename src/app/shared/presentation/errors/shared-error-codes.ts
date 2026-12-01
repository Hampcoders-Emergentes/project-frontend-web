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
};
