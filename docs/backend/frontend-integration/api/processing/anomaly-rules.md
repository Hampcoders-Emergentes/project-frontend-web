# Processing: anomaly rules and background processing

This folder documents how readings are processed and the analytics built on them. There is **no stream processor, message
broker or configurable rules API**. Evaluation runs synchronously inside the ingestion request, and thresholds
([assets](../assets/equipment.md#thresholds-us18)) are the only configuration.

- Analytics and reports: [analytics.md](analytics.md)
- Compliance: [compliance.md](compliance.md)

## Electrical rules (first match wins, in this order)

| # | Condition | Detection | Alert `anomalyType` | Severity |
|---|---|---|---|---|
| 1 | `leakage ≥ alertLimitAmps` | `CurrentLeakage` | `CURRENT_LEAKAGE` | Critical |
| 2 | `current > maxCurrentAmps` and `PF < 0.7` | `ShortCircuitRisk` | `SHORT_CIRCUIT_RISK` | Critical |
| 3 | `leakage > normalLimitAmps` | `CurrentLeakage` | `CURRENT_LEAKAGE` | High |
| 4 | `current > maxCurrentAmps` | `Overcurrent` | `OVERCURRENT` | High |
| 5 | `voltage > 1.2 × nominal` | `VoltageSpike` | `OVERVOLTAGE` | High |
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

The more severe of the electrical and moisture results wins (electrical wins ties). **One alert per reading.**
Severity mapping: only `Critical` → `CRITICAL`; Low, Medium and High → `NON_CRITICAL`. So a HIGH leakage is `NON_CRITICAL`.

`CONNECTION_LOST` and `UNUSUAL_CONSUMPTION` exist in the vocabulary but **no rule raises them**. A silent device produces the
`device.offline` n8n webhook, not an alert.

## Background jobs

| Job | Cadence | Effect |
|---|---|---|
| Device connectivity sweep | 10 s | silent > 30 s → `OFFLINE`, n8n `device.offline` |
| Alert dispatch worker | 15 s | email/SMS/webhook; 5 attempts, 30 s doubling, max 1 h |
| n8n outbox worker | 5 s | 8 attempts, 30 s doubling, max 1 h, then `FAILED` |
| Energy evaluation | 60 min (first run after one interval) | n8n budget, off-hours and maintenance events |
| Certificate expiry | hourly | email, `ComplianceNotice`, n8n |
| Grace period expiry | 6 h (first run after 6 h) | Premium → Basic, n8n `subscription.suspended` |
| Orphaned file cleanup | 1 h | retries Cloudinary deletions |
| Audit log writer | continuous | in-memory queue (10 000; drops when full) |
