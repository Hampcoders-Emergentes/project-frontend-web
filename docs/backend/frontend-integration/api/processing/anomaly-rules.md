# Processing: anomaly rules and background processing

This folder documents how readings are processed and the analytics built on them. There is **no stream processor, message
broker or configurable rules API**. Evaluation runs synchronously inside the ingestion request, and thresholds
([assets](../assets/equipment.md#thresholds-us18)) are the only configuration.

- Analytics and reports: [analytics.md](analytics.md)
- Compliance: [compliance.md](compliance.md)

## Electrical rules (first match wins, in this order)

| # | Condition | Internal detector | `anomalyType` (readings and alerts) | Severity |
|---|---|---|---|---|
| 1 | `leakage ≥ alertLimitAmps` | `CurrentLeakage` | `CURRENT_LEAKAGE` | Critical |
| 2 | `current > maxCurrentAmps` and `PF < 0.7` | `ShortCircuitRisk` | `SHORT_CIRCUIT_RISK` | Critical |
| 3 | `leakage > normalLimitAmps` | `CurrentLeakage` | `CURRENT_LEAKAGE` | High |
| 4 | `current > maxCurrentAmps` | `Overcurrent` | `OVERCURRENT` | High |
| 5 | `voltage > 1.2 × nominal` | `VoltageSpike` | `VOLTAGE_SWELL` | High |
| 6 ᵂ | last 3 readings `< 0.85 × nominal` | `VoltageSag` | `VOLTAGE_SAG` | Medium |
| 7 ᵂ | average power of last 30 min `> maxConsumptionWatts` (High above 1.5×) | `SustainedOverconsumption` | `OVERCONSUMPTION` | Medium/High |
| 8 ᵂ | last 5 `PF < minPowerFactor` | `PowerFactorDegradation` | `LOW_POWER_FACTOR` | Low |
| 9 ᵂ | last 3 `|f − nominal| > 1 Hz` | `AbnormalFrequency` | `ABNORMAL_FREQUENCY` | Medium |

ᵂ = window rule (up to 120 recent readings); skipped for old replayed readings.

## Moisture rules

| Condition | Alert type | Severity |
|---|---|---|
| `panelSurfaceMoistureDetected = true` | `MOISTURE_HAZARD` | Critical |
| humidity ≥ 90 % | `MOISTURE_HAZARD` | High |
| humidity ≥ 80 % | `MOISTURE_HAZARD` | Medium |

## Temperature rules

Only for readings that carry `temperatureCelsius`, against the equipment's limits (defaults 60 / 80 °C).

| Condition | Alert type | Severity |
|---|---|---|
| temperature ≥ `maxTemperatureCelsius` | `HIGH_TEMPERATURE` | Critical |
| temperature ≥ `warningTemperatureCelsius` | `HIGH_TEMPERATURE` | Medium |

The most severe of the electrical, moisture and temperature results wins (electrical, then moisture, wins ties). **One alert per reading.**
Severity mapping: only `Critical` → `CRITICAL`; Low, Medium and High → `NON_CRITICAL`. So a HIGH leakage is `NON_CRITICAL`.

## Scheduled rules

| Rule | Runs | Raises | Severity | De-duplication |
|---|---|---|---|---|
| Connection lost | every 60 s (`Alerts:ConnectionLoss:SweepSeconds`) | `CONNECTION_LOST` when a bound sensor has sent no reading for longer than the equipment's `disconnectionThresholdMin` (a sensor that never reported counts from when it was bound) | NON_CRITICAL (Medium) | one alert per silence episode; no second alert while one is active for the equipment |
| Unusual consumption | with the energy evaluation (60 min) | `UNUSUAL_CONSUMPTION` when equipment draws more than the standby power (0.3 kW) outside the store's opening hours in the last 120 min, with at least 2 readings | NON_CRITICAL (Medium) | one alert per episode; while it is active, new episodes increment its `repeatCount` |

Both alerts are `source: TELEMETRY` with `bindingId`/`readingId` = `null`, follow the store's routes like any other alert and
are pushed as `ReceiveAlert`. Unusual consumption needs opening hours (`PUT analytics/opening-hours`); stores without them are
skipped. The device-level `device.offline` n8n webhook (30 s heartbeat) is unchanged and independent of these alerts.

## Background jobs

| Job | Cadence | Effect |
|---|---|---|
| Device connectivity sweep | 10 s | silent > 30 s → `OFFLINE`, n8n `device.offline` |
| Alert dispatch worker | 15 s | email/SMS/webhook; 5 attempts, 30 s doubling, max 1 h |
| n8n outbox worker | 5 s | 8 attempts, 30 s doubling, max 1 h, then `FAILED` |
| Energy evaluation | 60 min (first run after one interval) | n8n budget, off-hours and maintenance events; `UNUSUAL_CONSUMPTION` alerts |
| Connection-loss sweep | 60 s (`Alerts:ConnectionLoss:Enabled`, `SweepSeconds`) | `CONNECTION_LOST` alerts |
| Certificate expiry | hourly | email, `ComplianceNotice`, n8n |
| Grace period expiry | 6 h (first run after 6 h) | Premium → Basic, n8n `subscription.suspended` |
| Orphaned file cleanup | 1 h | retries Cloudinary deletions |
| Audit log writer | continuous | in-memory queue (10 000; drops when full) |
