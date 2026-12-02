# Mobile integration guide (Flutter, WORKER only)

Illustrative code: it follows the verified contracts but has **not been compiled**.
Packages: `dio`, `flutter_secure_storage`. Models: [schemas/dart/models.dart](../schemas/dart/models.dart).

**Scope:** `Worker` role only. No technician mode and **no push** (FCM/APNs is out of scope: alerts arrive over SignalR while the
app is in the foreground, plus polling). Only `/api/v1/workers/me/*`, `/api/v1/auth/*` and `/hubs/alerts` accept a worker token.

```dart
const apiBase = String.fromEnvironment('API_BASE',
    defaultValue: 'https://project-backend-api-production-94da4e71.up.railway.app');
// Android emulator → local API: http://10.0.2.2:8080 (docker compose). Plain HTTP needs a debug network-security exception.
```

## Client
```dart
class ApiClient {
  ApiClient(this.storage, this.onSessionExpired)
      : dio = Dio(BaseOptions(baseUrl: apiBase,
            connectTimeout: const Duration(seconds: 10), receiveTimeout: const Duration(seconds: 10))) {
    dio.interceptors.add(QueuedInterceptorsWrapper(
      onRequest: (o, h) async {
        final t = await storage.read(key: 'access');
        if (t != null && !o.path.startsWith('/api/v1/auth/')) o.headers['Authorization'] = 'Bearer $t';
        h.next(o);
      },
      onError: (e, h) async {
        // Simplest safe behaviour: a 401 means "sign in again". To refresh silently instead, run one in-flight
        // POST /api/v1/auth/refresh, store both returned tokens and retry once; the body has no storeId/fullName.
        if (e.response?.statusCode == 401 && !e.requestOptions.path.startsWith('/api/v1/auth/')) {
          await storage.delete(key: 'access');
          await storage.delete(key: 'refresh');
          onSessionExpired();
        }
        h.next(e);
      },
    ));
  }
  final Dio dio;
  final FlutterSecureStorage storage;
  final void Function() onSessionExpired;
}
```
`problem+json` may not be decoded automatically by every transformer: if `response.data` is a `String`, `jsonDecode` it.

## Sign-in
```dart
try {
  final r = await api.dio.post('/api/v1/auth/worker/sign-in', data: {'dni': dni, 'pin': pin});
  // store token + refreshToken securely; storeId + fullName as session data. Never store the PIN.
} on DioException catch (e) {
  final p = problemOf(e);
  switch (e.response?.statusCode) {
    case 423: showLocked(DateTime.parse(p['lockedUntilUtc'] as String));
    case 401: showError('DNI or PIN incorrect');
    case 403: showError('Account disabled. Contact your manager.');
    default:  showError('Cannot sign in now');
  }
}
```

## Join a store with the QR invite
Anonymous flow for a new worker (no session yet). The QR holds `electrolink://join?code=EL-XXXX-YYYY`: register that deep link,
read `code`, or let the worker type it (case-insensitive).
```dart
// 1. Preview: show the store name before asking for data. 404 = unknown code, 410 = expired or rotated.
final preview = await api.dio.get('/api/v1/auth/workers/invite/$code');   // -> WorkerInvitePreview
// 2. Register (fullName 2-120, email, dni 8 digits, pin 4 digits, roleLabel optional).
try {
  final r = await api.dio.post('/api/v1/auth/workers/join', data: {
    'inviteCode': code, 'fullName': name, 'email': email, 'dni': dni, 'pin': pin, 'roleLabel': label});
  final session = WorkerJoinSession.fromJson(r.data as Map<String, dynamic>);   // 201: already signed in
  // store token/refreshToken like a normal sign-in; schedule a refresh before session.expiresIn seconds.
} on DioException catch (e) {
  final p = problemOf(e);
  switch (p['errorCode']) {
    case 'INVITE_INVALID_OR_EXPIRED': showError('This invite is no longer valid. Ask your manager for a new QR.');
    case 'WORKER_ALREADY_EXISTS':     showError('This DNI already has an account. Sign in with DNI and PIN.');
    case 'EMAIL_ALREADY_REGISTERED':  showError('This email is already registered.');
    case 'PLAN_LIMIT_REACHED':        showError('The store reached its worker limit. Contact your manager.');
    case 'VALIDATION_FAILED':         showFieldErrors(p['errors'] as Map<String, dynamic>);
  }
}
```
After joining, the worker signs in with DNI + PIN like everyone else.

## Real-time alerts (SignalR)
Package `signalr_netcore` (or any SignalR client). The worker is joined to its own store by the server: **do not call `JoinStore`**.
```dart
final hub = HubConnectionBuilder()
    .withUrl('$apiBase/hubs/alerts', options: HttpConnectionOptions(
        accessTokenFactory: () async => await storage.read(key: 'access') ?? ''))
    .withAutomaticReconnect()
    .build();
hub.on('ReceiveAlert', (args) {
  final alert = Alert.fromJson(args![0] as Map<String, dynamic>);
  store.upsert(alert);
  if (alert.isCriticalLeakage) showLockout([alert]);
});
hub.on('ReceiveAlertUpdated', (args) {                     // acknowledged, resolved, escalated, repeats
  final alert = Alert.fromJson(args![0] as Map<String, dynamic>);
  if (alert.status == 'RESOLVED') { store.remove(alert.id); } else { store.upsert(alert); }
  if (alert.isCriticalLeakage && alert.status != 'RESOLVED') showLockout([alert]);
});
hub.onreconnected(({connectionId}) => refreshActive());   // catch up on what was missed
hub.onclose(({error}) => ui.markUnverified());
await refreshActive();          // GET /workers/me/alerts/active first
await hub.start();
```
- After a token refresh, stop and start the hub so the new token is used.
- Keep a safety-net poll of `refreshActive()` about every 30 s and on resume (workers have no `/changes` endpoint).
- There is **no push service**: in the background or when killed the app receives nothing. Say so clearly in the UI.

## Safety state
```dart
Future<void> refreshActive() async {
  try {
    // Walk every page before replacing the list (at most 100 alerts per page).
    var list = ActiveAlerts.fromJson((await api.dio.get('/api/v1/workers/me/alerts/active')).data);
    final items = [...list.items];
    while (list.hasMore) {
      list = ActiveAlerts.fromJson((await api.dio.get('/api/v1/workers/me/alerts/active',
          queryParameters: {'cursor': list.nextCursor})).data);
      items.addAll(list.items);
    }
    store.replaceAll(items);
    // hasCriticalLeakage is live for the whole store, whatever page the leakage alert is on.
    if (list.hasCriticalLeakage) showLockout(items.where((a) => a.isCriticalLeakage).toList());
    ui.update(list, verifiedAt: DateTime.now());
  } on DioException {
    ui.markUnverified(); // never keep showing "safe"
  }
}
```
- Keep the red state while any critical item is in the list. Acknowledged alerts stay there (`status: "ACKNOWLEDGED"`) until resolved.
- A persistent fault is one alert whose `repeatCount` grows; show "detected N more times, last at `lastDetectedAtUtc`".
- A shared kiosk can exceed IP limits only at sign-in (anonymous 60/min); after sign-in the limit is per user (300/min).

## Equipment context
`GET /api/v1/workers/me/areas` returns every area of the worker's store with its equipment; `GET /api/v1/workers/me/equipment` is the
same as a flat list with `areaName`. Load it after sign-in, cache it, and use it to:
- fill the area/equipment picker of an anomaly report (both ids are required);
- label alerts, which carry only `equipmentId`.

Refresh the cache on app start; managers may add equipment at any time.

## Safety screens (US08, US11, US12, US14, US42)
All under `/api/v1/workers/me`, store taken from the token (another store's ids answer 404). Contracts:
[worker safety endpoints](../api/store-management/shifts-panel-safety.md#worker-mobile-safety-endpoints).

| Screen | Call | UI rule |
|---|---|---|
| Equipment list / detail (US08) | `GET equipment` (risk fields on every item), `GET equipment/{id}/risk-level` | `doNotOperate` → red "Do not operate" banner; `isSupervised == false` → "Unsupervised, notify the Manager" |
| Before cleaning (US11) | `GET areas/{areaId}/safety-status` | only `SAFE` allows cleaning; `UNSAFE` → "Do not clean"; `UNVERIFIED` → "Cannot verify, do not clean"; show `reasons` and `recommendation` |
| Shutdown protocol (US12) | `GET equipment/{id}/shutdown-protocol` | `isDefault` → show `instruction` prominently ("do not manipulate, notify the Manager"); else numbered `shutdownSteps`. Cache per equipment for offline |
| Incident guide (US14) | `GET safety-guides/electrical-incident` | cache for 24 h; with no network and no cache, show "avoid direct intervention, alert the Manager" |
| Panel pause (US42) | `POST/GET/DELETE panel-pause` | `409 ACTIVE_CRITICAL_ALERTS` → explain that a critical alert blocks the pause; count down locally from `endsAtUtc` (no event on expiry) |
| Acknowledge alert | `POST alerts/{alertId}/acknowledge` | the alert stays in the active list as `ACKNOWLEDGED`; `409 ALERT_ALREADY_RESOLVED` → refresh the list |
| Moisture near panels (US15) | `GET areas/{areaId}/environment` | see [Moisture near panels](#moisture-near-panels-us15) |
| Alert / handover history | `GET alerts`, `GET shift-handovers` | see [History screens](#history-screens) |

## History screens
Both lists use the standard envelope (`PagedResult` in the Dart models): `{ items, page, pageSize, totalItems, totalPages }`; ask for
the next page while `page < totalPages` (out-of-range values are clamped by the server).

| Screen | Call | UI rule |
|---|---|---|
| Alert history | `GET alerts?page=1&pageSize=20` (filters `status`, `severity`, `from`/`to`) | includes `RESOLVED` alerts; the live state still comes from `alerts/active` |
| Handover history | `GET shift-handovers?page=1&pageSize=20` | newest first, every worker of the store; show it at the start of a shift |

```dart
Future<PagedResult<Alert>> alertHistory({int page = 1}) async {
  final r = await api.dio.get('/api/v1/workers/me/alerts', queryParameters: {'page': page, 'pageSize': 20}); // add 'archived': 'true' for the Archived tab
  return PagedResult.fromJson(r.data as Map<String, dynamic>, Alert.fromJson);
}
```

## Moisture near panels (US15)
`GET /api/v1/workers/me/areas/{areaId}/environment` → `AreaEnvironment`.

| `status` | UI |
|---|---|
| `HAZARD` (`avoidElectricalContact: true`) | full-width wet-surface warning: "Do not touch panels, plugs or switches"; show `recommendation` |
| `WARNING` | amber banner "High humidity near the panels" with `maxRelativeHumidityPercent` |
| `NORMAL` | no banner |
| `UNMONITORED` (`isMonitored: false`) | grey "Environment not supervised, proceed with caution" — never show it as safe |

Refresh it when the worker opens an area, on resume and whenever a `MOISTURE_HAZARD` alert arrives over the hub. Without network,
keep the last state with its age and the "unverified" label.

## Offline
| Action | Offline behaviour |
|---|---|
| Alerts | show last data + age + "unverified" |
| Anomaly report | queue with a UUID `Idempotency-Key` per report; resend with the same key until a 200/201 (a replay answers 200 with the same `reportId`) |
| Report photos | queue each photo **after** its report succeeded (it needs the `reportId`); per photo: upload-url → upload → register. On failure, ask for a new signature; registering the same `providerId` again is safe. Give up after `PHOTO_WINDOW_CLOSED` or `PHOTO_LIMIT_REACHED` |
| Shift handover | queue with a UUID `Idempotency-Key` per item; resend with the same key until a 200/201 (a replay answers 200) |
| Sign-in | needs network |
| Protocol / guide | serve the cached copy (US12 S3, US14 S2) |

Queued items must be sent with the **same worker's** token; the server derives identity and time from the request.

## Showing alerts
`anomalyType` is UPPER_SNAKE_CASE and is the same code in readings (`lastReading.detectedAnomalyType`) and alerts (see
`AnomalyTypes` in the Dart models; `VOLTAGE_SWELL` replaced `OVERVOLTAGE`). Give `CURRENT_LEAKAGE`, `SHORT_CIRCUIT_RISK` and
`MOISTURE_HAZARD` explicit safety text, and have a fallback for unknown values.


## Sign-out
Call `POST /api/v1/auth/logout` with `{ "refreshToken": <stored refresh token> }` (works even if the access token expired),
expect `204`, then delete both tokens from secure storage. With no body and the bearer access token it ends every session of
the worker. Never store the PIN.
