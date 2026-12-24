# Tasks — add-curated-profile-health

> Referencias: `proposal.md`, `design.md` (D1 a D17) y los deltas de `specs/`: `curated-profile-health` (nueva), `curated-profile-builder`, `admin-backoffice-shell`, `api-contract-types`, `web-accessibility` y `platform-manual`. La evidencia va en `verification/`, como en los changes 1 a 10.
>
> **Precondición:** tiene que existir la rama del change 10, `add-tag-autocomplete`. No hace falta su merge.
> - La rama de este change sale de la **punta de la rama del change 10**. Se comprueba con `git merge-base --is-ancestor <punta de la rama del change 10> HEAD`.
> - Si la rama del change 10 no existe, o si debajo falta lo del change 9 (`countHumanViewsByProfileSince` y `curated.no-recent-views`), no se empieza.
> - El PR va con base `main`, como el resto de la pila. Si los changes anteriores ya entraron a `main`, se rebasa sobre `main` antes de abrir el PR.
>
> **Orden:** 1 → 2 → 3 → 4 → 5 → 6 → 7 → 8 → 9 → 10 → 11. Cada grupo de código va en el mismo commit que sus tests. El grupo 10 (docs) puede escribirse en paralelo con el 8, salvo las capturas, que necesitan la app del grupo 9.
>
> **Límites.** No se tocan:
> - `schema.prisma` ni las migraciones;
> - `backend/scripts` (ni `cv-lint-runner.ts` ni `seed-to-cv-snapshot.ts`) ni `package.json` (sin dependencias nuevas);
> - `frontend/src/test/setup.ts` ni `frontend/src/app/`;
> - la salida de la ruta pública, del head, del sitemap ni del JSON Resume;
> - los requisitos *Lectura agregada para el administrador* y *Panel de visitas*, que modifica el change 12.
>
> Si una tarea parece pedir alguno, se detiene y se consulta al arquitecto.
>
> **Bases:**
> - `portfolio` (la del owner, `localhost:5434`): **ninguna** tarea le escribe ni corre contra ella `test:e2e`, `a11y:check`, `manual:capture` o la app.
> - `portfolio_health_e2e`: base descartable **nueva** en el mismo contenedor, migrada y sembrada con `docs/cv-data.json`, solo para `test:e2e`. Se borra al terminar. En PowerShell: `$env:DATABASE_URL = "postgresql://portfolio:portfolio@localhost:5434/portfolio_health_e2e?schema=public"`.
> - `portfolio_health_check`: base descartable **nueva**, sembrada con el ejemplo, para la app real del grupo 9. Se borra al terminar.
>
> Antes de cada comando que escriba en una base, correr `npm run prisma:status` en `backend/` y confirmar el destino.

## 1. Punto de partida

- [x] 1.1 Confirmar en la rama lo que describe el Context de `design.md`:
  - `RunCvConsistencyCheckUseCase` con nueve lecturas y la actividad del change 9 (`countHumanViewsByProfileSince`, `curated.no-recent-views`, 15 códigos);
  - `CuratedProfileComposer.composeWithResolution` con sus lecturas;
  - `ShareLinkRepository` sin conteo por perfil;
  - `issueHref(entityType, entityId)`;
  - `useCvConsistency` con `staleTime: 0`;
  - el helper `invalidate`;
  - `?tab=` (change 1), `StatusBadge` (change 2), la barra de Perfiles (change 3) y el menú «Más» (change 7).

  Verificar:
  - en `backend/`: `npm run lint`, `npm run typecheck`, `npm run test` y `npm run cv:lint -- --format json` (salida guardada como referencia);
  - en `frontend/`: `npm run lint`, `npm run typecheck`, `npm test` y `npm run build`;
  - `npm run perf:budget` anotado como referencia;
  - salida en `verification/1.1-punto-de-partida.txt`.

## 2. Composer e inspector en `curated-profile` (D2, D3)

- [x] 2.1 `CuratedProfileComposer`: `loadSources()` y `composeFrom(sources, curated, locale, theme)`. `composeWithResolution` pasa a usarlos; `compose` no cambia. Verificar:
  - spec nuevo de equivalencia (*Composer sin cambios*): la misma salida con `composeWithResolution` y con `composeFrom(await loadSources(), …)`, en `es` y en `en`, para un perfil con filtros, overrides y secciones ocultas;
  - siguen verdes los specs vigentes de la ruta pública, el preview, el head (`profile-head.*`), el JSON Resume y `sections-with-data`.
- [x] 2.2 `ShareLinkRepository.countActiveByProfile(ids)`, con un `groupBy` por `curatedProfileId` y `revokedAt: null` en `PrismaShareLinkRepository`. Los dobles de prueba que implementan el puerto suman el método. Verificar: `npm run typecheck` verde; el comportamiento se prueba en 5.2.
- [x] 2.3 Puerto `application/ports/curated-profile-inspector.ts` (`CURATED_PROFILE_INSPECTOR`, `CuratedProfileInspection` e `InspectedEntityType`). Adaptador `infrastructure/adapters/composer-curated-profile-inspector.ts`, que llama a `loadSources()` una vez, a `composeFrom(…, 'es', null)` por perfil y a `countActiveByProfile` una vez. `CuratedProfileModule` lo provee y lo exporta. Verificar con el composer y el repositorio simulados:
  - con 14 perfiles, `loadSources` y `countActiveByProfile` se llaman una sola vez;
  - `requestedSections` queda vacío con `sectionsOrder` vacío;
  - `sectionItems.skills` cuenta skills, no categorías;
  - `renderedSections` es igual a `output.sections`;
  - `selectedIds` coincide con la `resolution`.

## 3. Dominio de la salud en `cv-consistency` (D4, D5, D6)

- [x] 3.1 `domain/health/curated-health.ts`: `CURATED_HEALTH_SECTION_CODES` con su severidad fija, el tipo `CuratedHealthCheckCode` (`CvIssueCode` más los dos nuevos), `CuratedHealthLevel` y `healthLevel(summary, archived)`. Verificar con `curated-health.spec.ts`:
  - *Solo sugerencias* (`ok`), *Un aviso* (`warning`) y un error (`error`);
  - archivado (`archived`);
  - `CV_ISSUE_CODES` no cambia (15 valores).
- [x] 3.2 `domain/health/section-checks.ts` (puro). Verificar con `section-checks.spec.ts`: *Una sola experiencia*, Skills con una skill en dos categorías (no emite, porque cuenta skills), *Un solo repositorio*, *Orden vacío*, *Una sola formación*, sección oculta con un ítem (no emite) y `section.empty` de Proyectos con `min` 1.
- [x] 3.3 `domain/health/filter-issues-for-profile.ts` (puro), con la tabla de D4. Verificar con `filter-issues-for-profile.spec.ts`:
  - *Tag sin coincidencias*, *Experiencia que el perfil no muestra*, *Sección oculta* y *Referencia huérfana*;
  - los hallazgos del perfil base y de los idiomas siempre se conservan;
  - un hallazgo de otro perfil curado nunca se conserva;
  - el orden de entrada se respeta.

## 4. Aplicación y API de la salud (D1, D6, D7, D8)

- [x] 4.1 `application/load-cv-content.ts`: la lectura de los nueve repositorios, extraída de `RunCvConsistencyCheckUseCase` sin cambiar su comportamiento. Verificar: `run-cv-consistency-check.use-case.spec.ts` sigue verde (*Sin consultas por ítem*, *Una consulta de visitas* del change 9); la salida de `GET /api/admin/consistency` no cambia (e2e de 5.1).
- [x] 4.2 `cv-issue-messages.ts`: plantillas ES y EN de `section.single-item` y `section.empty` (las dos variantes por `min`) y los nombres de sección ES y EN. `application/build-curated-profile-health.ts` (puro): hallazgos filtrados y chequeos de secciones con mensaje y etiqueta, orden de Revisión, `summary`, `level`, `translations`, `activeShareLinks` y `humanViews30d`. Verificar:
  - `cv-issue-messages.spec.ts` recorre los 15 códigos más los 2 de salud en ES y EN;
  - `build-curated-profile-health.spec.ts` cubre *Falta el inglés de un logro* (`translations` `{ es: 0, en: 1 }`), *Archivado* y *Mensajes en inglés*;
  - un test fija los nombres de sección en español y los compara con los de `SECTION_LABELS` del change 1, copiados en el fixture.
- [x] 4.3 `GetCuratedProfileHealthUseCase` y `ListCuratedProfileHealthUseCase` (un `execute()` cada uno) con `LoadCvContent`, `CURATED_PROFILE_INSPECTOR`, `PROFILE_VIEW_REPOSITORY` y `CLOCK`. La ventana de visitas va desde la medianoche UTC de hace 29 días (D8), en una llamada propia a `countHumanViewsByProfileSince(from)`. La del perfil frío no cambia. Verificar con los repositorios mockeados:
  - *Consultas fijas* (2 y 14 perfiles: las mismas llamadas, y el inspector una vez);
  - *Sin escrituras*;
  - *Borde de la ventana*: con el reloj en `2026-12-23T10:00:00Z`, `from` es `2026-11-24T00:00:00Z`;
  - un id inexistente devuelve `NotFoundError`;
  - *Igual que el detalle*.
- [x] 4.4 `AdminCuratedProfileHealthController` (`admin/consistency/curated-profiles` y `:id`, con `JwtAuthGuard`, `@RequestLocale()` y `Cache-Control: no-store`), los `docs/*.response.ts` con los enums de D14 y el cableado en `CvConsistencyModule`. Verificar: `npm run lint`, `npm run typecheck` y `npm run test` verdes en `backend/`.
- [x] 4.5 `test/architecture.spec.ts`: el bloque de D15 con sus tres reglas y el autocontrol de cada una (*Import prohibido*, *Puerto permitido*, una escritura de ejemplo detectada). Verificar: verde, y los imports vigentes de `cv-consistency` pasan.

## 5. Pruebas contra la base (D4 a D8)

- [x] 5.1 `test/curated-profile-health.e2e-spec.ts` (nuevo), contra `portfolio_health_e2e` (confirmar antes con `npm run prisma:status`):
  - *Sin sesión* (401) y *Perfil inexistente* (404);
  - *Tag sin coincidencias*: `PATCH` del perfil con `cobol`, después el detalle, y se restaura en `afterAll`;
  - *Sección oculta*, *Mensajes en inglés* y *Archivado*: archivar y desarchivar un perfil sembrado;
  - *Igual que el detalle*, con el listado en el orden de `GET /api/admin/curated-profiles`;
  - *Una sola experiencia*: un perfil creado por la API con `includeIds` de una experiencia y un `filterTags` sin otras coincidencias;
  - *Visitas que no cuentan* y *Borde de la ventana*: visitas creadas con Prisma con `viewedAt` relativo a la medianoche UTC del día de la corrida;
  - *Enlace revocado*;
  - *Igual que el preview*;
  - `GET /api/admin/consistency` sin códigos `section.*`.

  Cada caso borra en `afterAll` lo que creó. Verificar: `npm run test:e2e` verde (incluidos los vigentes `cv-consistency`, `curated-profile` y `json-resume-export`); salida en `verification/5.1-e2e.txt`.
- [x] 5.2 `npm run cv:lint -- --format json` sobre `docs/cv-data.json` y sobre `docs/examples/cv-data.example.json`. Verificar: salida idéntica a la de 1.1, código 0 y `git diff` vacío en `backend/scripts`.

## 6. Contrato (D14)

- [x] 6.1 `npm run openapi:export` en `backend/` y `npm run api:types` en `frontend/`. Verificar:
  - el diff de `openapi.json` suma solo las dos rutas, las tres respuestas y los dos enums, y `CvIssueCode` no cambia;
  - *Respuesta tipada* en `api.d.ts`;
  - el test de deriva del frontend pasa.

## 7. Frontend (D9 a D12)

- [x] 7.1 `use-admin-api.ts`:
  - claves `adminKeys.curatedProfilesHealth` y `adminKeys.curatedProfileHealth(id)` bajo `['admin','consistency', …]`;
  - `useCuratedProfilesHealth`, `useCuratedProfileHealth(id)` (deshabilitada sin id) y `useReviewBadge` (misma clave que Revisión y `staleTime` de 5 minutos);
  - `invalidate` que también invalida `adminKeys.consistency` para las claves de contenido de D12.

  Verificar con `use-admin-api.test.tsx`:
  - invalidar `experiences` invalida la revisión y la salud;
  - invalidar `applications` y `analytics` no;
  - `useCvConsistency` mantiene `staleTime: 0` y `refetchOnMount: 'always'`.
- [x] 7.2 `revision/issue-links.ts`: `issueHref(entityType, entityId, code?, field?)` con la tabla de D11. `RevisionPage` le pasa `code` y `field`. Verificar: `issue-links.spec.ts` con *Tag sin coincidencias*, *Traducción del título*, *Perfil sin visitas*, `section.*` → `?tab=diseno` y *Otros destinos sin cambios*; `RevisionPage.test.tsx` sigue verde.
- [x] 7.3 `AdminShell.tsx`: contador en **Revisión**, en la barra y en el `Sheet`, con el número `aria-hidden`, el texto oculto y el tono del peor. Verificar:
  - `AdminShell.test.tsx` con *Errores y avisos*, *Solo sugerencias*, *La revisión falla* y *Menú móvil*;
  - *Navegar no repite la petición* (MSW cuenta un solo `GET`);
  - *Una escritura lo refresca*;
  - `AdminShell.a11y.test.tsx` con *Contador con nombre*;
  - `AdminLayout.responsive.test.tsx` verde.
- [x] 7.4 `curated-profiles/health-text.ts` (puro: textos de nivel, nombre accesible con `formatCount`, agrupación de faltantes por idioma) y `HealthBadge.tsx`. `ProfilesPage.tsx` pinta el semáforo en cada fila no archivada. Verificar:
  - `health-text.spec.ts`;
  - `ProfilesPage.test.tsx` con *Perfil con avisos*, *Perfil listo*, *Archivado sin semáforo*, *La salud falla* y *Una sola petición*;
  - siguen verdes los tests de los changes 3 y 7 (búsqueda, agrupación y menú «Más»).
- [x] 7.5 `HealthPanel.tsx` en la pestaña Publicación (D10), después del bloque del link y antes de `ResumeDownload`. Verificar:
  - `ProfileBuilderPage.test.tsx` con *Hallazgo de la selección* (sin aviso de cambios sin guardar y con el borrador intacto), *Hallazgo de una experiencia*, *Faltantes agrupados*, *Perfil sin guardar*, *Cambios sin guardar*, *Después de guardar*, *Publicar con avisos* y *Error al revisar*;
  - siguen verdes los tests de Publicación de los changes 1, 4, 5 y 8 y de `MissingTranslationsNotice`.
- [x] 7.6 Cierre del código del frontend: `npm run lint`, `npm run typecheck`, `npm test` y `npm run build` en `frontend/`, y `npm run perf:budget`, que tiene que dar lo mismo que en 1.1. Verificar: salida en `verification/7.6-frontend.txt`, con 0 bytes de diferencia en el arranque público.

## 8. Auditoría (D16)

- [x] 8.1 `frontend/scripts/check-a11y.mjs`:
  - un `setup` idempotente que le agrega a `ejemplo-dirigido` el `filterTag` `a11y-sin-coincidencias` solo si no lo tiene;
  - la entrada `admin-builder-salud` (`/admin/perfiles/<id>?tab=publicacion`; espera «Antes de publicar»; abre el `<details>` de faltantes si existe; exige 0 escrituras durante la entrada);
  - `admin-perfiles` espera un semáforo.

  Verificar: revisión del diff; la corrida va en 9.2.

## 9. App real sobre una base descartable

- [x] 9.1 Preparar `portfolio_health_check`:
  - en `backend/`: `npm run prisma:deploy`, `SEED_DISPOSABLE_DB=1 npm run seed:example` y `npm run admin:bootstrap` con credenciales de prueba generadas para la sesión (no las del owner);
  - la API en un puerto libre y la imagen de `frontend/Dockerfile` contra ella.

  Verificar: `npm run prisma:status` muestra `portfolio_health_check`; `GET /health` responde 200.
- [x] 9.2 Correr `A11Y_CHECK_DISPOSABLE_DB=1 A11Y_CHECK_PROFILE=ejemplo-backend A11Y_CHECK_ADMIN_EMAIL=… A11Y_CHECK_ADMIN_PASSWORD=… npm run a11y:check -- <base>` contra la app de 9.1. Verificar:
  - sale con 0;
  - `admin-builder-salud` aparece en los dos viewports con 0 `serious`/`critical` y 0 escrituras durante la entrada;
  - `admin-perfiles` audita con un semáforo «Con avisos»;
  - salida en `verification/9.2-a11y.txt`.
- [ ] 9.3 Recorrer **TC-65** completo en Chrome (los pasos del manual, 10.1) contra la app de 9.1, en escritorio y a 375 × 812. La sesión se abre con `fetch('/api/auth/login')`, sin escribir la contraseña en un campo. Si el change 12 todavía no está en la rama, el paso 6 se compara con el Dashboard filtrado a mano. Verificar:
  - transcripción en `verification/9.3-tc65.txt` con cada petición: un solo `GET` de salud por carga de Perfiles, y ningún `GET` de revisión al navegar sin escribir;
  - los textos literales;
  - las URL con `?tab=`;
  - el semáforo sin desbordar la fila a 375 px;
  - la consola sin errores.

  Si algo difiere del caso, anotar lo observado y corregir el texto del manual.

  **Parcial (queda sin marcar):** los ocho pasos se recorrieron en escritorio el 2026-12-24 (`verification/9.3-tc65.txt`, con la diferencia de la línea de base «Con avisos» ya anotada en el manual). **No se ejecutaron** a 375 × 812, la revisión de la consola ni la transcripción petición por petición del `GET` de salud por carga; la base descartable `portfolio_health_check` ya se eliminó.

## 10. Documentación (D17)

- [x] 10.1 `docs/MANUAL.md`:
  - **TC-65 — Revisar un perfil antes de publicarlo** (sección 3, después de TC-64; precondición con la base de ejemplo descartable; los pasos y resultados de D17);
  - B8 (el semáforo y sus tres niveles);
  - B12 (el bloque **Antes de publicar**, niveles, chequeos de secciones con su severidad, la ventana de visitas de 30 días UTC, la nota de lo guardado y los mensajes nuevos en la tabla);
  - B16 (el contador, qué suma y los destinos de **Abrir**);
  - la fila de TC-65 en la suite (§ 6).

  Verificar: revisión del diff.
- [x] 10.2 Capturas con `npm run manual:capture -- <base> --only tc65-antes-de-publicar,tc12a-perfiles-lista,bo-revision` (con `MANUAL_CAPTURE_DISPOSABLE_DB=1`) contra la app de 9.1. `capture-manual.mjs` suma `tc65-antes-de-publicar` (`sesion: true`; un solo `PATCH` de `cobol` en `ejemplo-dirigido`, solo si no lo tiene; espera «Antes de publicar»). Verificar:
  - *Captura reproducible*;
  - las tres imágenes en `docs/manual/`, cada una de 150 KB o menos, y el total de 8 MB o menos.
- [x] 10.3 `docs/manual/index.html` alineado con `MANUAL.md` (TC-65 con su `article`, índice lateral, imagen nueva, B8, B12 y B16). Verificar: `npm run manual:check` verde en `frontend/` e `index.html` de 1 MB o menos.
- [x] 10.4 `docs/CHANGELOG.md` (entrada del change) y `docs/backoffice/PROPUESTA-BACKOFFICE.md` § 5 (fila 11 marcada como hecha). Verificar: revisión del diff.
- [ ] 10.5 Al archivar, `CLAUDE.md` § Roadmap suma la línea: `- [x] \`add-curated-profile-health\` — salud del perfil «Antes de publicar»: \`GET /api/admin/consistency/curated-profiles[/:id]\` en \`cv-consistency\` (hallazgos de Revisión filtrados por lo que el perfil muestra, faltantes ES/EN, \`section.single-item\` y \`section.empty\`, visitas de 30 días UTC y enlaces activos) con el puerto \`CURATED_PROFILE_INSPECTOR\` y el composer que lee una vez; semáforo en Perfiles, bloque en Publicación, contador en Revisión y \`?tab=\` en sus enlaces; sin migraciones (archivado AAAA-MM-DD)`. Verificar: revisión del diff del archivado.

## 11. Cierre

- [x] 11.1 Correr las verificaciones finales:
  - en `backend/`: `npm run lint`, `npm run typecheck`, `npm run test`, `npm run cv:lint` (código 0), `npm run test:e2e` (contra `portfolio_health_e2e`) y `npm run openapi:export`, sin diferencias en `openapi.json`;
  - en `frontend/`: `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`, `npm run perf:budget`, `npm run manual:check` y `npm run api:types`, sin diferencias en `api.d.ts`.

  Verificar: todo verde; salida en `verification/11.1-cierre.txt`.
- [x] 11.2 `npx --no-install openspec validate add-curated-profile-health --strict` y `npx --no-install openspec validate --all --strict`. Verificar:
  - sin «Archive would refuse»;
  - sin fallas nuevas respecto de `main` (las de requisitos de más de 500 caracteres ya archivados se reportan aparte);
  - salida en `verification/11.2-validacion.txt`.
- [x] 11.3 Comprobar el alcance:
  - `git diff --stat <punta de la rama del change 10> -- backend/prisma backend/scripts frontend/src/test/setup.ts frontend/src/app frontend/package.json backend/package.json` vacío;
  - la base `portfolio` del owner sin escrituras;
  - `portfolio_health_e2e` y `portfolio_health_check` borradas.

  Verificar: nota en `verification/11.3-alcance.txt`.
