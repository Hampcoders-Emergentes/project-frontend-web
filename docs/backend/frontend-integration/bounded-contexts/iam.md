# IAM (`IAM/`)

**Aggregates:** `User` (manager or worker, with `WorkerCredential` for workers), `RefreshToken`, `AuditLogEntry`.

**Invariants**
- Public registration creates `Manager` only. Workers are created by the store owner.
- Worker DNI: 8 digits, unique platform-wide. Weak PINs are rejected.
- Only SHA-256 hashes of refresh and reset tokens are stored. A reset token lives 15 minutes and works once.
- Worker tokens are confined to worker routes.

```mermaid
stateDiagram-v2
  [*] --> Active
  Active --> Suspended: manager deactivates worker
  Suspended --> Active: manager activates
```
`PendingVerification` exists in the enum; no code path sets it.

Worker credential: 5 wrong PINs lock it for 15 minutes; a PIN reset unlocks it at once.

**Events published:** `UserRegisteredEvent` (Profiles creates an incomplete profile), sign-in, password and status events, `WorkerProvisionedEvent`.
**Consumes:** Store Assets ACL (ownership).
**API:** [authentication](../api/iam/authentication.md), [users and workers](../api/iam/users-workers-audit.md). **Open defects:** none in IAM (KL-01, KL-07 and KL-08 resolved). The audit log records business events (`eventType`, `category`, `summary`, actor snapshot, `changes`) since Block 3.
