# Enums and fixed vocabularies

**Serialization:** real C# enums are written as **member names (strings)** by a global `JsonStringEnumConverter`.
Requests also accept the numeric value. Most "enums" in this API are **string constants** whose casing differs by context, so use the exact spelling below.

## C# enum types

| Enum | Wire values (numeric) | Where on the wire |
|---|---|---|
| `AccessRole` | `Manager`(0), `Worker`(1), `Admin`(2), `SuperAdmin`(3) | `UserResource.role`, JWT. Worker sign-in returns the literal `"WORKER"` |
| `EUserStatus` | `Active`, `Suspended`, `PendingVerification` | not returned directly (workers show `ACTIVE`/`SUSPENDED`) |
| `AuthenticationType` | JWT `auth_type`: `PASSWORD`, `PIN` | JWT |
| `EProfileStatus` | `Incomplete`, `Active`, `Deactivated`, `Rejected`, `Suspended` | profile resources, JWT `profileStatus` |
| `EAnomalyType` | `VoltageSpike`(0), `VoltageSag`, `SustainedOverconsumption`, `ShortCircuitRisk`, `PowerFactorDegradation`, `AbnormalFrequency`, `ConnectionLost`, `UnusualConsumptionPattern`, `Overcurrent`, `CurrentLeakage`(9) | **telemetry** `detectedAnomalyType` (plus the string `MoistureHazard`) |
| `EAnomalySeverity` | `Low`(0), `Medium`, `High`, `Critical`(3) | `detectedSeverity`, alert `detectionSeverity` |
| `EReadingSource` | `EdgeDevice` (live default), `EdgeBufferReplay` (batch default), `EDGE` | reading `source` (**name only, case-sensitive**) |
| `Granularity` | `Hourly`, `Daily` | query accepts any case; responses are lower-case `hourly`/`daily` |
| `ExportFormat` | `Csv` | query `format=csv` |
| `EPlanType` | wire `BASIC`, `PREMIUM`, `ENTERPRISE` | subscriptions |
| `EBillingCycle` | wire `MONTHLY`, `ANNUAL` | subscriptions |
| `ESubscriptionStatus` | wire `ACTIVE`, `GRACE_PERIOD`, `CANCELLED_PENDING`, `DEGRADED` | subscriptions |
| `EPaymentStatus` | wire `SUCCEEDED`, `FAILED`, `REFUNDED` | payment history |
| `EDegradationReason` | `PAYMENT_FAILURE`, `VOLUNTARY_CANCELLATION` | webhooks, internal |
| `CropMode` and similar storage types | internal | never returned |

## Alerts
| Vocabulary | Values |
|---|---|
| status | `OPEN`, `ACKNOWLEDGED`, `ASSIGNED`, `RESOLVED` (active = `OPEN`, `ACKNOWLEDGED`, `ASSIGNED`: everything except `RESOLVED`) |
| severity | `CRITICAL`, `NON_CRITICAL` |
| source | `TELEMETRY`, `MANUAL_REPORT` |
| anomalyType | `CURRENT_LEAKAGE`, `OVERCURRENT`, `VOLTAGE_SAG`, `SHORT_CIRCUIT_RISK`, `OVERVOLTAGE`, `OVERCONSUMPTION`, `LOW_POWER_FACTOR`, `ABNORMAL_FREQUENCY`, `CONNECTION_LOST`*, `UNUSUAL_CONSUMPTION`*, `MOISTURE_HAZARD`, `MANUAL_REPORT` (*no rule raises it) |
| reportCategory | `ABNORMAL_NOISE`, `SPARKS`, `BURNING_SMELL`, `OVERHEATING`, `FLICKERING_LIGHTS`, `SMOKE`, `OTHER` |

Telemetry → alert names: `VoltageSpike`→`OVERVOLTAGE`, `SustainedOverconsumption`→`OVERCONSUMPTION`, `PowerFactorDegradation`→`LOW_POWER_FACTOR`, `UnusualConsumptionPattern`→`UNUSUAL_CONSUMPTION`; the others are the upper-snake form.

## Monitoring and devices
| Vocabulary | Values |
|---|---|
| risk level | `SAFE`, `WARNING`, `CRITICAL_RISK`, `DISCONNECTED`, `UNKNOWN` |
| operational state | `UNMONITORED`, `UNKNOWN`, `STALE`, `NORMAL`, `ANOMALY` |
| telemetry `state` | `UNKNOWN`, `DEVICE_UNVERIFIED`, `STALE`, `NORMAL`, `ANOMALY` |
| grid status | `NO_DATA`, `NORMAL`, `WARNING`, `CRITICAL` |
| sensor connectivity | `CONNECTED`, `DISCONNECTED` |
| device status | `ACTIVE`, `DECOMMISSIONED` |
| device connection | `NEVER_SEEN`, `ONLINE`, `OFFLINE` |
| batch outcome | `ACCEPTED`, `DUPLICATE`, `CONFLICT`, `REJECTED` |
| timestampBasis | `EXPLICIT_OFFSET`, `EDGE_UTC_ASSUMED` |

## Store operations
| Vocabulary | Values |
|---|---|
| shift role | `OPERATIONAL_STAFF`, `TECHNICIAN`, `STORE_MANAGER` |
| panel pause status | `INACTIVE`, `ACTIVE`, `EXPIRED`, `ENDED`, `OVERRIDDEN` |
| pause endReason | `MANUAL`, `CRITICAL_ALERT_OVERRIDE` |
| cleaning safety | `SAFE_TO_CLEAN`, `ENERGIZED`, `HAZARD`, `UNVERIFIED` |
| notification channel | `EMAIL`, `SMS`, `DASHBOARD_PUSH`, `WEBHOOK` (preference order: no `DASHBOARD_PUSH`) |
| recipientRole | `STORE_MANAGER`, `OPERATIONAL_STAFF` |
| urgency | `CRITICAL`, `NON_CRITICAL` |
| deliveryMode | `DELIVERED`, `LOG_ONLY` |
| worker account status | `ACTIVE`, `SUSPENDED` |

## Planning, analytics, compliance, audit
| Vocabulary | Values |
|---|---|
| technician specialty | `ELECTRICAL`, `REFRIGERATION`, `HVAC`, `KITCHEN_EQUIPMENT`, `GENERAL` |
| certificate urgency | `VALID`, `EXPIRES_WITHIN_30_DAYS`, `EXPIRES_WITHIN_15_DAYS`, `EXPIRED` (OHS PDF also `NO_CERTIFICATE`) |
| budget status | `NO_BUDGET`, `ON_TRACK`, `AT_RISK`, `WARNING`, `EXCEEDED` |
| opening day | `MONDAY` … `SUNDAY` |
| dataQuality | `SUFFICIENT`, `INSUFFICIENT_DATA` |
| wear severity / code | `LOW`, `MEDIUM`, `HIGH` (`NONE` internal) / `POWER_FACTOR_DEGRADATION`, `CURRENT_FLUCTUATION`, `RECURRENT_OVERLOAD`, `SUPPLY_VOLTAGE_INSTABILITY` |
| forecast method | `LINEAR`, `MOVING_AVERAGE_7D` |
| checklist status / result | `DRAFT`, `SUBMITTED` / `PASS`, `FAIL`, `NOT_APPLICABLE` |
| compliance grade | `COMPLIANT`, `AT_RISK`, `NON_COMPLIANT` |
| score component | `WEEKLY_CHECKLISTS`, `MAINTENANCE_CERTIFICATES`, `CRITICAL_ALARMS_RESOLVED` |
| contact request | `RECEIVED`, `NOTIFIED` |
| audit action / status | `AUTHENTICATE`, `READ`, `CREATE`, `UPDATE`, `DELETE` / `SUCCESS`, `FORBIDDEN`, `FAILED` |

Error codes: [errors/error-contract.md](../errors/error-contract.md).
