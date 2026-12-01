/**
 * Writable electrical and temperature thresholds of an equipment.
 */
export interface ThresholdValues {
  readonly nominalVoltage: number;
  readonly maxConsumptionWatts: number;
  readonly maxCurrentAmps: number;
  readonly minPowerFactor: number;
  readonly nominalFrequency: number;
  readonly disconnectionThresholdMin: number;
  readonly normalLimitAmps: number;
  readonly alertLimitAmps: number;
  readonly warningTemperatureCelsius: number;
  readonly maxTemperatureCelsius: number;
}

export interface ElectricalThresholds extends ThresholdValues {
  readonly isDefault: boolean;
  readonly customizedAt: Date | null;
}

export type ThresholdField = keyof ThresholdValues;

/** Field order and units used to render and validate the thresholds. */
export const THRESHOLD_FIELDS: readonly { readonly field: ThresholdField; readonly unit: string }[] = [
  { field: 'nominalVoltage', unit: 'V' },
  { field: 'nominalFrequency', unit: 'Hz' },
  { field: 'maxConsumptionWatts', unit: 'W' },
  { field: 'maxCurrentAmps', unit: 'A' },
  { field: 'normalLimitAmps', unit: 'A' },
  { field: 'alertLimitAmps', unit: 'A' },
  { field: 'minPowerFactor', unit: '' },
  { field: 'disconnectionThresholdMin', unit: 'min' },
  { field: 'warningTemperatureCelsius', unit: '°C' },
  { field: 'maxTemperatureCelsius', unit: '°C' },
];

/**
 * Client-side checks that are documented by the API: every value is a finite number and the power
 * factor lies within 0-1. Exact server ranges are enforced by the API (`400` with field errors).
 * @param field - The threshold field.
 * @param value - The candidate value.
 * @returns A problem code, or null when acceptable.
 */
export function thresholdProblem(field: ThresholdField, value: number | null): 'required' | 'range' | null {
  if (value === null || !Number.isFinite(value)) {
    return 'required';
  }
  if (field === 'minPowerFactor') {
    return value >= 0 && value <= 1 ? null : 'range';
  }
  if (field === 'warningTemperatureCelsius' || field === 'maxTemperatureCelsius') {
    return value >= -40 && value <= 300 ? null : 'range';
  }
  return value >= 0 ? null : 'range';
}

/** When the equipment counts as safe to clean (used by the kitchen panel; configured here). */
export interface SafeToCleanRule {
  readonly maxDeEnergizedCurrentAmps: number;
  readonly maxReadingAgeMinutes: number;
  readonly requireNoActiveCriticalAlerts: boolean;
}

/** Shutdown and emergency isolation instructions of an equipment (US12). */
export interface ShutdownProtocol {
  readonly equipmentId: string;
  readonly equipmentName: string;
  /** True while the platform default is in use (never customised). */
  readonly isDefault: boolean;
  readonly shutdownSteps: readonly string[];
  readonly emergencyIsolationSteps: readonly string[];
  readonly safeToCleanRule: SafeToCleanRule;
  readonly updatedAt: Date | null;
}

/** Documented limits of the shutdown protocol. */
export const SHUTDOWN_PROTOCOL_LIMITS = {
  minSteps: 1,
  maxSteps: 30,
  maxDeEnergizedCurrentAmps: { min: 0, max: 1 },
  maxReadingAgeMinutes: { min: 1, max: 30 },
} as const;

/**
 * Whether a step list respects the documented 1-30 non-blank steps.
 * @param steps - The steps.
 */
export function isValidStepList(steps: readonly string[]): boolean {
  const filled = steps.filter((step) => step.trim().length > 0);
  return (
    filled.length === steps.length &&
    filled.length >= SHUTDOWN_PROTOCOL_LIMITS.minSteps &&
    filled.length <= SHUTDOWN_PROTOCOL_LIMITS.maxSteps
  );
}

export type SafetyState = 'SAFE_TO_CLEAN' | 'ENERGIZED' | 'HAZARD' | 'UNVERIFIED';

/** Latest reading behind a safety evaluation. */
export interface SafetyReading {
  readonly capturedAt: Date;
  readonly voltage: number | null;
  readonly current: number | null;
  readonly powerFactor: number | null;
  readonly frequency: number | null;
  readonly activePowerKw: number | null;
  readonly leakageCurrentAmps: number | null;
  readonly detectedAnomalyType: string | null;
  readonly detectedSeverity: string | null;
}

/** Safe-to-clean evaluation of an equipment (US11). */
export interface SafetyStatus {
  readonly status: SafetyState;
  readonly isSafeToClean: boolean;
  readonly reasons: readonly string[];
  readonly activeCriticalAlerts: number;
  readonly lastReading: SafetyReading | null;
  readonly rule: SafeToCleanRule;
  readonly evaluatedAt: Date;
}

/** An evaluation received longer ago than this is no longer presented as safe. */
export const SAFETY_CONFIRMATION_MAX_AGE_MS = 45_000;

/**
 * The state that may be presented. `SAFE_TO_CLEAN` requires the status and the flag to agree on a
 * recently received evaluation (`confirmed`); anything doubtful is `UNVERIFIED`.
 */
export function presentableSafetyState(safety: SafetyStatus, confirmed: boolean): SafetyState {
  if (safety.status !== 'SAFE_TO_CLEAN') {
    return safety.status;
  }
  return safety.isSafeToClean && confirmed ? 'SAFE_TO_CLEAN' : 'UNVERIFIED';
}
