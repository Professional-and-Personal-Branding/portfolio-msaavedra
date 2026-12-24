# add-application-from-job-posting — Registrar la postulación en un paso desde la vacante

> Change **8 de 16** del plan del backoffice (`docs/backoffice/PROPUESTA-BACKOFFICE.md` § 3 hallazgo F1, § 4.3 «Postular en un paso desde la vacante», § 5 fila 8 y § 6). El owner aceptó todas las recomendaciones el 2026-12-23 (§ 9): P1 = A (los 16 changes en el orden de la § 5; del change 5 en adelante conviene entrar después del deploy 1.0.0, porque tocan backend o migraciones). La P9 (slug neutro) es del change 13, no de este. Se apila después de los changes 1 a 7. **Precondición: la rama del change 7**, `add-safe-delete-with-impact`, no su merge. Caso de prueba reservado: **TC-62**.

## Why

El flujo vacante → perfil → postulación está cortado y no deja rastro (F1, impacto alto). Verificado en `main` (`fd04b15`):

- **Sin vínculo de datos.** `Application` (`schema.prisma`, modelo `Application`) no tiene ninguna referencia a `JobPosting`, y `JobPosting` se declara «sin relaciones con otras tablas». Una vez creada la postulación no se sabe de qué vacante salió.
- **La vacante no lleva a la postulación.** `JobPostingIntakePage.tsx` solo ofrece **Crear borrador** y navega a `/admin/perfiles/{id}`. No hay ningún acceso a Postulaciones.
- **Postulaciones arranca en blanco.** `ApplicationsPage.tsx` abre el diálogo con `openDialog({})`: empresa, puesto, URL y portal se tipean otra vez aunque la vacante ya los tenga.
- **El enlace de seguimiento es un paso aparte.** Para que «Abierto el…» funcione hay que ir al constructor, pestaña Publicación, crear un enlace `MANUAL` y volver a Postulaciones a elegirlo en el selector Enlace. Si se salta ese paso, el envío sale sin atribución y «Por enlace» del Dashboard no sabe qué perfil funcionó para qué vacante.

Lo que llega al portafolio: cada envío sale con su `?via=`, así que las visitas a la ruta pública quedan atribuidas a una postulación concreta (tabla «Por enlace» y «Abierto el…»). Es la base del seguimiento del change 9 y de la versión enviada del change 14.

## What Changes

- **Orquestador** (D1, D2, D3): `RegisterApplicationUseCase` en `application-tracking`, con un solo `execute()`, expuesto en `POST /api/admin/applications/register`. Crea la `Application` en `DRAFT` y, si se pide, un enlace de seguimiento `MANUAL` del perfil elegido, ya asociado. Responde `{ created, application }`, con 201 si creó y 200 si repitió una registración anterior.
- **Sin importar repositorios ajenos** (D2, D3):
  - el enlace se emite por un puerto que `curated-profile` define y exporta, `SHARE_LINK_ISSUER`, implementado sobre el `CreateShareLinkUseCase` existente;
  - la vacante se lee con el lector propio de `application-tracking` (`ApplicationReferenceReader.findJobPosting`), como ya lee el perfil y el enlace;
  - `test/architecture.spec.ts` suma tres reglas con autocontrol (D13).
- **Idempotencia** (D4, D5):
  - el diálogo genera una `registrationKey` (UUID v4) al abrirse y la manda en cada intento;
  - la columna es `@unique`: un doble clic, un reintento manual después de reautenticar (los `POST` no se reenvían, change 5) o una carrera devuelven la misma postulación, sin un segundo enlace;
  - si una registración quedó a medias, repetirla completa lo que falta;
  - `shareLinkId @unique` sigue garantizando un enlace por postulación, pero por sí solo no evita un doble alta: cada clic emitiría un enlace nuevo (D4).
- **Orden y compensación** (D5): primero la postulación, después el enlace y por último el vínculo. Si el enlace no se puede emitir, se borra la postulación recién creada y se devuelve el error. No hay transacciones entre módulos.
- **Esquema** (D6): `Application.jobPostingId` opcional (`onDelete: SetNull`, con índice) y `Application.registrationKey` opcional y único. Es una migración aditiva, `add_application_job_posting`, segura en el `preDeployCommand`: dos columnas nulas, un índice, un índice único sobre valores nulos y una clave foránea.
- **Contrato** (D7):
  - `ApplicationOutput` suma `jobPosting: { id, title } | null`;
  - `POST /api/admin/applications` y el `PATCH` siguen sin aceptar `jobPostingId` ni `registrationKey` (400 por campo desconocido);
  - `openapi.json` y `api.d.ts` se regeneran.
- **Etiqueta y portal del enlace** (D8): la etiqueta es `«empresa · puesto»`, recortada a 80 caracteres con «…», y el portal es el de la postulación.
- **Entradas** (D9): el botón **Registrar postulación** aparece en la vacante abierta en `/admin/perfiles/desde-vacante` y en la pestaña Publicación del constructor. Las dos navegan a `/admin/postulaciones?nueva=1&vacante={id}` y `?nueva=1&perfil={id}`, respectivamente.
- **Diálogo precargado** (D10): `?nueva=1` abre el diálogo de alta.
  - Con `vacante`, precarga empresa, puesto, URL (`applyUrl` o `sourceUrl`) y portal (según la fuente). Con `perfil`, precarga el perfil.
  - «Crear enlace de seguimiento» aparece marcada cuando hay perfil. Con la casilla o con vacante, el estado queda fijo en *Por postular*.
  - Una vacante o un perfil inexistentes no bloquean el alta. Al cerrar, los tres parámetros salen de la URL y `?estado=` y `?q=` (change 3) se conservan.
- **Enlace listo para copiar** (D11): al crear, el diálogo pasa a un paso «Listo» con la URL de seguimiento (con `token` si el perfil es `PROTECTED`) y **Copiar enlace**. También intenta copiarla sola. Si el perfil es privado o está archivado, avisa que el enlace responde 404 hasta publicarlo.
- **Vacante en la edición y al borrarla** (D12):
  - el diálogo de edición muestra «Registrada desde la vacante *título*», con enlace a `?vacante={id}`;
  - la confirmación de borrar una vacante aclara que sus postulaciones se conservan sin el vínculo.
- **Auditoría** (D15): `a11y:check` suma `admin-registrar-postulacion`, el diálogo precargado con `?nueva=1&perfil=` sin enviar.
- **Manual** (D16): **TC-62 — Registrar la postulación desde la vacante**, con B12, B15 y B17 actualizados, una captura nueva y una regenerada.

## Non-goals

- **Vincular el perfil curado con la vacante de la que salió.** `CuratedProfile` no tiene `jobPostingId` y este change no lo agrega. Desde la vacante, el perfil se elige en el diálogo (pregunta abierta 1).
- **Perfil base sugerido, slug neutro y `PRIVATE` por defecto al crear desde una vacante.** Son del change 13 (P9 = A).
- **`nextActionAt`, «Para hacer hoy», cambio de estado desde la fila y regla del perfil frío.** Son del change 9.
- **Snapshot de lo enviado (`sentSnapshot`).** Es del change 14.
- **Una postulación por vacante.** `jobPostingId` no es único: la idempotencia es por registración y no por vacante (pregunta abierta 2).
- **Cambiar `jobPostingId` desde la API después de crear.** Solo lo fija el orquestador; el `PATCH` no lo acepta.
- **Rutas públicas, eventos de conversión o cualquier dato nuevo en la respuesta pública** (P10 = A).
- **Menú «Más» de Postulaciones y de vacantes.** Siguen como los dejan los changes 2 y 7.
- **Re-tematizar o tamaños táctiles de 44 px.** Son del change 16.

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `application-tracking`: ADDED *Registro de una postulación en un paso*, *Registro idempotente*, *Vínculo de la postulación con su vacante*, *Separación entre application-tracking y los módulos que orquesta*, *Diálogo de alta precargado desde la URL* y *Enlace listo para copiar al registrar*.
- `share-links`: ADDED *Emisión de un enlace para otro módulo*.
- `job-posting-intake`: ADDED *Registrar la postulación desde la vacante*.
- `curated-profile-builder`: ADDED *Registrar la postulación desde Publicación*.
- `data-persistence-seed`: ADDED *Migración aditiva del vínculo con la vacante*.
- `api-contract-types`: ADDED *Registro de postulaciones en el contrato generado*.
- `web-accessibility`: ADDED *La auditoría ve el registro de una postulación*.
- `platform-manual`: ADDED *Caso TC-62 de la postulación desde la vacante*.

## Impact

- **Base (`backend/prisma/`):** `schema.prisma` (`Application.jobPostingId`, `Application.registrationKey`, `JobPosting.applications` y el comentario de `JobPosting`) y la migración `<timestamp>_add_application_job_posting/migration.sql`.
- **Backend (`backend/src/`):**
  - `modules/curated-profile/application/ports/share-link-issuer.ts` (nuevo) y su adaptador `infrastructure/adapters/use-case-share-link-issuer.ts` sobre `CreateShareLinkUseCase`. Se exporta `SHARE_LINK_ISSUER` en `curated-profile.module.ts`.
  - `modules/application-tracking/`:
    - `domain/services/registration-label.ts` (puro);
    - `ApplicationReferenceReader.findJobPosting` y su adaptador Prisma de solo lectura;
    - en `ApplicationRepository`: `findByRegistrationKey`, `create` con `jobPostingId` y `registrationKey`, el error `RegistrationKeyTakenError` para el índice único, y la lectura de `jobPosting { id, title }` en la misma consulta;
    - `application/use-cases/register-application.use-case.ts` (nuevo) con su spec;
    - `RegisterApplicationDto` y la ruta `@Post('register')`;
    - el cableado en `application-tracking.module.ts`, que importa `CuratedProfileModule`.
  - Tests: `test/architecture.spec.ts` (tres reglas nuevas) y `test/admin-applications-register.e2e-spec.ts` (nuevo).
- **Contrato:** `backend/openapi.json` y `frontend/src/shared/types/api.d.ts`, regenerados.
- **Frontend (`frontend/src/features/backoffice/`):**
  - `applications/`: `ApplicationsPage.tsx` (lectura de `?nueva=1&vacante=&perfil=` y su limpieza), `ApplicationDialog.tsx` (modo registrar, casilla, paso «Listo», vacante en la edición), `application-form.ts` (mensajes nuevos), `registration-prefill.ts` (nuevo, puro) y `use-applications-api.ts` (`useRegisterApplication`).
  - `job-postings/JobPostingIntakePage.tsx`: el botón en `PostingSummary` y el texto de la confirmación de borrado.
  - `curated-profiles/ProfileBuilderPage.tsx`: el botón en Publicación.
- **Scripts:** `frontend/scripts/check-a11y.mjs` (una entrada) y `frontend/scripts/capture-manual.mjs` (una captura).
- **Docs:**
  - `docs/MANUAL.md` y `docs/manual/index.html`: TC-62, B12, B15, B17 y la suite § 6;
  - `docs/CHANGELOG.md`;
  - la lista de migraciones de `docs/DEPLOY-RAILWAY.md` (paso 3 y su checklist: de 15 a 16) y la tabla de `docs/DEPLOY-ARCHITECTURE.md` § 10;
  - `docs/backoffice/PROPUESTA-BACKOFFICE.md` § 5 (fila 8) y la línea del roadmap en `CLAUDE.md`, al archivar.
- **Sin cambios** en:
  - la ruta pública, el head, el sitemap y el JSON Resume;
  - `CuratedProfile` y `ShareLink` en el esquema;
  - el módulo `job-posting` en `backend/src`, salvo su comentario en el esquema;
  - `backend/scripts`, el arranque público (`perf:budget`), `frontend/src/test/setup.ts`, Caddy, la CSP y `package.json` (sin dependencias nuevas).
