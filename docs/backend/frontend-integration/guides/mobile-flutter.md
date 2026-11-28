# Mobile integration guide (Flutter, WORKER only)

Illustrative code: it follows the verified contracts but has **not been compiled**.
Packages: `dio`, `flutter_secure_storage`. Models: [schemas/dart/models.dart](../schemas/dart/models.dart).

**Scope:** `Worker` role only. No technician mode, **no SignalR** (403) and no push. Manager-only features must not be called.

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
    final r = await api.dio.get('/api/v1/workers/me/alerts/active');
    final list = ActiveAlerts.fromJson(r.data);
    store.replaceAll(list.items);
    if (list.hasCriticalLeakage) showLockout(list.items.where((a) => a.isCriticalLeakage).toList());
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

Refresh the cache on app start; managers may add equipment at any time. Safety status, protocols and the incident guide are still
manager-only, so bundle the generic shutdown steps as app assets and label them "generic".

## Offline
| Action | Offline behaviour |
|---|---|
| Alerts | show last data + age + "unverified" |
| Anomaly report | queue; a resend attaches to the open incident and its text is kept in `attachedReports` |
| Shift handover | queue with a UUID `Idempotency-Key` per item; resend with the same key until a 200/201 (a replay answers 200) |
| Sign-in | needs network |

Queued items must be sent with the **same worker's** token; the server derives identity and time from the request.

## Showing alerts
`anomalyType` is UPPER_SNAKE. Give `CURRENT_LEAKAGE`, `SHORT_CIRCUIT_RISK` and `MOISTURE_HAZARD` explicit safety text, and have a fallback for unknown values.
