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
| `inspectorStaffId` | required, ≤ 60 |
| `inspectorName` | required, ≤ 120 |
| `weekOf` | `yyyy-MM-dd` (any day of the week; default today). Applied only on create |
| `items` | required: `{code, result: PASS|FAIL|NOT_APPLICABLE, notes? ≤ 500}`; unique codes |
| `observations` | ≤ 2000 |
| `status` | `DRAFT` (default) or `SUBMITTED` |

`SUBMITTED` needs **all 13 items**, and every `FAIL` needs notes. An incomplete submit is **rejected, not saved as a draft**
(unlike US31 S2). Re-send it with `DRAFT`.

```json
{
  "type": "https://tools.ietf.org/html/rfc9110#section-15.5.1",
  "title": "Bad Request",
  "status": 400,
  "detail": "A submitted checklist must answer every item. Missing: PANEL_ACCESS_CLEAR, PANEL_LABELS, NO_EXPOSED_WIRING, CABLES_AWAY_FROM_WATER_HEAT, PLUGS_SOCKETS_OK, NO_DAISY_CHAINS, EQUIPMENT_GROUNDING, PANEL_DRY, EMERGENCY_LIGHTING, EXTINGUISHER_CLASS_C, LOCKOUT_KIT, STAFF_BRIEFED.",
  "instance": "/api/v1/stores/store-ec1e31c3e4704ba6bee65434936a4236/compliance/checklists",
  "traceId": "00-92ea0ce9d2e8568ed5c370e3cc317813-26cd541bf52639c6-02",
  "errorCode": "VALIDATION_FAILED"
}
```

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
  "submittedAtUtc": "2026-11-27T20:54:32.1664835Z"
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

### `GET /api/v1/stores/{storeId}/compliance/checklists`
`status`, `fromWeek`, `toWeek`, `page`, `pageSize` (1–100). `{ items, page, pageSize, hasMore }`.

### `GET /api/v1/stores/{storeId}/compliance/score`
0–100. Weights: checklists 40 % (last **4 completed** weeks; the current week does not count), certificates 30 %,
critical alerts resolved in 90 days 30 %. `COMPLIANT` ≥ 80, `AT_RISK` ≥ 60.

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
  "evaluatedAtUtc": "2026-11-27T20:54:32.2222735Z"
}
```

### `POST /api/v1/stores/{storeId}/compliance/reports/generate`
Body `{}` or `{ "from", "to" }` (≤ **366** days; default last 90). **Send a JSON body.**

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
`PagedResponse<OhsReport>`, newest first (the latest 100).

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
