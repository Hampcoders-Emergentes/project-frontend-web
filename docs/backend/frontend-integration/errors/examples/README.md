# Error examples

Captured from a local Docker run with synthetic data. `traceId` values are from that run. The refresh and profile-PATCH samples
were captured from the HTTP integration-test host (same pipeline, PostgreSQL 16) after the KL-01/KL-02 fixes.
The `Content-Type` shown for those samples is the usual problem+json one and was not captured.
A JWT-expiry sample was not captured. By code, the IAM middleware answers an expired token like any invalid one (`401-invalid-or-expired-token.json`).

| File | Request |
|---|---|
| [400-validation-required-fields.json](400-validation-required-fields.json) | `POST /api/v1/auth/sign-up` |
| [400-validation-out-of-range.json](400-validation-out-of-range.json) | `PUT /api/v1/stores/store-ec1e31c3e4704ba6bee65434936a4236/areas/area-154473f775144d83a1d1b6982188a171/equipment/equipment-69f2ebdc433c4232bf5cca870f99514a/thresholds` |
| [400-unknown-json-member.json](400-unknown-json-member.json) | `POST /api/v1/stores` |
| [400-malformed-json.json](400-malformed-json.json) | `POST /api/v1/stores` |
| [400-domain-rule.json](400-domain-rule.json) | `PUT /api/v1/stores/store-ec1e31c3e4704ba6bee65434936a4236/areas/area-154473f775144d83a1d1b6982188a171/equipment/equipment-69f2ebdc433c4232bf5cca870f99514a/thresholds` |
| [400-email-already-registered.json](400-email-already-registered.json) | `POST /api/v1/auth/sign-up` |
| [400-password-rejected.json](400-password-rejected.json) | `POST /api/v1/auth/reset-password` |
| [400-telemetry-future-timestamp.json](400-telemetry-future-timestamp.json) | `POST /api/v1/devices/me/readings` |
| [400-refresh-token-required.json](400-refresh-token-required.json) | `POST /api/v1/auth/refresh` |
| [401-missing-token.json](401-missing-token.json) | `GET /api/v1/stores` |
| [401-invalid-or-expired-token.json](401-invalid-or-expired-token.json) | `GET /api/v1/stores` |
| [401-invalid-dni-or-pin.json](401-invalid-dni-or-pin.json) | `POST /api/v1/auth/worker/sign-in` |
| [401-invalid-manager-credentials.json](401-invalid-manager-credentials.json) | `POST /api/v1/auth/sign-in` |
| [401-refresh-token-reused.json](401-refresh-token-reused.json) | `POST /api/v1/auth/refresh` |
| [401-device-key-invalid.json](401-device-key-invalid.json) | `POST /api/v1/devices/me/heartbeat` |
| [401-internal-key-invalid.json](401-internal-key-invalid.json) | `POST /api/v1/alerts/dispatch` |
| [403-worker-on-manager-endpoint.json](403-worker-on-manager-endpoint.json) | `GET /api/v1/stores/store-ec1e31c3e4704ba6bee65434936a4236` |
| [403-manager-on-worker-endpoint.json](403-manager-on-worker-endpoint.json) | `GET /api/v1/workers/me` |
| [403-account-not-active.json](403-account-not-active.json) | `GET /api/v1/workers/me` |
| [404-store-not-found.json](404-store-not-found.json) | `GET /api/v1/stores/store-00000000000000000000000000000000` |
| [404-route-not-found.json](404-route-not-found.json) | `GET /api/v1/nope` |
| [405-method-not-allowed.json](405-method-not-allowed.json) | `DELETE /api/v1/stores` |
| [409-plan-limit-reached.json](409-plan-limit-reached.json) | `POST /api/v1/stores` |
| [409-technician-unavailable.json](409-technician-unavailable.json) | `POST /api/v1/alerts/alert-86cd08ac7acc0187f97a98fdcc512f9551917961074586ff896cf4325b5ca483/assign` |
| [409-alert-already-resolved.json](409-alert-already-resolved.json) | `POST /api/v1/alerts/alert-86cd08ac7acc0187f97a98fdcc512f9551917961074586ff896cf4325b5ca483/assign` |
| [409-device-not-linked.json](409-device-not-linked.json) | `GET /api/v1/devices/me/thresholds` |
| [409-reading-conflict.json](409-reading-conflict.json) | `POST /api/v1/devices/me/readings` |
| [409-profile-not-active.json](409-profile-not-active.json) | `PATCH /api/v1/profiles/me/personal-data` |
| [409-worker-already-registered.json](409-worker-already-registered.json) | `POST /api/v1/stores/store-ec1e31c3e4704ba6bee65434936a4236/workers` |
| [415-unsupported-media-type.json](415-unsupported-media-type.json) | `POST /api/v1/stores` |
| [422-idempotency-key-reuse.json](422-idempotency-key-reuse.json) | `POST /api/v1/contact-requests` |
| [423-account-locked.json](423-account-locked.json) | `POST /api/v1/auth/worker/sign-in` |
| [429-rate-limited.json](429-rate-limited.json) | `POST /api/v1/contact-requests` |
| [503-stripe-webhook-not-configured.json](503-stripe-webhook-not-configured.json) | `POST /api/v1/webhooks/stripe` |
