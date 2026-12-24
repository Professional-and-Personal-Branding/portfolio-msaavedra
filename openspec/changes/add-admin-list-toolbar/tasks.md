# Tasks — add-admin-list-toolbar

> Referencias: `proposal.md`, `design.md` (D1–D11) y los deltas de `specs/` (`admin-backoffice-shell`, `curated-profile-builder`, `admin-content-management`, `application-tracking`, `web-accessibility`, `platform-manual`). La evidencia va en `verification/`, como en los changes 1 y 2.
>
> **Precondición:** existe la rama del change 2, `add-admin-ui-kit` (con `ListToolbar`, `StatusBadge` y `EmptyState` con acción, más `useViewParam` del change 1 debajo). No hace falta su merge: la rama de este change sale de la **punta de la rama del change 2** (`git merge-base --is-ancestor <punta de la rama del change 2> HEAD`) y el PR va con base `main`, como el resto de la pila. Si la rama del change 2 no existe o no tiene `shared/ListToolbar.tsx`, no se empieza. Antes de abrir el PR, si el change 2 ya entró a `main`, se rebasa sobre `main`.
>
> **Orden:** 1 → 2 → 3 → 4 → 5 → 6 → 7 → 8 → 9. Cada grupo de código va en el mismo commit que sus tests. El 8 (docs) puede escribirse en paralelo con el 6, salvo las capturas, que necesitan la app de 7.
>
> **Sin backend (D1):** si una tarea parece pedir un cambio en `backend/src`, `backend/prisma`, `backend/scripts`, en `ListToolbar` (del change 2) o en `package.json`, se detiene y se consulta al arquitecto. **No se toca `frontend/src/test/setup.ts`**, `frontend/src/app/providers.tsx` ni `frontend/src/features/navigation/`.
>
> **Bases:**
> - `portfolio` (la del owner, `localhost:5434`): **ninguna** tarea le escribe ni corre `a11y:check`, `manual:capture` o la app contra ella.
> - `portfolio_list_toolbar_check`: base descartable **nueva** en el mismo contenedor, sembrada con el ejemplo, para la app real (7); se borra al terminar. En PowerShell: `$env:DATABASE_URL = "postgresql://portfolio:portfolio@localhost:5434/portfolio_list_toolbar_check?schema=public"`.
>
> Antes de cada comando que escriba en una base, correr `npm run prisma:status` en `backend/` y confirmar el destino.

## 1. Punto de partida

- [ ] 1.1 Confirmar en la rama lo que describe el Context de `design.md`: `ListToolbar` con la firma de D7 de `add-admin-ui-kit` y sin usos; `useViewParam` con tres argumentos; `ApplicationsPage` con `setParams({ estado: next }, …)` y el `<select>` nativo; `fold` privado en `selection-overrides.ts`; los endpoints de lista sin paginación. Verificar: `npm run lint`, `npm run typecheck`, `npm test` y `npm run build` verdes en `frontend/`, y `npm run perf:budget` anotado como referencia; salida en `verification/1.1-punto-de-partida.txt`.

## 2. Piezas compartidas (D2, D3)

- [ ] 2.1 `shared/text-match.ts` con `foldText` y `matchesQuery` (D3); `selection-overrides.ts` importa `foldText` y borra su `fold`. Verificar: `text-match.spec.ts` (*Sin tildes ni mayúsculas*, «ARQ» en «Arquitecto», *Solo espacios* coincide con todo, campos `null`/`undefined` ignorados, subcadena en medio de una palabra); `selection-overrides.spec.ts` sigue verde sin cambios.
- [ ] 2.2 `shared/use-view-param.ts`: cuarto argumento `options?: { omitFallback?: boolean }`; con `true`, escribir el `fallback` borra el parámetro. Verificar: `use-view-param.test.tsx` suma *Valor por defecto fuera de la URL* y *Conserva otros parámetros al borrar*; los casos del change 1 (`?tab=`, `?dias=`) siguen verdes sin tocarlos.
- [ ] 2.3 `shared/use-search-param-text.ts` (`useSearchParamText(name)`) con la copia local, la escritura funcional con `replace`, el borrado con cadena vacía y la sincronización cuando la URL cambia por fuera (D2). Verificar: `use-search-param-text.test.tsx` en un `createMemoryRouter` + `RouterProvider` (el mismo tipo de router que la app, con sus transiciones) con *Escribir rápido* (`userEvent.type` de «spring boot»: el campo y `?q=` completos, con el espacio), *Sin entradas nuevas en el historial* (el `history` no crece), *Atrás cambia la búsqueda* (navegar y volver sincroniza la copia), vacío borra `q` y `?editar=` intacto.
- [ ] 2.4 Helper de **Limpiar filtros** (D8): una sola escritura funcional que borra los nombres dados. Verificar: test que limpia `q` y `estado` de `?q=a&estado=b&agrupar=rol&editar=x` y deja `agrupar` y `editar`.

## 3. Perfiles (D4, D8, D9)

- [ ] 3.1 `curated-profiles/profile-list-filter.ts`: `filterProfiles(profiles, { q, estado })` y `groupProfilesByRole(profiles)` (D4). Verificar: `profile-list-filter.spec.ts` con *Archivados ocultos por defecto*, *Archivados*, *Todos*, *Buscar por tipo de rol*, *Buscar por slug*, título en EN, `techFocus`, perfil con `roleType` nulo, *Agrupar* («Sin tipo de rol» primero, orden de primera aparición) y grupos sin filas descartados.
- [ ] 3.2 `ProfilesPage.tsx`: `ListToolbar` («Buscar perfiles», conteo «perfil/perfiles»), Select **Mostrar** y Switch «Agrupar por tipo de rol» con `useViewParam(…, { omitFallback: true })`; lista agrupada con `<section aria-labelledby>` y `<h2>` «Backend · 2»; «Ningún resultado» con **Limpiar filtros** y el texto de archivados de D8. Verificar: `ProfilesPage.test.tsx` con los escenarios de *Listado y ficha de perfiles curados* (*Archivados ocultos por defecto*, *Ver los archivados*) y de *Búsqueda, filtro y agrupación de perfiles* (*Agrupar*, *Agrupar con búsqueda*, *Desactivar la agrupación*), *Limpiar filtros* y *Recargar con la búsqueda* (montar con `?q=back`); el test vigente *distingue un perfil publicado de un duplicado y de un archivado* pasa a montar `?estado=todos` y sigue verde.

## 4. Skills y Experiencias (D5, D6)

- [ ] 4.1 `SkillsPage.tsx`: `ListToolbar` («Buscar skills», conteo de skills) con `filterSkillCategories` y «Ningún resultado» (D5, D8). Verificar: `SkillsPage.test.tsx` con *Buscar una skill*, *Acciones de la categoría filtrada*, *Conteo de la categoría completo*, *Categorías vacías sin búsqueda* y *Ningún resultado* («Mostrando 0 de 16 skills»); los tests de *Gestión de skills por categoría* (incluidos los del change 1) siguen verdes.
- [ ] 4.2 `experiences/experience-list-filter.ts` (`filterExperiences`) y `ExperiencesPage.tsx` con `ListToolbar` («Buscar experiencias»), Select **Mostrar** y «Ningún resultado» (D6). Verificar: `experience-list-filter.spec.ts` (campos de D6, orden relativo conservado, *Solo las ocultas*) y `ExperiencesPage.test.tsx` con *Buscar por tecnología*, *Solo las ocultas*, *Editar fuera del filtro* (`?estado=ocultas&editar=<id>` abre el diálogo y deja `estado`), *Valor desconocido* (`?estado=borradas`) y *Lista vacía de datos* (sin barra).

## 5. Postulaciones (D7)

- [ ] 5.1 `application-status.ts`: `matchesApplication(application, q)` por `company` y `role`. `ApplicationsPage.tsx`: `useViewParam('estado', …, DEFAULT_FILTER, { omitFallback: true })` en lugar de `setParams({ estado })`; `ListToolbar` («Buscar postulaciones», conteo sobre lo que devolvió la API) con el `Select` «Estado» en sus filtros; «Ningún resultado» cuando la búsqueda vacía la lista; los estados vacíos por estado sin cambios; la barra visible aunque el estado no tenga postulaciones (D9). Verificar: `ApplicationsPage.test.tsx` con los escenarios de *Pantalla Postulaciones* (*Filtro en la URL*, *Vacío*, *Buscar por empresa o puesto* sin petición nueva, *Búsqueda y estado juntos*, *Filtro en el Select compartido*, *El CSV sigue saliendo por estado*); los tests que usaban el `<select>` pasan al `combobox`; `download-csv.spec.ts` sin cambios.
- [ ] 5.2 Cierre del código: `npm run lint`, `npm run typecheck`, `npm test` y `npm run build` en `frontend/`; `npm run perf:budget` igual al de 1.1 (D1). Verificar: salida en `verification/5.2-frontend.txt` con la diferencia de `perf:budget` (esperado: 0 bytes en el arranque público) y `git diff --exit-code backend/openapi.json frontend/src/shared/types/api.d.ts`.

## 6. Auditoría (D10)

- [ ] 6.1 `frontend/scripts/check-a11y.mjs`: entradas `admin-perfiles-agrupados` (`/admin/perfiles?agrupar=rol&estado=todos`; `prepare` espera un `h2` de grupo en 5 s) y `admin-skills-sin-resultados` (`/admin/skills?q=zzzz-sin-resultados`; `setup` cuenta `POST`, `PATCH`, `PUT` y `DELETE` a `/api/admin/`; `prepare` espera «Ningún resultado» y **Limpiar filtros**, y exige 0 escrituras). Verificar: revisión del diff; la corrida va en 7.2.

## 7. App real sobre base descartable

- [ ] 7.1 Preparar `portfolio_list_toolbar_check`: en `backend/`, `npm run prisma:deploy`, `SEED_DISPOSABLE_DB=1 npm run seed:example` y `npm run admin:bootstrap` con credenciales de prueba generadas para la sesión (no las del owner); API en un puerto libre y la imagen de `frontend/Dockerfile` contra ella. Verificar: `npm run prisma:status` muestra `portfolio_list_toolbar_check`; `GET /health` 200.
- [ ] 7.2 Correr `A11Y_CHECK_DISPOSABLE_DB=1 A11Y_CHECK_PROFILE=ejemplo-backend A11Y_CHECK_ADMIN_EMAIL=… A11Y_CHECK_ADMIN_PASSWORD=… npm run a11y:check -- <base>` contra la app de 7.1. Verificar: sale con 0; `admin-perfiles-agrupados` y `admin-skills-sin-resultados` figuran en los dos viewports con 0 `serious`/`critical`; `admin-perfiles`, `admin-skills`, `admin-experiencias` y `admin-postulaciones` siguen sin violaciones bloqueantes con la barra montada; salida en `verification/7.2-a11y.txt`.
- [ ] 7.3 Recorrer **TC-57** completo en Chrome (pasos del manual, 8.1) contra la app de 7.1, en escritorio y a 375 × 812, con la sesión abierta por `fetch('/api/auth/login')` sin escribir la contraseña en un campo. Verificar: transcripción en `verification/7.3-tc57.txt` con las URLs de cada paso (`?q=`, `?estado=`, `?agrupar=`), el texto del `role="status"`, el historial tras escribir (Atrás vuelve a la pantalla anterior), la petición del CSV sin `q`, el escribir rápido sin teclas perdidas, la barra en dos líneas a 375 px y la consola sin errores. Si algo difiere del caso, anotar lo observado y corregir el texto del manual.

## 8. Documentación

- [ ] 8.1 `docs/MANUAL.md`: **TC-57 — Buscar y filtrar en los listados** (sección 3, después de TC-56; precondición con la base de ejemplo descartable; pasos y resultados de D11, con dos postulaciones creadas en el caso, *Atlas Demo* y *Nimbus Ejemplo*); B4 (búsqueda y **Mostrar**), B5 (búsqueda por nombre, como la pestaña Selección), B8 (búsqueda, archivados ocultos por defecto, agrupación) y B15 (búsqueda por empresa o puesto, `Select` de estado y CSV por estado); fila de TC-57 en la suite (§ 6). Verificar: revisión del diff.
- [ ] 8.2 Capturas con `npm run manual:capture -- <base> --only tc57-perfiles-agrupados,tc12a-perfiles-lista,tc19a-experiencias,tc20-skills,bo-postulaciones` (con `MANUAL_CAPTURE_DISPOSABLE_DB=1`) contra la app de 7.1; `capture-manual.mjs` suma `tc57-perfiles-agrupados` (`/admin/perfiles?agrupar=rol`, `sesion: true`, esperar «Backend»). Verificar: las cinco imágenes en `docs/manual/`, cada una ≤ 150 KB y el total ≤ 8 MB; `tc12a-perfiles-lista` sin `ejemplo-archivado`.
- [ ] 8.3 `docs/manual/index.html` alineado con `MANUAL.md` (caso TC-57 con su `article`, índice lateral, imagen nueva, B-pantallas actualizadas). Verificar: `npm run manual:check` verde en `frontend/` e `index.html` ≤ 1 MB.
- [ ] 8.4 `docs/CHANGELOG.md` (entrada del change) y `docs/backoffice/PROPUESTA-BACKOFFICE.md` § 5 (fila 3 marcada como hecha). Verificar: revisión del diff.
- [ ] 8.5 Al archivar, `CLAUDE.md` § Roadmap suma la línea: `- [x] \`add-admin-list-toolbar\` — búsqueda sin tildes y filtros en la URL (\`?q=\`, \`?estado=\`, \`?agrupar=rol\`) en Perfiles (archivados ocultos por defecto y agrupación por tipo de rol), Skills, Experiencias y Postulaciones (\`Select\` compartido; el CSV sigue por estado), con «Ningún resultado» y **Limpiar filtros**; solo frontend, filtrado en el cliente y sin cambios de contrato (archivado AAAA-MM-DD)`. Verificar: revisión del diff del archivado.

## 9. Cierre

- [ ] 9.1 `frontend/`: `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`, `npm run perf:budget` y `npm run manual:check`; `backend/`: `npm run openapi:export` sin diferencias en `openapi.json`. Verificar: todo verde; salida en `verification/9.1-cierre.txt`.
- [ ] 9.2 `npx --no-install openspec validate add-admin-list-toolbar --strict` y `npx --no-install openspec validate --all --strict`, sin «Archive would refuse» y sin fallas nuevas respecto de `main` (las de requisitos de más de 500 caracteres ya archivados se reportan aparte). Al archivar, confirmar que *Listado y ficha de perfiles curados* y *Pantalla Postulaciones* siguen existiendo con ese nombre exacto en `openspec/specs/` (ningún change anterior de la pila los renombró). Verificar: salida en `verification/9.2-validacion.txt`.
- [ ] 9.3 `git diff --stat <punta de la rama del change 2> -- backend/src backend/prisma backend/scripts frontend/src/test/setup.ts frontend/src/app/providers.tsx frontend/src/features/navigation frontend/src/themes frontend/package.json frontend/src/features/backoffice/shared/ListToolbar.tsx` vacío (D1), la base `portfolio` del owner sin escrituras y `portfolio_list_toolbar_check` borrada. Verificar: nota en `verification/9.3-alcance.txt`.
