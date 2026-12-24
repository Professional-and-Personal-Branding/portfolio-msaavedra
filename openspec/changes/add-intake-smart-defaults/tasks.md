# Tasks — add-intake-smart-defaults

> Referencias: `proposal.md`, `design.md` (D1–D15) y los deltas de `specs/`: `admin-curated-profile-crud`, `job-posting-intake`, `curated-profile-builder`, `data-persistence-seed`, `api-contract-types`, `web-accessibility` y `platform-manual`. La evidencia va en `verification/`, como en los changes 1 a 12.
>
> **Precondición.** Tiene que existir la rama del change 12, `add-dashboard-profile-filter`; no hace falta su merge.
> - La rama de este change sale de la **punta de la rama del change 12**. Se comprueba con `git merge-base --is-ancestor <punta de la rama del change 12> HEAD`.
> - Si la rama del change 12 no existe, no se empieza.
> - El PR va con base `main`, como el resto de la pila. Si los changes anteriores ya entraron a `main`, se rebasa sobre `main` antes de abrir el PR.
>
> **Orden:** 1 → 2 → 3 → 4 → 5 → 6 → 7 → 8 → 9 → 10 → 11. Cada grupo de código va en el mismo commit que sus tests. El 10 (docs) puede escribirse en paralelo con el 7, salvo la captura, que necesita la app de 9.
>
> **Límites.** No se toca:
> - `backend/scripts`, el seed, `docs/cv-data.json`, `docs/examples/` ni `package.json` (sin dependencias nuevas);
> - `frontend/src/test/setup.ts`;
> - la ruta pública, el composer, el head, el sitemap, el JSON-LD ni el JSON Resume;
> - `modules/application-tracking` ni el diálogo de Postulaciones (`frontend/src/features/backoffice/applications/`);
> - en `modules/job-posting`, nada fuera de: el puerto `job-posting.reader.ts`, su adaptador, los imports de `computeTagCoverage` y `suggestedSlugBase` en `job-posting.use-cases.ts`;
> - `frontend/src/app/` ni `frontend/src/features/navigation/`.
>
> En `backend/prisma` solo cambian `schema.prisma` (D1) y la migración nueva. Si una tarea parece pedir otra cosa, se detiene y se consulta al arquitecto.
>
> **Bases:**
> - `portfolio`, la del owner en `localhost:5434`: **ninguna** tarea le escribe ni corre contra ella `prisma migrate`, `test:e2e`, `a11y:check`, `manual:capture` ni la app.
> - `portfolio_defaults_migrate`: base descartable **nueva** en el mismo contenedor, para generar y probar la migración (2.1 y 2.2). Se borra al terminar.
> - `portfolio_defaults_e2e`: base descartable **nueva**, migrada y sembrada con `docs/cv-data.json`, solo para `test:e2e`. Se borra al terminar. En PowerShell: `$env:DATABASE_URL = "postgresql://portfolio:portfolio@localhost:5434/portfolio_defaults_e2e?schema=public"`.
> - `portfolio_defaults_check`: base descartable **nueva**, sembrada con el ejemplo, para la app real (9). Se borra al terminar.
>
> Antes de cada comando que escriba en una base, correr `npm run prisma:status` en `backend/` y confirmar el destino.

## 1. Punto de partida

- [x] 1.1 Confirmar en la rama lo que describe el Context de `design.md`:
  - `CuratedProfile` sin referencia a `JobPosting`;
  - 17 migraciones, las últimas `add_application_job_posting` (change 8) y `add_application_next_action` (change 9);
  - `slugifyDraft(company, title)` en el borrador y en la sugerencia;
  - las dos copias privadas de `freeSlug`;
  - `computeTagCoverage` en `job-posting/domain/services/`;
  - `FROM_POSTING_USE_CASE` en la regla 4 de `test/architecture.spec.ts`;
  - el orden de las rutas de `admin-curated-profile.controller.ts`;
  - **Registrar postulación** del change 8 en `PostingSummary` y en Publicación;
  - la precarga de `?vacante=` y `?perfil=` en `ApplicationsPage`.

  Verificar:
  - en `backend/`: `npm run lint`, `npm run typecheck` y `npm run test`, verdes;
  - en `frontend/`: `npm run lint`, `npm run typecheck`, `npm test` y `npm run build`, verdes;
  - `npm run perf:budget`, anotado como referencia;
  - la salida, en `verification/1.1-punto-de-partida.txt`.

## 2. Esquema y migración (D1, D2)

- [x] 2.1 `schema.prisma`:
  - `CuratedProfile.sourceJobPosting`/`sourceJobPostingId` (`onDelete: SetNull`) con su comentario;
  - `@@index([sourceJobPostingId])`;
  - `JobPosting.curatedProfiles CuratedProfile[]` y el comentario de `JobPosting`.

  Generar la migración con `npm run prisma:migrate -- --create-only --name add_curated_profile_source_job_posting` contra `portfolio_defaults_migrate` (vacía, con las 17 migraciones aplicadas).

  Verificar:
  - `migration.sql` contiene solo `ALTER TABLE "CuratedProfile" ADD COLUMN "sourceJobPostingId" TEXT`, `CREATE INDEX "CuratedProfile_sourceJobPostingId_idx"` y la clave foránea `ON DELETE SET NULL ON UPDATE CASCADE` (escenario *SQL revisado*);
  - no hay `UPDATE`, `DELETE`, `DROP` ni `NOT NULL`;
  - `npm run prisma:generate` y `npm run typecheck`, verdes.
- [x] 2.2 Probar la migración sobre datos existentes:
  1. recrear `portfolio_defaults_migrate`, aplicar las 17 migraciones y sembrarla con `npm run seed`;
  2. anotar `id`, `slug` y `updatedAt` de todos los perfiles (`psql`);
  3. aplicar `npm run prisma:deploy`.

  Verificar:
  - termina sin error y `npm run prisma:status` está al día;
  - los perfiles conservan todos sus campos, incluido `updatedAt`, con `sourceJobPostingId` en `NULL` (escenario *Base con perfiles*);
  - `npm run seed` y `npm run seed:verify` sobre otra base descartable vacía dan los mismos conteos que antes (escenario *Seed sin cambios*);
  - la salida, en `verification/2.2-migracion.txt`.

## 3. Funciones puras compartidas (D3, D6)

- [x] 3.1 Mover `job-posting/domain/services/compute-tag-coverage.ts` y su spec a `shared/domain/tag-coverage.ts` y `tag-coverage.spec.ts`, sin cambios de comportamiento, y actualizar los imports de `job-posting`. Verificar:
  - `git diff -M` muestra el movimiento;
  - el spec movido y `job-posting.use-cases.spec.ts` siguen verdes;
  - `npm run test` en `backend/`, verde.
- [x] 3.2 `shared/domain/neutral-slug-base.ts` (`neutralSlugBase({ title, company, tags })`) según D6, y borrar `slugify-draft.ts`. Verificar con `neutral-slug-base.spec.ts`:
  - los cuatro ejemplos de la tabla de D6;
  - conectores en los bordes (se quitan) y en el medio (se conservan);
  - la empresa pegada (`MercadoLibre`);
  - el corte de 60 caracteres en un guion;
  - el respaldo por tag y por `perfil`;
  - una propiedad con entradas arbitrarias: cumple `SLUG_REGEX` y, si sale del puesto, no contiene tokens de la empresa de 3 o más caracteres;
  - `grep -r slugifyDraft backend/src` vacío.

## 4. Puerto y sugerencia de `job-posting` (D4, D6)

- [x] 4.1 `JobPostingDraftSource.detectedTerms` en `job-posting.reader.ts` y en `RepositoryJobPostingReader`. Verificar: el spec del adaptador, o uno nuevo con el repositorio mockeado, devuelve los términos; `npm run typecheck`, verde.
- [x] 4.2 `SuggestProfileCriteriaFromPostingUseCase`: `suggestedSlugBase = neutralSlugBase({ title, company, tags: suggestedFilterTags })`. Verificar con `job-posting.use-cases.spec.ts`: el escenario *Sugerencia sin la empresa* y una vacante sin empresa.

## 5. Dominio y casos de uso de `curated-profile` (D1, D4, D5, D7)

- [x] 5.1 `sourceJobPostingId` en la entidad, en `NewCuratedProfileProps`, en `toProps()` y en el mapper administrativo (`AdminCuratedProfileOutput`). En el repositorio Prisma, se escribe en `create` y se omite en `update`. El alta manual (`toNewCuratedProfileProps`) pasa `null`. Verificar: los specs vigentes del módulo siguen verdes con `sourceJobPostingId: null` en los fixtures, y un spec del repositorio, o la revisión del `data` de `update`, confirma que la columna no se escribe.
- [x] 5.2 Funciones puras:
  - `domain/services/copy-profile-structure.ts` (`copyProfileStructure`);
  - `domain/services/rank-base-profiles.ts` (`rankBaseProfiles`, con `computeTagCoverage` de `shared/domain`).

  Verificar:
  - `copy-profile-structure.spec.ts`: copia los siete campos de D5, con arrays nuevos (no la misma referencia);
  - `rank-base-profiles.spec.ts`: los escenarios *Orden determinístico* y *Descartes*, el tope de 3, el desempate por proporción y por `slug`, y *Privados incluidos*.
- [x] 5.3 `application/services/find-free-slug.ts` (`findFreeSlug(repo, base, { includeBase })`). `DuplicateCuratedProfileUseCase` pasa a usarlo, junto con `copyProfileStructure`, y deja `sourceJobPostingId: null`. Verificar:
  - `find-free-slug.spec.ts`: base libre, base ocupada, alias ocupado y sin sufijo libre hasta `-50`;
  - `curated-profile-lifecycle.use-cases.spec.ts` sigue verde sin cambiar sus expectativas, salvo `sourceJobPostingId: null` (escenario *Duplicar no cambia*).
- [x] 5.4 `CreateCuratedProfileFromJobPostingUseCase`:
  - `baseProfileId` opcional;
  - el slug con `neutralSlugBase` (con los `filterTags` elegidos) y `findFreeSlug`;
  - `sourceJobPostingId: posting.id`;
  - `ValidationError('El perfil base ya no existe', ['baseProfileId'])`;
  - el docstring sin la frase de D21.

  Verificar con `create-curated-profile-from-job-posting.use-case.spec.ts` (lector, vocabulario, repositorio y `CreateCuratedProfileUseCase` mockeados):
  - sin base (*Borrador privado*, *Sin perfil base*);
  - con base (*Hereda la estructura*, y *Nace privado aunque la base sea protegida*);
  - *Base inexistente*, sin llamar a `create`;
  - *Empresa en el título*, *Solo la empresa*, *Empresa pegada* y *Alias ocupado*;
  - *Slug derivado ocupado* y *Slug elegido ocupado*.
- [x] 5.5 `application/use-cases/admin/suggest-base-profiles.use-case.ts` (`SuggestBaseProfilesForJobPostingUseCase`, un `execute()`, `Result`). Verificar con `suggest-base-profiles.use-case.spec.ts`: vacante inexistente (`NotFoundError`), sin perfiles (lista vacía) y la delegación en `rankBaseProfiles` con los `detectedTerms` del puerto.

## 6. API, módulo y arquitectura (D4, D8, D12)

- [x] 6.1 Controller y DTO:
  - `CreateCuratedProfileFromJobPostingDto.baseProfileId` (`@IsOptional`, `@IsString`, 1 a 64) y la nueva descripción de `slug`;
  - `BaseProfileCandidatesQueryDto` (`jobPostingId` obligatorio, 1 a 64);
  - `BaseProfileCandidatesResponse` y `BaseProfileCandidateResponse` en `docs/`;
  - `sourceJobPostingId` en `AdminCuratedProfileResponse`;
  - `@Get('base-candidates')` declarado **antes** de `@Get(':id')`, con Swagger 200, 400, 401 y 404;
  - el cableado en `curated-profile.module.ts`.

  Verificar:
  - spec de validación de los DTO: `baseProfileId` vacío (400), query sin `jobPostingId` (400), y `sourceJobPostingId` en el `PATCH` y en el `POST` manual (400 por `forbidNonWhitelisted`);
  - `npm run lint`, `npm run typecheck` y `npm run test` en `backend/`, verdes.
- [x] 6.2 `test/architecture.spec.ts`: `FROM_POSTING_USE_CASE` pasa a la lista `JOB_POSTING_CONSUMERS`, con los dos casos de uso, y el autocontrol de la regla 4 suma dos casos: un archivo de prueba `suggest-base-profiles.use-case.ts` que importa el puerto pasa, y otro con un nombre distinto falla. Verificar:
  - `npm run test` en `backend/`, verde;
  - el autocontrol detecta la violación (escenarios *Consumidor permitido* y *Consumidor no permitido*);
  - las reglas 1 a 3 y el bloque de `application-tracking` del change 8, sin cambios.
- [x] 6.3 `test/admin-curated-profile-from-job-posting-defaults.e2e-spec.ts` (nuevo), contra `portfolio_defaults_e2e`. Cubre:
  - los escenarios de *Perfiles base sugeridos para una vacante* (incluidos *Errores* y *Ruta antes del id*), *Borrador desde un perfil base*, *Slug neutro del borrador* y *Vínculo del perfil con su vacante de origen*;
  - *Misma base que el borrador*;
  - el escenario *Borrar* de `job-posting-intake` sigue verde;
  - el cuerpo de `GET /api/curated-profiles/:slug` y de `resume.json` de un perfil sembrado, idéntico antes y después.

  Las vacantes se crean por texto pegado (`POST /api/admin/job-postings` con `text`), sin red. Cada caso limpia lo que crea.

  Verificar:
  - `npm run test:e2e` verde, con `DATABASE_URL` apuntando a `portfolio_defaults_e2e` (confirmado antes con `npm run prisma:status`);
  - `job-postings.e2e-spec.ts`, los e2e de perfiles curados y `admin-applications-register.e2e-spec.ts` (change 8) siguen verdes;
  - la salida, en `verification/6.3-e2e.txt`.
- [x] 6.4 `npm run openapi:export` en `backend/` y `npm run api:types` en `frontend/`. Verificar:
  - el diff de `openapi.json` suma solo `base-candidates`, sus dos schemas, `baseProfileId`, `sourceJobPostingId` en la respuesta administrativa y las descripciones de `slug` y `suggestedSlugBase`;
  - *Solo en el panel*: `sourceJobPostingId` no figura en la respuesta pública ni en `CreateCuratedProfileDto` ni en `UpdateCuratedProfileDto`;
  - el test de deriva del frontend pasa.

## 7. Frontend (D9, D10, D11)

- [x] 7.1 `job-postings/intake-defaults.ts` (puro):
  - `slugMentionsCompany(slug, company)`, con la misma normalización que D6 y tokens de 3 o más caracteres;
  - `profileForRegistration(profiles, postingId)`, que devuelve el no archivado más reciente o `null`;
  - `profilesFromPosting(profiles, postingId)`, por `createdAt` descendente.

  Mensajes como constantes literales:
  - «Ningún perfil comparte tags con esta vacante.»
  - «No se pudieron cargar los perfiles sugeridos.»
  - «Este slug nombra a la empresa: quien lo vea sabrá dónde te postulaste.»

  En `use-job-postings-api.ts`, `useBaseProfileCandidates(postingId)`.

  Verificar con `intake-defaults.spec.ts`:
  - `acme-tech-lead` con «Acme Ejemplo» → `true`;
  - `tech-lead-java` → `false`;
  - una empresa de 2 letras → `false`;
  - el perfil de registro con uno, varios y solo archivados.
- [x] 7.2 `JobPostingIntakePage.tsx`:
  - en `CoverageAndDraft`: el `fieldset` «Punto de partida» con la preselección solo si el owner no tocó el grupo, `baseProfileId` en el cuerpo, el `placeholder` y la ayuda del slug, y el aviso de empresa en el `aria-describedby`;
  - en `PostingSummary`: «Perfiles creados desde esta vacante» y el `&perfil=` en **Registrar postulación**.

  Verificar con `JobPostingIntakePage.test.tsx` (MSW): los escenarios de *Punto de partida en la pantalla* y de *Perfiles creados desde la vacante*. Los tests vigentes, incluidos los del change 8, siguen verdes.
- [x] 7.3 `ProfileBuilderPage.tsx`, pestaña Publicación: «Creado desde la vacante *título*» con `useJobPosting` (oculta con 404) y la URL de **Registrar postulación** con `vacante`. Verificar con `ProfileBuilderPage.test.tsx` los escenarios de *Vacante de origen en Publicación*. Los tests de los changes 1, 4, 8, 11 y 12 siguen verdes.
- [x] 7.4 Cierre del código del frontend: `npm run lint`, `npm run typecheck`, `npm test` y `npm run build` en `frontend/`, y `npm run perf:budget`, igual al de 1.1. Verificar: la salida en `verification/7.4-frontend.txt`, con la diferencia de `perf:budget` (se esperan 0 bytes en el arranque público, porque todo vive en el chunk del panel).

## 8. Auditoría (D14)

- [x] 8.1 `frontend/scripts/check-a11y.mjs`: en `admin-desde-vacante-analisis`, esperar el `fieldset` «Punto de partida» con un radio de candidato (5 s) antes de auditar. Si no aparece, registrar un problema. No pulsar **Crear borrador**. Verificar: revisión del diff. La corrida va en 9.2.

## 9. App real sobre base descartable

- [ ] 9.1 (parcial: base migrada, sembrada, con administrador y API en 3301 con `/health` 200, pero el frontend se sirvió con `vite preview` del `build` y no con la imagen de `frontend/Dockerfile`; sin Docker build) Preparar `portfolio_defaults_check`. En `backend/`:
  - `npm run prisma:deploy` (18 migraciones);
  - `SEED_DISPOSABLE_DB=1 npm run seed:example`;
  - `npm run admin:bootstrap`, con credenciales de prueba generadas para la sesión (no las del owner).

  Levantar la API en un puerto libre y la imagen de `frontend/Dockerfile` contra ella.

  Verificar: `npm run prisma:status` muestra `portfolio_defaults_check`, y `GET /health` responde 200.
- [x] 9.2 Correr `A11Y_CHECK_DISPOSABLE_DB=1 A11Y_CHECK_PROFILE=ejemplo-backend A11Y_CHECK_ADMIN_EMAIL=… A11Y_CHECK_ADMIN_PASSWORD=… npm run a11y:check -- <base>` contra la app de 9.1. Verificar:
  - sale con 0;
  - `admin-desde-vacante-analisis` tiene el grupo con `ejemplo-backend` y 0 `serious`/`critical` en los dos viewports (*Grupo auditado*);
  - la cantidad de perfiles es la misma antes y después (*Sin borradores nuevos*);
  - la salida, en `verification/9.2-a11y.txt`.
- [ ] 9.3 (parcial: solo por la API; ver `verification/9.3-tc67.txt`, sin recorrido a mano en Chrome ni a 375 px) Recorrer **TC-67** completo en Chrome (los pasos del manual, 10.1) contra la app de 9.1, en escritorio y a 375 × 812. La sesión se abre con `fetch('/api/auth/login')`, sin escribir la contraseña en un campo, y la vacante se importa por texto pegado.

  Verificar en `verification/9.3-tc67.txt`:
  - el orden de los candidatos y la preselección;
  - el slug `tech-lead-java` y el aviso con `acme-tech-lead`;
  - la estructura heredada de `ejemplo-backend`, comparada con `GET /api/admin/curated-profiles/{id}`;
  - las dos URL de **Registrar postulación**, sin ningún `POST` a `/api/admin/applications`;
  - `tech-lead-java-2` en el segundo borrador;
  - el borrado de la vacante, sin perder los perfiles;
  - el 404 público;
  - el grupo y la lista sin desbordar a 375 px;
  - la consola sin errores.

  Si algo difiere del caso, anotar lo observado y corregir el texto del manual.

## 10. Documentación

- [x] 10.1 `docs/MANUAL.md`:
  - **TC-67 — Partir de un perfil existente con slug neutro** en la sección 3, después de TC-66, con la precondición de la base de ejemplo descartable y los pasos y resultados de D15;
  - B17: «Punto de partida», el slug neutro, los tres mensajes literales de 7.1 y «Perfiles creados desde esta vacante», sin «No guarda ningún vínculo con la vacante»;
  - B12: «Creado desde la vacante» y **Registrar postulación** con la vacante;
  - el paso 6 de TC-51: «un slug neutro, armado con el puesto»;
  - la fila de TC-67 en la suite (§ 6).

  Verificar: revisión del diff (escenarios *Sin la empresa en el slug* y *Mensajes literales*).
- [x] 10.2 Regenerar la captura con `npm run manual:capture -- <base> --only bo-desde-vacante` (con `MANUAL_CAPTURE_DISPOSABLE_DB=1`) contra la app de 9.1. Si hace falta, ajustar en `capture-manual.mjs` solo la espera del grupo. Verificar:
  - la imagen muestra el grupo con `ejemplo-backend` marcado;
  - pesa 150 KB o menos, y el total de imágenes queda en 8 MB o menos;
  - la cantidad de perfiles de la base no cambió (*Captura regenerada*).
- [x] 10.3 `docs/manual/index.html` alineado con `MANUAL.md`: el `article` de TC-67, el índice lateral, B12, B17 y TC-51. Verificar: `npm run manual:check` verde en `frontend/` e `index.html` de 1 MB o menos.
- [x] 10.4 Documentación de deploy y registro del change:
  - `docs/DEPLOY-RAILWAY.md`: la lista de migraciones del paso 3 y su fila del checklist pasan de 17 a 18, con `add_curated_profile_source_job_posting` al final;
  - `docs/DEPLOY-ARCHITECTURE.md` § 10: una fila de la migración, marcada como aditiva;
  - `docs/CHANGELOG.md`: la entrada del change;
  - `docs/backoffice/PROPUESTA-BACKOFFICE.md` § 5: la fila 13 marcada como hecha.

  Verificar: revisión del diff, y `ls backend/prisma/migrations` coincide con la lista.
- [ ] 10.5 Al archivar, `CLAUDE.md` § Roadmap suma la línea: `- [x] \`add-intake-smart-defaults\` — defaults al crear desde una vacante: hasta 3 perfiles base sugeridos (\`GET /api/admin/curated-profiles/base-candidates\`, \`computeTagCoverage\` movido a \`shared/domain\`) cuya estructura se copia con la misma función que duplicar, slug neutro por puesto o tecnología, nunca con la empresa (\`neutralSlugBase\`, P9 = A), y \`CuratedProfile.sourceJobPostingId\` (\`SetNull\`, inmutable, solo en el panel) en la migración aditiva \`add_curated_profile_source_job_posting\`, que conecta la vacante y Publicación con \`?nueva=1&vacante=&perfil=\` (archivado AAAA-MM-DD)`. Verificar: revisión del diff del archivado.

## 11. Cierre

- [x] 11.1 Corrida completa:
  - en `backend/`: `npm run lint`, `npm run typecheck`, `npm run test` (unitarios con mocks y `test/architecture.spec.ts`), `npm run test:e2e` (contra `portfolio_defaults_e2e`) y `npm run openapi:export`, sin diferencias en `openapi.json`;
  - en `frontend/`: `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`, `npm run perf:budget`, `npm run manual:check` y `npm run api:types`, sin diferencias en `api.d.ts`.

  Verificar: todo verde; la salida, en `verification/11.1-cierre.txt`.
- [x] 11.2 `npx --no-install openspec validate add-intake-smart-defaults --strict` y `npx --no-install openspec validate --all --strict`, sin «Archive would refuse» y sin fallas nuevas respecto de `main`. Las fallas por requisitos ya archivados de más de 500 caracteres se reportan aparte. Verificar: la salida, en `verification/11.2-validacion.txt`.
- [x] 11.3 Comprobaciones de alcance:
  - `git diff --stat <punta de la rama del change 12> -- backend/scripts backend/src/modules/application-tracking frontend/src/features/backoffice/applications frontend/src/test/setup.ts frontend/src/app frontend/src/features/navigation frontend/package.json backend/package.json docs/cv-data.json docs/examples` vacío;
  - el diff de `backend/src/modules/job-posting` toca solo el puerto, su adaptador, `job-posting.use-cases.ts` (imports y `suggestedSlugBase`) y el movimiento de `compute-tag-coverage`;
  - el diff de `backend/prisma` contiene solo `schema.prisma` y la carpeta de la migración nueva;
  - la base `portfolio` del owner, sin escrituras;
  - `portfolio_defaults_migrate`, `portfolio_defaults_e2e` y `portfolio_defaults_check`, borradas.

  Verificar: nota en `verification/11.3-alcance.txt`.

## 12. Coordinación con el change 8

- [x] 12.1 Ajustar la confirmación de borrar una vacante que definió el change 8: «Se borra la vacante importada y su análisis. Los perfiles curados creados desde ella se conservan sin el vínculo, y sus postulaciones también.» Actualizar el test, el requisito ADDED de este change que lo cubra y el texto citado en `docs/MANUAL.md`.

  Verificar: el test del diálogo de borrado busca el texto nuevo y `manual:check` pasa.
