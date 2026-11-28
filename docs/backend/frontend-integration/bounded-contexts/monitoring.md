# Electrical Monitoring (`ElectricalMonitoring/`)

**Aggregates:** `EquipmentDeviceBinding` (one equipment to one device in the same store), `EquipmentMeasurement` (unique per binding and `readingId`).

**Invariants:** finite values; capture time not after server time; an identical resend is a duplicate and a different payload is a conflict; stored precision is microseconds.

States computed on read:
- Operational: `UNMONITORED`, `UNKNOWN`, `STALE`, `NORMAL`, `ANOMALY` (the telemetry view also has `DEVICE_UNVERIFIED`).
- Risk, worst first: `CRITICAL_RISK`, `DISCONNECTED`, `WARNING`, `UNKNOWN`, `SAFE`. Stale data yields `DISCONNECTED` before any hazard check.
  `CRITICAL_RISK`: active critical alert, critical last detection, leakage at or above the alert limit, overcurrent with PF below 0.7, or surface moisture.
- Grid: `NO_DATA`, `NORMAL`, `WARNING`, `CRITICAL`.

**Publishes:** stages alerts in the same transaction through `IAlertIntakeFacade`.
**API:** [telemetry](../api/monitoring/telemetry.md). Capture times up to 10 s ahead of the server are accepted; old single readings are stored without evaluation (KL-10).
