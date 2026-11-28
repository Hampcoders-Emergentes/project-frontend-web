# Profiles (`Profiles/`)

**Aggregates:** `Profile`, `ChannelPreference` (US36), `ComplianceSignature` (US40; the newest per store is used).

**Invariants:** DNI 8 digits and unique; phone E.164; age 18 or over; DNI and birth date are not editable. Workers have no profile access.

```mermaid
stateDiagram-v2
  [*] --> Incomplete: user registered
  Incomplete --> Active: complete
  Active --> Deactivated: deactivate
  Deactivated --> Active: reactivate
  Active --> Suspended: payment failed
```
`Rejected` is declared but never set. A successful payment returns a `Suspended` profile to `Active` (KL-14 resolved).

**Events:** publishes `ProfileCompletedEvent` (Subscriptions creates BASIC); consumes `UserRegisteredEvent` and `PaymentFailedEvent`.
**API:** [profiles](../api/profiles/profiles.md). **Open defects:** none specific (KL-02, data loss on PATCH, resolved).
