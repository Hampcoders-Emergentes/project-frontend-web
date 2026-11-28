# Analytics and Compliance Reporting (`Analytics/`)

**Aggregates:** `EnergyReport` (kept 24 h), `OhsReport` (kept), `WeeklySafetyChecklist`.

Checklist: `DRAFT` then `SUBMITTED` (final). Score = PASS / (PASS + FAIL) x 100; `NOT_APPLICABLE` is excluded.
Compliance = 0.4 checklists (last 4 completed weeks, a missing week counts 0) + 0.3 certificates + 0.3 critical alerts resolved in 90 days (100 if none). With no equipment, the certificate component is 100.

**Consumes:** measurement, alert history, certificate and signature ACLs. **Publishes:** n8n `report.ohs.generated`.
**API:** [analytics](../api/processing/analytics.md), [compliance](../api/processing/compliance.md).
