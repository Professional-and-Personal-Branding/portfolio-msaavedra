# add-sent-profile-snapshot — Versión enviada de cada postulación

> Change **14 de 16** del plan del backoffice (`docs/backoffice/PROPUESTA-BACKOFFICE.md` § 4.3 «Versión enviada», § 5 fila 14, § 6 y § 9). El owner aceptó todas las recomendaciones el 2026-12-23: **P7 = A** (incluida, con retención de 180 días) y P1 = A (los 16 changes en orden; del 5 en adelante, después del deploy 1.0.0). Funcionalmente depende del change 8, pero se apila sobre los changes 1 a 13. **Precondición: la rama del change 13**, `add-intake-smart-defaults`, no su merge. Caso de prueba reservado: **TC-68**.

## Why

El perfil curado es un documento vivo: el owner lo sigue mejorando después de postularse. Verificado en `main` (`fd04b15`) y en las specs de los changes 1 a 13:

- **No queda registro de lo que vio la empresa.** `Application` (`schema.prisma`) guarda empresa, puesto, estado, fechas y el vínculo con un perfil y un enlace, pero no el contenido del perfil al momento de postularse. Si el perfil cambió, preparar la entrevista con «lo que vieron» es imposible.
- **No se sabe qué cambió.** No hay forma de comparar el perfil de hoy con el que se envió. El owner tiene que acordarse de qué editó.
- **El exportador ya existe.** `ExportCuratedProfileResumeForAdminUseCase` (`add-json-resume-export`) arma el JSON Resume de lo guardado de un perfil por id, en un idioma, con el mismo composer que la ruta pública y sin registrar visitas. Hoy solo lo usa la ruta del panel.

Lo que llega al portafolio: el perfil curado público puede seguir mejorando sin perder lo que vio cada empresa, y el owner ve qué cambió desde el envío antes de cada entrevista. No hay superficie pública nueva.

## What Changes

- **Captura al pasar a *Postulada*** (D1, D2, D3):
  - cuando una postulación **entra** en `APPLIED` (alta con ese estado o transición desde `DRAFT`, `REJECTED` o `WITHDRAWN`), tiene perfil vinculado y no tiene una versión enviada vigente, se guarda `Application.sentSnapshot`: el JSON Resume del perfil, más el idioma, el id y el slug del perfil;
  - `sentSnapshotAt` guarda el momento de la captura;
  - se captura en la misma escritura que el cambio de estado.
- **Sin perfil no hay captura** (D2). Vincular un perfil después no captura; la UI lo explica.
- **Reabrir conserva la primera** (D3). Volver a `APPLIED` desde `REJECTED` o `WITHDRAWN` no pisa una versión enviada vigente. Solo captura de nuevo si la anterior se purgó o nunca existió.
- **Idioma** (D4): `sentLocale` (`es` o `en`) opcional en el alta y en el `PATCH`. Si falta, se usa el idioma de la vacante vinculada (change 8), si es `es` o `en`; si no, `es`.
- **Puerto exportado por `curated-profile`** (D5): `CURATED_PROFILE_RESUME_EXPORTER`, sobre `ExportCuratedProfileResumeForAdminUseCase`. Es el mismo patrón que `SHARE_LINK_ISSUER` (change 8): `application-tracking` importa solo el puerto.
- **Diff en el servidor** (D6): `GET /api/admin/applications/:id/sent-snapshot` devuelve lo enviado y la comparación con el perfil de hoy, en el mismo idioma. La comparación la arma una función pura, `diffSentResume`, por sección y por ítem, sin dependencias nuevas.
- **Contrato** (D7):
  - `ApplicationOutput` suma `sentSnapshot: { takenAt, purgedAt } | null`, sin el documento;
  - la ruta nueva tiene su respuesta tipada;
  - `openapi.json` y `api.d.ts` se regeneran.
- **Retención de 180 días** (D8, D9): `npm run sent-snapshots:purge` deja en nulo el documento de las postulaciones **cerradas** (`ACCEPTED`, `REJECTED` o `WITHDRAWN`) hace más de 180 días. Sella `sentSnapshotPurgedAt` y conserva la fila. Simula por defecto y `-- --apply` escribe, como `ai-runs:purge`. No mueve `updatedAt`.
- **Esquema** (D10): la migración aditiva `add_application_sent_snapshot` suma tres columnas nulas a `Application`.
- **Pantalla Postulaciones** (D11):
  - el diálogo de edición muestra «Versión enviada el …» con **Ver qué cambió**, o el aviso de purga;
  - al elegir *Postulada*, el diálogo ofrece el idioma de lo enviado y explica qué se va a guardar;
  - el menú de la fila (change 9) suma **Ver versión enviada**;
  - el diálogo **Versión enviada** lista los cambios por sección y permite **Descargar lo enviado**.
- **Privacidad** (D12): el sobre guardado tiene una lista blanca de claves. Lleva solo datos del propio owner: ni token de acceso, ni códigos de enlace, ni empresa, puesto o notas de la postulación.
- **Tamaño medido** (D13): el e2e mide el tamaño del sobre del perfil más grande sembrado y falla por encima de 64 KB.
- **Auditoría y manual** (D14, D15):
  - `a11y:check` suma `admin-version-enviada`, sin escrituras;
  - el manual suma **TC-68 — Ver la versión enviada de una postulación** y actualiza B15.

## Non-goals

- **Historial de versiones del contenido** (`ContentRevision`). Sigue diferido (§ 8 de la propuesta). Esto guarda una sola versión por postulación.
- **Varias versiones por postulación** o una por reapertura (D3, pregunta abierta 2).
- **Capturar a mano** («Guardar la versión de hoy como enviada») ni capturar al vincular un perfil después (pregunta abierta 3).
- **Capturar las postulaciones creadas directamente en *En entrevistas*, *Oferta* o un estado cerrado.** El envío ocurrió antes de registrarlas (D1).
- **Guardar el tema, el PDF o el HTML de la vista pública.** Lo enviado es el contenido en JSON Resume, no su presentación.
- **Borrar postulaciones por antigüedad.** La purga solo vacía el documento (pregunta abierta 1).
- **Purga perezosa o programada.** Es un comando a mano, como `ai-runs:purge`.
- **Diff de orden.** Mover un ítem sin cambiarlo no cuenta como cambio.
- **Columnas nuevas en el CSV** o cambios en el resumen y la franja del Dashboard.
- **Rutas públicas o datos nuevos en la respuesta pública** (P10 = A).
- **Re-tematizar o tamaños táctiles de 44 px.** Son del change 16.

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `application-tracking`: ADDED *Versión enviada al pasar a Postulada*, *Idioma de la versión enviada*, *Una sola versión enviada por postulación*, *Consulta de la versión enviada y su comparación*, *Comparación por sección e ítem*, *Versión enviada en la respuesta de una postulación*, *Purga de las versiones enviadas de postulaciones cerradas*, *Sobre de la versión enviada sin datos de terceros*, *Versión enviada en el diálogo de una postulación* y *Diálogo Versión enviada*.
- `json-resume-export`: ADDED *Exportación para otro módulo*.
- `data-persistence-seed`: ADDED *Migración aditiva de la versión enviada*.
- `api-contract-types`: ADDED *Versión enviada en el contrato generado*.
- `web-accessibility`: ADDED *La auditoría ve la versión enviada*.
- `platform-manual`: ADDED *Caso TC-68 de la versión enviada*.

## Impact

- **Base (`backend/prisma/`):** `schema.prisma` (`Application.sentSnapshot Json?`, `sentSnapshotAt DateTime?` y `sentSnapshotPurgedAt DateTime?`) y la migración `<timestamp>_add_application_sent_snapshot/migration.sql`.
- **Backend (`backend/src/`):**
  - `modules/curated-profile/`:
    - `application/ports/curated-profile-resume-exporter.ts` (nuevo);
    - `infrastructure/adapters/use-case-resume-exporter.ts` (nuevo), sobre `ExportCuratedProfileResumeForAdminUseCase`;
    - `curated-profile.module.ts` exporta `CURATED_PROFILE_RESUME_EXPORTER`.
  - `modules/application-tracking/`:
    - `domain/services/sent-snapshot.ts` (puro: `shouldTakeSentSnapshot` y `resolveSentLocale`);
    - la entidad (`sentSnapshotAt` y `sentSnapshotPurgedAt`);
    - `application/services/diff-sent-resume.ts` (puro) y `application/services/sent-snapshot-envelope.ts` (sobre y lectura con narrowing);
    - `CreateApplicationUseCase` y `UpdateApplicationUseCase` (captura), `GetSentSnapshotUseCase` y `PurgeSentSnapshotsUseCase` (nuevos);
    - `ApplicationReferenceReader.findJobPosting` lee también `language`;
    - en `ApplicationRepository`: la escritura del sobre, `findSentSnapshot` y `purgeSentSnapshots` (SQL crudo, sin mover `updatedAt`);
    - los DTO (`sentLocale`), `ApplicationResponse`, `SentSnapshotResponse` y la ruta `GET :id/sent-snapshot`.
  - Tests: los unitarios de cada pieza, `test/architecture.spec.ts` (sin reglas nuevas: la regla 2 del change 8 ya cubre el puerto), `test/admin-applications-sent-snapshot.e2e-spec.ts` (nuevo) y `test/sent-snapshots-purge.spec.ts` (nuevo).
- **Scripts y comandos:** `backend/scripts/sent-snapshots-purge.ts` (nuevo) y `"sent-snapshots:purge"` en `backend/package.json`, sin dependencias nuevas.
- **Contrato:** `backend/openapi.json` y `frontend/src/shared/types/api.d.ts`, regenerados.
- **Frontend (`frontend/src/features/backoffice/applications/`):**
  - `SentSnapshotDialog.tsx` (nuevo) y `sent-snapshot-labels.ts` (nuevo, puro: nombres de secciones y campos, nombre del archivo);
  - `ApplicationDialog.tsx` y `application-form.ts` (idioma de lo enviado, línea de la versión enviada);
  - `ApplicationRowMenu.tsx` (change 9: **Ver versión enviada**);
  - `use-applications-api.ts` (`useSentSnapshot`).
- **Scripts del frontend:** `frontend/scripts/check-a11y.mjs` (una entrada; la postulación `APPLIED` de prueba con perfil) y `frontend/scripts/capture-manual.mjs` (una captura).
- **Docs:**
  - `docs/MANUAL.md` y `docs/manual/index.html`: TC-68, B15 y la suite § 6;
  - `docs/CHANGELOG.md`;
  - `docs/DEPLOY-RAILWAY.md`: la lista de migraciones (de 18 a 19), la tabla de operación mensual y el bloque de comandos;
  - `docs/DEPLOY-ARCHITECTURE.md` § 10;
  - `CLAUDE.md`: el comando en «Comandos esperados» y, al archivar, la línea del roadmap;
  - `docs/backoffice/PROPUESTA-BACKOFFICE.md` § 5 (fila 14), al archivar.
- **Sin cambios** en:
  - la ruta pública, el head, el sitemap, `resume.json` público y del panel (mismo documento, mismas cabeceras);
  - `CuratedProfile`, `ShareLink`, `ProfileView` y `JobPosting` en el esquema;
  - el seed y los datos de ejemplo;
  - el CSV de postulaciones, `/summary` y el Dashboard;
  - el arranque público (`perf:budget`), `frontend/src/test/setup.ts`, Caddy, la CSP y las dependencias de `package.json`.
