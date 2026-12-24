# add-application-follow-up — Seguimiento de postulaciones: «Para hacer hoy»

> Change **9 de 16** del plan del backoffice (`docs/backoffice/PROPUESTA-BACKOFFICE.md` § 4.3 «Seguimiento: Para hacer hoy», § 5 fila 9 y § 8). El owner aceptó todas las recomendaciones el 2026-12-23 (§ 9): P1 = A (los 16 changes en orden; del 5 en adelante, después del deploy 1.0.0). Las notificaciones por email siguen esperando la pregunta 13 de `docs/PROPUESTA-FEATURES.md` (§ 3.3 y § 8 de la propuesta) y **no** van acá. Se apila después de los changes 1 a 8. **Precondición: la rama del change 8**, `add-application-from-job-posting`, no su merge. Caso de prueba reservado: **TC-63**.

## Why

Postulaciones registra procesos, pero no ayuda a moverlos. Verificado en `main` (`fd04b15`) y en las specs de los changes 1 a 8:

- **No hay recordatorios.** `Application` (`schema.prisma`) tiene `statusChangedAt` y `appliedAt`, pero no hay ningún campo para «cuándo vuelvo a mirar esto». El owner tiene que acordarse de cada proceso o anotarlo afuera.
- **No se ve lo que está quieto.** Una postulación que lleva tres semanas en *Postulada* se ve igual que una de ayer. El dato existe (`statusChangedAt`), pero nada lo usa.
- **La apertura del enlace no dispara nada.** La fila muestra «Abierto el…» con la **primera** apertura humana (`firstOpenedAt`). Que la empresa haya vuelto a abrir el perfil hace dos días, después de la postulación, es la mejor señal para escribirle, y hoy pasa desapercibida (`lastOpenedAt` viaja en la respuesta y no se muestra).
- **Cambiar de estado cuesta tres pasos.** Hay que abrir el diálogo, elegir el estado y guardar. La transición más común (*Postulada* → *En entrevistas*) es un solo dato.
- **Los perfiles que no visita nadie siguen publicados.** Un perfil `PUBLIC` y listado que nadie abrió en un mes ocupa lugar en la home y en el sitemap sin aportar. La revisión de consistencia no mira visitas.

Lo que llega al portafolio: las visitas a la ruta pública (`ProfileView` `HUMAN`) pasan a ser acciones del owner («La abrieron hace 2 días», «Para hacer hoy»), y la regla del perfil frío propone archivar lo que no rinde, lo que limpia la home y el sitemap. No hay superficie pública nueva.

## What Changes

- **Próxima acción** (D1, D2): `Application.nextActionAt`, una fecha `AAAA-MM-DD` opcional.
  - Se edita en el diálogo con los atajos **En 3 días**, **En 1 semana** y **Quitar**, y desde la fila.
  - Solo existe en procesos activos. Pasar a *Aceptada*, *Rechazada* o *Retirada* la deja vacía en la misma escritura; pedirla en uno de esos estados da 400.
  - Puede estar en el pasado (vencida). No puede pasar de un año después del día UTC del reloj.
- **Regla pura `isStale(status, statusChangedAt, now)`** (D3) en el dominio de `application-tracking`: *Por postular* 7 días sin cambio de estado, *Postulada* 14, *En entrevistas* 10 y *Oferta* 5; los estados cerrados nunca. Cada postulación de la API trae `stale`.
- **«Para hoy» en el calendario del owner** (D4): vence si `nextActionAt` es hoy o antes, según el día local del navegador, como ya hace el panel con `localToday`.
- **Pantalla Postulaciones** (D5 a D8):
  - una columna **Seguimiento** con la próxima acción («Hoy», «Vencida el …» o la fecha), la insignia **Estancada** y «La abrieron hace N días» cuando la última apertura humana es posterior a `appliedAt`;
  - el bloque **Para hacer hoy** con los conteos y accesos a cada filtro;
  - el filtro **Seguimiento** (`?seguimiento=hoy|estancadas`) en la barra del change 3;
  - un menú por fila, **Seguimiento de <empresa>**, para pasar a los estados de `nextStatuses` y posponer la próxima acción con el mismo `PATCH`. Pasar a *Aceptada* pide confirmación porque es final.
- **Regla del perfil frío** (D9, D10): el código `curated.no-recent-views` (sugerencia) para un perfil curado no archivado, `PUBLIC`, listado, que no es la home, creado hace más de 30 días y sin visitas `HUMAN` en los últimos 30 días.
  - Va **solo** en `GET /api/admin/consistency` (Revisión). `npm run cv:lint` no cambia, porque corre sin base, sobre el archivo del seed, y ahí no hay visitas ni fechas de alta.
  - El catálogo pasa de 14 a 15 códigos, separado en **reglas de contenido** (14, las de `cv:lint`) y **reglas de actividad** (1).
  - La visita se cuenta con un método nuevo del puerto de `analytics`, `countHumanViewsByProfileSince`: un `groupBy` y ninguna escritura.
- **Esquema** (D11): una migración aditiva, `add_application_next_action`, con una sola columna nula. Corre en el `preDeployCommand`.
- **Contrato** (D12): `ApplicationOutput` suma `nextActionAt` y `stale`; el alta y el `PATCH` aceptan `nextActionAt`; `CvIssueCode` suma un valor. `openapi.json` y `api.d.ts` se regeneran.
- **Auditoría y manual** (D13, D14): `a11y:check` suma `admin-postulaciones-seguimiento`, con el menú de la fila abierto y sin escrituras. El manual suma **TC-63 — Seguimiento de postulaciones: Para hacer hoy** y actualiza B15 y B16.

## Non-goals

- **Notificaciones por email, push o calendario.** Siguen esperando la pregunta 13 (§ 3.3 de la propuesta). «Para hacer hoy» cubre la necesidad dentro del panel.
- **Texto de la próxima acción** («llamar a RR. HH.»). Va en **Notas**, que ya existe y ya advierte que no se guarden datos de contacto.
- **Umbrales de estancamiento configurables desde el panel.** Son constantes del dominio (pregunta abierta 1).
- **Columnas nuevas en el CSV** y cambios en el resumen (`/summary`) o en la franja del Dashboard.
- **Archivar desde Revisión.** El hallazgo enlaza al perfil, como los demás; archivar sigue en la pestaña Publicación.
- **La regla del perfil frío en `cv:lint`** (D10).
- **Aviso de una segunda postulación a la misma vacante** (pregunta abierta 2 de `add-application-from-job-posting`). Queda como pregunta abierta 2 de este change.
- **Rutas públicas o datos nuevos en la respuesta pública** (P10 = A).
- **Re-tematizar o tamaños táctiles de 44 px.** Son del change 16.

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `application-tracking`: ADDED *Próxima acción de una postulación*, *Postulación estancada*, *Columna Seguimiento en Postulaciones*, *Filtro de seguimiento en la URL*, *Bloque Para hacer hoy*, *Seguimiento desde la fila* y *Próxima acción en el diálogo*.
- `cv-consistency`: ADDED *Perfil público sin visitas recientes* y *Reglas de actividad solo en el panel*; MODIFIED *Revisión del CV desde la línea de comandos* (corre las reglas de contenido).
- `data-persistence-seed`: ADDED *Migración aditiva de la próxima acción*.
- `api-contract-types`: ADDED *Seguimiento de postulaciones en el contrato generado*.
- `web-accessibility`: ADDED *La auditoría ve el seguimiento de una postulación*.
- `platform-manual`: ADDED *Caso TC-63 del seguimiento de postulaciones*.

## Impact

- **Base (`backend/prisma/`):** `schema.prisma` (`Application.nextActionAt DateTime? @db.Date`) y la migración `<timestamp>_add_application_next_action/migration.sql`.
- **Backend (`backend/src/`):**
  - `modules/application-tracking/`:
    - `domain/application-status.ts` (`CLOSED_APPLICATION_STATUSES` y `STALE_AFTER_DAYS`);
    - `domain/services/is-stale.ts` y `domain/services/next-action-at.ts` (puros, con specs);
    - la entidad (`nextActionAt`, `withNextActionAt` y el vaciado en `transitionTo`) y `buildNewApplication`;
    - los casos de uso (el reloj llega a `buildApplicationOutputs`), el mapper, `ApplicationOutput`, los DTO, `docs/application.response.ts` y `prisma-application.repository.ts`.
  - `modules/cv-consistency/`:
    - `domain/cv-issue.ts` (`CV_CONTENT_ISSUE_CODES`, `CV_ACTIVITY_ISSUE_CODES` y `curated.no-recent-views`);
    - `domain/cv-activity.ts` y `domain/rules/no-recent-views.rule.ts` (puros);
    - `application/build-cv-report.ts` (actividad opcional), `cv-issue-messages.ts` y el caso de uso;
    - `cv-consistency.module.ts` (importa `AnalyticsModule`).
  - `modules/analytics/`: `countHumanViewsByProfileSince` en el puerto y en `PrismaProfileViewRepository`.
  - Tests: los unitarios de cada pieza, `test/admin-applications-follow-up.e2e-spec.ts` (nuevo) y casos nuevos en `test/cv-consistency.e2e-spec.ts`.
- **Contrato:** `backend/openapi.json` y `frontend/src/shared/types/api.d.ts`, regenerados.
- **Frontend (`frontend/src/features/backoffice/applications/`):**
  - `follow-up.ts` (nuevo, puro: vencimiento, estancadas, apertura posterior, filtro y orden);
  - `ApplicationsPage.tsx` (columna, bloque, filtro y menú de la fila);
  - `ApplicationRowMenu.tsx` (nuevo);
  - `ApplicationDialog.tsx`, `application-form.ts` (campo y mensajes);
  - `application-status.ts` (opciones del filtro) y `use-applications-api.ts` (mutación parcial).
- **Scripts:** `frontend/scripts/check-a11y.mjs` (una entrada y `nextActionAt` en las postulaciones de prueba) y `frontend/scripts/capture-manual.mjs` (una captura y `nextActionAt` en *Atlas Demo*).
- **Docs:**
  - `docs/MANUAL.md` y `docs/manual/index.html`: TC-63, B15, B16 (15 reglas) y la suite § 6;
  - `docs/CHANGELOG.md`;
  - la lista de migraciones de `docs/DEPLOY-RAILWAY.md` (de 16 a 17) y la tabla de `docs/DEPLOY-ARCHITECTURE.md` § 10;
  - `docs/backoffice/PROPUESTA-BACKOFFICE.md` § 5 (fila 9) y la línea del roadmap en `CLAUDE.md`, al archivar.
- **Sin cambios** en:
  - `backend/scripts` (`cv:lint` y su salida), el seed y los datos de ejemplo;
  - la ruta pública, el head, el sitemap, el JSON Resume y el CSV de postulaciones;
  - `CuratedProfile`, `ShareLink` y `ProfileView` en el esquema;
  - el arranque público (`perf:budget`), `frontend/src/test/setup.ts`, Caddy, la CSP y `package.json` (sin dependencias nuevas).
