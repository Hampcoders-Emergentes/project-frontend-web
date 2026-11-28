# Profiles (store manager)

Client: **Web**. All require a Bearer token on the manager channel (workers receive 403). Compliance signature endpoints
are in [processing/compliance.md](../processing/compliance.md#compliance-signature).

> ✅ **`PATCH /api/v1/profiles/me/personal-data` is safe to use** ([KL-02](../../diagnostics/KNOWN_LIMITATIONS.md#kl-02) resolved;
> covered by HTTP tests). A deployment built before the fix still erases data, so ship profile editing only after the backend is redeployed.

`MyProfile`:
`{ profileId, userId, status, profilePictureUrl, firstName, lastName, phoneNumber, dni, dateOfBirth, street, district, city, country, postalCode }`.
`number` is accepted on write but **never returned**. All personal fields are `null` while `status` is `Incomplete`.

### `GET /api/v1/profiles/me`

`200` (incomplete profile)

```json
{
  "profileId": "prof-ed9556b0-0452-4d29-87dc-911736bce7c5",
  "userId": "us-c6c609ff-23b9-4886-a487-b9b28020fbc9",
  "status": "Incomplete",
  "profilePictureUrl": null,
  "firstName": null,
  "lastName": null,
  "phoneNumber": null,
  "dni": null,
  "dateOfBirth": null,
  "street": null,
  "district": null,
  "city": null,
  "country": null,
  "postalCode": null
}
```

`200` (completed)

```json
{
  "profileId": "prof-ed9556b0-0452-4d29-87dc-911736bce7c5",
  "userId": "us-c6c609ff-23b9-4886-a487-b9b28020fbc9",
  "status": "Active",
  "profilePictureUrl": null,
  "firstName": "Ana",
  "lastName": "Quispe",
  "phoneNumber": "+51987654321",
  "dni": "70000001",
  "dateOfBirth": "1990-05-10",
  "street": "Av. Arequipa",
  "district": "Lince",
  "city": "Lima",
  "country": "PE",
  "postalCode": "15046"
}
```

Errors: `404` (no profile).

### `GET /api/v1/profiles/me/status`

`200`

```json
{
  "profileId": "prof-ed9556b0-0452-4d29-87dc-911736bce7c5",
  "userId": "us-c6c609ff-23b9-4886-a487-b9b28020fbc9",
  "status": "Incomplete",
  "completionPercentage": 50
}
```

`completionPercentage`: `Incomplete`→50, `Active`/`Deactivated`/`Suspended`→100, `Rejected`→0.
`Suspended` means a payment failed; the next successful payment (`invoice.payment_succeeded`) sets the profile back to `Active`.

### `POST /api/v1/profiles/me/complete`

All fields are required strings:

| Field | Rule |
|---|---|
| `firstName`, `lastName` | required |
| `phoneNumber` | E.164 `^\+[1-9]\d{7,14}$` |
| `dni` | exactly 8 digits, unique across profiles |
| `dateOfBirth` | date (`yyyy-MM-dd`), age ≥ 18 |
| `street`, `number`, `district`, `city`, `country`, `postalCode` | required |

```json
{
  "firstName": "Ana",
  "lastName": "Quispe",
  "phoneNumber": "+51987654321",
  "dni": "70000001",
  "dateOfBirth": "1990-05-10",
  "street": "Av. Arequipa",
  "number": "1200",
  "district": "Lince",
  "city": "Lima",
  "country": "PE",
  "postalCode": "15046"
}
```

`201`, with response header **`X-Refreshed-Token`**: replace your access token with it.

```json
{
  "profileId": "prof-ed9556b0-0452-4d29-87dc-911736bce7c5",
  "userId": "us-c6c609ff-23b9-4886-a487-b9b28020fbc9",
  "status": "Active",
  "profilePictureUrl": null,
  "firstName": "Ana",
  "lastName": "Quispe",
  "phoneNumber": "+51987654321",
  "dni": "70000001",
  "dateOfBirth": "1990-05-10",
  "street": "Av. Arequipa",
  "district": "Lince",
  "city": "Lima",
  "country": "PE",
  "postalCode": "15046"
}
```

| Status | When |
|---|---|
| 400 | invalid phone, DNI or birth date, under 18, or missing field |
| 409 | profile is not `Incomplete`, or the DNI is already in use |

```json
{
  "type": "https://tools.ietf.org/html/rfc9110#section-15.5.10",
  "title": "Conflict",
  "status": 409,
  "detail": "Profile 'prof-ed9556b0-0452-4d29-87dc-911736bce7c5' has invalid status. Expected 'Incomplete', actual 'Active'.",
  "instance": "/api/v1/profiles/me/complete",
  "traceId": "00-ad343477dfd429aa5e892152ab11d841-9bcc697fba257709-02",
  "errorCode": "CONFLICT"
}
```

Side effect: a **BASIC subscription** is created, which includes creating a Stripe customer. If that fails, this call still
returns 201; the subscription is then created by the next `GET /subscriptions/me`.

### `PATCH /api/v1/profiles/me/personal-data`

Partial update. Body members (all optional): `firstName, lastName, phoneNumber, street, number, district, city, country, postalCode`.

- **Omitted or `null` = keep the current value.** Only the members you send change; every other field, including the address
  parts you did not send, is preserved. Values are trimmed.
- `dni` and `dateOfBirth` are not part of this body and never change.
- `number` is stored but, as everywhere, never returned.
- The whole request is validated first. If anything is invalid, **nothing** is saved, including the valid members.

| Field | Rule |
|---|---|
| any member that is sent | not blank (`""` or whitespace → 400) |
| `phoneNumber` | E.164 `^\+[1-9]\d{7,14}$` |

Request (only the first name):

```json
{ "firstName": "Lucia" }
```

`200 MyProfile`, with every untouched field intact:

```json
{
  "profileId": "prof-082bc0c8-3f77-429c-bad2-8c10dbe77a79",
  "userId": "us-c114186a-bd8e-495b-b263-d5d224cd32e1",
  "status": "Active",
  "profilePictureUrl": null,
  "firstName": "Lucia",
  "lastName": "Quispe",
  "phoneNumber": "+51987654321",
  "dni": "69434009",
  "dateOfBirth": "1990-05-10",
  "street": "Av. Arequipa",
  "district": "Lince",
  "city": "Lima",
  "country": "PE",
  "postalCode": "15046"
}
```

| Status | `errorCode` | When |
|---|---|---|
| 400 | `VALIDATION_FAILED` | a sent member is blank (`detail`: `"<field> cannot be blank."`) or the phone is invalid (`detail`: `Invalid phone number: '…'`) |
| 404 | | no profile |
| 409 | `CONFLICT` | the profile is not `Active` (for example `Incomplete`: complete it first) |

```json
{
  "type": "https://tools.ietf.org/html/rfc9110#section-15.5.1",
  "title": "Bad Request",
  "status": 400,
  "detail": "Invalid phone number: '987654321'",
  "instance": "/api/v1/profiles/me/personal-data",
  "traceId": "00-9d005998780c2d7063c59de905fa13ca-ee709e1af0843ab7-02",
  "errorCode": "VALIDATION_FAILED"
}
```

```json
{
  "type": "https://tools.ietf.org/html/rfc9110#section-15.5.10",
  "title": "Conflict",
  "status": 409,
  "detail": "Profile 'prof-082bc0c8-3f77-429c-bad2-8c10dbe77a79' has invalid status. Expected 'Active', actual 'Incomplete'.",
  "instance": "/api/v1/profiles/me/personal-data",
  "traceId": "00-f4824141213687b1eb5fe0eebc64354e-6ea741d5e72a1061-02",
  "errorCode": "CONFLICT"
}
```

Rows damaged by the old defect (an `Active` profile whose `GET /profiles/me` returns 500) cannot be repaired through the API. See KL-02.

### `POST /api/v1/profiles/me/picture`

`multipart/form-data`, field **`file`**: a JPEG, PNG or WebP image (`.jpg`, `.jpeg`, `.png`, `.webp`) of at most **5 MB**. The
format is checked from the file's content (signature), not only its name or Content-Type, before anything is sent to Cloudinary.
`200 MyProfile`:

```json
{
  "profileId": "prof-36ea576d-c804-4a6a-8206-8d9852cce5c6",
  "userId": "us-a149d699-b890-477b-b2c1-e99fd35223ce",
  "status": "Active",
  "profilePictureUrl": "https://null-storage.local/electrolink/profiles/us-a149d699-b890-477b-b2c1-e99fd35223ce/avatar/prof-36ea576d-c804-4a6a-8206-8d9852cce5c6-d892af9e-e920-418d-b97e-5bc41559dd6b.png",
  "firstName": "Ana",
  "lastName": "Quispe",
  "phoneNumber": "+51987654321",
  "dni": "70000012",
  "dateOfBirth": "1990-05-10",
  "street": "Av. A",
  "district": "Lince",
  "city": "Lima",
  "country": "PE",
  "postalCode": "15046"
}
```

(The URL above comes from the disabled-storage provider; production returns a Cloudinary HTTPS URL.)
| Status | `errorCode` | `errors.file` | When |
|---|---|---|---|
| 400 | `VALIDATION_FAILED` | `REQUIRED` | no file or an empty file |
| 400 | `VALIDATION_FAILED` | `UNSUPPORTED_FORMAT` | not a JPEG, PNG or WebP image (content or extension) |
| 413 | `PAYLOAD_TOO_LARGE` | `TOO_LARGE` | more than 5 MB |
| 404 | | | no profile |
| 502 | `UPSTREAM_FAILURE` | | the storage provider failed |

### `POST /api/v1/profiles/me/photo/upload-url`

No body. `200`

```json
{
  "url": "https://api.cloudinary.com/v1_1/<cloud-name>/image/upload",
  "signature": "<sha1-hex>",
  "timestamp": 1795812867,
  "apiKey": "<cloudinary-api-key>",
  "folder": "electrolink/profiles/us-…/avatar",
  "allowedFormats": "jpg,jpeg,png,webp",
  "maxBytes": 5242880
}
```

(Values in angle brackets are placeholders; with storage disabled the API returns `null-storage.local` values of the same shape.)

Direct upload: `POST` multipart form data to `url` with the fields `file`, `api_key` (= `apiKey`), `timestamp`, `signature`,
`folder` and `allowed_formats` (= `allowedFormats`), **exactly** as returned: the signature covers `timestamp`, `folder` and
`allowed_formats`. Check the file against `maxBytes` before uploading (it is not a Cloudinary parameter). Then register the result
with `PUT /me/photo`.

### `PUT /api/v1/profiles/me/photo`

Registers a photo uploaded elsewhere: `{ providerId, publicUrl, format, sizeBytes }`. `format` must be jpg, jpeg, png or webp
(else 400 `errors.format = ["UNSUPPORTED_FORMAT"]`) and `sizeBytes` between 1 and 5242880 (else 400). `providerId` and `publicUrl` must be
non-empty; nothing else is validated. The previous file is deleted only if it lives in the user's own folder. `200 MyProfile`.

### `DELETE /api/v1/profiles/me/photo`

`204` (also when there is no photo).

### `POST /api/v1/profiles/me/deactivate`

Body `{ "reason": string (required), "notes"?: string }`. The profile must be `Active`. `204` + `X-Refreshed-Token`.
Errors: `404`, `409`.

### `POST /api/v1/profiles/me/reactivate`

No body. The profile must be `Deactivated`. `200 MyProfile` + `X-Refreshed-Token`. A `Suspended` profile cannot be reactivated (409).

```json
{
  "profileId": "prof-6f84e478-a43d-4d19-8e01-f50f1e50211e",
  "userId": "us-7f5bb011-0a63-4679-a262-b7d82742eb60",
  "status": "Active",
  "profilePictureUrl": null,
  "firstName": "Ana",
  "lastName": "Quispe",
  "phoneNumber": "+51987654321",
  "dni": "70000014",
  "dateOfBirth": "1990-05-10",
  "street": "Av. A",
  "district": "Lince",
  "city": "Lima",
  "country": "PE",
  "postalCode": "15046"
}
```

---

## Alert channel preference (US36)

Ranks the **external** channels used for alert fallback. The in-app feed is separate.

### `GET /api/v1/profiles/me/notification-channels`

`200`

```json
{
  "isConfigured": false,
  "primaryChannel": "EMAIL",
  "fallbackChannels": [
    "SMS",
    "WEBHOOK"
  ],
  "availableChannels": [
    "EMAIL",
    "SMS",
    "WEBHOOK"
  ],
  "updatedAtUtc": null
}
```

### `PUT /api/v1/profiles/me/notification-channels`

`{ "primaryChannel": "EMAIL"|"SMS"|"WEBHOOK", "fallbackChannels"?: string[] }`, with no repeats. Channels you omit are not ranked
and sort after the ranked ones.

```json
{
  "isConfigured": true,
  "primaryChannel": "EMAIL",
  "fallbackChannels": [
    "SMS"
  ],
  "availableChannels": [
    "EMAIL",
    "SMS",
    "WEBHOOK"
  ],
  "updatedAtUtc": "2026-11-27T20:54:27.457922Z"
}
```

```json
{
  "type": "https://tools.ietf.org/html/rfc9110#section-15.5.1",
  "title": "Bad Request",
  "status": 400,
  "detail": "primaryChannel must be one of EMAIL, SMS, WEBHOOK.",
  "instance": "/api/v1/profiles/me/notification-channels",
  "errorCode": "VALIDATION_FAILED",
  "traceId": "00-9354439341d058d5530696f471a39ad1-10f00088c42353d9-02"
}
```
