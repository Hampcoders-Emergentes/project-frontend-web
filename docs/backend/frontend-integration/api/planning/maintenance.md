# Planning: technicians, certificates, predictions, energy planning

Client: **Web** (Bearer + store ownership).

> **What does not exist:** work orders, maintenance schedules or calendars, technician login or app, technician-side status
> updates, and maintenance execution checklists. "Dispatch" is [alert assignment](../monitoring/alerts.md#post-apiv1alertsalertidassign)
> plus an n8n webhook. The weekly checklist in [compliance](../processing/compliance.md) is a **manager's** inspection.

## Technician directory

Contact records only. `Technician`:
`{ id, storeId, fullName, specialty, phone, email, company, certificationNumber, certificationExpiresOn, isCertified, isAvailable, updatedAtUtc }`

| Field | Rule |
|---|---|
| `fullName` | required, 2–120 |
| `specialty` | required: `ELECTRICAL`, `REFRIGERATION`, `HVAC`, `KITCHEN_EQUIPMENT`, `GENERAL` |
| `phone` | 6–30 (**phone or email required**) |
| `email` | 5–160, contains `@`, no spaces |
| `company` | ≤ 120 |
| `certificationNumber` | ≤ 60 |
| `certificationExpiresOn` | `yyyy-MM-dd` |
| `isAvailable` | default `true` |

At most 200 per store. There is no delete endpoint.

### `POST /api/v1/stores/{storeId}/technicians`
`201`

```json
{
  "id": "tech-9edf26283b474dd2b000cb8c347484de",
  "storeId": "store-ec1e31c3e4704ba6bee65434936a4236",
  "fullName": "Carlos Ramos",
  "specialty": "ELECTRICAL",
  "phone": "+51911222333",
  "email": "carlos@example.com",
  "company": "ElectroFix",
  "certificationNumber": "CIP-123",
  "certificationExpiresOn": "2027-12-31",
  "isCertified": true,
  "isAvailable": true,
  "updatedAtUtc": "2026-11-27T20:54:30.7142032Z"
}
```

```json
{
  "type": "https://tools.ietf.org/html/rfc9110#section-15.5.1",
  "title": "Bad Request",
  "status": 400,
  "detail": "specialty must be one of ELECTRICAL, REFRIGERATION, HVAC, KITCHEN_EQUIPMENT, GENERAL.",
  "instance": "/api/v1/stores/store-ec1e31c3e4704ba6bee65434936a4236/technicians",
  "errorCode": "VALIDATION_FAILED",
  "traceId": "00-c14845b7d187cd3f0f1db2e468b2a010-fe4421f15ad01c8c-02"
}
```

### `GET /api/v1/stores/{storeId}/technicians`
Query `specialty`, `available`. `200`: a **plain array**.

### `PUT /api/v1/stores/{storeId}/technicians/{technicianId}`
Full replacement, same body as POST. `200`; `404`.

### `PUT /api/v1/stores/{storeId}/technicians/{technicianId}/availability`
`{ "isAvailable": boolean }`. Always send it: an omitted value binds as `false`. `200`; `404`.

### `DELETE /api/v1/stores/{storeId}/technicians/{technicianId}`
`204`. Refused with `409 TECHNICIAN_ASSIGNED` while the technician is assigned to an unresolved alert (reassign or resolve it first).
Alerts and certificates keep the technician's name as recorded. `404`.

## Maintenance certificates (US32, US34)

These routes have **no `areaId`**.

### `POST /api/v1/stores/{storeId}/equipment/{equipmentId}/certificates`
Supports `Idempotency-Key`.

| Field | Rule |
|---|---|
| `technicianName` | required, ≤ 120 (free text, not linked to the directory) |
| `certificationNumber` | required, ≤ 60; letters, digits, space, `- / . _`; unique per equipment |
| `workDescription` | ≤ 1000 |
| `issuedAt` | ISO with offset; not more than 1 day in the future |
| `expiresAt` | after `issuedAt`, within 10 years |
| `documentFileUrl` | optional absolute **https** URL ≤ 500. To upload the file itself, use the multipart variant below |

```json
{
  "technicianName": "Carlos Ramos",
  "certificationNumber": "CERT-2026-001",
  "workDescription": "Cambio de cable",
  "issuedAt": "2026-11-26T20:54:31.252907+00:00",
  "expiresAt": "2026-12-17T20:54:31.252907+00:00",
  "documentFileUrl": "https://example.com/cert.pdf"
}
```

`201`

```json
{
  "id": "cert-d51ddc36167f424a9eb09e323a7dbc01",
  "storeId": "store-ec1e31c3e4704ba6bee65434936a4236",
  "equipmentId": "equipment-69f2ebdc433c4232bf5cca870f99514a",
  "equipmentName": "Freidora 1",
  "areaName": "Cocina caliente",
  "technicianName": "Carlos Ramos",
  "certificationNumber": "CERT-2026-001",
  "workDescription": "Cambio de cable",
  "issuedAtUtc": "2026-11-26T20:54:31.252907Z",
  "expiresAtUtc": "2026-12-17T20:54:31.252907Z",
  "documentFileUrl": "https://example.com/cert.pdf",
  "urgency": "EXPIRES_WITHIN_30_DAYS",
  "daysUntilExpiry": 19,
  "registeredAtUtc": "2026-11-27T20:54:31.997625Z"
}
```

```json
{
  "type": "https://tools.ietf.org/html/rfc9110#section-15.5.10",
  "title": "Conflict",
  "status": 409,
  "detail": "This certificate number is already registered for the equipment.",
  "instance": "/api/v1/stores/store-ec1e31c3e4704ba6bee65434936a4236/equipment/equipment-69f2ebdc433c4232bf5cca870f99514a/certificates",
  "traceId": "00-9a72ab18836eeef7f0359b1b3e0701c8-9b7dab8e6d23bd72-02",
  "errorCode": "CONFLICT"
}
```

### `POST /api/v1/stores/{storeId}/equipment/{equipmentId}/certificates` (multipart, with file)
Same route with `Content-Type: multipart/form-data`: the certificate and its scanned or digital copy in one request.

| Form field | Rule |
|---|---|
| `technicianName`, `certificationNumber`, `workDescription`, `issuedAt`, `expiresAt` | same rules as the JSON body |
| `file` | required. **PDF, JPEG, PNG or WebP**, at most **10 MB**. Checked by content (file signature), declared MIME type (`application/pdf`, `image/jpeg`, `image/png`, `image/webp`) **and** extension: all three must agree |

The fields are validated (including the duplicate certificate number) **before** the file is stored; the stored file's public https
URL becomes `documentFileUrl`. `201 Certificate` (same shape as below).

| Status | `errorCode` | When |
|---|---|---|
| 400 | `VALIDATION_FAILED`, `errors.file = ["REQUIRED"]` | no file or empty file |
| 400 | `VALIDATION_FAILED`, `errors.file = ["UNSUPPORTED_FORMAT"]` | not PDF/JPEG/PNG/WebP, or content, MIME type and extension disagree |
| 413 | `PAYLOAD_TOO_LARGE`, `errors.file = ["TOO_LARGE"]` | over 10 MB |
| 400 / 404 / 409 | as for JSON | invalid fields / equipment not in the store / duplicate number |

```ts
const form = new FormData();
form.append('technicianName', 'Carlos Ramos');
form.append('certificationNumber', 'CERT-2026-001');
form.append('issuedAt', '2026-11-26T20:54:31+00:00');
form.append('expiresAt', '2027-11-26T20:54:31+00:00');
form.append('file', file); // File from <input type="file" accept="application/pdf,image/jpeg,image/png,image/webp">
http.post<MaintenanceCertificate>(`/api/v1/stores/${storeId}/equipment/${equipmentId}/certificates`, form); // no Content-Type header
```

### `GET /api/v1/stores/{storeId}/equipment/{equipmentId}/certificates`
`page`, `pageSize`. `200 PagedResult<Certificate>`, latest expiry first.

### `GET /api/v1/stores/{storeId}/compliance/expirations`
`withinDays` 1–90 (default 30). `items` holds the latest certificate per equipment that is expired or expiring.

```json
{
  "storeId": "store-ec1e31c3e4704ba6bee65434936a4236",
  "generatedAtUtc": "2026-11-27T20:54:32.0681408Z",
  "withinDays": 30,
  "items": [
    {
      "id": "cert-d51ddc36167f424a9eb09e323a7dbc01",
      "storeId": "store-ec1e31c3e4704ba6bee65434936a4236",
      "equipmentId": "equipment-69f2ebdc433c4232bf5cca870f99514a",
      "equipmentName": "Freidora 1",
      "areaName": "Cocina caliente",
      "technicianName": "Carlos Ramos",
      "certificationNumber": "CERT-2026-001",
      "workDescription": "Cambio de cable",
      "issuedAtUtc": "2026-11-26T20:54:31.252907Z",
      "expiresAtUtc": "2026-12-17T20:54:31.252907Z",
      "documentFileUrl": "https://example.com/cert.pdf",
      "urgency": "EXPIRES_WITHIN_30_DAYS",
      "daysUntilExpiry": 19,
      "registeredAtUtc": "2026-11-27T20:54:31.997625Z"
    }
  ],
  "equipmentWithoutCertificate": [
    {
      "equipmentId": "equipment-f462251a35b041a892168cd15a217532",
      "name": "Refrigeradora",
      "areaName": "Cocina caliente"
    }
  ]
}
```

## Predictive maintenance (US22)

### `GET /api/v1/stores/{storeId}/maintenance/predictions`
`days` 3–31 (default 14). Rule-based trend analysis, not machine learning. Needs ≥ 30 "running" samples per equipment.

> **An empty `predictions` array with `dataQuality: "INSUFFICIENT_DATA"` means "unknown", never "healthy".**

```json
{
  "storeId": "store-ec1e31c3e4704ba6bee65434936a4236",
  "fromUtc": "2026-11-13T20:54:31.9669543Z",
  "toUtc": "2026-11-27T20:54:31.9669543Z",
  "generatedAtUtc": "2026-11-27T20:54:31.9669543Z",
  "analysedEquipment": 0,
  "insufficientDataEquipmentIds": [
    "equipment-69f2ebdc433c4232bf5cca870f99514a",
    "equipment-f462251a35b041a892168cd15a217532"
  ],
  "predictions": [],
  "dataQuality": "INSUFFICIENT_DATA",
  "sampleCount": 0,
  "minimumSamples": 30,
  "equipmentDataQuality": [
    {
      "equipmentId": "equipment-69f2ebdc433c4232bf5cca870f99514a",
      "equipmentName": "Freidora 1",
      "dataQuality": "INSUFFICIENT_DATA",
      "sampleCount": 6,
      "minimumSamples": 30
    },
    {
      "equipmentId": "equipment-f462251a35b041a892168cd15a217532",
      "equipmentName": "Refrigeradora",
      "dataQuality": "INSUFFICIENT_DATA",
      "sampleCount": 0,
      "minimumSamples": 30
    }
  ]
}
```

Each prediction (from code):
`{ equipmentId, equipmentName, severity: LOW|MEDIUM|HIGH, runningSamples, baselinePowerFactor, recentPowerFactor, powerFactorSlopePerDay, daysToPowerFactorLimit, baselineFluctuationIndex, recentFluctuationIndex, findings: [{code, severity, description, recommendedAction}], recommendedWindow: {startUtc, endUtc, reason}|null, dataQuality, sampleCount, minimumSamples }`.
Finding `code`: `POWER_FACTOR_DEGRADATION`, `CURRENT_FLUCTUATION`, `RECURRENT_OVERLOAD`, `SUPPLY_VOLTAGE_INSTABILITY`.

## Energy planning (US26, US29)

Unknown or foreign store → `404 STORE_NOT_FOUND`.

### `GET /api/v1/stores/{storeId}/analytics/opening-hours`

```json
{
  "storeId": "store-ec1e31c3e4704ba6bee65434936a4236",
  "timeZone": "America/Lima",
  "isConfigured": false,
  "days": []
}
```

### `PUT /api/v1/stores/{storeId}/analytics/opening-hours`
`days` (≤ 7, unique): `dayOfWeek` `MONDAY`…`SUNDAY`, `openTime` and `closeTime` `HH:mm` in store local time.
Close < open means after midnight; equal means 24 h. Unlisted days are closed. Full replacement.

```json
{
  "storeId": "store-ec1e31c3e4704ba6bee65434936a4236",
  "timeZone": "America/Lima",
  "isConfigured": true,
  "days": [
    {
      "dayOfWeek": "MONDAY",
      "openTime": "08:00",
      "closeTime": "23:00"
    }
  ]
}
```

### `PUT /api/v1/stores/{storeId}/analytics/budget`
`year` 2000–2100, `month` 1–12, `targetKWh` 0.001–1e8, `alertThresholdPercentage` 1–100 (default 80). Upsert.
Note the casing: **`targetKWh`**.

```json
{
  "year": 2026,
  "month": 11,
  "targetKWh": 1500
}
```

```json
{
  "storeId": "store-ec1e31c3e4704ba6bee65434936a4236",
  "year": 2026,
  "month": 11,
  "targetKWh": 1500,
  "alertThresholdPercentage": 80,
  "updatedAtUtc": "2026-11-27T20:54:31.9299562Z"
}
```

### `GET /api/v1/stores/{storeId}/analytics/budget-status`
`year`, `month` (default: current local month). `status`: `NO_BUDGET`, `ON_TRACK`, `AT_RISK`, `WARNING`, `EXCEEDED`.

```json
{
  "storeId": "store-ec1e31c3e4704ba6bee65434936a4236",
  "year": 2026,
  "month": 11,
  "timeZone": "America/Lima",
  "status": "ON_TRACK",
  "isWarning": false,
  "targetKWh": 1500,
  "alertThresholdPercentage": 80,
  "consumedKwh": 0.3349,
  "consumedPercentage": 0.02,
  "remainingKwh": 1499.6651,
  "projectedKwh": 0.3768,
  "projectedPercentage": 0.03,
  "monthStartUtc": "2026-11-01T05:00:00Z",
  "monthEndUtc": "2026-12-01T05:00:00Z",
  "generatedAtUtc": "2026-11-27T20:54:31.9491764Z"
}
```

### `GET /api/v1/stores/{storeId}/analytics/off-hours-consumption`
`from`/`to` (default last 7 days, ≤ 31), `standbyThresholdKw` 0–1000 (default **0.1**; the background n8n evaluator uses **0.3**).
`400` until opening hours are configured:

```json
{
  "type": "https://tools.ietf.org/html/rfc9110#section-15.5.1",
  "title": "Bad Request",
  "status": 400,
  "detail": "Opening hours are not configured for this store; set them with PUT analytics/opening-hours first.",
  "instance": "/api/v1/stores/store-ec1e31c3e4704ba6bee65434936a4236/analytics/off-hours-consumption",
  "traceId": "00-a0b8fb8087b4c5a274f14e1f0868018c-ff5669379cd4a985-02",
  "errorCode": "VALIDATION_FAILED"
}
```

```json
{
  "storeId": "store-ec1e31c3e4704ba6bee65434936a4236",
  "fromUtc": "2026-11-20T20:54:31.8765506Z",
  "toUtc": "2026-11-27T20:54:31.8765506Z",
  "timeZone": "America/Lima",
  "currency": "PEN",
  "standbyThresholdKw": 0.1,
  "totalKwh": 0.334898,
  "totalCost": 0.27,
  "equipment": [
    {
      "equipmentId": "equipment-69f2ebdc433c4232bf5cca870f99514a",
      "equipmentName": "Freidora 1",
      "episodes": 1,
      "kwh": 0.334898,
      "cost": 0.27,
      "peakKw": 1.6758
    }
  ],
  "episodes": [
    {
      "equipmentId": "equipment-69f2ebdc433c4232bf5cca870f99514a",
      "equipmentName": "Freidora 1",
      "startUtc": "2026-11-27T20:42:28.771155Z",
      "endUtc": "2026-11-27T20:54:28.209349Z",
      "kwh": 0.334898,
      "cost": 0.27,
      "peakKw": 1.6758,
      "averageKw": 1.6758,
      "sampleCount": 6
    }
  ]
}
```
