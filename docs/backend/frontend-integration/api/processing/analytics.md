# Processing: energy analytics and reports

Client: **Web** (Bearer + store ownership). Energy is integrated from power samples (trapezoidal). **A gap over 15 minutes
contributes no energy.** The tariff is server configuration (default PEN 0.80/kWh, `America/Lima`, peak hours 18–23 with
factor 1.0). There is no tariff API.

`from`/`to`: ISO **with offset**, ≤ 7 fraction digits, ≤ 31 days, range `[from, to)`. URL-encode `+` as `%2B`.
⚠️ Server timestamps can have **7** fraction digits; truncate before echoing one back.

### `GET /api/v1/stores/{storeId}/analytics/consumption`
`from`, `to` required; `granularity` `hourly` (default) or `daily` (daily buckets are **UTC** days).

```json
{
  "storeId": "store-ec1e31c3e4704ba6bee65434936a4236",
  "fromUtc": "2026-11-26T20:54:31.504177Z",
  "toUtc": "2026-11-27T20:54:31.504212Z",
  "granularity": "daily",
  "totalKwh": 0.33489847510457793,
  "equipment": [
    {
      "equipmentId": "equipment-69f2ebdc433c4232bf5cca870f99514a",
      "equipmentName": "Freidora 1",
      "kwh": 0.33489847510457793,
      "peakKw": 1.6757999789714813,
      "sampleCount": 6,
      "series": [
        {
          "startUtc": "2026-11-27T00:00:00Z",
          "kwh": 0.33489847510457793
        }
      ]
    },
    {
      "equipmentId": "equipment-f462251a35b041a892168cd15a217532",
      "equipmentName": "Refrigeradora",
      "kwh": 0,
      "peakKw": 0,
      "sampleCount": 0,
      "series": []
    }
  ],
  "series": [
    {
      "startUtc": "2026-11-27T00:00:00Z",
      "kwh": 0.33489847510457793
    }
  ]
}
```

### `GET /api/v1/stores/{storeId}/analytics/consumption/report`
The same query plus `format=csv` (the only value). `200 text/csv; charset=utf-8` attachment named
`consumption-{storeId}-{yyyyMMdd}-{yyyyMMdd}.csv`: UTF-8 BOM, a summary block, a blank line, then
`equipment_id,equipment_name,bucket_start_utc,kwh`.

> `Content-Disposition` is CORS-exposed: read the file name from it (`filename=` / `filename*=`).

### `GET /api/v1/stores/{storeId}/areas/{areaId}/equipment/{equipmentId}/consumption`
`from`, `to`; `granularity` default **`daily`** (daily buckets start at tariff-local midnight). US24.

```json
{
  "storeId": "store-ec1e31c3e4704ba6bee65434936a4236",
  "equipmentId": "equipment-69f2ebdc433c4232bf5cca870f99514a",
  "equipmentName": "Freidora 1",
  "fromUtc": "2026-11-26T20:54:31.504177Z",
  "toUtc": "2026-11-27T20:54:31.504212Z",
  "granularity": "daily",
  "timeZone": "America/Lima",
  "kwh": 0.334898,
  "peakKw": 1.6758,
  "averageKw": 0.014,
  "sampleCount": 6,
  "cost": {
    "currency": "PEN",
    "baseRatePerKwh": 0.8,
    "totalCost": 0.27,
    "peakKwh": 0,
    "offPeakKwh": 0.334898,
    "peakCost": 0,
    "offPeakCost": 0.27
  },
  "series": [
    {
      "startUtc": "2026-11-27T05:00:00Z",
      "kwh": 0.334898,
      "cost": 0.27
    }
  ]
}
```

### `GET /api/v1/stores/{storeId}/analytics/cost-projection`
No query. `method`: `LINEAR` (< 3 complete days) or `MOVING_AVERAGE_7D`. Days without data count as zero (US27).

| Flag | Meaning | UI |
|---|---|---|
| `isPreliminary` | fewer than 3 finished days of the month have readings | "Preliminary estimate" notice |
| `recommendedRequeryDate` | `yyyy-MM-dd` (store time zone) from which the estimate is reliable; `null` when not preliminary | "Check again on …" |
| `isStaleTariff` | the rates were never dated or were last reviewed more than `Analytics:UtilityRate:StaleAfterDays` (default 90) ago. The projection still uses the latest available rates | "Tariff update pending" flag |
| `tariffLastUpdatedUtc` | last review of the rates (`Analytics:UtilityRate:LastUpdatedUtc`, per-store override `…:Stores:{storeId}:LastUpdatedUtc`); `null` when unknown | tooltip |

```json
{
  "storeId": "store-ec1e31c3e4704ba6bee65434936a4236",
  "currency": "PEN",
  "timeZone": "America/Lima",
  "monthStartUtc": "2026-11-01T05:00:00Z",
  "monthEndUtc": "2026-12-01T05:00:00Z",
  "generatedAtUtc": "2026-11-27T20:54:31.6206433Z",
  "monthToDateKwh": 0.334898,
  "monthToDateCost": 0.27,
  "elapsedDays": 26.6629,
  "daysInMonth": 30,
  "method": "MOVING_AVERAGE_7D",
  "projectedKwh": 0.3349,
  "projectedCost": 0.27,
  "linearProjectedCost": 0.3,
  "movingAverageProjectedCost": 0.27,
  "daily": [
    {
      "date": "2026-11-27",
      "kwh": 0.334898,
      "cost": 0.27
    }
  ],
  "equipment": [
    {
      "equipmentId": "equipment-69f2ebdc433c4232bf5cca870f99514a",
      "equipmentName": "Freidora 1",
      "monthToDateKwh": 0.334898,
      "monthToDateCost": 0.27,
      "projectedCost": 0.27
    },
    {
      "equipmentId": "equipment-f462251a35b041a892168cd15a217532",
      "equipmentName": "Refrigeradora",
      "monthToDateKwh": 0,
      "monthToDateCost": 0,
      "projectedCost": 0
    }
  ],
  "isPreliminary": false,
  "recommendedRequeryDate": null,
  "isStaleTariff": false,
  "tariffLastUpdatedUtc": "2026-11-30T00:00:00Z"
}
```

### `GET /api/v1/stores/{storeId}/analytics/comparison`
`period1From`, `period1To`, `period2From`, `period2To` (each period ≤ 31 days). Change = (p2 − p1) / p1, `null` when p1 is zero.
**Check `dataQuality`** before showing percentages (US25).

```json
{
  "storeId": "store-ec1e31c3e4704ba6bee65434936a4236",
  "currency": "PEN",
  "period1": {
    "fromUtc": "2026-11-25T20:54:31.64324Z",
    "toUtc": "2026-11-26T20:54:31.504177Z",
    "days": 1,
    "kwh": 0,
    "cost": 0,
    "averageDailyKwh": 0,
    "sampleCount": 0
  },
  "period2": {
    "fromUtc": "2026-11-26T20:54:31.504177Z",
    "toUtc": "2026-11-27T20:54:31.504212Z",
    "days": 1,
    "kwh": 0.334898,
    "cost": 0.27,
    "averageDailyKwh": 0.334898,
    "sampleCount": 6
  },
  "kwhDifference": 0.334898,
  "costDifference": 0.27,
  "kwhChangePercent": null,
  "costChangePercent": null,
  "averageDailyKwhChangePercent": null,
  "equipment": [
    {
      "equipmentId": "equipment-69f2ebdc433c4232bf5cca870f99514a",
      "equipmentName": "Freidora 1",
      "period1Kwh": 0,
      "period2Kwh": 0.334898,
      "period1Cost": 0,
      "period2Cost": 0.27,
      "kwhChangePercent": null,
      "costChangePercent": null,
      "dataQuality": "INSUFFICIENT_DATA",
      "sampleCount": 0,
      "minimumSamples": 2
    },
    {
      "equipmentId": "equipment-f462251a35b041a892168cd15a217532",
      "equipmentName": "Refrigeradora",
      "period1Kwh": 0,
      "period2Kwh": 0,
      "period1Cost": 0,
      "period2Cost": 0,
      "kwhChangePercent": null,
      "costChangePercent": null,
      "dataQuality": "INSUFFICIENT_DATA",
      "sampleCount": 0,
      "minimumSamples": 2
    }
  ],
  "dataQuality": "INSUFFICIENT_DATA",
  "sampleCount": 0,
  "minimumSamples": 2
}
```

### `POST /api/v1/stores/{storeId}/analytics/reports`
`{ "from": string, "to": string, "format": "csv"|"pdf" }`. `from` must be in the past; a future `to` is clamped to now.
Synchronous; the file is kept for **24 h**. For the queued variant (US28) see [below](#queued-report-generation-us28-us30).

```json
{
  "from": "2026-11-26T20:54:31.680527Z",
  "to": "2026-11-27T20:54:31.680552Z",
  "format": "pdf"
}
```

`201`

```json
{
  "reportId": "report-f2eb549a601c4c7d8d3bf41586388b48",
  "storeId": "store-ec1e31c3e4704ba6bee65434936a4236",
  "format": "pdf",
  "fileName": "energy-report-store-ec1e31c3e4704ba6bee65434936a4236-20261126-20261127.pdf",
  "contentType": "application/pdf",
  "sizeBytes": 4064,
  "fromUtc": "2026-11-26T20:54:31.680527Z",
  "toUtc": "2026-11-27T20:54:31.680552Z",
  "generatedAtUtc": "2026-11-27T20:54:31.6955489Z",
  "expiresAtUtc": "2026-11-28T20:54:31.6955489Z",
  "downloadUrl": "/api/v1/stores/store-ec1e31c3e4704ba6bee65434936a4236/analytics/reports/report-f2eb549a601c4c7d8d3bf41586388b48/download"
}
```

`409 REPORT_IN_PROGRESS` if the same user and store already has one running. `400`, `404`.

### `GET /api/v1/stores/{storeId}/analytics/reports/{reportId}/download`
Bearer required, so fetch it as a **blob**; a plain `<a href>` cannot send the header. `200` `application/pdf` or `text/csv`;
`404` when unknown or expired. There is no list endpoint for energy reports: keep the `reportId`, or list queued jobs with
`GET …/report-jobs`.

## Queued report generation (US28, US30)

The synchronous endpoints above keep working. For long periods, slow networks or when the report service may not answer, queue the
report instead: the request is stored, a background worker generates the file, and the client polls the job.

| Status | Meaning | UI |
|---|---|---|
| `QUEUED` | waiting; with `attempts > 0` the report service failed or timed out and the job **stays queued** for an automatic retry (`nextAttemptAtUtc`) | "Unprocessed request, still queued" (US28/US30 scenario 3) |
| `PROCESSING` | being generated | spinner |
| `COMPLETED` | `reportId` and `downloadUrl` are set; download with the same bearer token | download button |
| `FAILED` | after 3 failed attempts, or at once for a permanent error (invalid period, store no longer accessible); `error` says why | let the user change the period and retry |

### `POST /api/v1/stores/{storeId}/analytics/report-jobs`
Energy efficiency report. Body `{ "from": string, "to": string, "format": "csv"|"pdf" }` (explicit offsets, ≤ 31 days, `from` in the
past). `202 Accepted` with `Location: <statusUrl>`:

```json
{
  "jobId": "rjob-3b0f6f5e8f5a4d2c9a7e1b2c3d4e5f60",
  "kind": "ENERGY",
  "storeId": "store-ec1e31c3e4704ba6bee65434936a4236",
  "status": "QUEUED",
  "format": "csv",
  "fromUtc": "2026-11-29T20:00:00Z",
  "toUtc": "2026-11-30T20:00:00Z",
  "attempts": 0,
  "createdAtUtc": "2026-11-30T20:00:01.2Z",
  "startedAtUtc": null,
  "completedAtUtc": null,
  "nextAttemptAtUtc": "2026-11-30T20:00:01.2Z",
  "reportId": null,
  "downloadUrl": null,
  "statusUrl": "/api/v1/stores/store-ec1e31c3e4704ba6bee65434936a4236/report-jobs/rjob-3b0f6f5e8f5a4d2c9a7e1b2c3d4e5f60",
  "error": null,
  "message": "The request is queued. Poll statusUrl until the report is COMPLETED."
}
```

Repeating an identical request (same kind, format and period) while the first is still `QUEUED` or `PROCESSING` returns that job with
`200` instead of queuing a duplicate. `400 VALIDATION_FAILED` (format, period), `404 STORE_NOT_FOUND`.

### `POST /api/v1/stores/{storeId}/compliance/report-jobs`
OHS safety dossier (PDF). Body `{}` or `{ "from", "to" }` (≤ 366 days; default the last 90 days). Same `202` + `ReportJob`
(`kind: "OHS"`, `format: "pdf"`).

### `GET /api/v1/stores/{storeId}/report-jobs/{jobId}`
`200 ReportJob`. Poll every 1–2 s while `QUEUED`/`PROCESSING`. Once `COMPLETED`:

```json
{
  "jobId": "rjob-3b0f6f5e8f5a4d2c9a7e1b2c3d4e5f60",
  "kind": "ENERGY",
  "status": "COMPLETED",
  "attempts": 1,
  "completedAtUtc": "2026-11-30T20:00:02.9Z",
  "reportId": "report-f2eb549a601c4c7d8d3bf41586388b48",
  "downloadUrl": "/api/v1/stores/store-ec1e31c3e4704ba6bee65434936a4236/analytics/reports/report-f2eb549a601c4c7d8d3bf41586388b48/download",
  "message": "The report is ready to download."
}
```

(abridged). `downloadUrl` points to the existing download endpoints (energy files expire after 24 h; OHS dossiers are kept).
`404` for an unknown job or one of another store.

### `GET /api/v1/stores/{storeId}/report-jobs`
`PagedResult<ReportJob>`, newest first. Filters `kind=ENERGY|OHS`, `status=QUEUED|PROCESSING|COMPLETED|FAILED` (`400` otherwise).

Completion and final failure are written to the store audit log as `REPORT_GENERATED` / `REPORT_FAILED` with `actorRole: System`;
queuing is `REPORT_REQUESTED` by the manager. The queue is processed by one worker per API instance (see KL-16 for the
single-instance constraint); jobs left `PROCESSING` by a restart are queued again on startup.

