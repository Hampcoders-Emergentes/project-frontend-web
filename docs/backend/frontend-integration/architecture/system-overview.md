# System topology

```mermaid
flowchart LR
  W["Angular web (Vercel)<br/>MANAGER"] -- "REST + JWT" --> API
  W <-- "SignalR /hubs/alerts" --> API
  M["Flutter mobile<br/>WORKER"] -- "REST + JWT" --> API
  M <-- "SignalR /hubs/alerts (own store)" --> API
  E["ESP32 / Wokwi"] -- "HTTPS + X-Device-Key" --> API
  API["ASP.NET Core modular monolith<br/>(Railway, one container)"] --> DB[("PostgreSQL<br/>one schema per context group")]
  API -- "signed outbox webhooks" --> N8N["n8n"]
  N8N -- "X-Internal-Key: alerts/dispatch" --> API
  API <--> STRIPE["Stripe"]
  API --> CDN["Cloudinary<br/>(profile photos)"]
  API --> SMTP["SMTP (optional)"]
  API --> SMS["SMS gateway (optional)"]
  API --> HOOK["Third-party webhooks (optional)"]
```

External services depend on deployment configuration. The repository does not show which ones are enabled on Railway.

- One process, one `ElectroLinkDbContext`, ten bounded contexts, in-process MediatR events, a transactional outbox for n8n.
- Migrations run on startup. Health: `GET /health` → `Healthy`.
- API docs: `/scalar/v1`; spec: `/openapi/v1.json`. The spec is less precise than these documents (error bodies, anonymous response types).
- Technicians are outside the system: records in the database, contacted by n8n workflows.

## Web vs Mobile split

| Concern | Web (`project-frontend-web`) | Mobile (`project-frontend-mobile`) |
|---|---|---|
| User | Store manager/owner (`Manager`); `Admin`/`SuperAdmin` for back office | Kitchen worker (`Worker`) |
| Sign-in | email + password | DNI + 4-digit PIN |
| API surface | everything except `/workers/me/**` and device routes | `/workers/me/**` (6 endpoints) + auth + `/hubs/alerts` (own store) |
| Real-time | SignalR (`JoinStore`) + `/changes` | SignalR (own store, joined on connect) + `/workers/me/alerts/active`; no push in the background |
| Stores | all owned stores (plan limit) | the one store in the token |
| Writes | full management | anomaly report, shift handover |
| Technician | manages the directory and assigns alerts | **no technician mode** |

A kitchen wall panel that needs safety status, protocols, the guide or touch pause is a **web client signed in as the manager**;
the API has no worker or kiosk equivalent.
