# Role access matrix

Real roles: `Manager`, `Worker`, `Admin`, `SuperAdmin` (shown as ADMIN). **`OWNER` and `TECHNICIAN` do not exist**: the owner is the manager who created the store, and technicians have no access. DEVICE is a machine credential, not a role.

## UI capabilities

| Capability | Manager (Web) | Admin (back office) | Worker (Mobile) | Technician | Device |
|---|---|---|---|---|---|
| Sign in | email + password | email + password (seeded) | DNI + PIN | none | device key |
| Stores, areas, equipment | create, read, rename, delete | own only | ❌ | ❌ | ❌ |
| Thresholds, layout, protocols, devices | ✅ | own only | ❌ | ❌ | reads thresholds |
| See active alerts | ✅ real-time | own only | ✅ own store, real-time + poll | ❌ | ❌ |
| List areas and equipment | ✅ | own only | ✅ own store, read-only | ❌ | ❌ |
| Acknowledge | ✅ | own only | ✅ own store (`/workers/me/alerts/{alertId}/acknowledge`) | ❌ | ❌ |
| Assign, resolve | ✅ | own only | ❌ | ❌ | ❌ |
| Report an anomaly | ✅ | own only | ✅ | ❌ | ❌ |
| Shift handover | ✅ | own only | ✅ | ❌ | ❌ |
| Equipment risk, area safety status, shutdown protocol (read), incident guide, touch pause | ✅ | own only | ✅ own store, read-only except the pause (`/workers/me/*`) | ❌ | ❌ |
| Edit shutdown protocols | ✅ | own only | ❌ | ❌ | ❌ |
| Workers, shifts, technicians, certificates | ✅ | own only | ❌ | ❌ (record only) | ❌ |
| Analytics, compliance, audit log | ✅ | own only | ❌ | ❌ | ❌ |
| Subscription and Stripe | ✅ | ⚠️ | ❌ | ❌ | ❌ |
| List users and demo leads | ❌ | ✅ | ❌ | ❌ | ❌ |
| Send telemetry | ❌ | ❌ | ❌ | ❌ | ✅ |
| SignalR (`/hubs/alerts`) | ✅ owned stores (`JoinStore`) | own stores | ✅ own store only (joined on connect) | ❌ | ❌ |

No endpoint creates an Admin account.

## Endpoint matrix

² An admin passes authentication but store routes still require ownership (404 otherwise); subscription routes also need an eligible profile. ³ Read any user; password change is own account only.
Anonymous routes accept any caller; with `X-Internal-Key` or `Stripe-Signature` routes, no user role grants access.

### IAM

| Endpoint | MANAGER | ADMIN | WORKER | DEVICE | No credential |
|---|---|---|---|---|---|
| `POST /api/v1/auth/sign-up` | ✅ | ✅ | ✅ | ✅ | ✅ |
| `POST /api/v1/auth/sign-in` | ✅ | ✅ | ✅ | ✅ | ✅ |
| `POST /api/v1/auth/refresh` | ✅ | ✅ | ✅ | ✅ | ✅ |
| `POST /api/v1/auth/refresh-claims` | ✅ | ✅ | ❌ | ❌ | ❌ |
| `POST /api/v1/auth/forgot-password` | ✅ | ✅ | ✅ | ✅ | ✅ |
| `POST /api/v1/auth/reset-password` | ✅ | ✅ | ✅ | ✅ | ✅ |
| `POST /api/v1/auth/worker/sign-in` | ✅ | ✅ | ✅ | ✅ | ✅ |
| `GET /api/v1/auth/workers/invite/{inviteCode}` | ✅ | ✅ | ✅ | ✅ | ✅ |
| `POST /api/v1/auth/workers/join` | ✅ | ✅ | ✅ | ✅ | ✅ |
| `GET /api/v1/stores/{storeId}/worker-invite` | ✅ own store | ⚠️² | ❌ | ❌ | ❌ |
| `POST /api/v1/stores/{storeId}/worker-invite/rotate` | ✅ own store | ⚠️² | ❌ | ❌ | ❌ |
| `POST /api/v1/auth/logout` | ✅ | ✅ | ✅ | ❌ | ✅ with `refreshToken` |
| `GET /api/v1/users/{id}` | ✅ own | ✅³ | ❌ | ❌ | ❌ |
| `GET /api/v1/users` | ❌ | ✅ | ❌ | ❌ | ❌ |
| `PUT /api/v1/users/{id}/password` | ✅ own | ✅ own | ❌ | ❌ | ❌ |
| `GET /api/v1/workers/me` | ❌ | ❌ | ✅ | ❌ | ❌ |
| `POST /api/v1/stores/{storeId}/workers` | ✅ own store | ⚠️² | ❌ | ❌ | ❌ |
| `GET /api/v1/stores/{storeId}/workers` | ✅ own store | ⚠️² | ❌ | ❌ | ❌ |
| `PUT /api/v1/stores/{storeId}/workers/{workerId}/pin` | ✅ own store | ⚠️² | ❌ | ❌ | ❌ |
| `POST /api/v1/stores/{storeId}/workers/{workerId}/deactivation` | ✅ own store | ⚠️² | ❌ | ❌ | ❌ |
| `POST /api/v1/stores/{storeId}/workers/{workerId}/activation` | ✅ own store | ⚠️² | ❌ | ❌ | ❌ |
| `PATCH /api/v1/stores/{storeId}/workers/{workerId}` | ✅ own store | ⚠️² | ❌ | ❌ | ❌ |
| `DELETE /api/v1/stores/{storeId}/workers/{workerId}` | ✅ own store | ⚠️² | ❌ | ❌ | ❌ |
| `GET /api/v1/stores/{storeId}/audit-logs` | ✅ own store | ⚠️² | ❌ | ❌ | ❌ |

### Profiles

| Endpoint | MANAGER | ADMIN | WORKER | DEVICE | No credential |
|---|---|---|---|---|---|
| `GET /api/v1/profiles/me` | ✅ | ✅ | ❌ | ❌ | ❌ |
| `GET /api/v1/profiles/me/status` | ✅ | ✅ | ❌ | ❌ | ❌ |
| `POST /api/v1/profiles/me/complete` | ✅ | ✅ | ❌ | ❌ | ❌ |
| `PATCH /api/v1/profiles/me/personal-data` | ✅ | ✅ | ❌ | ❌ | ❌ |
| `POST /api/v1/profiles/me/picture` | ✅ | ✅ | ❌ | ❌ | ❌ |
| `POST /api/v1/profiles/me/photo/upload-url` | ✅ | ✅ | ❌ | ❌ | ❌ |
| `PUT /api/v1/profiles/me/photo` | ✅ | ✅ | ❌ | ❌ | ❌ |
| `DELETE /api/v1/profiles/me/photo` | ✅ | ✅ | ❌ | ❌ | ❌ |
| `POST /api/v1/profiles/me/deactivate` | ✅ | ✅ | ❌ | ❌ | ❌ |
| `POST /api/v1/profiles/me/reactivate` | ✅ | ✅ | ❌ | ❌ | ❌ |
| `GET /api/v1/profiles/me/notification-channels` | ✅ | ✅ | ❌ | ❌ | ❌ |
| `PUT /api/v1/profiles/me/notification-channels` | ✅ | ✅ | ❌ | ❌ | ❌ |

### Subscriptions

| Endpoint | MANAGER | ADMIN | WORKER | DEVICE | No credential |
|---|---|---|---|---|---|
| `GET /api/v1/subscriptions/plans` | ✅ | ✅ | ✅ | ✅ | ✅ |
| `GET /api/v1/subscriptions/me` | ✅ | ⚠️² | ❌ | ❌ | ❌ |
| `GET /api/v1/subscriptions/me/payment-history` | ✅ | ⚠️² | ❌ | ❌ | ❌ |
| `GET /api/v1/subscriptions/me/status-alert` | ✅ | ⚠️² | ❌ | ❌ | ❌ |
| `POST /api/v1/subscriptions/checkout` | ✅ | ⚠️² | ❌ | ❌ | ❌ |
| `POST /api/v1/subscriptions/me/portal` | ✅ | ⚠️² | ❌ | ❌ | ❌ |
| `POST /api/v1/subscriptions/me/cancel` | ✅ | ⚠️² | ❌ | ❌ | ❌ |
| `POST /api/v1/contact-requests` | ✅ | ✅ | ✅ | ✅ | ✅ |
| `GET /api/v1/contact-requests/{requestId}` | ✅ | ✅ | ✅ | ✅ | ✅ |
| `GET /api/v1/contact-requests` | ❌ | ✅ | ❌ | ❌ | ❌ |
| `POST /api/v1/webhooks/stripe` (Stripe only) | ❌ | ❌ | ❌ | ❌ | ❌ |

### Store management

| Endpoint | MANAGER | ADMIN | WORKER | DEVICE | No credential |
|---|---|---|---|---|---|
| `POST /api/v1/stores` | ✅ | ✅ | ❌ | ❌ | ❌ |
| `GET /api/v1/stores` | ✅ | ✅ | ❌ | ❌ | ❌ |
| `GET /api/v1/stores/{storeId}` | ✅ own store | ⚠️² | ❌ | ❌ | ❌ |
| `PATCH /api/v1/stores/{storeId}` | ✅ own store | ⚠️² | ❌ | ❌ | ❌ |
| `DELETE /api/v1/stores/{storeId}` | ✅ own store | ⚠️² | ❌ | ❌ | ❌ |
| `POST /api/v1/stores/{storeId}/areas` | ✅ own store | ⚠️² | ❌ | ❌ | ❌ |
| `GET /api/v1/stores/{storeId}/areas` | ✅ own store | ⚠️² | ❌ | ❌ | ❌ |
| `GET /api/v1/stores/{storeId}/areas/{areaId}` | ✅ own store | ⚠️² | ❌ | ❌ | ❌ |
| `PATCH /api/v1/stores/{storeId}/areas/{areaId}` | ✅ own store | ⚠️² | ❌ | ❌ | ❌ |
| `DELETE /api/v1/stores/{storeId}/areas/{areaId}` | ✅ own store | ⚠️² | ❌ | ❌ | ❌ |
| `POST /api/v1/stores/{storeId}/devices` | ✅ own store | ⚠️² | ❌ | ❌ | ❌ |
| `GET /api/v1/stores/{storeId}/devices` | ✅ own store | ⚠️² | ❌ | ❌ | ❌ |
| `GET /api/v1/stores/{storeId}/devices/{deviceId}` | ✅ own store | ⚠️² | ❌ | ❌ | ❌ |
| `POST /api/v1/stores/{storeId}/devices/{deviceId}/key-rotation` | ✅ own store | ⚠️² | ❌ | ❌ | ❌ |
| `POST /api/v1/stores/{storeId}/devices/{deviceId}/decommission` | ✅ own store | ⚠️² | ❌ | ❌ | ❌ |
| `POST /api/v1/stores/{storeId}/areas/{areaId}/equipment/{equipmentId}/device-binding` | ✅ own store | ⚠️² | ❌ | ❌ | ❌ |
| `GET /api/v1/stores/{storeId}/areas/{areaId}/equipment/{equipmentId}/device-binding` | ✅ own store | ⚠️² | ❌ | ❌ | ❌ |
| `DELETE /api/v1/stores/{storeId}/areas/{areaId}/equipment/{equipmentId}/device-binding` | ✅ own store | ⚠️² | ❌ | ❌ | ❌ |
| `POST /api/v1/stores/{storeId}/shifts/assignments` | ✅ own store | ⚠️² | ❌ | ❌ | ❌ |
| `GET /api/v1/stores/{storeId}/shifts/assignments` | ✅ own store | ⚠️² | ❌ | ❌ | ❌ |
| `DELETE /api/v1/stores/{storeId}/shifts/assignments/{shiftId}` | ✅ own store | ⚠️² | ❌ | ❌ | ❌ |
| `GET /api/v1/stores/{storeId}/shifts/on-duty` | ✅ own store | ⚠️² | ❌ | ❌ | ❌ |
| `POST /api/v1/stores/{storeId}/shifts/handover` | ✅ own store | ⚠️² | ❌ | ❌ | ❌ |
| `GET /api/v1/stores/{storeId}/shifts/handover` | ✅ own store | ⚠️² | ❌ | ❌ | ❌ |
| `POST /api/v1/workers/me/shift-handovers` | ❌ | ❌ | ✅ | ❌ | ❌ |
| `GET /api/v1/workers/me/shift-handovers` | ❌ | ❌ | ✅ own store | ❌ | ❌ |
| `POST /api/v1/stores/{storeId}/panel/pause` | ✅ own store | ⚠️² | ❌ | ❌ | ❌ |
| `GET /api/v1/stores/{storeId}/panel/pause` | ✅ own store | ⚠️² | ❌ | ❌ | ❌ |
| `DELETE /api/v1/stores/{storeId}/panel/pause` | ✅ own store | ⚠️² | ❌ | ❌ | ❌ |
| `GET /api/v1/stores/{storeId}/safety-guides/electrical-incident` | ✅ own store | ⚠️² | ❌ | ❌ | ❌ |
| `GET /api/v1/notification-channels` | ✅ | ✅ | ❌ | ❌ | ❌ |
| `GET /api/v1/stores/{storeId}/notification-preferences` | ✅ own store | ⚠️² | ❌ | ❌ | ❌ |
| `PUT /api/v1/stores/{storeId}/notification-preferences` | ✅ own store | ⚠️² | ❌ | ❌ | ❌ |
| `POST /api/v1/stores/{storeId}/notification-routes/test` | ✅ own store | ⚠️² | ❌ | ❌ | ❌ |

### Assets

| Endpoint | MANAGER | ADMIN | WORKER | DEVICE | No credential |
|---|---|---|---|---|---|
| `POST /api/v1/stores/{storeId}/areas/{areaId}/equipment` | ✅ own store | ⚠️² | ❌ | ❌ | ❌ |
| `GET /api/v1/stores/{storeId}/areas/{areaId}/equipment` | ✅ own store | ⚠️² | ❌ | ❌ | ❌ |
| `GET /api/v1/stores/{storeId}/areas/{areaId}/equipment/{equipmentId}` | ✅ own store | ⚠️² | ❌ | ❌ | ❌ |
| `PATCH /api/v1/stores/{storeId}/areas/{areaId}/equipment/{equipmentId}` | ✅ own store | ⚠️² | ❌ | ❌ | ❌ |
| `DELETE /api/v1/stores/{storeId}/areas/{areaId}/equipment/{equipmentId}` | ✅ own store | ⚠️² | ❌ | ❌ | ❌ |
| `GET /api/v1/stores/{storeId}/areas/{areaId}/equipment/{equipmentId}/thresholds` | ✅ own store | ⚠️² | ❌ | ❌ | ❌ |
| `PUT /api/v1/stores/{storeId}/areas/{areaId}/equipment/{equipmentId}/thresholds` | ✅ own store | ⚠️² | ❌ | ❌ | ❌ |
| `GET /api/v1/stores/{storeId}/layout` | ✅ own store | ⚠️² | ❌ | ❌ | ❌ |
| `PUT /api/v1/stores/{storeId}/layout` | ✅ own store | ⚠️² | ❌ | ❌ | ❌ |
| `GET /api/v1/stores/{storeId}/areas/{areaId}/equipment/{equipmentId}/safety-status` | ✅ own store | ⚠️² | ❌ | ❌ | ❌ |
| `GET /api/v1/stores/{storeId}/areas/{areaId}/equipment/{equipmentId}/shutdown-protocol` | ✅ own store | ⚠️² | ❌ | ❌ | ❌ |
| `PUT /api/v1/stores/{storeId}/areas/{areaId}/equipment/{equipmentId}/shutdown-protocol` | ✅ own store | ⚠️² | ❌ | ❌ | ❌ |

### Monitoring: telemetry and live views

| Endpoint | MANAGER | ADMIN | WORKER | DEVICE | No credential |
|---|---|---|---|---|---|
| `POST /api/v1/devices/me/heartbeat` | ❌ | ❌ | ❌ | ✅ | ❌ |
| `GET /api/v1/devices/me/thresholds` | ❌ | ❌ | ❌ | ✅ | ❌ |
| `POST /api/v1/devices/me/readings` | ❌ | ❌ | ❌ | ✅ | ❌ |
| `POST /api/v1/devices/me/readings/batch` | ❌ | ❌ | ❌ | ✅ | ❌ |
| `GET /api/v1/stores/{storeId}/areas/{areaId}/equipment/{equipmentId}/telemetry` | ✅ own store | ⚠️² | ❌ | ❌ | ❌ |
| `GET /api/v1/stores/{storeId}/areas/{areaId}/equipment/{equipmentId}/measurements` | ✅ own store | ⚠️² | ❌ | ❌ | ❌ |
| `GET /api/v1/stores/{storeId}/areas/{areaId}/equipment/{equipmentId}/risk-level` | ✅ own store | ⚠️² | ❌ | ❌ | ❌ |
| `GET /api/v1/stores/{storeId}/grid-status` | ✅ own store | ⚠️² | ❌ | ❌ | ❌ |
| `GET /api/v1/stores/{storeId}/sensors/connectivity` | ✅ own store | ⚠️² | ❌ | ❌ | ❌ |
| `GET /api/v1/stores/{storeId}/dashboard-summary` | ✅ own store | ⚠️² | ❌ | ❌ | ❌ |

### Monitoring: alerts

| Endpoint | MANAGER | ADMIN | WORKER | DEVICE | No credential |
|---|---|---|---|---|---|
| `GET /api/v1/stores/{storeId}/alerts` | ✅ own store | ⚠️² | ❌ | ❌ | ❌ |
| `GET /api/v1/stores/{storeId}/alerts/active` | ✅ own store | ⚠️² | ❌ | ❌ | ❌ |
| `GET /api/v1/stores/{storeId}/alerts/changes` | ✅ own store | ⚠️² | ❌ | ❌ | ❌ |
| `PUT /api/v1/stores/{storeId}/alerts/{alertId}/on-duty-worker` | ✅ own store | ⚠️² | ❌ | ❌ | ❌ |
| `GET /api/v1/stores/{storeId}/alerts/{alertId}/deliveries` | ✅ own store | ⚠️² | ❌ | ❌ | ❌ |
| `GET /api/v1/stores/{storeId}/areas/{areaId}/equipment/{equipmentId}/alerts` | ✅ own store | ⚠️² | ❌ | ❌ | ❌ |
| `GET /api/v1/stores/{storeId}/areas/{areaId}/equipment/{equipmentId}/alerts/{alertId}` | ✅ own store | ⚠️² | ❌ | ❌ | ❌ |
| `POST /api/v1/stores/{storeId}/areas/{areaId}/equipment/{equipmentId}/alerts/{alertId}/acknowledgement` | ✅ own store | ⚠️² | ❌ | ❌ | ❌ |
| `POST /api/v1/alerts/{alertId}/assign` | ✅ own store | ⚠️² | ❌ | ❌ | ❌ |
| `POST /api/v1/alerts/{alertId}/resolve` | ✅ own store | ⚠️² | ❌ | ❌ | ❌ |
| `POST /api/v1/stores/{storeId}/areas/{areaId}/equipment/{equipmentId}/anomalies` | ✅ own store | ⚠️² | ❌ | ❌ | ❌ |
| `GET /api/v1/workers/me/alerts` | ❌ | ❌ | ✅ own store | ❌ | ❌ |
| `GET /api/v1/workers/me/alerts/active` | ❌ | ❌ | ✅ | ❌ | ❌ |
| `GET /api/v1/workers/me/areas` | ❌ | ❌ | ✅ own store | ❌ | ❌ |
| `GET /api/v1/workers/me/equipment` | ❌ | ❌ | ✅ own store | ❌ | ❌ |
| `POST /api/v1/workers/me/anomaly-reports` | ❌ | ❌ | ✅ | ❌ | ❌ |
| `POST /api/v1/workers/me/anomaly-reports/{reportId}/photos/upload-url` | ❌ | ❌ | ✅ (author only) | ❌ | ❌ |
| `POST /api/v1/workers/me/anomaly-reports/{reportId}/photos` | ❌ | ❌ | ✅ (author only) | ❌ | ❌ |
| `POST /api/v1/workers/me/alerts/{alertId}/acknowledge` | ❌ | ❌ | ✅ own store (404 otherwise) | ❌ | ❌ |
| `POST /api/v1/workers/me/alerts/{alertId}/archive` | ❌ | ❌ | ✅ own store (404 otherwise) | ❌ | ❌ |
| `DELETE /api/v1/workers/me/alerts/{alertId}/archive` | ❌ | ❌ | ✅ own store (404 otherwise) | ❌ | ❌ |
| `GET /api/v1/workers/me/equipment/{equipmentId}/risk-level` | ❌ | ❌ | ✅ own store (404 otherwise) | ❌ | ❌ |
| `GET /api/v1/workers/me/areas/{areaId}/safety-status` | ❌ | ❌ | ✅ own store (404 otherwise) | ❌ | ❌ |
| `GET /api/v1/workers/me/areas/{areaId}/environment` | ❌ | ❌ | ✅ own store (404 otherwise) | ❌ | ❌ |
| `GET /api/v1/workers/me/equipment/{equipmentId}/shutdown-protocol` | ❌ | ❌ | ✅ own store (404 otherwise) | ❌ | ❌ |
| `GET /api/v1/workers/me/safety-guides/electrical-incident` | ❌ | ❌ | ✅ own store | ❌ | ❌ |
| `POST/GET/DELETE /api/v1/workers/me/panel-pause` | ❌ | ❌ | ✅ own store | ❌ | ❌ |
| `POST /api/v1/alerts/dispatch` (X-Internal-Key only) | ❌ | ❌ | ❌ | ❌ | ❌ |
| SignalR `/hubs/alerts` (+ `/negotiate`) | ✅ `JoinStore` owned stores | ⚠️² | ✅ own store, joined on connect | ❌ | ❌ |

### Planning

| Endpoint | MANAGER | ADMIN | WORKER | DEVICE | No credential |
|---|---|---|---|---|---|
| `POST /api/v1/stores/{storeId}/technicians` | ✅ own store | ⚠️² | ❌ | ❌ | ❌ |
| `GET /api/v1/stores/{storeId}/technicians` | ✅ own store | ⚠️² | ❌ | ❌ | ❌ |
| `PUT /api/v1/stores/{storeId}/technicians/{technicianId}` | ✅ own store | ⚠️² | ❌ | ❌ | ❌ |
| `PUT /api/v1/stores/{storeId}/technicians/{technicianId}/availability` | ✅ own store | ⚠️² | ❌ | ❌ | ❌ |
| `DELETE /api/v1/stores/{storeId}/technicians/{technicianId}` | ✅ own store | ⚠️² | ❌ | ❌ | ❌ |
| `POST /api/v1/stores/{storeId}/equipment/{equipmentId}/certificates` (JSON or multipart) | ✅ own store | ⚠️² | ❌ | ❌ | ❌ |
| `GET /api/v1/stores/{storeId}/equipment/{equipmentId}/certificates` | ✅ own store | ⚠️² | ❌ | ❌ | ❌ |
| `GET /api/v1/stores/{storeId}/compliance/expirations` | ✅ own store | ⚠️² | ❌ | ❌ | ❌ |
| `GET /api/v1/stores/{storeId}/maintenance/predictions` | ✅ own store | ⚠️² | ❌ | ❌ | ❌ |
| `GET /api/v1/stores/{storeId}/analytics/opening-hours` | ✅ own store | ⚠️² | ❌ | ❌ | ❌ |
| `PUT /api/v1/stores/{storeId}/analytics/opening-hours` | ✅ own store | ⚠️² | ❌ | ❌ | ❌ |
| `PUT /api/v1/stores/{storeId}/analytics/budget` | ✅ own store | ⚠️² | ❌ | ❌ | ❌ |
| `GET /api/v1/stores/{storeId}/analytics/budget-status` | ✅ own store | ⚠️² | ❌ | ❌ | ❌ |
| `GET /api/v1/stores/{storeId}/analytics/off-hours-consumption` | ✅ own store | ⚠️² | ❌ | ❌ | ❌ |

### Processing: analytics

| Endpoint | MANAGER | ADMIN | WORKER | DEVICE | No credential |
|---|---|---|---|---|---|
| `GET /api/v1/stores/{storeId}/analytics/consumption` | ✅ own store | ⚠️² | ❌ | ❌ | ❌ |
| `GET /api/v1/stores/{storeId}/analytics/consumption/report` | ✅ own store | ⚠️² | ❌ | ❌ | ❌ |
| `GET /api/v1/stores/{storeId}/areas/{areaId}/equipment/{equipmentId}/consumption` | ✅ own store | ⚠️² | ❌ | ❌ | ❌ |
| `GET /api/v1/stores/{storeId}/analytics/cost-projection` | ✅ own store | ⚠️² | ❌ | ❌ | ❌ |
| `GET /api/v1/stores/{storeId}/analytics/comparison` | ✅ own store | ⚠️² | ❌ | ❌ | ❌ |
| `POST /api/v1/stores/{storeId}/analytics/reports` | ✅ own store | ⚠️² | ❌ | ❌ | ❌ |
| `GET /api/v1/stores/{storeId}/analytics/reports/{reportId}/download` | ✅ own store | ⚠️² | ❌ | ❌ | ❌ |
| `POST /api/v1/stores/{storeId}/analytics/report-jobs` | ✅ own store | ⚠️² | ❌ | ❌ | ❌ |
| `POST /api/v1/stores/{storeId}/compliance/report-jobs` | ✅ own store | ⚠️² | ❌ | ❌ | ❌ |
| `GET /api/v1/stores/{storeId}/report-jobs`, `GET …/report-jobs/{jobId}` | ✅ own store | ⚠️² | ❌ | ❌ | ❌ |

### Processing: compliance

| Endpoint | MANAGER | ADMIN | WORKER | DEVICE | No credential |
|---|---|---|---|---|---|
| `GET /api/v1/stores/{storeId}/compliance/checklists/template` | ✅ | ✅ | ❌ | ❌ | ❌ |
| `POST /api/v1/stores/{storeId}/compliance/checklists` | ✅ own store | ⚠️² | ❌ | ❌ | ❌ |
| `GET /api/v1/stores/{storeId}/compliance/checklists` | ✅ own store | ⚠️² | ❌ | ❌ | ❌ |
| `GET /api/v1/stores/{storeId}/compliance/score` | ✅ own store | ⚠️² | ❌ | ❌ | ❌ |
| `POST /api/v1/stores/{storeId}/compliance/reports/generate` | ✅ own store | ⚠️² | ❌ | ❌ | ❌ |
| `GET /api/v1/stores/{storeId}/compliance/reports` | ✅ own store | ⚠️² | ❌ | ❌ | ❌ |
| `GET /api/v1/stores/{storeId}/compliance/reports/{reportId}/download` | ✅ own store | ⚠️² | ❌ | ❌ | ❌ |
| `GET /api/v1/stores/{storeId}/compliance/inspectors` | ✅ own store | ⚠️² | ❌ | ❌ | ❌ |
| `POST /api/v1/stores/{storeId}/compliance/inspectors` | ✅ own store | ⚠️² | ❌ | ❌ | ❌ |
| `PUT /api/v1/stores/{storeId}/compliance/inspectors/{inspectorId}` | ✅ own store | ⚠️² | ❌ | ❌ | ❌ |
| `DELETE /api/v1/stores/{storeId}/compliance/inspectors/{inspectorId}` | ✅ own store | ⚠️² | ❌ | ❌ | ❌ |
| `POST /api/v1/stores/{storeId}/compliance/signature` | ✅ own store | ⚠️² | ❌ | ❌ | ❌ |
| `GET /api/v1/stores/{storeId}/compliance/signature` | ✅ own store | ⚠️² | ❌ | ❌ | ❌ |
| `GET /api/v1/stores/{storeId}/compliance/signature/image` | ✅ own store | ⚠️² | ❌ | ❌ | ❌ |
