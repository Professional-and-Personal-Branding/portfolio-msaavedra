# add-admin-list-toolbar — Búsqueda, filtros y agrupación en la URL de los listados del panel

> Change **3 de 16** del plan del backoffice (`docs/backoffice/PROPUESTA-BACKOFFICE.md` § 4.1 ítem 2, § 5 fila 3 y § 6). El owner aceptó todas las recomendaciones el 2026-12-23 (§ 9): P1 = A (los 16 changes en el orden de la § 5; del 1 al 4 antes del deploy 1.0.0, porque son solo cliente). Se apila sobre el change 2, `add-admin-ui-kit` (que entrega `ListToolbar`), y este sobre el change 1, `fix-admin-quick-frictions` (que entrega `useViewParam` y `EmptyState` con acción). Caso de prueba reservado: **TC-57**.

## Why

Dos hallazgos del relevamiento, verificados en el código de `main` (`fd04b15`) y en los changes 1 y 2:

- **F5 — Los listados no tienen búsqueda ni filtros.** Perfiles (`ProfilesPage.tsx`) pinta todos los perfiles en una sola lista, archivados incluidos, sin forma de encontrar uno por slug o por tipo de rol. Skills (`SkillsPage.tsx`) muestra todas las categorías abiertas con todas sus skills. Experiencias pinta las quince en orden cronológico, sin distinguir más que con la marca «Oculta». Postulaciones solo filtra por estado, con un `<select>` nativo (E10). La búsqueda que sí existe (`filterSkillCategories`, sin tildes ni mayúsculas) vive solo en la pestaña Selección del constructor.
- **F11 — El estado de la vista no vive en la URL.** El change 1 lo resuelve para `?tab=` y `?dias=`; en los listados, salvo `?estado=` de Postulaciones, no hay nada que recargar, compartir o recuperar con Atrás. Además, `ApplicationsPage` escribe `setParams({ estado })`, que pisa cualquier otro parámetro.

Los datos alcanzan: ningún endpoint de lista del panel pagina (`GET /api/admin/curated-profiles` trae todos los perfiles, archivados incluidos; experiencias, categorías con sus skills y postulaciones tampoco cortan). Filtrar en el cliente no pide contrato nuevo.

## What Changes

- **Solo frontend, en el chunk del panel** (D1). Sin cambios en `backend/`, la base, `openapi.json` ni `api.d.ts`; sin dependencias nuevas; el arranque público no cambia (`perf:budget`).
- **Estado de la lista en la URL** (D2): `?q=` (texto libre) con un hook nuevo, `useSearchParamText`, que mantiene una copia local del campo para no perder teclas (el router de la app actualiza en una transición), escribe con `replace` y conserva los demás parámetros; los filtros cerrados reusan `useViewParam` del change 1, que suma una opción `omitFallback` para no escribir el valor por defecto. Sin debounce y sin almacenamiento del navegador.
- **Coincidencia común** (D3): sin tildes, sin mayúsculas y por subcadena, con `foldText` y `matchesQuery` en `shared/text-match.ts`. `filterSkillCategories` pasa a usarla sin cambiar su comportamiento.
- **Perfiles** (D4): busca por título (ES y EN), slug, tipo de rol y tecnología destacada; `?estado=activos|archivados|todos` con **los archivados ocultos por defecto**; `?agrupar=rol` (Switch «Agrupar por tipo de rol») agrupa por `roleType` con un encabezado por grupo.
- **Skills** (D5): `?q=` filtra las skills por nombre con `filterSkillCategories`, el mismo criterio que la pestaña Selección; las categorías sin coincidencias se ocultan mientras se busca.
- **Experiencias** (D6): busca por empresa, rol (ES y EN), tags y tecnologías; `?estado=todas|visibles|ocultas` (todas por defecto); el orden canónico no cambia.
- **Postulaciones** (D7): `?q=` busca por empresa o puesto sobre la lista que ya filtró la API por estado; el filtro de estado pasa al `Select` compartido dentro de la barra y deja de pisar los demás parámetros. **Exportar CSV** sigue exportando por estado.
- **Sin resultados** (D8): un estado vacío propio («Ningún resultado») con **Limpiar filtros**, distinto de «Todavía no hay…».
- **Conteo** (D9): «Mostrando 3 de 14 perfiles» en la región de estado de `ListToolbar`.
- **Auditoría** (D10): `a11y:check` suma `admin-perfiles-agrupados` y `admin-skills-sin-resultados`.
- **Manual** (D11): **TC-57 — Buscar y filtrar en los listados**, B4, B5, B8 y B15 actualizados, una captura nueva y cuatro regeneradas.

## Non-goals

- **Filtrar o paginar en el servidor.** Los volúmenes del panel son de decenas de ítems; un `?q=` en la API sería contrato nuevo sin necesidad.
- **Más listados** (Formación, Proyectos, Repositorios, Integraciones, enlaces de seguimiento): la fila 3 de la § 5 nombra cuatro. Los demás pueden adoptar las mismas piezas después.
- **Filtro por visibilidad o por enumeración en Perfiles**: el owner pidió ocultar los archivados y agrupar por rol; la visibilidad ya se lee en la insignia de cada fila.
- **Ordenar los listados por otra columna**: el orden de cada lista no cambia (experiencias, el canónico de D1 de `add-curated-profile-resolution`).
- **Edición desde la fila, Subir/Bajar y reordenamiento**: change 6. **Menú «Más» y borrado con impacto**: change 7.
- **Autocompletar tags**: change 10.
- **Re-tematizar o cambiar `ListToolbar`**: la barra queda como la entrega el change 2; acá solo se cablea.
- **Exportar a CSV lo filtrado por `?q=`**: ver Open Question 2 de `design.md`.

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `admin-backoffice-shell`: ADDED *Estado de los listados en la URL*, *Coincidencia de la búsqueda de los listados* y *Listado sin resultados*.
- `curated-profile-builder`: MODIFIED *Listado y ficha de perfiles curados* (archivados ocultos por defecto); ADDED *Búsqueda, filtro y agrupación de perfiles*.
- `admin-content-management`: ADDED *Búsqueda de skills* y *Búsqueda y filtro de experiencias*.
- `application-tracking`: MODIFIED *Pantalla Postulaciones* (búsqueda por empresa o puesto, filtro en el `Select` compartido, parámetros conservados).
- `web-accessibility`: ADDED *La auditoría ve los listados agrupados y sin resultados*.
- `platform-manual`: ADDED *Caso TC-57 de la búsqueda en los listados*.

## Impact

- **Frontend (`frontend/src/features/backoffice/`):**
  - Nuevos en `shared/`: `use-search-param-text.ts`, `text-match.ts` y sus tests.
  - `shared/use-view-param.ts` (del change 1): cuarto argumento opcional `{ omitFallback }`; sin él, el comportamiento no cambia.
  - `curated-profiles/`: `ProfilesPage.tsx` (barra, filtro, agrupación) y `profile-list-filter.ts` (filtrado y agrupación puros); `selection-overrides.ts` importa `foldText` en lugar de su `fold` privado.
  - `skills/SkillsPage.tsx`, `experiences/ExperiencesPage.tsx` (más `experience-list-filter.ts`), `applications/ApplicationsPage.tsx` y `applications/application-status.ts` (`matchesApplication`).
- **Scripts:** `frontend/scripts/check-a11y.mjs` (dos entradas) y `frontend/scripts/capture-manual.mjs` (una entrada).
- **Backend, base y contrato:** sin cambios.
- **Docs:** `docs/MANUAL.md` y `docs/manual/index.html` (TC-57, B4, B5, B8, B15, suite § 6), `docs/CHANGELOG.md`, `docs/backoffice/PROPUESTA-BACKOFFICE.md` § 5 (fila 3) y la línea del roadmap en `CLAUDE.md` al archivar.
- **Sin cambios** en el arranque público, `frontend/src/features/navigation/` (el `group-profiles.ts` público no se toca), `frontend/src/app/providers.tsx`, Caddy, la CSP, `package.json` ni `frontend/src/test/setup.ts`.
