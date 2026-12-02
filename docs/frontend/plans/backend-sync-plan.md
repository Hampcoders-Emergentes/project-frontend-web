# Plan: sincronizar el frontend con el backend `ade4187`

Fecha: 2026-11-30. Frontend en `develop` (último commit `81635b0`); backend `project-backend-api` en `ade4187`.

## 1. Punto de partida

- El build de desarrollo pasa y las pruebas también (52/52, 9 archivos). No detectan los cambios de contrato.
- Documentación: la copia del backend y la del frontend solo difieren en `integrations/signalr.md`, ya actualizado en el frontend.
- Código del backend contrastado:
  - **Rutas:** las que consume la web siguen existiendo en los controladores.
  - **Cuerpos de petición:** comparé vinculación, umbrales, protocolo de apagado, layout, turnos, horarios, presupuesto, reportes, checklist, certificados, notificaciones, firma, asignación y resolución. Por nombres de campo, **solo la vinculación de sensores envía un campo no admitido**. No comparé todos los tipos ni reglas de validación.
  - **Respuestas:** revisé paginación, vinculación, umbrales, pronóstico de costo, puntaje de cumplimiento, lecturas, red eléctrica y auditoría.
- No se probó nada contra una API en ejecución ni contra producción.

**Requisito de despliegue:** los cambios de contrato solo existen donde esté desplegado `ade4187` con la migración `DomainAuditLogReportJobsAndAnomalyCodes` y las anteriores (ver `KNOWN_LIMITATIONS.md`). El frontend adaptado no es compatible con un backend anterior: deben desplegarse coordinados.

## 2. Decisiones pendientes

`CLAUDE.md` deja fuera o contradice varias de estas funciones. Hay que decidirlas antes de las fases indicadas.

| # | Decisión | Recomendación | Bloquea |
|---|---|---|---|
| D1 | ¿Directorio de técnicos en la web? | **Sí.** Sin él no se puede asignar una alerta (US20) | Fase 2 |
| D2 | ¿Registro y listado de dispositivos? | **Sí.** Sin él no hay forma de obtener el `deviceId` en la web | Fase 2 |
| D3 | ¿Cuentas de trabajador (DNI + PIN) (US35)? | Sí; el backlog del backend las marca como Web | Fase 5 |
| D4 | ¿Completar y editar perfil, y preferencia de canal (US36)? | Sí para el alta y US36; foto y desactivación pueden esperar | Fase 5 |
| D5 | ¿Pantallas de suscripción y pago? | No por ahora; solo mostrar un mensaje claro ante `PLAN_LIMIT_REACHED` | Fase 2 |
| D6 | Revisión de D5 (2026-11-30) | Se añaden la pantalla de suscripción (`/settings/subscription`, pago solo en páginas de Stripe), la foto de perfil y las fotos de reportes en el detalle de alerta | Hecho |

Aprobaciones: no preveo dependencias nuevas.

## 3. Fases

Orden: roto → seguridad → flujos bloqueados → funciones nuevas. Tamaños relativos: S, M, L.

### Fase 0. Reglas y base (S)

1. Actualizar en `CLAUDE.md` las reglas que contradicen el backend: sobre de paginación, temperatura, desvinculación, carga de certificados, cuentas de trabajador, rutas públicas (registro), eventos y polling de alertas, logout. Aplicar D1–D5.
2. Revisar `scripts/generate-api-types.mjs` (`pnpm generate:api-types`) para ver si sirve para contrastar los DTOs con el OpenAPI de `ade4187`.
3. Levantar el backend local (`docker compose`, puerto 8080) con las migraciones.

**Listo cuando:** las reglas no bloquean las fases siguientes y hay una API local para verificar.

### Fase 1. Contratos rotos y alertas en vivo (M) — prioridad máxima

**1.1 Paginación** (`shared`)
- `shared/infrastructure/api/paging.ts`: un solo `PagedResponse<T> { items, page, pageSize, totalItems, totalPages }`; eliminar `HasMorePageResponse`.
- `toPage`: derivar `hasMore = page < totalPages` y `totalCount = totalItems`. Así las vistas no cambian.
- Actualizar los adaptadores de `stores`, `alerts`, `monitoring`, `compliance` y `audit`.
- No tocar `alerts/changes`: conserva su propio `hasMore`.
- Pruebas: `toPage` (primera, última y vacía) y carga de jerarquía con varias páginas.

**1.2 Anomalías**
- En `en.json` y `es.json`: cambiar `OVERVOLTAGE` por `VOLTAGE_SWELL` y añadir `HIGH_TEMPERATURE`.
- Usar el mismo mapa en el historial de mediciones (`equipment-monitoring.html:112` muestra el código crudo).
- Añadir texto de respaldo para códigos desconocidos.

**1.3 Alertas en vivo** (`alerts`)
- Escuchar `ReceiveAlertUpdated` en `ReceiveAlertAdapter`.
- Upsert por `id` con el mayor `sequence`; una alerta `RESOLVED` sale de las activas y actualiza el detalle abierto.
- Los pushes no deben avanzar el cursor. Hoy `withReceivedAlert` sí lo mueve; corregirlo y ajustar `alert.spec.ts`.
- Consultar `alerts/changes` cada ~30 s **también con el hub conectado**.
- Recalcular los contadores: hoy `mergeAlertChanges` no los actualiza y quedarían obsoletos con el polling. Definir si se releen desde `alerts/active` cuando hay cambios.
- Al reconectar: `JoinStore` y después sincronizar. Verificar el orden entre `stores` y `alerts`.
- Pruebas: push desordenado, resuelta, repetición, cursor y reinicio (`latestSequence < cursor`).

**Listo cuando:** se puede paginar en todas las listas y un reconocimiento hecho por un trabajador aparece sin recargar.

### Fase 2. Flujos bloqueados (L) — requiere D1 y D2

**2.1 Vinculación de sensores** (`stores`)
- Quitar `edgeDeviceId` de dominio, puerto, caso de uso, store, adaptador, assembler, formulario y traducciones. El backend rechaza campos desconocidos y solo acepta `deviceId`.
- Añadir desvinculación (`DELETE …/device-binding`) con confirmación; manejar `SENSOR_NOT_BOUND`. Quitar el texto de vinculación permanente.

**2.2 Dispositivos (D2)**
- Registrar, listar, dar de baja y rotar la clave (`/stores/{storeId}/devices`).
- Mostrar `deviceKey` al registrar/rotar y bajo demanda con "Ver clave" (`GET .../devices/{deviceId}/key`, auditado); solo en memoria, nunca en storage ni logs. `409` = no recuperable: ofrecer rotar.
- Reemplazar el campo libre `deviceId` por un selector de dispositivos activos.

**2.3 Técnicos y asignación (D1)**
- CRUD y disponibilidad del directorio. Definir en qué contexto vive y exponerlo a `alerts` con un puerto y una fachada.
- Selector en el diálogo de asignación; dejar de enviar `technicianName` (se ignora).
- Permitir reasignar: el backend admite cualquier estado salvo `RESOLVED`. Hoy `nextAlertAction` impone un flujo lineal.
- Ante `TECHNICIAN_UNAVAILABLE`, mostrar `alternatives`; ante `TECHNICIAN_ASSIGNED`, explicar por qué no se puede eliminar.
- `normalizeHttpError` debe exponer de forma segura las extensiones necesarias (`alternatives`, `lockedUntilUtc`) sin que la presentación lea `raw`.

**2.4 Límites de plan:** mensaje traducido para `PLAN_LIMIT_REACHED`.

**Listo cuando:** desde una tienda nueva se puede registrar un sensor, vincularlo, reemplazarlo y asignar una alerta solo con la web.

### Fase 3. Sesión y errores (S/M)

- Logout: `POST /auth/logout` con `{ refreshToken }` y limpieza local aunque falle.
- `423 ACCOUNT_LOCKED`: cuenta regresiva con `lockedUntilUtc` y enlace de recuperación.
- Tras cambiar la contraseña: avisar y pedir un nuevo inicio de sesión.
- Fallo de renovación: hoy se conserva la sesión ante red o `5xx`; la guía de JWT pide cerrarla ante cualquier respuesta distinta de `200`. Decidir y documentar. Como el token rota, evaluar el riesgo de reintentar uno ya usado.
- Añadir los `errorCode` nuevos y su tratamiento: `HAS_DEPENDENTS`, `SENSOR_BOUND`, `SENSOR_NOT_BOUND`, `ACTIVE_CRITICAL_ALERTS`, `ALERT_ALREADY_RESOLVED`, `PAYLOAD_TOO_LARGE`, entre otros. Hoy `423` y `413` caen en el tipo `validation`.
- Verificar la regla de contraseña de 8 a 128 caracteres en los formularios.

### Fase 4. Monitoreo, alertas y auditoría (L)

| Área | Trabajo | US |
|---|---|---|
| Umbrales | `warningTemperatureCelsius` y `maxTemperatureCelsius` (máximo > aviso), aviso con `isDefault`. No devolver `isDefault` ni `customizedAtUtc` en el PUT | US18 |
| Red y lecturas | `temperatureCelsius`; si es `null`, mostrar "—", nunca 0 | US16 |
| Detalle de alerta | `repeatCount`, `lastDetectedAtUtc`, `attachedReports`, `usesDefaultThresholds`; reconocida = "vista, no resuelta" | US17, US19 |
| Entregas | `GET …/alerts/{id}/deliveries` y aviso `noExternalRoute` | US17 |
| Trabajador de turno | `PUT …/on-duty-worker` con una sola fuente: turno o código y nombre; cuenta de trabajador si D3 | US23 |
| Notificaciones | `GET /notification-channels` y aviso en canales `LOG_ONLY`; no prometer entrega | US17, US36 |
| Auditoría | Nuevo modelo (`eventType`, `category`, `summary`, actor, destino, `changes`, `clientChannel`), filtros por categoría y evento, `includeReads`, estado `UNAUTHORIZED` | US41 |

### Fase 5. Gestión de tienda y cuenta (M/L) — D3 y D4

- Renombrar y eliminar tiendas, áreas y equipos; guiar el orden de borrado ante los `409`.
- Cuentas de trabajador: crear, renombrar, activar, desactivar, cambiar PIN y eliminar (D3). No registrar PIN ni DNI en logs.
- Perfil y preferencia de canal (D4). **Verificar en el backend** si crear tiendas o aplicar límites de plan exige un perfil completo; si es así, adelantar el alta a la fase 2.
- Verificar si la web debe mostrar el historial de relevos (`GET …/shifts/handover`, US13); no encontré esa llamada en el adaptador de `stores`.

### Fase 6. Analítica y cumplimiento (M/L)

| Función | Trabajo | US |
|---|---|---|
| Pronóstico | Avisos `isPreliminary` + `recommendedRequeryDate` e `isStaleTariff` + `tariffLastUpdatedUtc` | US27 |
| Reportes en cola | `report-jobs` de energía y OHS: sondeo cada 1–2 s, reintentos, `FAILED`, descarga. Detener al salir u ocultar la pestaña. Conservar el flujo síncrono hasta validar el nuevo | US28, US30 |
| Checklist | Mostrar `missingFields`; si se pidió enviar y vuelve `DRAFT`, no mostrar éxito | US31 |
| Certificados | Carga multipart (PDF/JPEG/PNG/WebP, ≤ 10 MB), sin fijar `Content-Type`; manejar `413` y `UNSUPPORTED_FORMAT`; conservar la opción por URL. Extender `ApiClient` para `FormData` y verificar `Idempotency-Key` | US32 |
| Puntaje | `sensorCoveragePercent`, `coverageWarning` y equipos sin supervisión. `coverageWarning` llega en inglés: componer el texto traducido con los datos | US33 |

### Fase 7. Documentación y cierre (S)

- `frontend-architecture.md`: paginación, vinculación, eventos, polling, logout, `423`, `errorCode`, registro, reportes en cola, `X-Device-Key` y enlaces a `guides/web-angular.md` (los dos que cita ya no existen).
- `CLAUDE.md`: revisión final.
- En el backend (con autorización, y luego sincronizar):
  - Copiar el `integrations/signalr.md` corregido.
  - `signalr-events.md`: añadir las reglas programadas a `ReceiveAlert` y el cambio de trabajador de turno a `ReceiveAlertUpdated`.
  - `DOC_DISCREPANCIES.md`: aún niega temperatura y bloqueo de cuenta y dice que el hub es solo para managers.
  - `README.md`: cita `0e39586` como fuente, anterior a `ade4187`.

## 4. En cada cambio

- Revisar el DTO en el código del backend además de la documentación.
- Textos en `en.json` y `es.json`.
- Estados de carga, vacío, error y datos obsoletos; accesibilidad.
- Pruebas de adaptadores con fixtures tomados del contrato nuevo, no solo de lógica interna.
- `pnpm build` y `pnpm test`, más una verificación manual contra la API local. `pnpm build` regenera `environment.generated.ts` a partir de `API_ORIGIN`.

## 5. Riesgos

| Riesgo | Mitigación |
|---|---|
| Frontend y backend desplegados en versiones distintas | Confirmar la versión de producción y publicar la fase 1 coordinada |
| SignalR sin backplane y envíos sin reintento | Polling de `alerts/changes` y aviso de datos obsoletos |
| Contadores de alertas desactualizados | Resolverlo en 1.3 |
| Las pruebas pasan con contratos viejos | Fixtures de contrato en cada adaptador |
| Crece el alcance (D1–D5) | Decidir antes de empezar la fase afectada |
| SMTP, SMS o Cloudinary sin configurar | Mostrar el estado real; sin almacenamiento, la URL de un certificado apunta a `null-storage.local` |

## 6. Fuera de este plan

Rutas de trabajador y de dispositivo, panel de cocina (reporte de anomalías, pausa, guía de emergencia), back office, landing y demo, Stripe (salvo que cambie D5), y cambios de contrato en el backend.

## 7. Primer entregable

Fase 0 (solo las reglas que afectan a la fase 1) y fase 1 completa. No depende de D1–D5.
