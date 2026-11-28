# Assets (`StoreAssets/`, equipment side)

**Aggregates:** `ElectricalEquipment` (with `ThresholdConfig` and floor placement), `EquipmentProtocol`.

**Invariants**
- `alertLimitAmps > normalLimitAmps`. Defaults: 220 V, 5000 W, 20 A, PF 0.85, 60 Hz, 10 min, 0.20 A, 0.60 A.
- Footprints stay inside the canvas and do not overlap on the same `zIndex`.
- Safe-to-clean default rule: at most 0.05 A, reading at most 2 min old, no active critical alert. Evaluation order:
  no sensor or stale gives `UNVERIFIED`; current above the limit gives `ENERGIZED`; a critical alert, leakage at or above the normal limit, or surface moisture gives `HAZARD`; otherwise `SAFE_TO_CLEAN`.

Stores, areas and equipment can be renamed and soft-deleted (guarded); sensors can be unbound. There is no equipment type or QR code.
**API:** [equipment](../api/assets/equipment.md).
