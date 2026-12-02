# Web integration guide (Angular)

Illustrative code: it follows the verified contracts but has **not been compiled** against your project.
Packages: `@microsoft/signalr`. Types: [schemas/typescript/models.ts](../schemas/typescript/models.ts).

```ts
export const environment = { apiBase: 'https://project-backend-api-production-94da4e71.up.railway.app' }; // dev: http://localhost:5055
```

## Session and interceptor
```ts
export function decodeClaims(jwt: string) {
  const b64 = jwt.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
  const json = new TextDecoder().decode(Uint8Array.from(atob(b64), c => c.charCodeAt(0)));
  const c = JSON.parse(json);
  return { userId: c['http://schemas.xmlsoap.org/ws/2005/05/identity/claims/nameidentifier'],
           role: c['access_role'], profileStatus: c['profileStatus'], exp: c['exp'] as number };
}

let refreshing$: Observable<string> | null = null;   // single flight: parallel refreshes revoke all sessions

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const session = inject(SessionStore);
  if (!req.url.startsWith(environment.apiBase)) return next(req);
  const withToken = (t: string | null) => t ? req.clone({ setHeaders: { Authorization: `Bearer ${t}` } }) : req;

  return next(withToken(session.accessToken)).pipe(
    tap(ev => {
      if (ev instanceof HttpResponse) {
        const t = ev.headers.get('X-Refreshed-Token');
        if (t) session.setAccessToken(t);
      }
    }),
    catchError((err: HttpErrorResponse) => {
      if (err.status !== 401 || req.url.includes('/api/v1/auth/')) return throwError(() => err);
      refreshing$ ??= session.refresh().pipe(finalize(() => refreshing$ = null), shareReplay(1));
      return refreshing$.pipe(
        catchError(() => { session.signOutLocally(); return throwError(() => err); }), // refresh rejected (400/401/403): sign in again
        switchMap(t => next(withToken(t))));
    }));
};
```
`session.refresh()` posts `{ refreshToken }` and stores **both** returned tokens.

## Errors
```ts
const problem = err.error as ApiProblem;
switch (problem?.errorCode) { /* see errors/error-contract.md */ }
```
For `responseType: 'blob'` requests the error body is a Blob: `JSON.parse(await err.error.text())`.

## SignalR
```ts
const hub = new HubConnectionBuilder()
  .withUrl(`${environment.apiBase}/hubs/alerts`, { accessTokenFactory: () => session.accessToken ?? '' })
  .withAutomaticReconnect()
  .build();

let cursor = 0;
const upsert = (a: Alert) => store.upsertIfNewer(a);     // compare a.sequence

hub.on('ReceiveAlert', upsert);   // do NOT advance the cursor from pushes; only /changes does
hub.on('PanelPauseChanged', p => panel.apply(p));
hub.on('ShiftHandover', h => toast.handover(h));
hub.on('ComplianceNotice', n => toast.compliance(n));

async function sync(storeId: string) {
  let more = true;
  while (more) {
    const r = await firstValueFrom(api.changes(storeId, cursor));
    if (r.latestSequence < cursor) { cursor = await reloadActive(storeId); return; }
    r.items.forEach(upsert); cursor = r.latestSequence; more = r.hasMore;
  }
}
async function join(storeId: string) { await hub.invoke('JoinStore', storeId); await sync(storeId); }

cursor = await reloadActive(storeId);          // GET alerts/active, every page while hasMore → latestSequence of page 1
hub.onreconnected(() => join(storeId));
await hub.start(); await join(storeId);
hub.on('ReceiveAlertUpdated', upsert);        // acknowledge, assign, resolve, attached reports, repeats
setInterval(() => sync(storeId), 30_000);      // safety net for missed pushes
```
An ongoing fault does not create new alerts: the existing one gets a higher `repeatCount` and a new `sequence`, which `sync` picks up.
`withAutomaticReconnect` gives up after a few tries, so also handle `onclose` and restart.
Unsubscribe and call `LeaveStore` when switching stores, and keep one cursor per store.

## Contract conventions (KL-20 cleanup)
These were **breaking changes**; update any client built against older docs.

- **One pagination envelope** for every list: `PagedResult<T>` = `{ items, page, pageSize, totalItems, totalPages }`. There is no
  `hasMore` or `totalCount` any more (payment history no longer uses `payments[]`). Out-of-range `page`/`pageSize` are clamped,
  never rejected, so a paginator can send whatever the user typed. `alerts/changes` is a cursor feed, not a page, and keeps its own
  `hasMore`.

  ```ts
  list<T>(url: string, q: PageQuery & Record<string, string | number | boolean | undefined> = {}) {
    let params = new HttpParams();
    Object.entries(q).forEach(([k, v]) => v !== undefined && (params = params.set(k, String(v))));
    return this.http.get<PagedResult<T>>(`${environment.apiBase}${url}`, { params });
  }
  // <mat-paginator [length]="page.totalItems" [pageIndex]="page.page - 1" [pageSize]="page.pageSize">
  ```
- **One anomaly vocabulary** (`AnomalyType`, UPPER_SNAKE_CASE) for readings, grid status, alerts and hub events: map labels once,
  e.g. `CURRENT_LEAKAGE` → "Fuga de corriente", `VOLTAGE_SWELL` → "Sobretensión" (formerly `OVERVOLTAGE`).
- **Thresholds:** `normalLimitAmps` / `alertLimitAmps` everywhere (also `GET /devices/me/thresholds`).

## Turnos: worker invite QR
`GET /stores/{storeId}/worker-invite` → `StoreWorkerInvite`. Render `qrPayload` as a QR (e.g. `angularx-qrcode`) with `inviteCode`
and `expiresAtUtc` underneath. "Generate new code" → `POST .../worker-invite/rotate` (confirm first: the old QR stops working
and printed copies become invalid). Only owners see it (workers get 403, other managers 404). Listen for the SignalR event
`WorkerJoined` on the store group to refresh the worker roster when someone joins.

## Audit log screen
`GET /stores/{storeId}/audit-logs` → `PagedResult<AuditLogEntry>`. Render a timeline row per entry: `summary` as the title,
`actorName` + `actorRole` + `clientChannel` as the subtitle, and `changes` as an "old → new" table when present. Offer filter chips
for `category` (`SECURITY`, `ALERTS`, `CONFIGURATION`, `COMPLIANCE`, `OPERATIONS`), a free `eventType` filter and an "Include reads"
toggle (`includeReads=true`). Show `status: UNAUTHORIZED`/`FORBIDDEN` entries (`ACCESS_DENIED`) in a security colour.

## Reports, compliance and costs
- **Queued reports (preferred for big periods):** `POST …/analytics/report-jobs` or `…/compliance/report-jobs` → `202 ReportJob`;
  poll `statusUrl` every 1–2 s until `COMPLETED`, then download `downloadUrl` as a blob. While `QUEUED` with `attempts > 0`, show
  `message` ("still queued, will retry"); on `FAILED`, show `error` and let the user change the period.

  ```ts
  queueReport(storeId: string, body: QueueEnergyReport) {
    return this.http.post<ReportJob>(`${api}/stores/${storeId}/analytics/report-jobs`, body).pipe(
      switchMap(job => timer(0, 1500).pipe(
        switchMap(() => this.http.get<ReportJob>(`${api}${job.statusUrl}`)),
        takeWhile(j => j.status === 'QUEUED' || j.status === 'PROCESSING', true))),
      filter(j => j.status === 'COMPLETED' || j.status === 'FAILED'));
  }
  ```
- **Cost projection:** banner "Preliminary estimate, check again on {recommendedRequeryDate}" when `isPreliminary`; "Tariff update
  pending (rates from {tariffLastUpdatedUtc})" when `isStaleTariff`.
- **Compliance score:** show `sensorCoveragePercent` next to the score and `coverageWarning` (with `unmonitoredEquipment`) when it is
  not null.
- **Certificates:** upload the file with the multipart variant (`FormData`, field `file`, PDF/JPEG/PNG/WebP ≤ 10 MB; do not set
  `Content-Type` yourself). Handle `413` and `errors.file = UNSUPPORTED_FORMAT`. Open `documentFileUrl` in a new tab.

## Recipes
- **Download:** `http.get(url, { responseType: 'blob', observe: 'response' })`; build the filename yourself.
- **Dates:** `date.toISOString()` is accepted, and server timestamps (7 fraction digits) can be sent back unchanged.
- **Downloads:** read the file name from `Content-Disposition` (it is CORS-exposed).
- **Query params:** use `HttpParams` with ISO `Z` values; a literal `+` offset must reach the server as `%2B`.
- **Idempotency:** `crypto.randomUUID()` per user intent, reused for retries, on the 4 supported POSTs.
- **Whitelisted bodies:** never send response-only members.

## Monitoring screens
- **Thresholds form:** show a "system defaults, review them" badge while `isDefault` is true. Temperature limits
  (`warningTemperatureCelsius` < `maxTemperatureCelsius`) are optional on PUT; never send `isDefault` / `customizedAtUtc` back
  (the body rejects unknown members).
- **Grid status:** `temperatureCelsius` per equipment is `null` without a temperature probe or when the sensor is disconnected;
  render "—", not 0.
- **Alert detail:** badge "evaluated with default thresholds" when `usesDefaultThresholds`; load
  `GET /stores/{storeId}/alerts/{alertId}/deliveries` for the channel timeline (`SENT`, `PENDING`, `STANDBY`, `FAILED`,
  `SKIPPED_UNCONFIGURED`). `noExternalRoute: true` → link to notification channel settings.
- **On-duty worker:** when `onDutyWorker` is `null`, offer "assign on-duty worker" (worker accounts, roster shifts or a free
  code + name) → `PUT .../alerts/{alertId}/on-duty-worker` with exactly one source.
- **New alert types:** `HIGH_TEMPERATURE`, `CONNECTION_LOST` (sensor silent longer than its disconnection window) and
  `UNUSUAL_CONSUMPTION` (consumption outside opening hours). The last two have no reading (`bindingId`/`readingId` null).
- **Weekly checklist:** submitting an incomplete checklist returns `200` with `status: "DRAFT"`, `submissionRequested: true` and
  `missingFields`; keep the form open, highlight the missing items (`CODE` or `CODE.notes`) and resend with `checklistId`.

## UI checklist
- [ ] Validate 8–128 character passwords before sign-up and change-password (the server returns `PASSWORD_REJECTED` too)
- [ ] Profile editing sends only changed members; show 400 `detail` inline
- [ ] Show acknowledged alerts as "seen, not fixed" (they stay in `/alerts/active` until resolved); show `repeatCount` / `lastDetectedAtUtc` for ongoing faults
- [ ] Stale banner when polling or the hub fails
- [ ] `LOG_ONLY` warning (dispatches to such channels end `SKIPPED_UNCONFIGURED`)
- [ ] Rename and delete for stores, areas, equipment, workers and technicians; show the 409 `errorCode` (what to remove first)
- [ ] Profile photo: JPEG/PNG/WebP ≤ 5 MB, handle 413 and `UNSUPPORTED_FORMAT`
- [ ] Treat `INSUFFICIENT_DATA` and `UNVERIFIED` as unknown, never as safe
- [ ] Hide cancel and checkout where they would return 500
- [ ] Payment history `amountDecimal` is in major units (e.g. `149.9`); format with `currency`; it is a `PagedResult` (`items`), not `payments`
- [ ] Paginators read `totalItems` / `totalPages` (no `hasMore`)
- [ ] One label map for `AnomalyType` (readings and alerts share the codes; `VOLTAGE_SWELL` replaced `OVERVOLTAGE`)
- [ ] Audit log: category chips, `includeReads` toggle, `changes` diff table
- [ ] Preliminary / stale-tariff banners on the cost projection; coverage warning on the compliance score
- [ ] Certificate upload with `FormData` (≤ 10 MB, PDF/JPEG/PNG/WebP)
- [ ] Queued reports: poll the job, show the queued/retry message, download when `COMPLETED`
