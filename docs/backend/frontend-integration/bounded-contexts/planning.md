# Planning (`EnergyMaintenance/`)

**Aggregates:** `Technician` (contact record, no account), `EquipmentMaintenanceCertificate`, `StoreOpeningSchedule`, `StoreEnergyBudget`, `EvaluationNotice` (one event per period).

**Invariants:** a technician needs a phone or an email, at most 200 per store; certificate numbers are unique per equipment with expiry within 10 years; the latest-expiring certificate supersedes older ones.

Certificate urgency: `VALID`, `EXPIRES_WITHIN_30_DAYS`, `EXPIRES_WITHIN_15_DAYS`, `EXPIRED`.
Budget status: `NO_BUDGET`, `ON_TRACK`, `AT_RISK`, `WARNING`, `EXCEEDED`.

**There is no work-order, schedule or checklist-execution aggregate.** Maintenance progress is visible only in the alert's status.

**Publishes:** `ComplianceNotice`; n8n certificate, maintenance, budget and off-hours events.
**API:** [planning](../api/planning/maintenance.md).
