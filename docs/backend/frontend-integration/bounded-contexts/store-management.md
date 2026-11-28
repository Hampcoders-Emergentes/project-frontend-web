# Store Management (`StoreAssets/`, operations side)

`StoreAssets/` is one code context. This file covers stores and kitchen operations; [assets.md](assets.md) covers equipment.

**Aggregates:** `Store`, `StoreArea`, `StaffShiftAssignment`, `ShiftHandoverLog`, `PanelPauseSession`.

**Invariants**
- A store has exactly one owner. Foreign resources are indistinguishable from missing ones.
- A shift lasts at most 16 h and does not overlap another with the same `workerCode`. Accountable order: operational staff, store manager, technician, then earliest start.
- A handover is an immutable snapshot of every equipment.
- A pause lasts 15 to 300 s and cannot start while a critical alert is active.

Panel pause: `ACTIVE` ends as `EXPIRED`, `ENDED` or `OVERRIDDEN` (critical `AlertRaised`).

**Consumes:** `AlertRaised`, Electrical Monitoring live status, Notifications (real-time, manager notice), plan limits.
**Publishes:** SignalR `PanelPauseChanged`, `ShiftHandover`; n8n `shift.handover.logged`. **ACLs:** `IStoreAccessFacade`, `IStaffRosterFacade`.
**API:** [stores and devices](../api/store-management/stores-devices.md), [shifts and panel](../api/store-management/shifts-panel-safety.md).
