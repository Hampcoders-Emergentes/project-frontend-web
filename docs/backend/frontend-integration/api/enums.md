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
| `EAnomalyType` | internal detector names | **never on the wire** since the KL-20 cleanup: readings carry the UPPER_SNAKE_CASE codes below |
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
| anomalyType | see [Anomaly types](#anomaly-types) |
| reportCategory | `ABNORMAL_NOISE`, `SPARKS`, `BURNING_SMELL`, `OVERHEATING`, `FLICKERING_LIGHTS`, `SMOKE`, `OTHER` |

## Anomaly types

One UPPER_SNAKE_CASE vocabulary for telemetry readings (`detectedAnomalyType`), grid status / live risk (`lastReading.detectedAnomalyType`),
alerts (`anomalyType`), SignalR events and n8n webhooks:

| Code | Raised by |
|---|---|
| `CURRENT_LEAKAGE` | earth-leakage above the normal (High) or alert (Critical) limit |
| `OVERCURRENT` | current above `maxCurrentAmps` |
| `VOLTAGE_SAG` | 3 readings below 85 % of nominal voltage |
| `VOLTAGE_SWELL` | voltage above 120 % of nominal (**was `OVERVOLTAGE`**; stored alerts were migrated) |
| `HIGH_TEMPERATURE` | equipment temperature at/above its warning or max limit |
| `MOISTURE_HAZARD` | humidity ≥ 80 % or water on the panel surface |
| `CONNECTION_LOST` | bound sensor silent longer than `disconnectionThresholdMin` (scheduled sweep) |
| `UNUSUAL_CONSUMPTION` | consumption above standby outside opening hours (energy evaluation) |
| `SHORT_CIRCUIT_RISK` | over-current with power factor < 0.7 |
| `OVERCONSUMPTION` | 30-minute average power above `maxConsumptionWatts` |
| `LOW_POWER_FACTOR` | 5 readings below `minPowerFactor` |
| `ABNORMAL_FREQUENCY` | 3 readings more than 1 Hz from nominal |
| `MANUAL_REPORT` | staff report (alerts only, never a reading) |

Readings stored before migration `DomainAuditLogReportJobsAndAnomalyCodes` were converted from the former PascalCase names.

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
| channel provider | `SMTP`, `SMS_GATEWAY`, `N8N`, `SIGNALR`, `HTTPS_WEBHOOK`, `NONE` |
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
| audit action / status | `AUTHENTICATE`, `READ`, `CREATE`, `UPDATE`, `DELETE` / `SUCCESS`, `UNAUTHORIZED` (401), `FORBIDDEN` (403), `FAILED` |
| audit category | `SECURITY`, `ALERTS`, `CONFIGURATION`, `COMPLIANCE`, `OPERATIONS`, `HTTP_READ` |
| audit actor role / client channel | `Manager`, `Worker`, `Admin`, `System` / `Web`, `Mobile`, `IoT`, `System` |
| report job kind / status | `ENERGY`, `OHS` / `QUEUED`, `PROCESSING`, `COMPLETED`, `FAILED` |
| area environment status | `HAZARD`, `WARNING`, `NORMAL`, `UNMONITORED` |
| unmonitored equipment reason | `NO_SENSOR`, `SILENT` |

Error codes: [errors/error-contract.md](../errors/error-contract.md).
