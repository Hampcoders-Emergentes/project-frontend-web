# Processing: compliance (checklists, score, OHS dossier, signature)

Client: **Web** (Bearer + store ownership).

### `GET /api/v1/stores/{storeId}/compliance/checklists/template`
The 13 inspection items and the allowed results.

```json
{
  "items": [
    {
      "code": "PANEL_ACCESS_CLEAR",
      "label": "Distribution boards are accessible, closed and free of stored objects."
    },
    {
      "code": "PANEL_LABELS",
      "label": "Every breaker is labelled with the circuit or equipment it feeds."
    },
    {
      "code": "RCD_TEST",
      "label": "Residual current devices (differentials) trip when their test button is pressed."
    }
  ],
  "results": [
    "PASS",
    "FAIL",
    "NOT_APPLICABLE"
  ]
}
```

All codes: `PANEL_ACCESS_CLEAR, PANEL_LABELS, RCD_TEST, NO_EXPOSED_WIRING, CABLES_AWAY_FROM_WATER_HEAT, PLUGS_SOCKETS_OK, NO_DAISY_CHAINS, EQUIPMENT_GROUNDING, PANEL_DRY, EMERGENCY_LIGHTING, EXTINGUISHER_CLASS_C, LOCKOUT_KIT, STAFF_BRIEFED`.

### `POST /api/v1/stores/{storeId}/compliance/checklists`
Supports `Idempotency-Key`. Returns **200** for both create and revise.

| Field | Rule |
|---|---|
| `checklistId` | omit to create; set to revise a draft |
| `inspectorId` | optional, a saved inspector (`inspector-…`, see [Saved inspectors](#saved-inspectors)). `404` when unknown or from another store |
| `inspectorStaffId` | ≤ 60. Alternative to `inspectorId`; must be sent together with `inspectorName` |
| `inspectorName` | ≤ 120. Alternative to `inspectorId`; must be sent together with `inspectorStaffId` |
| `weekOf` | `yyyy-MM-dd` (any day of the week; default today). Applied only on create |
| `items` | required: `{code, result: PASS|FAIL|NOT_APPLICABLE, notes? ≤ 500}`; unique codes |
| `observations` | ≤ 2000 |
| `status` | `DRAFT` (default) or `SUBMITTED` |

**Who inspected.** Send `inspectorId`, **or** `inspectorStaffId` + `inspectorName` (never both: `400`). When none of them is sent, a
new checklist uses the store's **default inspector**, and a draft being revised keeps its current inspector. With no default inspector
the request is a `400`. The checklist always stores a **snapshot** of the code and name (`inspectorStaffId`, `inspectorName` in the
response): editing or deleting a saved inspector never changes past checklists. Sending `inspectorStaffId` + `inspectorName` keeps
working exactly as before.

`SUBMITTED` finalizes the checklist only when **all 13 items** are answered and every `FAIL` has notes. An incomplete submit is
**not rejected**: it is saved as `DRAFT` (still `200`) and the response lists what is missing, so no work is lost.

Every checklist response carries:

| Field | Meaning |
|---|---|
| `missingFields` | unanswered item codes, then `"<CODE>.notes"` for failed items without notes; `[]` once submitted |
| `submissionRequested` | `true` when the request asked for `SUBMITTED` (only on the POST response). With `status: "DRAFT"` it means the submission was incomplete |

```json
{
  "id": "checklist-…",
  "status": "DRAFT",
  "submissionRequested": true,
  "missingFields": ["RCD_TEST", "NO_EXPOSED_WIRING", "…", "PANEL_LABELS.notes"],
  "…": "…"
}
```

To continue, `POST` again with `checklistId` and the full item list (a revision replaces the items). UI: when
`submissionRequested && status == "DRAFT"`, show "Saved as draft: N items missing" and highlight `missingFields`.

```json
{
  "id": "checklist-cffc37aae20e448cb965f60bce60c7f4",
  "storeId": "store-ec1e31c3e4704ba6bee65434936a4236",
  "inspectorStaffId": "M-1",
  "inspectorName": "Ana",
  "weekStartDate": "2026-11-23",
  "week": "2026-W48",
  "status": "SUBMITTED",
  "score": 100,
  "observations": null,
  "items": [
    {
      "code": "PANEL_ACCESS_CLEAR",
      "label": "Distribution boards are accessible, closed and free of stored objects.",
      "result": "PASS",
      "notes": null
    },
    {
      "code": "PANEL_LABELS",
      "label": "Every breaker is labelled with the circuit or equipment it feeds.",
      "result": "PASS",
      "notes": null
    }
  ],
  "createdAtUtc": "2026-11-27T20:54:32.13701Z",
  "updatedAtUtc": "2026-11-27T20:54:32.1664835Z",
  "submittedAtUtc": "2026-11-27T20:54:32.1664835Z",
  "missingFields": [],
  "submissionRequested": true
}
```

```json
{
  "type": "https://tools.ietf.org/html/rfc9110#section-15.5.10",
  "title": "Conflict",
  "status": 409,
  "detail": "The checklist was already submitted and can no longer be changed.",
  "instance": "/api/v1/stores/store-ec1e31c3e4704ba6bee65434936a4236/compliance/checklists",
  "traceId": "00-09c5997095fcc3869ded61fa5321ce72-faa5a2f388ed3300-02",
  "errorCode": "CONFLICT"
}
```

### Saved inspectors

People who perform the weekly inspection, saved once per store so the checklist form can be filled with one choice (or none, through
the default). Client: **Web** (Bearer + store ownership; `404 STORE_NOT_FOUND` for an unknown or foreign store).

`ChecklistInspector`: `{ id, storeId, staffCode, fullName, jobTitle, isDefault, createdAtUtc, updatedAtUtc }`

| Field | Rule |
|---|---|
| `staffCode` | required, ≤ 60. The value the checklist records as `inspectorStaffId` (DNI, employee code…). **Unique per store, case-insensitive** |
| `fullName` | required, 2–120 |
| `jobTitle` | optional, ≤ 120 (`null` when blank) |
| `isDefault` | default `false`. At most one inspector per store is the default: marking one moves the flag away from the previous one. The **first** inspector saved is always the default |

Strict bodies: unknown members are rejected.

#### `GET /api/v1/stores/{storeId}/compliance/inspectors`
`200`: a **plain JSON array** (at most 50, not paginated), default first, then by `fullName`.

```json
[
  {
    "id": "inspector-5b1f0d3c2a8e4f7d9c6b1a2e3f4d5c6b",
    "storeId": "store-ec1e31c3e4704ba6bee65434936a4236",
    "staffCode": "70000001",
    "fullName": "Ana Quispe",
    "jobTitle": "Gerente",
    "isDefault": true,
    "createdAtUtc": "2026-12-03T23:46:25.1Z",
    "updatedAtUtc": "2026-12-03T23:46:25.1Z"
  }
]
```

#### `POST /api/v1/stores/{storeId}/compliance/inspectors`
Body `{ "staffCode", "fullName", "jobTitle"?, "isDefault"? }`. `201 ChecklistInspector` (`Location` header set).

#### `PUT /api/v1/stores/{storeId}/compliance/inspectors/{inspectorId}`
Same body, replaces the data. `200 ChecklistInspector`. `isDefault: true` moves the default flag here; `false` on the current default leaves
the store without default.

#### `DELETE /api/v1/stores/{storeId}/compliance/inspectors/{inspectorId}`
`204`. Past checklists keep their snapshot. If the deleted one was the default, the store has no default until another is marked.

| Status | `errorCode` | When |
|---|---|---|
| 400 | | invalid body (blank or too long field) |
| 404 | `RESOURCE_NOT_FOUND` | unknown `inspectorId` (or from another store) |
| 409 | `INSPECTOR_ALREADY_REGISTERED` | another inspector of the store has the same `staffCode` (ignoring case) |
| 409 | `INSPECTOR_LIMIT_REACHED` | the store already has 50 saved inspectors |

Audit: `INSPECTOR_CREATED`, `INSPECTOR_UPDATED`, `INSPECTOR_DELETED` (category `COMPLIANCE`, target `Inspector`).

### `GET /api/v1/stores/{storeId}/compliance/checklists`
`status`, `fromWeek`, `toWeek`, `page`, `pageSize` (clamped). `PagedResult<WeeklyChecklist>`.

### `GET /api/v1/stores/{storeId}/compliance/score`
0–100. Weights: checklists 40 % (last **4 completed** weeks; the current week does not count), certificates 30 %,
critical alerts resolved in 90 days 30 %. `COMPLIANT` ≥ 80, `AT_RISK` ≥ 60.

**Sensor coverage (US33 scenario 3).** The score is always calculated, and is accompanied by how much of the installation is
actually supervised: `sensorCoveragePercent` = equipment whose sensor reported within its `disconnectionThresholdMin` ÷ all equipment
(0–100, one decimal), `monitoredEquipmentCount`, `totalEquipmentCount`, `unmonitoredEquipment[]` (`reason`: `NO_SENSOR` or `SILENT`)
and `coverageWarning` — a sentence to show when coverage is partial (or no equipment exists), `null` at 100 %.

```json
{
  "storeId": "store-ec1e31c3e4704ba6bee65434936a4236",
  "score": 22.5,
  "grade": "NON_COMPLIANT",
  "components": [
    {
      "name": "WEEKLY_CHECKLISTS",
      "weight": 0.4,
      "score": 0,
      "explanation": "0 of 4 week(s) with a submitted checklist; missing weeks count as 0."
    },
    {
      "name": "MAINTENANCE_CERTIFICATES",
      "weight": 0.3,
      "score": 50,
      "explanation": "1 of 2 equipment with a certificate in force."
    },
    {
      "name": "CRITICAL_ALARMS_RESOLVED",
      "weight": 0.3,
      "score": 25,
      "explanation": "1 of 4 critical alert(s) resolved."
    }
  ],
  "checklistWeeks": [
    {
      "weekStartDate": "2026-10-26",
      "bestSubmittedScore": null
    },
    {
      "weekStartDate": "2026-11-02",
      "bestSubmittedScore": null
    },
    {
      "weekStartDate": "2026-11-09",
      "bestSubmittedScore": null
    },
    {
      "weekStartDate": "2026-11-16",
      "bestSubmittedScore": null
    }
  ],
  "alarmWindowFromUtc": "2026-08-29T20:54:32.2222735Z",
  "evaluatedAtUtc": "2026-11-27T20:54:32.2222735Z",
  "sensorCoveragePercent": 50,
  "monitoredEquipmentCount": 1,
  "totalEquipmentCount": 2,
  "coverageWarning": "Partial monitoring coverage: 1 of 2 equipment report live sensor data (1 without sensor, 0 silent). The score does not reflect the current condition of unmonitored equipment.",
  "unmonitoredEquipment": [
    {
      "equipmentId": "equipment-f462251a35b041a892168cd15a217532",
      "name": "Refrigeradora",
      "areaName": "Cocina",
      "reason": "NO_SENSOR"
    }
  ]
}
```

### `POST /api/v1/stores/{storeId}/compliance/reports/generate`
Body `{}` or `{ "from", "to" }` (≤ **366** days; default last 90). **Send a JSON body.** Synchronous; for the queued variant
(US30) use `POST …/compliance/report-jobs`, see [analytics.md](analytics.md#queued-report-generation-us28-us30).

`201`

```json
{
  "reportId": "ohsreport-c57f5d9236b749f0b373b5ae059df4c2",
  "storeId": "store-ec1e31c3e4704ba6bee65434936a4236",
  "fileName": "ohs-dossier-store-ec1e31c3e4704ba6bee65434936a4236-202611272054.pdf",
  "contentType": "application/pdf",
  "sizeBytes": 4346,
  "fromUtc": "2026-08-29T20:54:32.3758715Z",
  "toUtc": "2026-11-27T20:54:32.3758715Z",
  "generatedAtUtc": "2026-11-27T20:54:32.3813666Z",
  "complianceScore": 22.5,
  "isSigned": true,
  "downloadUrl": "/api/v1/stores/store-ec1e31c3e4704ba6bee65434936a4236/compliance/reports/ohsreport-c57f5d9236b749f0b373b5ae059df4c2/download"
}
```

| Status | `errorCode` |
|---|---|
| 409 | `REPORT_IN_PROGRESS` |
| 503 | `REPORT_GENERATION_TIMEOUT` (30 s limit; `Retry-After: 30`, `retryable: true`) |

### `GET /api/v1/stores/{storeId}/compliance/reports`
`PagedResult<OhsReport>`, newest first (the latest 100).

### `GET /api/v1/stores/{storeId}/compliance/reports/{reportId}/download`
`200 application/pdf` (fetch as a blob); `404`.

## Compliance signature

### `POST /api/v1/stores/{storeId}/compliance/signature`
`signerName`, `signerTitle` (required, ≤ 120), `imageBase64`: a PNG as raw base64 or a `data:image/png;base64,` URL, ≤ 256 KB,
between 50×20 and 2000×1000 px. Each POST becomes the signature in use.

`201`

```json
{
  "id": "signature-d763c017bbd54348855bd77ebd27bcf4",
  "storeId": "store-ec1e31c3e4704ba6bee65434936a4236",
  "signerName": "Ana Quispe",
  "signerTitle": "Gerente",
  "sha256": "1f22b9dae8bc5a5ee722a94cce9647685dad79d61a474a443b1b2cb755e5fc2c",
  "widthPx": 200,
  "heightPx": 60,
  "signedAtUtc": "2026-11-27T20:54:32.316613Z"
}
```

### `GET /api/v1/stores/{storeId}/compliance/signature`
Metadata; `404` if none:

```json
{
  "type": "https://tools.ietf.org/html/rfc9110#section-15.5.5",
  "title": "Not Found",
  "status": 404,
  "detail": "Resource not found.",
  "instance": "/api/v1/stores/store-ec1e31c3e4704ba6bee65434936a4236/compliance/signature",
  "errorCode": "RESOURCE_NOT_FOUND",
  "traceId": "00-c68a3dcdf07d0c1595062ab518d47dbc-368e34e8c475331f-02"
}
```

### `GET /api/v1/stores/{storeId}/compliance/signature/image`
`image/png`, `ETag` = SHA-256.
