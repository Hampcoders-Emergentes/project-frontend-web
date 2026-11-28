# Cloudinary, email and SMS

## Cloudinary
Used **only for profile photos** (folder `electrolink/profiles/{userId}/avatar`).

- Supported path: `POST /api/v1/profiles/me/picture` (multipart `file`; the server uploads).
- Direct signed upload: `POST /api/v1/profiles/me/photo/upload-url` returns `url`, `apiKey`, `timestamp`, `signature`, `folder`,
  `allowedFormats` and `maxBytes`; post the file with exactly those values, then register it with `PUT /me/photo`
  ([profiles.md](../api/profiles/profiles.md#post-apiv1profilesmephotoupload-url)).
- Both paths accept only JPEG, PNG or WebP up to 5 MB (multipart uploads are checked by content).
- `ExternalProviders:FileStorage=disabled` returns fake `https://null-storage.local/…` URLs.
- Report PDFs, signatures and certificates are **not** in Cloudinary. Reports and signatures are stored in the database;
  `documentFileUrl` is a link you host yourself.

## Email
SMTP when `Email:Smtp:Host` is set; otherwise **LOG_ONLY** (nothing is sent). Affects password reset, alert email, manager
notices and demo-request mail.

## SMS
HTTP gateway when `Notifications:Sms:GatewayUrl` is set: `POST {"to","message","sender"}` with `Authorization: Bearer <ApiKey>`,
message = subject truncated to 320 characters. Otherwise **LOG_ONLY**.

A dispatch to a LOG_ONLY channel ends as **`SKIPPED_UNCONFIGURED`** (never `SENT`) and immediately activates the next fallback
tier. Check `GET /api/v1/notification-channels` on the deployment you target.

## Push notifications
**There are none.** No FCM, APNs or device-token endpoint exists.
