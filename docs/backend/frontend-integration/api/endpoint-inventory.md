# Endpoint inventory

153 REST operations: the 129 of the running API's OpenAPI document at `065841b`, plus `GET /workers/me/areas` and
`GET /workers/me/equipment` (added in `c20c77c`), 10 rename, delete and unbind operations (added in `0e39586`, marked "new")
10 Block 1 operations (logout and the worker safety endpoints, marked "new (Block 1/USxx/TS05)") and 2 Block 2 operations
(on-duty attribution and alert deliveries, marked "new (Block 2)"), and 8 Block 3 operations (queued reports, multipart
certificate upload, worker history and environment, marked "new (Block 3)"). Total: 161. `¹` `GET /users/{id}` also allows Admin/SuperAdmin.

Auth meanings and enforcement: [RBAC](../security/rbac-and-machine-auth.md). The I/O column names the shapes described in the linked contract; `Page<T>` is the single envelope
`{items,page,pageSize,totalItems,totalPages}` (`page`/`pageSize` clamped to ≥ 1 and 1–100) used by **every** paginated list.

## IAM

| Method | Route | Auth | Client | Request → Response (contract) | Note |
|---|---|---|---|---|---|
| POST | `/api/v1/auth/sign-up` | Anonymous | Web | [SignUp → Session](iam/authentication.md) |  |
| POST | `/api/v1/auth/sign-in` | Anonymous | Web | [SignIn → Session](iam/authentication.md) | 423 `ACCOUNT_LOCKED` after 5 failures (US37) |
| POST | `/api/v1/auth/refresh` | Anonymous | Web, Mobile | [RefreshToken → Session](iam/authentication.md) | ✅ fixed (KL-01) |
| POST | `/api/v1/auth/refresh-claims` | Bearer, non-worker | Web | [– → {token}](iam/authentication.md) |  |
| POST | `/api/v1/auth/logout` | Refresh token or Bearer (manager and worker) | Web, Mobile | [{refreshToken?} → 204](iam/authentication.md#post-apiv1authlogout) | new (TS05) |
| POST | `/api/v1/auth/forgot-password` | Anonymous | Web | [{email} → message](iam/authentication.md) |  |
| POST | `/api/v1/auth/reset-password` | Anonymous | Web | [ResetPassword → message](iam/authentication.md) |  |
| POST | `/api/v1/auth/worker/sign-in` | Anonymous | Mobile | [{dni,pin} → WorkerSession](iam/authentication.md) |  |
| GET | `/api/v1/auth/workers/invite/{inviteCode}` | Anonymous | Mobile | [– → InvitePreview](iam/authentication.md#worker-qr-self-onboarding-el-feat-045) | 404 unknown, 410 expired/rotated (`INVITE_INVALID_OR_EXPIRED`) |
| POST | `/api/v1/auth/workers/join` | Anonymous | Mobile | [JoinStoreAsWorker → WorkerJoinSession (201)](iam/authentication.md#worker-qr-self-onboarding-el-feat-045) | EL-FEAT-045 |
| GET | `/api/v1/stores/{storeId}/worker-invite` | Bearer, Manager/Admin/SuperAdmin, store owner | Web | [– → StoreWorkerInvite](iam/authentication.md#worker-qr-self-onboarding-el-feat-045) | auto-issues when missing/expired |
| POST | `/api/v1/stores/{storeId}/worker-invite/rotate` | Bearer, Manager/Admin/SuperAdmin, store owner | Web | [– → StoreWorkerInvite](iam/authentication.md#worker-qr-self-onboarding-el-feat-045) | revokes the previous code |
| GET | `/api/v1/users/{id}` | Bearer, own account¹ | Web | [– → User](iam/users-workers-audit.md) |  |
| GET | `/api/v1/users` | Bearer, Admin/SuperAdmin | Back office | [– → Page&lt;User>](iam/users-workers-audit.md) |  |
| PUT | `/api/v1/users/{id}/password` | Bearer, own account¹ | Web | [UpdatePassword → message](iam/users-workers-audit.md) |  |
| GET | `/api/v1/workers/me` | Bearer, Worker | Mobile | [– → WorkerMe](iam/users-workers-audit.md) |  |
| POST | `/api/v1/stores/{storeId}/workers` | Bearer, store owner | Web | [ProvisionWorker → WorkerAccount](iam/users-workers-audit.md) |  |
| GET | `/api/v1/stores/{storeId}/workers` | Bearer, store owner | Web | [– → WorkerAccount[]](iam/users-workers-audit.md) |  |
| PUT | `/api/v1/stores/{storeId}/workers/{workerId}/pin` | Bearer, store owner | Web | [{pin} → WorkerAccount](iam/users-workers-audit.md) |  |
| POST | `/api/v1/stores/{storeId}/workers/{workerId}/deactivation` | Bearer, store owner | Web | [– → WorkerAccount](iam/users-workers-audit.md) |  |
| POST | `/api/v1/stores/{storeId}/workers/{workerId}/activation` | Bearer, store owner | Web | [– → WorkerAccount](iam/users-workers-audit.md) | clears PIN lockout |
| PATCH | `/api/v1/stores/{storeId}/workers/{workerId}` | Bearer, store owner | Web | [{fullName} → WorkerAccount](iam/users-workers-audit.md) | new |
| DELETE | `/api/v1/stores/{storeId}/workers/{workerId}` | Bearer, store owner | Web | [– → 204](iam/users-workers-audit.md) | new |
| GET | `/api/v1/stores/{storeId}/audit-logs` | Bearer, store owner | Web | [– → Page&lt;AuditEntry>](iam/users-workers-audit.md) |  |

## Profiles

| Method | Route | Auth | Client | Request → Response (contract) | Note |
|---|---|---|---|---|---|
| GET | `/api/v1/profiles/me` | Bearer, non-worker | Web | [– → MyProfile](profiles/profiles.md) |  |
| GET | `/api/v1/profiles/me/status` | Bearer, non-worker | Web | [– → ProfileStatus](profiles/profiles.md) |  |
| POST | `/api/v1/profiles/me/complete` | Bearer, non-worker | Web | [CompleteProfile → MyProfile](profiles/profiles.md) |  |
| PATCH | `/api/v1/profiles/me/personal-data` | Bearer, non-worker | Web | [partial → MyProfile](profiles/profiles.md) | ✅ fixed (KL-02) |
| POST | `/api/v1/profiles/me/picture` | Bearer, non-worker | Web | [multipart → MyProfile](profiles/profiles.md) |  |
| POST | `/api/v1/profiles/me/photo/upload-url` | Bearer, non-worker | Web | [– → SignedUpload](profiles/profiles.md) | ✅ complete since `0e39586` |
| PUT | `/api/v1/profiles/me/photo` | Bearer, non-worker | Web | [Photo → MyProfile](profiles/profiles.md) |  |
| DELETE | `/api/v1/profiles/me/photo` | Bearer, non-worker | Web | [– → 204](profiles/profiles.md) |  |
| POST | `/api/v1/profiles/me/deactivate` | Bearer, non-worker | Web | [{reason} → 204](profiles/profiles.md) |  |
| POST | `/api/v1/profiles/me/reactivate` | Bearer, non-worker | Web | [– → MyProfile](profiles/profiles.md) |  |
| GET | `/api/v1/profiles/me/notification-channels` | Bearer, non-worker | Web | [– → ChannelPreferences](profiles/profiles.md) |  |
| PUT | `/api/v1/profiles/me/notification-channels` | Bearer, non-worker | Web | [channels → ChannelPreferences](profiles/profiles.md) |  |

## Subscriptions

| Method | Route | Auth | Client | Request → Response (contract) | Note |
|---|---|---|---|---|---|
| GET | `/api/v1/subscriptions/plans` | Anonymous | Web | [– → PlanCatalog](subscriptions/subscriptions.md) |  |
| GET | `/api/v1/subscriptions/me` | Bearer, manager with Active/Suspended profile | Web | [– → MySubscription](subscriptions/subscriptions.md) |  |
| GET | `/api/v1/subscriptions/me/payment-history` | Bearer, manager with Active/Suspended profile | Web | [– → PaymentHistory](subscriptions/subscriptions.md) | ✅ amounts fixed (KL-09) |
| GET | `/api/v1/subscriptions/me/status-alert` | Bearer, manager with Active/Suspended profile | Web | [– → StatusAlert / 204](subscriptions/subscriptions.md) |  |
| POST | `/api/v1/subscriptions/checkout` | Bearer, manager with Active/Suspended profile | Web | [Checkout → {checkoutUrl}](subscriptions/subscriptions.md) |  |
| POST | `/api/v1/subscriptions/me/portal` | Bearer, manager with Active/Suspended profile | Web | [{returnUrl} → {portalUrl}](subscriptions/subscriptions.md) |  |
| POST | `/api/v1/subscriptions/me/cancel` | Bearer, manager with Active/Suspended profile | Web | [{reason} → MySubscription](subscriptions/subscriptions.md) |  |
| POST | `/api/v1/contact-requests` | Anonymous | Web | [ContactRequest → Receipt](subscriptions/subscriptions.md) |  |
| GET | `/api/v1/contact-requests/{requestId}` | Anonymous | Web | [– → ReceiptStatus](subscriptions/subscriptions.md) |  |
| GET | `/api/v1/contact-requests` | Bearer, Admin/SuperAdmin | Back office | [– → Page&lt;Lead>](subscriptions/subscriptions.md) |  |
| POST | `/api/v1/webhooks/stripe` | Stripe-Signature | Stripe | [Stripe event → 200](subscriptions/subscriptions.md) |  |

## Store management

| Method | Route | Auth | Client | Request → Response (contract) | Note |
|---|---|---|---|---|---|
| POST | `/api/v1/stores` | Bearer, non-worker | Web | [CreateStore → Store](store-management/stores-devices.md) |  |
| GET | `/api/v1/stores` | Bearer, non-worker | Web | [– → Page&lt;Store>](store-management/stores-devices.md) |  |
| GET | `/api/v1/stores/{storeId}` | Bearer, store owner | Web | [– → Store](store-management/stores-devices.md) |  |
| PATCH | `/api/v1/stores/{storeId}` | Bearer, store owner | Web | [{name?, address?} → Store](store-management/stores-devices.md#rename-and-delete) | new |
| DELETE | `/api/v1/stores/{storeId}` | Bearer, store owner | Web | [– → 204](store-management/stores-devices.md#rename-and-delete) | new, soft, guarded |
| POST | `/api/v1/stores/{storeId}/areas` | Bearer, store owner | Web | [{name} → Area](store-management/stores-devices.md) |  |
| GET | `/api/v1/stores/{storeId}/areas` | Bearer, store owner | Web | [– → Page&lt;Area>](store-management/stores-devices.md) |  |
| GET | `/api/v1/stores/{storeId}/areas/{areaId}` | Bearer, store owner | Web | [– → Area](store-management/stores-devices.md) |  |
| PATCH | `/api/v1/stores/{storeId}/areas/{areaId}` | Bearer, store owner | Web | [{name} → Area](store-management/stores-devices.md#rename-and-delete) | new |
| DELETE | `/api/v1/stores/{storeId}/areas/{areaId}` | Bearer, store owner | Web | [– → 204](store-management/stores-devices.md#rename-and-delete) | new, soft, guarded |
| POST | `/api/v1/stores/{storeId}/devices` | Bearer, store owner | Web | [RegisterDevice → DeviceCredential](store-management/stores-devices.md) |  |
| GET | `/api/v1/stores/{storeId}/devices` | Bearer, store owner | Web | [– → Device[]](store-management/stores-devices.md) |  |
| GET | `/api/v1/stores/{storeId}/devices/{deviceId}` | Bearer, store owner | Web | [– → Device](store-management/stores-devices.md) |  |
| POST | `/api/v1/stores/{storeId}/devices/{deviceId}/key-rotation` | Bearer, store owner | Web | [– → DeviceCredential](store-management/stores-devices.md) |  |
| POST | `/api/v1/stores/{storeId}/devices/{deviceId}/decommission` | Bearer, store owner | Web | [– → Device](store-management/stores-devices.md) |  |
| POST | `/api/v1/stores/{storeId}/areas/{areaId}/equipment/{equipmentId}/device-binding` | Bearer, store owner | Web | [{deviceId} → Binding](store-management/stores-devices.md) |  |
| GET | `/api/v1/stores/{storeId}/areas/{areaId}/equipment/{equipmentId}/device-binding` | Bearer, store owner | Web | [– → Binding](store-management/stores-devices.md) |  |
| DELETE | `/api/v1/stores/{storeId}/areas/{areaId}/equipment/{equipmentId}/device-binding` | Bearer, store owner | Web | [– → 204](store-management/stores-devices.md) | new: unbind |
| POST | `/api/v1/stores/{storeId}/shifts/assignments` | Bearer, store owner | Web | [ScheduleShift → StaffShift](store-management/shifts-panel-safety.md) |  |
| GET | `/api/v1/stores/{storeId}/shifts/assignments` | Bearer, store owner | Web | [– → Page&lt;StaffShift>](store-management/shifts-panel-safety.md) |  |
| DELETE | `/api/v1/stores/{storeId}/shifts/assignments/{shiftId}` | Bearer, store owner | Web | [– → 204](store-management/shifts-panel-safety.md) |  |
| GET | `/api/v1/stores/{storeId}/shifts/on-duty` | Bearer, store owner | Web | [– → OnDuty](store-management/shifts-panel-safety.md) |  |
| POST | `/api/v1/stores/{storeId}/shifts/handover` | Bearer, store owner | Web | [Handover → ShiftHandover](store-management/shifts-panel-safety.md) |  |
| GET | `/api/v1/stores/{storeId}/shifts/handover` | Bearer, store owner | Web | [– → Page&lt;ShiftHandover>](store-management/shifts-panel-safety.md) |  |
| POST | `/api/v1/workers/me/shift-handovers` | Bearer, Worker | Mobile | [{notes} → ShiftHandover](store-management/shifts-panel-safety.md) | honours `Idempotency-Key` |
| GET | `/api/v1/workers/me/shift-handovers` | Bearer, Worker | Mobile | [– → Page&lt;ShiftHandover>](store-management/shifts-panel-safety.md#get-apiv1workersmeshift-handovers) | new (Block 3) |
| POST | `/api/v1/stores/{storeId}/panel/pause` | Bearer, store owner | Web | [{durationSeconds} → PanelPause](store-management/shifts-panel-safety.md) |  |
| GET | `/api/v1/stores/{storeId}/panel/pause` | Bearer, store owner | Web | [– → PanelPause](store-management/shifts-panel-safety.md) |  |
| DELETE | `/api/v1/stores/{storeId}/panel/pause` | Bearer, store owner | Web | [– → PanelPause](store-management/shifts-panel-safety.md) |  |
| GET | `/api/v1/stores/{storeId}/safety-guides/electrical-incident` | Bearer, store owner | Web | [– → Guide](store-management/shifts-panel-safety.md) |  |
| GET | `/api/v1/notification-channels` | Bearer, non-worker | Web | [– → ChannelReadiness](store-management/notifications.md) |  |
| GET | `/api/v1/stores/{storeId}/notification-preferences` | Bearer, store owner | Web | [– → Preferences](store-management/notifications.md) |  |
| PUT | `/api/v1/stores/{storeId}/notification-preferences` | Bearer, store owner | Web | [{routes} → Preferences](store-management/notifications.md) |  |
| POST | `/api/v1/stores/{storeId}/notification-routes/test` | Bearer, Manager/Admin/SuperAdmin, store owner | Web | [{channel, recipientEmail?, recipientPhone?} → TestNotificationResult](store-management/notifications.md) |  |

## Assets

| Method | Route | Auth | Client | Request → Response (contract) | Note |
|---|---|---|---|---|---|
| POST | `/api/v1/stores/{storeId}/areas/{areaId}/equipment` | Bearer, store owner | Web | [{name} → Equipment](assets/equipment.md) |  |
| GET | `/api/v1/stores/{storeId}/areas/{areaId}/equipment` | Bearer, store owner | Web | [– → Page&lt;Equipment>](assets/equipment.md) |  |
| GET | `/api/v1/stores/{storeId}/areas/{areaId}/equipment/{equipmentId}` | Bearer, store owner | Web | [– → Equipment](assets/equipment.md) |  |
| PATCH | `/api/v1/stores/{storeId}/areas/{areaId}/equipment/{equipmentId}` | Bearer, store owner | Web | [{name} → Equipment](store-management/stores-devices.md#rename-and-delete) | new |
| DELETE | `/api/v1/stores/{storeId}/areas/{areaId}/equipment/{equipmentId}` | Bearer, store owner | Web | [– → 204](store-management/stores-devices.md#rename-and-delete) | new, soft, guarded |
| GET | `/api/v1/stores/{storeId}/areas/{areaId}/equipment/{equipmentId}/thresholds` | Bearer, store owner | Web | [– → Thresholds](assets/equipment.md) | `isDefault`, temperature limits (Block 2) |
| PUT | `/api/v1/stores/{storeId}/areas/{areaId}/equipment/{equipmentId}/thresholds` | Bearer, store owner | Web | [Thresholds → Thresholds](assets/equipment.md) | optional temperature limits (Block 2) |
| GET | `/api/v1/stores/{storeId}/layout` | Bearer, store owner | Web | [– → Layout](assets/equipment.md) |  |
| PUT | `/api/v1/stores/{storeId}/layout` | Bearer, store owner | Web | [LayoutUpdate → Layout](assets/equipment.md) |  |
| GET | `/api/v1/stores/{storeId}/areas/{areaId}/equipment/{equipmentId}/safety-status` | Bearer, store owner | Web | [– → SafetyStatus](assets/equipment.md) |  |
| GET | `/api/v1/stores/{storeId}/areas/{areaId}/equipment/{equipmentId}/shutdown-protocol` | Bearer, store owner | Web | [– → Protocol](assets/equipment.md) |  |
| PUT | `/api/v1/stores/{storeId}/areas/{areaId}/equipment/{equipmentId}/shutdown-protocol` | Bearer, store owner | Web | [ProtocolUpdate → Protocol](assets/equipment.md) |  |

## Monitoring: telemetry and live views

| Method | Route | Auth | Client | Request → Response (contract) | Note |
|---|---|---|---|---|---|
| POST | `/api/v1/devices/me/heartbeat` | X-Device-Key | IoT | [– → 204](monitoring/telemetry.md) |  |
| GET | `/api/v1/devices/me/thresholds` | X-Device-Key | IoT | [– → DeviceThresholds](monitoring/telemetry.md) |  |
| POST | `/api/v1/devices/me/readings` | X-Device-Key | IoT | [DeviceReading → 204](monitoring/telemetry.md) |  |
| POST | `/api/v1/devices/me/readings/batch` | X-Device-Key | IoT | [{readings[]} → BatchResult](monitoring/telemetry.md) |  |
| GET | `/api/v1/stores/{storeId}/areas/{areaId}/equipment/{equipmentId}/telemetry` | Bearer, store owner | Web | [– → TelemetryState](monitoring/telemetry.md) |  |
| GET | `/api/v1/stores/{storeId}/areas/{areaId}/equipment/{equipmentId}/measurements` | Bearer, store owner | Web | [– → Page&lt;Measurement>](monitoring/telemetry.md) |  |
| GET | `/api/v1/stores/{storeId}/areas/{areaId}/equipment/{equipmentId}/measurements/series` | Bearer, store owner | Web | [– → MeasurementSeries](monitoring/telemetry.md) |  |
| GET | `/api/v1/stores/{storeId}/areas/{areaId}/equipment/{equipmentId}/risk-level` | Bearer, store owner | Web | [– → EquipmentRisk](monitoring/telemetry.md) |  |
| GET | `/api/v1/stores/{storeId}/grid-status` | Bearer, store owner | Web | [– → GridStatus](monitoring/telemetry.md) | `temperatureCelsius` per equipment (Block 2) |
| GET | `/api/v1/stores/{storeId}/sensors/connectivity` | Bearer, store owner | Web | [– → Connectivity](monitoring/telemetry.md) |  |
| GET | `/api/v1/stores/{storeId}/dashboard-summary` | Bearer, store owner | Web | [– → DashboardSummary](monitoring/telemetry.md) |  |

## Monitoring: alerts

| Method | Route | Auth | Client | Request → Response (contract) | Note |
|---|---|---|---|---|---|
| GET | `/api/v1/stores/{storeId}/alerts` | Bearer, store owner | Web | [– → Page&lt;Alert>](monitoring/alerts.md) |  |
| GET | `/api/v1/stores/{storeId}/alerts/active` | Bearer, store owner | Web | [– → ActiveAlerts](monitoring/alerts.md) | `limit` 1–100, `cursor` (keyset over a snapshot) |
| GET | `/api/v1/stores/{storeId}/alerts/changes` | Bearer, store owner | Web | [– → AlertChanges](monitoring/alerts.md) |  |
| PUT | `/api/v1/stores/{storeId}/alerts/{alertId}/on-duty-worker` | Bearer, store owner | Web | [{workerId}\|{shiftId}\|{workerCode,workerName} → Alert](monitoring/alerts.md#put-apiv1storesstoreidalertsalertidon-duty-worker) | new (Block 2, US23) |
| GET | `/api/v1/stores/{storeId}/alerts/{alertId}/deliveries` | Bearer, store owner | Web | [– → AlertDeliveries](monitoring/alerts.md#get-apiv1storesstoreidalertsalertiddeliveries) | new (Block 2, US17) |
| GET | `/api/v1/stores/{storeId}/areas/{areaId}/equipment/{equipmentId}/alerts` | Bearer, store owner | Web | [– → Page&lt;Alert>](monitoring/alerts.md) |  |
| GET | `/api/v1/stores/{storeId}/areas/{areaId}/equipment/{equipmentId}/alerts/{alertId}` | Bearer, store owner | Web | [– → Alert](monitoring/alerts.md) |  |
| POST | `/api/v1/stores/{storeId}/areas/{areaId}/equipment/{equipmentId}/alerts/{alertId}/acknowledgement` | Bearer, store owner | Web | [– → Alert](monitoring/alerts.md) |  |
| POST | `/api/v1/alerts/{alertId}/assign` | Bearer, store owner | Web | [{technicianId} → Alert](monitoring/alerts.md) |  |
| POST | `/api/v1/alerts/{alertId}/resolve` | Bearer, store owner | Web | [{notes} → Alert](monitoring/alerts.md) |  |
| POST | `/api/v1/stores/{storeId}/areas/{areaId}/equipment/{equipmentId}/anomalies` | Bearer, store owner | Web | [AnomalyReport → ManualReportResult](monitoring/alerts.md) |  |
| GET | `/api/v1/workers/me/alerts` | Bearer, Worker | Mobile | [– → Page&lt;Alert>](monitoring/alerts.md#get-apiv1workersmealerts) | new (Block 3, US15/history) |
| GET | `/api/v1/workers/me/alerts/active` | Bearer, Worker | Mobile | [– → ActiveAlerts](monitoring/alerts.md) | includes `ACKNOWLEDGED` (KL-06); `limit`, `cursor` |
| GET | `/api/v1/workers/me/areas` | Bearer, Worker | Mobile | [– → WorkerStoreLayout](monitoring/alerts.md#get-apiv1workersmeareas) | new (KL-05) |
| GET | `/api/v1/workers/me/equipment` | Bearer, Worker | Mobile | [– → WorkerEquipmentList](monitoring/alerts.md#get-apiv1workersmeequipment) | new (KL-05); items carry `riskLevel`, `operationalState`, `isSupervised`, `doNotOperate` (US08) |
| POST | `/api/v1/workers/me/anomaly-reports` | Bearer, Worker | Mobile | [WorkerReport → ManualReportResult](monitoring/alerts.md) | honours `Idempotency-Key` |
| POST | `/api/v1/workers/me/anomaly-reports/{reportId}/photos/upload-url` | Bearer, Worker (report author) | Mobile | [→ ReportPhotoUpload](monitoring/alerts.md#photos-of-an-anomaly-report) |  |
| POST | `/api/v1/workers/me/anomaly-reports/{reportId}/photos` | Bearer, Worker (report author) | Mobile | [{providerId} → ReportPhoto](monitoring/alerts.md#photos-of-an-anomaly-report) | idempotent per `providerId` |
| POST | `/api/v1/workers/me/alerts/{alertId}/acknowledge` | Bearer, Worker | Mobile | [– → Alert](monitoring/alerts.md#post-apiv1workersmealertsalertidacknowledge) | new (Block 1) |
| POST | `/api/v1/workers/me/alerts/{alertId}/archive` | Bearer, Worker | Mobile | [– → Alert](monitoring/alerts.md#post-apiv1workersmealertsalertidarchive) | resolved alerts only; per worker |
| DELETE | `/api/v1/workers/me/alerts/{alertId}/archive` | Bearer, Worker | Mobile | [– → Alert](monitoring/alerts.md#delete-apiv1workersmealertsalertidarchive) | restores |
| GET | `/api/v1/workers/me/equipment/{equipmentId}/risk-level` | Bearer, Worker | Mobile | [– → WorkerEquipmentRisk](store-management/shifts-panel-safety.md#worker-mobile-safety-endpoints) | new (US08) |
| GET | `/api/v1/workers/me/areas/{areaId}/environment` | Bearer, Worker | Mobile | [– → AreaEnvironment](store-management/shifts-panel-safety.md#get-apiv1workersmeareasareaidenvironment-us15) | new (Block 3, US15) |
| GET | `/api/v1/workers/me/areas/{areaId}/safety-status` | Bearer, Worker | Mobile | [– → AreaSafetyStatus](store-management/shifts-panel-safety.md#worker-mobile-safety-endpoints) | new (US11) |
| GET | `/api/v1/workers/me/equipment/{equipmentId}/shutdown-protocol` | Bearer, Worker | Mobile | [– → WorkerShutdownProtocol](store-management/shifts-panel-safety.md#worker-mobile-safety-endpoints) | new (US12) |
| GET | `/api/v1/workers/me/safety-guides/electrical-incident` | Bearer, Worker | Mobile | [– → ElectricalIncidentGuide](store-management/shifts-panel-safety.md#worker-mobile-safety-endpoints) | new (US14) |
| POST | `/api/v1/workers/me/panel-pause` | Bearer, Worker | Mobile | [{durationSeconds, panelId} → PanelPause](store-management/shifts-panel-safety.md#worker-mobile-safety-endpoints) | new (US42) |
| GET | `/api/v1/workers/me/panel-pause` | Bearer, Worker | Mobile | [– → PanelPause](store-management/shifts-panel-safety.md#worker-mobile-safety-endpoints) | new (US42) |
| DELETE | `/api/v1/workers/me/panel-pause` | Bearer, Worker | Mobile | [– → PanelPause (200)](store-management/shifts-panel-safety.md#worker-mobile-safety-endpoints) | new (US42) |
| POST | `/api/v1/alerts/dispatch` | X-Internal-Key | n8n / internal | [{alertId} → DispatchResult](monitoring/alerts.md) |  |

## Planning

| Method | Route | Auth | Client | Request → Response (contract) | Note |
|---|---|---|---|---|---|
| POST | `/api/v1/stores/{storeId}/technicians` | Bearer, store owner | Web | [Technician → Technician](planning/maintenance.md) |  |
| GET | `/api/v1/stores/{storeId}/technicians` | Bearer, store owner | Web | [– → Technician[]](planning/maintenance.md) |  |
| PUT | `/api/v1/stores/{storeId}/technicians/{technicianId}` | Bearer, store owner | Web | [Technician → Technician](planning/maintenance.md) |  |
| PUT | `/api/v1/stores/{storeId}/technicians/{technicianId}/availability` | Bearer, store owner | Web | [{isAvailable} → Technician](planning/maintenance.md) |  |
| DELETE | `/api/v1/stores/{storeId}/technicians/{technicianId}` | Bearer, store owner | Web | [– → 204](planning/maintenance.md) | new, guarded |
| POST | `/api/v1/stores/{storeId}/equipment/{equipmentId}/certificates` | Bearer, store owner | Web | [Certificate → Certificate](planning/maintenance.md) |  |
| POST | `/api/v1/stores/{storeId}/equipment/{equipmentId}/certificates` | Bearer, store owner | Web | [multipart form + file → Certificate](planning/maintenance.md) | new (Block 3, US32; same route, multipart/form-data) |
| GET | `/api/v1/stores/{storeId}/equipment/{equipmentId}/certificates` | Bearer, store owner | Web | [– → Page&lt;Certificate>](planning/maintenance.md) |  |
| GET | `/api/v1/stores/{storeId}/compliance/expirations` | Bearer, store owner | Web | [– → Expirations](planning/maintenance.md) |  |
| GET | `/api/v1/stores/{storeId}/maintenance/predictions` | Bearer, store owner | Web | [– → Predictions](planning/maintenance.md) |  |
| GET | `/api/v1/stores/{storeId}/analytics/opening-hours` | Bearer, store owner | Web | [– → OpeningHours](planning/maintenance.md) |  |
| PUT | `/api/v1/stores/{storeId}/analytics/opening-hours` | Bearer, store owner | Web | [{days} → OpeningHours](planning/maintenance.md) |  |
| PUT | `/api/v1/stores/{storeId}/analytics/budget` | Bearer, store owner | Web | [Budget → Budget](planning/maintenance.md) |  |
| GET | `/api/v1/stores/{storeId}/analytics/budget-status` | Bearer, store owner | Web | [– → BudgetStatus](planning/maintenance.md) |  |
| GET | `/api/v1/stores/{storeId}/analytics/off-hours-consumption` | Bearer, store owner | Web | [– → OffHours](planning/maintenance.md) |  |

## Processing: analytics

| Method | Route | Auth | Client | Request → Response (contract) | Note |
|---|---|---|---|---|---|
| GET | `/api/v1/stores/{storeId}/analytics/consumption` | Bearer, store owner | Web | [– → StoreConsumption](processing/analytics.md) |  |
| GET | `/api/v1/stores/{storeId}/analytics/consumption/report` | Bearer, store owner | Web | [– → CSV](processing/analytics.md) |  |
| GET | `/api/v1/stores/{storeId}/areas/{areaId}/equipment/{equipmentId}/consumption` | Bearer, store owner | Web | [– → EquipmentConsumption](processing/analytics.md) |  |
| GET | `/api/v1/stores/{storeId}/analytics/cost-projection` | Bearer, store owner | Web | [– → CostForecast](processing/analytics.md) |  |
| GET | `/api/v1/stores/{storeId}/analytics/comparison` | Bearer, store owner | Web | [– → Comparison](processing/analytics.md) |  |
| POST | `/api/v1/stores/{storeId}/analytics/reports` | Bearer, store owner | Web | [{from,to,format} → ReportMeta](processing/analytics.md) |  |
| POST | `/api/v1/stores/{storeId}/analytics/report-jobs` | Bearer, store owner | Web | [{from,to,format} → ReportJob (202)](processing/analytics.md#queued-report-generation-us28-us30) | new (Block 3, US28) |
| GET | `/api/v1/stores/{storeId}/report-jobs/{jobId}` | Bearer, store owner | Web | [– → ReportJob](processing/analytics.md#queued-report-generation-us28-us30) | new (Block 3, US28/US30) |
| GET | `/api/v1/stores/{storeId}/report-jobs` | Bearer, store owner | Web | [– → Page&lt;ReportJob>](processing/analytics.md#queued-report-generation-us28-us30) | new (Block 3) |
| GET | `/api/v1/stores/{storeId}/analytics/reports/{reportId}/download` | Bearer, store owner | Web | [– → PDF/CSV](processing/analytics.md) |  |

## Processing: compliance

| Method | Route | Auth | Client | Request → Response (contract) | Note |
|---|---|---|---|---|---|
| GET | `/api/v1/stores/{storeId}/compliance/checklists/template` | Bearer, non-worker | Web | [– → Template](processing/compliance.md) | no ownership check |
| POST | `/api/v1/stores/{storeId}/compliance/checklists` | Bearer, store owner | Web | [Checklist → Checklist](processing/compliance.md) | incomplete submit → DRAFT + `missingFields` (Block 2); `inspectorId` or default inspector instead of `inspectorStaffId`/`inspectorName` |
| GET | `/api/v1/stores/{storeId}/compliance/inspectors` | Bearer, store owner | Web | [– → ChecklistInspector[]](processing/compliance.md#saved-inspectors) | new; plain array |
| POST | `/api/v1/stores/{storeId}/compliance/inspectors` | Bearer, store owner | Web | [Inspector → ChecklistInspector (201)](processing/compliance.md#saved-inspectors) | new; `409 INSPECTOR_ALREADY_REGISTERED` / `INSPECTOR_LIMIT_REACHED` |
| PUT | `/api/v1/stores/{storeId}/compliance/inspectors/{inspectorId}` | Bearer, store owner | Web | [Inspector → ChecklistInspector](processing/compliance.md#saved-inspectors) | new |
| DELETE | `/api/v1/stores/{storeId}/compliance/inspectors/{inspectorId}` | Bearer, store owner | Web | [– → 204](processing/compliance.md#saved-inspectors) | new |
| GET | `/api/v1/stores/{storeId}/compliance/checklists` | Bearer, store owner | Web | [– → Page&lt;Checklist>](processing/compliance.md) |  |
| GET | `/api/v1/stores/{storeId}/compliance/score` | Bearer, store owner | Web | [– → Score](processing/compliance.md) |  |
| POST | `/api/v1/stores/{storeId}/compliance/report-jobs` | Bearer, store owner | Web | [{from,to} → ReportJob (202)](processing/analytics.md#queued-report-generation-us28-us30) | new (Block 3, US30) |
| POST | `/api/v1/stores/{storeId}/compliance/reports/generate` | Bearer, store owner | Web | [{from,to} → OhsReport](processing/compliance.md) |  |
| GET | `/api/v1/stores/{storeId}/compliance/reports` | Bearer, store owner | Web | [– → Page&lt;OhsReport>](processing/compliance.md) |  |
| GET | `/api/v1/stores/{storeId}/compliance/reports/{reportId}/download` | Bearer, store owner | Web | [– → PDF](processing/compliance.md) |  |
| POST | `/api/v1/stores/{storeId}/compliance/signature` | Bearer, store owner | Web | [Signature → SignatureMeta](processing/compliance.md) |  |
| GET | `/api/v1/stores/{storeId}/compliance/signature` | Bearer, store owner | Web | [– → SignatureMeta](processing/compliance.md) |  |
| GET | `/api/v1/stores/{storeId}/compliance/signature/image` | Bearer, store owner | Web | [– → PNG](processing/compliance.md) |  |

## Not in the OpenAPI list

| Route | Auth | Client |
|---|---|---|
| WebSocket/SSE `/hubs/alerts` (+ `/negotiate`) | Bearer, manager or worker. Managers `JoinStore` owned stores; workers are joined to their own store on connect | Web, Mobile |
| `GET /health` | Anonymous | Ops |
| `GET /openapi/v1.json`, `GET /scalar/v1` | Anonymous | Developers |
| `POST /api/v1/authentication/{sign-in,sign-up,refresh,refresh-claims,forgot-password,reset-password}` | as `/api/v1/auth/*` | legacy alias, do not use |
