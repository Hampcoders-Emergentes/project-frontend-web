# Cloudinary, email and SMS

## Cloudinary
Used for **profile photos** (folder `electrolink/profiles/{userId}/avatar`) and **anomaly report photos** (below).

- Supported path: `POST /api/v1/profiles/me/picture` (multipart `file`; the server uploads).
- Direct signed upload: `POST /api/v1/profiles/me/photo/upload-url` returns `url`, `apiKey`, `timestamp`, `signature`, `folder`,
  `allowedFormats` and `maxBytes`; post the file with exactly those values, then register it with `PUT /me/photo`
  ([profiles.md](../api/profiles/profiles.md#post-apiv1profilesmephotoupload-url)).
- Both paths accept only JPEG, PNG or WebP up to 5 MB (multipart uploads are checked by content).
- `ExternalProviders:FileStorage=disabled` returns fake `https://null-storage.local/…` URLs.
- Report PDFs, signatures and certificates are **not** in Cloudinary. Reports and signatures are stored in the database;
  `documentFileUrl` is a link you host yourself.

### Anomaly report photos
Mobile only; contract in [alerts.md](../api/monitoring/alerts.md#photos-of-an-anomaly-report).

- Folder `electrolink/stores/{storeId}/reports/{reportId}`, decided by the server. Each signature is bound to **one** `public_id`
  in that folder, `type=authenticated`, `allowed_formats=jpg,jpeg,png,webp`, `overwrite=false` and an incoming transformation
  (`c_limit,fl_force_strip,h_2560,w_2560`) that bounds the resolution and strips EXIF (GPS location included), IPTC and XMP before
  the file is stored. The API secret never leaves the server.
- Registration reads the asset through the Cloudinary Admin API: it must exist under the issued id, as an `authenticated` image,
  in an allowed format and at most 5 MB. Format, size and dimensions are taken from Cloudinary.
- **Private delivery.** `authenticated` assets have no public URL. `url` is a Cloudinary private download link with `expires_at`
  (at least 60 minutes, renewed on every read); `thumbnailUrl` is a signed delivery URL of a 400×300 rendition. A signed delivery URL
  cannot be altered (other sizes or other files) but **does not expire by itself**: time-limited thumbnails need Cloudinary's
  token-based authentication (not used).
- Unregistered uploads are deleted after about 2 hours; photos are deleted 365 days after their incident is resolved.
- Settings (`ReportPhotos` section): `UrlLifetimeMinutes` (60), `AttachWindowAfterResolutionHours` (24), `RetentionDays` (365,
  0 = keep forever), `IncomingTransformation`, `MaintenanceEnabled`, `MaintenanceIntervalMinutes` (30),
  `UnregisteredUploadGraceMinutes` (120). Uses the same `Cloudinary__*` credentials as profile photos.
- Without Cloudinary credentials, or with `ExternalProviders:FileStorage=disabled`, the photo endpoints answer
  `503 SERVICE_UNAVAILABLE` and reports keep working without photos.

## Email
SMTP when `Email:Smtp:Host` is set. Store alert emails (`EMAIL` routes) are otherwise relayed through **n8n**
(`notification.dispatch.requested`) when n8n is configured; with neither they are **LOG_ONLY** (nothing is sent). Password reset,
manager notices and demo-request mail still need SMTP.

## SMS
HTTP gateway when `Notifications:Sms:GatewayUrl` is set: `POST {"to","message","sender"}` with `Authorization: Bearer <ApiKey>`,
message = subject truncated to 320 characters. Otherwise store `SMS` routes go through **n8n** when it is configured, else **LOG_ONLY**.

A dispatch to a LOG_ONLY channel (no SMTP / SMS gateway and no n8n) ends as **`SKIPPED_UNCONFIGURED`** (never `SENT`) and immediately activates the next fallback
tier. Check `GET /api/v1/notification-channels` on the deployment you target.

## Push notifications
**There are none.** No FCM, APNs or device-token endpoint exists.
