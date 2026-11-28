# Canonical schemas

JSON Schema 2020-12, hand-written from the C# resources (the API does not generate them):
`alert`, `reading` (device request), `store`, `equipment`, `user-session`, `paginated-result`.
Language models: [typescript/models.ts](typescript/models.ts), [dart/models.dart](dart/models.dart).

- Responses can gain members, so do not set `additionalProperties: false` on them. Many request bodies **do** reject unknown members.
- Treat enum values as open and keep a fallback for unknown strings.
- Date-times are UTC ISO-8601 with up to 7 fraction digits.
- The measurement **response** is a different shape from the `reading` request: see `Measurement` in the models.
