# add-intake-smart-defaults — Defaults al crear un perfil desde una vacante

> Change **13 de 16** del plan del backoffice (`docs/backoffice/PROPUESTA-BACKOFFICE.md` § 4.3 «Defaults al crear desde una vacante», § 5 fila 13, § 6 y § 9). El owner aceptó todas las recomendaciones el 2026-12-23: **P9 = A** (slug neutro, por rol o tecnología, nunca con la empresa). Hereda del change 8 (`add-application-from-job-posting`, pregunta abierta 1, opción C) la decisión de sumar `CuratedProfile.sourceJobPostingId` acá. Se apila sobre los changes 1 a 12. **Precondición: la rama del change 12**, `add-dashboard-profile-filter`, no su merge. Caso de prueba reservado: **TC-67**.

## Why

Crear un perfil desde una vacante hoy arranca de cero y deja rastro de la empresa. Verificado en `main` (`fd04b15`):

- **El slug nombra a la empresa.** `CreateCuratedProfileFromJobPostingUseCase` arma el slug con `slugifyDraft(posting.company, posting.title)` (por ejemplo `acme-ejemplo-backend-engineer`), y la sugerencia de `job-posting` devuelve la misma base en `suggestedSlugBase`. El slug viaja en cada enlace que se comparte: quien lo vea sabe a qué empresa se postuló el owner (§ 6, riesgo del juez). La ayuda de la pantalla lo dice: «Si lo dejás vacío, se arma con la empresa y el puesto.»
- **El borrador no hereda nada.** Nace con layout `classic`, secciones por defecto, sin tema ni overrides. El owner rehace en el constructor un orden, un tema y unas exclusiones que ya probó en otro perfil para un puesto parecido.
- **El perfil no recuerda su vacante.** El caso de uso dice que «el perfil no guarda ningún vínculo con ella» (D21 de `add-job-posting-intake`). Desde Publicación, **Registrar postulación** (change 8) precarga solo el perfil; desde la vacante, solo la vacante. El owner tiene que volver a elegir la otra punta.

Ya está bien y se conserva: el título sale de `JobPosting.title` y el borrador nace `PRIVATE`, `listed: false` y sin token.

Lo que llega al portafolio: los perfiles por vacante salen con una estructura y un diseño ya probados, y sus URLs no revelan dónde se postuló el owner.

## What Changes

- **Vínculo con la vacante de origen** (D1, D2): `CuratedProfile.sourceJobPostingId` opcional (`onDelete: SetNull`, con índice), en la migración aditiva `add_curated_profile_source_job_posting`, segura en el `preDeployCommand`. Solo lo fija la creación desde una vacante; no se cambia después y no se copia al duplicar. Sale en la respuesta del panel, nunca en la pública.
- **Slug neutro** (D6, D7, P9 = A): `neutralSlugBase({ title, company, tags })`, pura, en `shared/domain`, reemplaza a `slugifyDraft(company, title)` en el borrador y en la sugerencia.
  - Parte del puesto y quita los tokens de la empresa y los conectores que quedan en los bordes.
  - Si no queda nada, usa el primer tag elegido (la tecnología). Si tampoco hay, usa `perfil`.
  - Toma el primer sufijo libre (`-2` … `-50`) contando los alias, con el mismo buscador de slugs libres que duplicar.
- **Perfiles base sugeridos** (D3, D4): `GET /api/admin/curated-profiles/base-candidates?jobPostingId={id}` devuelve hasta 3 perfiles. El orden es determinístico:
  - primero, por la cantidad de `filterTags` que se solapan con los `detectedTerms` de la vacante, calculada con `computeTagCoverage`;
  - después, por la proporción del solapamiento;
  - por último, por `slug`.

  `computeTagCoverage` pasa a `shared/domain` para que `curated-profile` lo use sin importar `job-posting`. El puerto `JOB_POSTING_READER` suma `detectedTerms`.
- **Partir de un perfil existente** (D5): `POST …/from-job-posting` acepta `baseProfileId`. El borrador copia del perfil base `includeIds`, `excludeIds`, `themeId`, `themeOverrides`, `layout`, `sectionsOrder` y `sectionsHidden`, con la misma función que usa duplicar (`add-curated-profile-lifecycle`). Los `filterTags` son los elegidos, y el título, el de la vacante. Sigue `PRIVATE`, `listed: false` y sin token, aunque el perfil base sea público o protegido.
- **Pantalla** (D9): el grupo «Punto de partida» de **Crear desde una vacante** ofrece **Empezar de cero** y los perfiles sugeridos, con el primero preseleccionado. El campo Slug muestra la base neutra que se usará. Si el slug escrito contiene un token de la empresa, aparece un aviso, que no bloquea.
- **Las dos puntas conectadas** (D10, D11), sobre la precarga `?nueva=1&vacante=&perfil=` del change 8:
  - en la vacante, «Perfiles creados desde esta vacante» lista los perfiles con `sourceJobPostingId`, y **Registrar postulación** suma `&perfil=` con el más reciente no archivado;
  - en Publicación, «Creado desde la vacante *título*» enlaza a la vacante, y **Registrar postulación** suma `&vacante=`.
- **Arquitectura** (D12): la regla 4 del bloque de `job-posting` en `test/architecture.spec.ts` permite un segundo archivo, el caso de uso de los perfiles base, con su autocontrol. `job-posting` sigue sin importar ni escribir `curated-profile`.
- **Contrato** (D8): `sourceJobPostingId` en la respuesta administrativa del perfil, `baseProfileId` en el cuerpo del borrador y la operación `base-candidates`. `openapi.json` y `api.d.ts` se regeneran.
- **Auditoría y manual** (D14, D15):
  - `admin-desde-vacante-analisis` de `a11y:check` audita el grupo «Punto de partida» con candidatos;
  - **TC-67 — Partir de un perfil existente con slug neutro**;
  - B12 y B17 y el paso 6 de TC-51 se actualizan;
  - se regenera `bo-desde-vacante`.

## Non-goals

- **Quitar la empresa del título del borrador.** El título sigue siendo `JobPosting.title`, como dice la propuesta. Solo se ve en público si el owner publica el perfil (pregunta abierta 3).
- **Copiar los textos del perfil base** (`headline`, `description`, `roleType` y `techFocus`): son de otro puesto (D5, pregunta abierta 2).
- **Guardar qué perfil base se usó.** No hay `baseProfileId` en la tabla.
- **Cambiar `sourceJobPostingId` después de crear**, o fijarlo al crear a mano o al duplicar.
- **Aviso de una segunda postulación para la misma vacante** (pregunta 2 del change 9). No entra acá (pregunta abierta 4).
- **Cambiar el diálogo de Postulaciones.** La precarga combinada `?vacante=&perfil=` ya funciona con el change 8. Este change solo arma la URL.
- **Rutas públicas, el head, el sitemap, el JSON-LD o el JSON Resume.** No exponen la vacante de origen.
- **Re-tematizar o tamaños táctiles de 44 px.** Son del change 16.

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `admin-curated-profile-crud`:
  - MODIFIED *Borrador de perfil desde una vacante* y *Tags del borrador dentro del vocabulario*;
  - ADDED *Perfiles base sugeridos para una vacante*, *Borrador desde un perfil base*, *Slug neutro del borrador* y *Vínculo del perfil con su vacante de origen*.
- `job-posting-intake`:
  - MODIFIED *Separación entre job-posting y curated-profile*;
  - ADDED *Base de slug neutra en la sugerencia*, *Punto de partida en la pantalla* y *Perfiles creados desde la vacante*.
- `curated-profile-builder`: ADDED *Vacante de origen en Publicación*.
- `data-persistence-seed`: ADDED *Migración aditiva de la vacante de origen*.
- `api-contract-types`: ADDED *Defaults desde una vacante en el contrato generado*.
- `web-accessibility`: ADDED *La auditoría ve el punto de partida*.
- `platform-manual`: ADDED *Caso TC-67 de los defaults desde una vacante*.

## Impact

- **Base (`backend/prisma/`):** en `schema.prisma`, `CuratedProfile.sourceJobPosting`/`sourceJobPostingId` con `@@index`, `JobPosting.curatedProfiles` y el comentario de `JobPosting`; la migración `<timestamp>_add_curated_profile_source_job_posting/migration.sql`.
- **Backend (`backend/src/`):**
  - `shared/domain/`:
    - `tag-coverage.ts`, con `computeTagCoverage` movido desde `job-posting/domain/services/` junto con su spec;
    - `neutral-slug-base.ts` (nuevo), que reemplaza a `slugify-draft.ts`.
  - `modules/job-posting/`:
    - `JobPostingDraftSource.detectedTerms` en el puerto y su adaptador;
    - los imports de `computeTagCoverage`;
    - `suggestedSlugBase` neutro en `SuggestProfileCriteriaFromPostingUseCase`.
  - `modules/curated-profile/`:
    - en el dominio: `sourceJobPostingId` en la entidad y las props;
    - `domain/services/copy-profile-structure.ts` y `domain/services/rank-base-profiles.ts` (puros);
    - `application/services/find-free-slug.ts`, compartido por duplicar y por el borrador;
    - `application/use-cases/admin/suggest-base-profiles.use-case.ts` (nuevo);
    - `baseProfileId` y el slug neutro en `CreateCuratedProfileFromJobPostingUseCase`;
    - `DuplicateCuratedProfileUseCase`, que pasa a usar los dos helpers;
    - en el repositorio Prisma: `sourceJobPostingId` solo al crear;
    - la salida y el mapper administrativos;
    - los DTO y la ruta `@Get('base-candidates')`, declarada antes de `@Get(':id')`.
  - Tests:
    - `test/architecture.spec.ts` (regla 4 con dos archivos permitidos y su autocontrol);
    - `test/admin-curated-profile-from-job-posting-defaults.e2e-spec.ts` (nuevo).
- **Contrato:** `backend/openapi.json` y `frontend/src/shared/types/api.d.ts`, regenerados.
- **Frontend (`frontend/src/features/backoffice/`):**
  - `job-postings/`:
    - `JobPostingIntakePage.tsx`: «Punto de partida», el slug con la base neutra y el aviso de empresa, «Perfiles creados desde esta vacante» y el `perfil` en **Registrar postulación**;
    - `use-job-postings-api.ts` (`useBaseProfileCandidates`);
    - `intake-defaults.ts` (nuevo, puro).
  - `curated-profiles/ProfileBuilderPage.tsx`: «Creado desde la vacante» y la `vacante` en **Registrar postulación**.
- **Scripts:** `frontend/scripts/check-a11y.mjs` (la espera del grupo en `admin-desde-vacante-analisis`).
- **Docs:**
  - `docs/MANUAL.md` y `docs/manual/index.html`: TC-67, B12, B17, el paso 6 de TC-51 y la suite § 6;
  - la captura `bo-desde-vacante`, regenerada;
  - `docs/CHANGELOG.md`;
  - la lista de migraciones de `docs/DEPLOY-RAILWAY.md` (de 17 a 18) y `docs/DEPLOY-ARCHITECTURE.md` § 10;
  - `docs/backoffice/PROPUESTA-BACKOFFICE.md` § 5 (fila 13) y el roadmap de `CLAUDE.md`, al archivar.
- **Sin cambios** en:
  - la ruta pública, el composer, el head, el sitemap, el JSON-LD y el JSON Resume;
  - `application-tracking` y el diálogo de Postulaciones;
  - `backend/scripts`, el seed, `docs/cv-data.json` y los datos de ejemplo;
  - el arranque público (`perf:budget`), `frontend/src/test/setup.ts`, Caddy, la CSP y `package.json` (sin dependencias nuevas).
