# ElectroLink Web Application Instructions

## Scope

This repository is the Angular web application for ElectroLink's store-manager persona. It serves authenticated IAM users who own one or more stores and manage kitchen electrical-safety monitoring: the store -> area -> equipment hierarchy, sensor binding, electrical thresholds, shutdown protocols, dashboard and grid status, telemetry, alerts, energy analytics, OHS compliance, shift roster, floor-plan layout, notification preferences, and the store audit log.

Backlog coverage: US08, US12, US16-US41. Backend technical dependencies: TS02, TS04, TS05, TS06. The authoritative API behaviour is documented in `docs/backend/frontend-integration/`; `docs/backend/product-backlog.md` is the source for story intent.

Out of scope - do not add code, routes, components, abstractions, or documentation for:

- The public landing/marketing site (US01-US07) and the demo/contact form.
- The kitchen touch panel (US09-US11, US13-US15, US42): anomaly reporting, audible alarms, safe-to-clean checks, handover logging, emergency guides, panel pause.
- Homeowner, company, and technician marketplace clients; service requests, matching, execution, reviews, technician catalogues and inventory.
- The back-office/admin console, staff-member management, and subscription/billing screens (no store-web story).
- Edge gateways, ESP32 firmware, MQTT, telemetry ingestion, relay control, and local-network tools.
- Backend implementation or changes to backend contracts.

There is no store-manager `AccessRole`. A store manager is any active authenticated IAM user who created a store. Ownership is enforced by the API; the web app must not invent roles or permissions.

## Architecture

DDD and Hexagonal Architecture per bounded context, standalone components, signals, strict TypeScript, lazy feature routes, `en`/`es` i18n.

```text
src/app/<context>/{domain,application,infrastructure,presentation}
```

| Topic | Source of truth |
|---|---|
| Layers, dependencies, naming, API boundaries | `.claude/rules/architecture.md` |
| UI, accessibility, responsive behavior, data-quality states | `.claude/rules/angular-web-ui.md` |
| Shared code | `.claude/rules/shared.md` |
| Cross-context integration | `.claude/rules/bounded-contexts.md` |
| Flows, stores, errors, auth/session, realtime | `docs/frontend/architecture/frontend-architecture.md` |
| API contracts and backend limitations | `docs/backend/frontend-integration/` |

## Web bounded contexts

| Folder | Bounded context | Web responsibility |
|---|---|---|
| `iam` | Identity and session | Sign-in, token refresh, session restoration, password recovery/reset, change password, sign-out |


`shared` contains only reusable, context-agnostic code. Business logic never moves to `shared` because a single screen or context reuses it.

## Before modifying code

1. Identify the owning bounded context and confirm the requirement is in store-web scope and backed by a user story or an explicit request.
2. Inspect the existing routes, views, components, stores, use cases, contracts, ports, adapters, providers, translations, and tests.
3. Reuse the closest existing pattern and change the fewest layers needed.
4. Do not invent API contracts, domain states, permissions, or business rules. Do not infer endpoints, fields, or enums from story text; verify them in `docs/backend/frontend-integration/`.

Ask for clarification when ambiguity changes context ownership, authorization, API contracts, domain state transitions, data ownership, or the web/panel/mobile/Edge/backend split.

## Global rules

- Use only the Angular, TypeScript, and package versions pinned in `package.json`.
- Add, remove, or update dependencies, Angular Material, UI libraries, CSS frameworks, or Tailwind plugins only with approval.
- Do not modify environment configuration, global providers, authentication behavior, or shared primitives unless the task requires it.
- Do not modify generated files.
- Do not use `any`; prefer `unknown` and narrow it safely.
- Do not make unrelated refactors or create abstractions before a concrete reuse need exists.

## Internationalization

- English (`en`, fallback) and Spanish (`es`), in `public/assets/i18n/en.json` and `public/assets/i18n/es.json`, loaded through `@ngx-translate`.
- Every user-facing string is translated and added to both files in the same change: copy, labels, validation errors, buttons, placeholders, empty/loading/error/stale/partial states, toasts, dialogs, tooltips, titles, chart labels, and ARIA labels.
- Keys are organized by bounded context and feature.
- Keep the existing Spanish locale naming; do not introduce `es-419` unless the i18n configuration supports it.

## Completion report

Report: files created or modified; bounded context and layers affected; behavior implemented; architectural decisions; validation commands actually executed with results; tests added, updated, skipped, or not run; known limitations, assumptions, or pending backend dependencies. Never claim validation or tests passed unless they were run successfully.
