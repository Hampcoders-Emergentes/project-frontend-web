# Store management: stores, areas, IoT devices, bindings

Client: **Web** (manager who owns the store). Workers receive 403 on all of these. Anything missing **or owned by someone else**
returns the same `404` (`STORE_NOT_FOUND` when the store itself cannot be resolved, otherwise `RESOURCE_NOT_FOUND`).

Ids: `store-`, `area-`, `equipment-`, `binding-` + 32 hex characters. A malformed id on this hierarchy returns **400**:

```json
{
  "type": "https://tools.ietf.org/html/rfc9110#section-15.5.1",
  "title": "Bad Request",
  "status": 400,
  "detail": "Invalid hierarchy identifier.",
  "instance": "/api/v1/stores/abc",
  "traceId": "00-8224dee209f1c4d61dcf767765fc185c-3469837d5985c030-02",
  "errorCode": "VALIDATION_FAILED"
}
```

These request bodies **reject unknown JSON members** (400 `UNKNOWN_MEMBER`), so never post an entity you received from a GET:

```json
{
  "type": "https://tools.ietf.org/html/rfc9110#section-15.5.1",
  "title": "One or more validation errors occurred.",
  "status": 400,
  "detail": "The request is invalid.",
  "instance": "/api/v1/stores",
  "errors": {
    "body": [
      "REQUIRED"
    ],
    "$.ownerId": [
      "UNKNOWN_MEMBER"
    ]
  },
  "traceId": "00-70f18ca4d78cd5602642fea2705b687e-dcea2cf25ab34b66-02",
  "errorMessages": {
    "body": [
      "The body field is required."
    ],
    "$.ownerId": [
      "The JSON property 'ownerId' could not be mapped to any .NET member contained in type 'CreateStoreResource'."
    ]
  },
  "errorCode": "VALIDATION_FAILED"
}
```

Hierarchy lists return the standard `PagedResult` (`{ items, page, pageSize, totalItems, totalPages }`); out-of-range `page` /
`pageSize` are **clamped** (page ≥ 1, pageSize 1–100), never rejected.
Stores, areas and equipment can be renamed (`PATCH`) and deleted (`DELETE`, soft: history is kept); see
[Rename and delete](#rename-and-delete). Equipment is documented in [assets/equipment.md](../assets/equipment.md).

## Stores

### `POST /api/v1/stores`
`name` (required, ≤ 120), `address` (required, ≤ 300).

```json
{
  "name": "Local Miraflores",
  "address": "Av. Larco 345"
}
```

`201` + `Location`

```json
{
  "id": "store-ec1e31c3e4704ba6bee65434936a4236",
  "name": "Local Miraflores",
  "address": "Av. Larco 345",
  "ownerUserId": "us-c6c609ff-23b9-4886-a487-b9b28020fbc9",
  "lastEdgeSyncAtUtc": null
}
```

Errors: `400`; `409 PLAN_LIMIT_REACHED` (BASIC 1 store, PREMIUM 5):

```json
{
  "type": "https://tools.ietf.org/html/rfc9110#section-15.5.10",
  "title": "Conflict",
  "status": 409,
  "detail": "The BASIC plan allows at most 1 stores. Upgrade the plan to add more.",
  "instance": "/api/v1/stores",
  "errorCode": "PLAN_LIMIT_REACHED",
  "traceId": "00-7c851ed46d9c8b41b75c75338a73ba43-c6cde951c9fce250-02"
}
```

### `GET /api/v1/stores`
Query `page`, `pageSize`. `200`:

```json
{
  "items": [
    {
      "id": "store-ec1e31c3e4704ba6bee65434936a4236",
      "name": "Local Miraflores",
      "address": "Av. Larco 345",
      "ownerUserId": "us-c6c609ff-23b9-4886-a487-b9b28020fbc9",
      "lastEdgeSyncAtUtc": null
    }
  ],
  "page": 1,
  "pageSize": 20,
  "totalItems": 1,
  "totalPages": 1
}
```

### `GET /api/v1/stores/{storeId}`
`200 Store`. `lastEdgeSyncAtUtc` is the last time a device completed a **batch replay**.

```json
{
  "id": "store-ec1e31c3e4704ba6bee65434936a4236",
  "name": "Local Miraflores",
  "address": "Av. Larco 345",
  "ownerUserId": "us-c6c609ff-23b9-4886-a487-b9b28020fbc9",
  "lastEdgeSyncAtUtc": null
}
```

```json
{
  "type": "https://tools.ietf.org/html/rfc9110#section-15.5.5",
  "title": "Not Found",
  "status": 404,
  "detail": "Resource not found.",
  "instance": "/api/v1/stores/store-00000000000000000000000000000000",
  "errorCode": "STORE_NOT_FOUND",
  "traceId": "00-dcbe7513f33eedd78dce991261fd8017-1191cc8bb202dc67-02"
}
```

## Areas

### `POST /api/v1/stores/{storeId}/areas`
`name` (required, ≤ 120). `201`:

```json
{
  "id": "area-154473f775144d83a1d1b6982188a171",
  "storeId": "store-ec1e31c3e4704ba6bee65434936a4236",
  "name": "Cocina caliente"
}
```

### `GET /api/v1/stores/{storeId}/areas`
`200`:

```json
{
  "items": [
    {
      "id": "area-154473f775144d83a1d1b6982188a171",
      "storeId": "store-ec1e31c3e4704ba6bee65434936a4236",
      "name": "Cocina caliente"
    }
  ],
  "page": 1,
  "pageSize": 20,
  "totalItems": 1,
  "totalPages": 1
}
```

### `GET /api/v1/stores/{storeId}/areas/{areaId}`
`200 Area`.

## IoT device registry

`Device`: `{ id, storeId, serialNumber, firmwareVersion, status: ACTIVE|DECOMMISSIONED, connectionState: NEVER_SEEN|ONLINE|OFFLINE, lastSeenAtUtc, registeredAtUtc, keyIssuedAtUtc }`

### `POST /api/v1/stores/{storeId}/devices`
`serialNumber` (required, 1–100, `^[A-Za-z0-9._:-]+$`), `firmwareVersion` (optional, ≤ 40).

`201`. ⚠️ `deviceKey` is returned here and after rotation. It can be shown again with `GET .../devices/{deviceId}/key` (below). Show it with a copy button and never persist it in the web app.

```json
{
  "device": {
    "id": "dev-cbf0a08cafa84914b2bb1cbfc3f78e1c",
    "storeId": "store-ec1e31c3e4704ba6bee65434936a4236",
    "serialNumber": "ESP32-WOKWI-001",
    "firmwareVersion": "1.0.0",
    "status": "ACTIVE",
    "connectionState": "NEVER_SEEN",
    "lastSeenAtUtc": null,
    "registeredAtUtc": "2026-11-27T20:54:28.3459921Z",
    "keyIssuedAtUtc": "2026-11-27T20:54:28.3459921Z"
  },
  "deviceKey": "<deviceId>.<secret-redacted>"
}
```

Errors: `400`, `404`, `409 CONFLICT` (serial already registered), `409 PLAN_LIMIT_REACHED` (sensors per store).

```json
{
  "type": "https://tools.ietf.org/html/rfc9110#section-15.5.10",
  "title": "Conflict",
  "status": 409,
  "detail": "A device with this serial number is already registered.",
  "instance": "/api/v1/stores/store-ec1e31c3e4704ba6bee65434936a4236/devices",
  "errorCode": "CONFLICT",
  "traceId": "00-53f0cd2a1a4981cb6b60b06df435ea2e-2258a24a262c01be-02"
}
```

### `GET /api/v1/stores/{storeId}/devices`
`200`: a **plain array** of `Device`.

```json
[
  {
    "id": "dev-cbf0a08cafa84914b2bb1cbfc3f78e1c",
    "storeId": "store-ec1e31c3e4704ba6bee65434936a4236",
    "serialNumber": "ESP32-WOKWI-001",
    "firmwareVersion": "1.0.0",
    "status": "ACTIVE",
    "connectionState": "NEVER_SEEN",
    "lastSeenAtUtc": null,
    "registeredAtUtc": "2026-11-27T20:54:28.345992Z",
    "keyIssuedAtUtc": "2026-11-27T20:54:28.345992Z"
  }
]
```

### `GET /api/v1/stores/{storeId}/devices/{deviceId}`
`200 Device`; `404`.

### `GET /api/v1/stores/{storeId}/devices/{deviceId}/key`
Shows the **current** key again: `200 { device, deviceKey }`, same shape as registration. Manager of the store only (workers `403`,
foreign store or device `404`), audited as `DEVICE_KEY_REVEALED`, sent with `Cache-Control: no-store`. Call it only on an explicit
user action and never persist the result. `409 BUSINESS_RULE_VIOLATED` when the key cannot be recovered (issued before this endpoint
existed, or the server has no `IoT__KeyEncryptionKey`) or the device is decommissioned: offer key rotation instead.

### `POST /api/v1/stores/{storeId}/devices/{deviceId}/key-rotation`
`200 { device, deviceKey }`. The old key stops working immediately. `409 BUSINESS_RULE_VIOLATED` if decommissioned:

```json
{
  "type": "https://tools.ietf.org/html/rfc9110#section-15.5.10",
  "title": "Conflict",
  "status": 409,
  "detail": "The device is decommissioned.",
  "instance": "/api/v1/stores/store-ec1e31c3e4704ba6bee65434936a4236/devices/dev-cbf0a08cafa84914b2bb1cbfc3f78e1c/key-rotation",
  "errorCode": "BUSINESS_RULE_VIOLATED",
  "traceId": "00-1e723889ab7243e1b497077d74055e0a-dd64b458b6d92f2c-02"
}
```

### `POST /api/v1/stores/{storeId}/devices/{deviceId}/decommission`
`200 Device` (`DECOMMISSIONED`, `OFFLINE`). Idempotent and irreversible.
The equipment binding is not removed automatically: unbind it with
`DELETE /api/v1/stores/{storeId}/areas/{areaId}/equipment/{equipmentId}/device-binding` (works for a decommissioned sensor), then bind
the replacement sensor.

## Rename and delete

All `HumanAuthorize`, manager of the store. Deletion is **soft**: the resource disappears from every query (later calls get 404),
while its alerts and readings stay for compliance.

| Call | Body | Success | 409 `errorCode` when refused |
|---|---|---|---|
| `PATCH /api/v1/stores/{storeId}` | `{ "name"?, "address"? }` (at least one) | `200 Store` | |
| `DELETE /api/v1/stores/{storeId}` | | `204` | `HAS_DEPENDENTS`: areas, active (not decommissioned) devices or worker accounts left |
| `PATCH /api/v1/stores/{storeId}/areas/{areaId}` | `{ "name" }` | `200 Area` | |
| `DELETE /api/v1/stores/{storeId}/areas/{areaId}` | | `204` | `HAS_DEPENDENTS`: equipment left |
| `PATCH …/areas/{areaId}/equipment/{equipmentId}` | `{ "name" }` | `200 Equipment` | |
| `DELETE …/areas/{areaId}/equipment/{equipmentId}` | | `204` | `ACTIVE_CRITICAL_ALERTS`; `SENSOR_BOUND` (unbind first) |

Names keep the creation rules (1–120 characters; address ≤ 300). Unknown members are rejected (400). Delete in this order: unbind
sensors → resolve critical alerts → equipment → areas → decommission devices and delete workers → store.

## Equipment ↔ device binding

### `DELETE /api/v1/stores/{storeId}/areas/{areaId}/equipment/{equipmentId}/device-binding`
Unbinds the sensor, whatever its state (also a decommissioned one), to replace it. `204`. The binding row is kept for the measurement
history; the equipment and the sensor can both be bound again. Readings from the unbound sensor then get 409 (device not linked).
`409 SENSOR_NOT_BOUND` when nothing is bound; `404`.

### `POST /api/v1/stores/{storeId}/areas/{areaId}/equipment/{equipmentId}/device-binding`
`deviceId` (required, ≤ 36): an **active** device of the **same store**, not bound to other equipment. Allowed again after an unbind.

`201`

```json
{
  "id": "binding-078ba01faa434a299a04e527568bbd17",
  "equipmentId": "equipment-69f2ebdc433c4232bf5cca870f99514a",
  "deviceId": "dev-cbf0a08cafa84914b2bb1cbfc3f78e1c",
  "serialNumber": "ESP32-WOKWI-001",
  "linkedAtUtc": "2026-11-27T20:54:28.5262274Z"
}
```

| Status | When |
|---|---|
| 403 | device unknown, decommissioned, foreign, or registered to another store |
| 404 | hierarchy not found |
| 409 | the equipment or the device is already bound |

```json
{
  "type": "https://tools.ietf.org/html/rfc9110#section-15.5.10",
  "title": "Conflict",
  "status": 409,
  "detail": "Conflicting device link or reading identity.",
  "instance": "/api/v1/stores/store-ec1e31c3e4704ba6bee65434936a4236/areas/area-154473f775144d83a1d1b6982188a171/equipment/equipment-69f2ebdc433c4232bf5cca870f99514a/device-binding",
  "traceId": "00-ef6284708d4e42c52971c03ea18cc599-5c5589f21d6599c5-02",
  "errorCode": "CONFLICT"
}
```

### `GET /api/v1/stores/{storeId}/areas/{areaId}/equipment/{equipmentId}/device-binding`
`200 Binding`; `404` when unbound.
