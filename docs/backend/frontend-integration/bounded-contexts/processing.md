# Processing (not a separate code context)

There is no `Processing/` module. "Processing" means the deterministic rules inside Electrical Monitoring
(`ElectricalAnomalyRules`, `MoistureHazardPolicy`, `EquipmentRiskPolicy`), the shared energy math (`Shared/Domain/Energy`)
and the hosted background services.

**Invariants:** at most one detection per reading; electrical wins severity ties over moisture; old replayed readings skip window rules; energy integration ignores gaps over 15 min.

**API:** none of its own. See [rules and jobs](../api/processing/anomaly-rules.md).
