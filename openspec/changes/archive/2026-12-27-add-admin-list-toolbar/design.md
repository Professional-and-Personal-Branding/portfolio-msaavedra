# Design — add-admin-list-toolbar

## Context

Ver `proposal.md`. Estado verificado el 2026-12-23 sobre `main` (`fd04b15`), sobre la implementación en curso del change 1 (`feat/fix-admin-quick-frictions`) y sobre las specs de los changes 1 y 2 (`openspec/changes/fix-admin-quick-frictions/`, `openspec/changes/add-admin-ui-kit/`):

- **Datos disponibles.** Ningún endpoint de lista del panel pagina ni filtra por texto:
  - `GET /api/admin/curated-profiles` (`admin-curated-profile.controller.ts`, `@Get()` sin query) devuelve todos los perfiles en orden de creación (`findAll`, `createdAt asc`), con `archivedAt`, `listed`, `visibility`, `roleType` (`{es,en}` o nulo), `techFocus`, `title` (`{es,en}`), `slug` y `views`.
  - `GET /api/admin/experiences` devuelve todas, con `company`, `role` (`{es,en}`), `tags`, `technologies` y `visible`, en el orden canónico.
  - `GET /api/admin/skill-categories` devuelve las categorías con sus skills (`name`, `tags`, `order`, `categoryId`); las skills no tienen `visible`.
  - `GET /api/admin/applications?status=` filtra por estado en el servidor y devuelve `company`, `role`, `portal`, `profileSlug` y el resto, sin límite.
- **Pantallas.**
  - `ProfilesPage.tsx`: una `<ul>` con todas las filas; marca «Archivado» y «No enumerado».
  - `SkillsPage.tsx`: una tarjeta `<section aria-label>` por categoría, con sus skills como chips.
  - `ExperiencesPage.tsx`: una `<ul>` en orden canónico; usa `useEditParam` (`?editar=`) y busca el id en la lista completa.
  - `ApplicationsPage.tsx`: lee `?estado=` con `parseFilter` y escribe `setParams({ estado: next }, { replace: true })`, que **descarta los demás parámetros**. El filtro es un `<select>` nativo con `<Label>`. Los estados vacíos distinguen «Todavía no registraste postulaciones» (filtro `todas`) de «No hay postulaciones con este estado».
- **Búsqueda existente.** `curated-profiles/selection-overrides.ts` define `fold` (NFD, sin marcas `\p{M}`, minúsculas) privado y `filterSkillCategories(categories, query)`: filtra skills por nombre, descarta categorías sin coincidencias y devuelve todo con una búsqueda vacía o de espacios (D10 de `add-builder-skill-project-overrides`).
- **Router.** La app usa `createBrowserRouter` + `RouterProvider` (`app/App.tsx`), con `react-router` 7: las actualizaciones de ubicación corren dentro de `React.startTransition`. Un `<input>` controlado directamente por `useSearchParams` puede perder el cursor o teclas al escribir rápido.
- **Change 1.** `shared/use-view-param.ts` (ya implementado en su rama): `useViewParam(name, allowed, fallback)` lee contra una lista blanca, devuelve `fallback` sin reescribir la URL y escribe siempre `name=value` con la forma funcional y `replace: true`. `EmptyState` acepta `action` y `headingLevel`.
- **Change 2.** `ListToolbar` (D7 de `add-admin-ui-kit`) es presentacional y controlada: `searchLabel`, `query`, `onQueryChange`, `placeholder`, `count: { shown, total, noun }` y `children` para los filtros; no lee ni escribe la URL, no debouncea; **Limpiar búsqueda** y Escape llaman a `onQueryChange('')`. Ninguna pantalla la usa todavía. `StatusBadge` reemplaza a `STATUS_TONE` en Postulaciones.
- **Agrupación pública.** `features/navigation/group-profiles.ts` agrupa `CuratedProfileSummary` (con `roleType` ya resuelto a texto) por orden de aparición, con el grupo sin tipo de rol primero. Es código del arranque público.
- **Datos de ejemplo.** `docs/examples/cv-data.example.json` trae `ejemplo-archivado` (archivado, *Backend*), tres perfiles *Backend*, dos *Fullstack* y uno de *Arquitecto*, *Generalista* y *Liderazgo*, más `all` sin tipo de rol.
- **Auditoría y manual.** `check-a11y.mjs` arma entradas `[id, path]` con `setup`/`prepare`; ya audita `admin-perfiles`, `admin-skills`, `admin-experiencias` y `admin-postulaciones`. `capture-manual.mjs` tiene `tc12a-perfiles-lista`, `tc19a-experiencias`, `tc20-skills` y `bo-postulaciones`. El change 1 reserva TC-55 y el 2, TC-56; este, **TC-57**.

## Goals / Non-Goals

**Goals:** encontrar un perfil, una skill, una experiencia o una postulación escribiendo parte del nombre, sin tildes ni mayúsculas; que los archivados no estorben en el día a día; ver los perfiles por tipo de rol; que todo eso se pueda recargar, compartir y recuperar con Atrás desde la URL. Todo sin tocar el contrato ni el arranque público.

**Non-Goals:** ver `proposal.md` § Non-goals.

## Decisions

### D1 — Solo frontend, filtrado en el cliente

Las cuatro listas ya llegan completas al cliente (Context), con decenas de ítems. El filtrado es una función pura sobre `query.data`, memoizada por los parámetros; la caché de TanStack Query no cambia (mismas claves, mismas peticiones). Todo vive en el chunk diferido del panel; `Select` y `Switch` ya se usan en él (Dashboard, constructor, formularios), así que no suma código al arranque público ni dependencias.

Alternativas descartadas:
- **`?q=` en cada endpoint.** Contrato nuevo, OpenAPI y e2e para listas que caben en memoria; además Postulaciones ya filtra por estado en el servidor y la búsqueda se suma encima.
- **Importar el agrupador público (`group-profiles.ts`).** Trabaja con otro tipo (`CuratedProfileSummary`, `roleType` como texto) y acoplaría el panel al código del arranque público; el agrupador del panel es una función de diez líneas.

### D2 — Estado de la lista en la URL

| Lista | Texto | Filtro | Otros |
|---|---|---|---|
| Perfiles | `?q=` | `?estado=activos\|archivados\|todos` (por defecto `activos`) | `?agrupar=rol` |
| Skills | `?q=` | — | — |
| Experiencias | `?q=` | `?estado=todas\|visibles\|ocultas` (por defecto `todas`) | `?editar=` (existente) |
| Postulaciones | `?q=` | `?estado=` (existente: `activas` por defecto, `todas` o un estado) | — |

**Texto libre: `useSearchParamText(name)`** en `shared/use-search-param-text.ts`, devuelve `[value, setValue]`:
- `value` es una **copia local** (`useState`) inicializada desde la URL; el `<input>` de `ListToolbar` se controla con ella, así cada tecla se pinta en el mismo render aunque el router actualice la ubicación en una transición.
- `setValue(next)` actualiza la copia y escribe la URL **en cada cambio**, con la forma funcional de `setSearchParams` y `replace: true`, conservando los demás parámetros. Una cadena vacía **borra** el parámetro. El valor se guarda tal cual (sin `trim`): recortar al escribir se comería el espacio entre dos palabras.
- Si la URL cambia por fuera (Atrás, un enlace, **Limpiar filtros**), un efecto sincroniza la copia con el valor nuevo.
- Sin debounce: con `replace` no se suman entradas al historial y las listas son chicas. El filtrado usa `useDeferredValue(value)` para que una lista larga no frene el tipeo.

**Filtros cerrados: `useViewParam`** del change 1, con un cuarto argumento opcional `options?: { omitFallback?: boolean }`. Con `omitFallback: true`, escribir el valor por defecto **borra** el parámetro en lugar de escribirlo, así `/admin/perfiles` sin parámetros es el estado por defecto y no hay dos URLs para lo mismo. Sin el argumento, el hook se comporta como lo especifica el change 1 (`?tab=`, `?dias=` no cambian). `?agrupar=` usa `useViewParam('agrupar', ['rol', 'no'], 'no', { omitFallback: true })`: con el Switch apagado no queda nada en la URL.

Valores desconocidos (`?estado=borrados`, `?agrupar=x`) caen al valor por defecto **sin reescribir la URL**, como en el change 1.

Alternativas descartadas:
- **`<input>` controlado directamente por `useSearchParams`.** Con las actualizaciones en transición del router, el cursor salta al final y se pueden perder teclas; el test *Escribir rápido* lo detectaría.
- **Debounce de 300 ms antes de escribir la URL.** Agrega temporizadores a los tests y una ventana en la que recargar pierde lo escrito, para listas que filtran en microsegundos.
- **Un hook nuevo para los filtros cerrados.** `useViewParam` ya resuelve lista blanca, `replace` y conservación de parámetros; alcanza con la opción.

### D3 — Coincidencia común

`shared/text-match.ts` exporta:

```ts
export function foldText(text: string): string;            // NFD, sin \p{M}, minúsculas
export function matchesQuery(query: string, fields: readonly (string | null | undefined)[]): boolean;
```

`matchesQuery` recorta la búsqueda; vacía o de solo espacios coincide con todo; si no, coincide si algún campo plegado **contiene** la búsqueda plegada (subcadena, sin separar palabras). «nandu» encuentra «Ñandú», «ARQ» encuentra «Arquitecto». `selection-overrides.ts` reemplaza su `fold` privado por `foldText`; `filterSkillCategories` y sus tests no cambian.

Alternativas descartadas:
- **Búsqueda por palabras (todas deben aparecer en algún campo).** Más potente, pero el builder ya fijó la subcadena (D10 de `add-builder-skill-project-overrides`) y dos criterios en el mismo panel confunden.
- **Búsqueda difusa (distancia de edición).** Dependencia o código nuevo para un problema que la subcadena sin tildes resuelve.

### D4 — Perfiles: archivados ocultos, búsqueda y agrupación por tipo de rol

- **Campos de búsqueda:** `title.es`, `title.en`, `slug`, `roleType.es`, `roleType.en` y `techFocus`.
- **`?estado=`:** Select «Mostrar» con *Activos* (sin `archivedAt`, por defecto), *Archivados* y *Todos*. El conteo usa como total **todos** los perfiles de la API, así «Mostrando 13 de 14 perfiles» avisa que hay archivados fuera de la vista.
- **`?agrupar=rol`:** Switch «Agrupar por tipo de rol». `groupProfilesByRole(profiles)` en `curated-profiles/profile-list-filter.ts` agrupa por `roleType?.es` recortado, en orden de primera aparición (el orden de la API), con el grupo sin tipo de rol primero, como la navegación pública. Cada grupo es un `<section aria-labelledby>` con un `<h2>` «Backend · 3» («Sin tipo de rol» para el grupo vacío) y su propia `<ul>`. Los filtros se aplican antes de agrupar; un grupo sin filas no se pinta.
- Sin agrupar, la lista es la de hoy, en el mismo orden.
- `filterProfiles(profiles, { q, estado })` y `groupProfilesByRole` son puras y tienen tests propios.

Alternativas descartadas:
- **Agrupar por defecto.** La URL de la propuesta (`?agrupar=rol`) es explícita, y la lista plana conserva el orden de creación que el owner ya conoce; ver Open Question 1.
- **Mostrar los archivados al final, atenuados.** Siguen ocupando la lista que se usa a diario; el filtro *Archivados* los encuentra en un paso, y desarchivar sigue en la pestaña Publicación.

### D5 — Skills: la búsqueda del constructor

`?q=` pasa por `filterSkillCategories` tal cual, el mismo criterio que la pestaña Selección del constructor: **por nombre de skill** (no por tags ni por el nombre de la categoría). Mientras hay búsqueda:
- Las categorías sin coincidencias no se pintan; las que quedan muestran solo las skills que coinciden y su encabezado sigue con **Editar categoría**, **Borrar categoría** y **Skill**.
- El texto de la categoría «N skills» sigue contando todas las skills de la categoría (lo que borra **Borrar categoría**), no las filtradas.
- El conteo de la barra es de skills: «Mostrando 2 de 41 skills».

Sin búsqueda, la pantalla es la de hoy, incluidas las categorías vacías («Sin skills todavía.»).

Alternativa descartada: **buscar también por tag o por categoría.** Divergiría de la pestaña Selección; si el owner lo pide, se cambia `filterSkillCategories` en un solo lugar para las dos pantallas.

### D6 — Experiencias: búsqueda y visibilidad

- **Campos de búsqueda:** `company`, `role.es`, `role.en`, `tags` y `technologies` (cada tag o tecnología es un campo).
- **`?estado=`:** Select «Mostrar» con *Todas* (por defecto), *Visibles* y *Ocultas*.
- El orden canónico (`startDate` desc, `order` asc) no cambia: se filtra sin reordenar.
- `?editar=<id>` sigue buscando en la **lista completa**: el enlace «Abrir» de Revisión abre el diálogo aunque la experiencia esté fuera del filtro. Guardar una experiencia que deja de coincidir la saca de la vista; el aviso «Experiencia actualizada» lo confirma.
- `filterExperiences(experiences, { q, estado })` en `experiences/experience-list-filter.ts`, pura y con tests.

Alternativa descartada: **default *Visibles*.** La spec vigente pide listar todas, incluidas las ocultas, y marcarlas; ocultarlas por defecto haría desaparecer lo que el owner está por publicar.

### D7 — Postulaciones: búsqueda sobre el filtro del servidor

- `?estado=` sigue pidiéndose a la API (`status=`), sin cambios en `parseFilter`, `filterStatuses` ni la clave de caché. Se lee con `useViewParam('estado', FILTER_OPTIONS.map(o => o.value), DEFAULT_FILTER, { omitFallback: true })`: **deja de pisar** `?q=` y cualquier otro parámetro. Elegir *Activas* deja la URL sin `?estado=`; elegir *En entrevistas* escribe `?estado=interviewing`, como hoy.
- `?q=` filtra en el cliente por `company` y `role` (`matchesApplication` en `application-status.ts`) sobre lo que devolvió la API.
- El `<select>` nativo pasa al `Select` compartido (`shared/components/ui/select.tsx`) con la etiqueta «Estado», dentro del hueco de filtros de `ListToolbar` (E10).
- El conteo usa como total lo que devolvió la API para ese estado: «Mostrando 2 de 9 postulaciones».
- **Exportar CSV** no cambia: exporta por estado (`downloadApplicationsCsv(statuses)`) e ignora `?q=`. B15 lo aclara.

Alternativas descartadas:
- **Traer siempre todas y filtrar el estado en el cliente.** Cambia la clave de caché y el comportamiento verificado por la spec (*se pide `status=INTERVIEWING`*) sin ganar nada.
- **Exportar lo filtrado por `?q=`.** Pide generar el CSV en el cliente (duplicando la protección contra fórmulas del servidor) o un `q` en la API; ver Open Question 2.

### D8 — Lista sin resultados frente a lista vacía

Cuando la API devuelve ítems pero los filtros no dejan ninguno, la pantalla muestra un `EmptyState` propio: título «Ningún resultado», descripción con la búsqueda entre comillas latinas si la hay («Nada coincide con «zzz» y los filtros elegidos.») y la acción **Limpiar filtros**. La acción, en **una sola** escritura funcional de `setSearchParams`, borra `q` y el filtro de esa lista (`estado`) y conserva el resto (`agrupar`, `editar`). El estado vacío de datos («Todavía no hay…») y el de Postulaciones por estado («No hay postulaciones con este estado») siguen como están: aparecen cuando la API devuelve una lista vacía.

En Perfiles, si el filtro es *Activos* y todos están archivados, se ve «Ningún resultado» con **Limpiar filtros**, que vuelve a *Activos*… y la lista seguiría vacía. Por eso, en Perfiles, el texto suma «Hay 3 archivados: elegí *Archivados* en Mostrar.» (con `formatCount`: «Hay 1 archivado…») cuando `estado` es `activos` y hay archivados.

Alternativa descartada: **dos llamadas a `setValue`** (una por parámetro). Dentro del mismo evento, la segunda escritura funcional puede leer la ubicación anterior y deshacer la primera; una sola escritura es determinista.

### D9 — Conteo y accesibilidad

- `ListToolbar` recibe `count = { shown, total, noun }` con los sustantivos «perfil/perfiles», «skill/skills», «experiencia/experiencias» y «postulación/postulaciones»; su `role="status"` anuncia el resultado al filtrar.
- `searchLabel`: «Buscar perfiles», «Buscar skills», «Buscar experiencias» y «Buscar postulaciones». Cada filtro tiene su etiqueta visible («Mostrar», «Estado») o, en el Switch, su `<Label htmlFor>`.
- La barra va entre el `PageHeader` y la lista. En Perfiles, Skills y Experiencias se pinta solo cuando la API devolvió al menos un ítem: durante la carga, el error o una lista vacía de datos, la pantalla es la de hoy. En Postulaciones se pinta siempre que la consulta respondió, aunque el estado elegido no tenga postulaciones, porque el filtro de estado vive dentro de la barra y tiene que seguir al alcance.
- Con la agrupación, la jerarquía de encabezados queda `h1` (página) → `h2` (grupo).

### D10 — Dos entradas nuevas en `a11y:check`

- `admin-perfiles-agrupados` → `/admin/perfiles?agrupar=rol&estado=todos`: espera al menos un `<h2>` de grupo y audita la lista agrupada con la barra, el Select y el Switch.
- `admin-skills-sin-resultados` → `/admin/skills?q=zzzz-sin-resultados`: espera «Ningún resultado» y la acción **Limpiar filtros**, y audita el estado vacío con la barra llena.

Suman 4 cargas (dos entradas por dos viewports). `admin-experiencias` y `admin-postulaciones` ya auditan esas pantallas con la barra montada. Como siempre, el script exige `A11Y_CHECK_DISPOSABLE_DB=1`; ninguna de las dos entradas escribe.

Alternativa descartada: **una entrada por pantalla filtrada.** Las cuatro usan la misma barra; las dos elegidas cubren lo que no se ve en las entradas existentes (encabezados de grupo y el estado sin resultados).

### D11 — TC-57 y capturas

El manual suma **TC-57 — Buscar y filtrar en los listados** (sección 3, después de TC-56): en Experiencias, «brujula» encuentra *Brújula Demo* (sin tilde ni mayúscula) y *Ocultas* deja solo las ocultas; en Skills, «spring» deja solo *Spring Boot* y su categoría; en Perfiles, que `ejemplo-archivado` no aparezca por defecto y sí con *Archivados*, el conteo, la agrupación por tipo de rol, recargar y Atrás con la URL; en Postulaciones, búsqueda por empresa combinada con un estado, y que el CSV siga saliendo por estado; **Limpiar filtros**. Se actualizan B4, B5, B8 y B15 y la tabla de la suite (§ 6).

Capturas con `npm run manual:capture -- <base> --only …` contra la API de ejemplo: nueva `tc57-perfiles-agrupados` (`/admin/perfiles?agrupar=rol`, esperar «Backend») y regeneradas `tc12a-perfiles-lista` (sin `ejemplo-archivado` y con la barra), `tc19a-experiencias`, `tc20-skills` y `bo-postulaciones`.

## Risks

- **Teclas perdidas con un campo atado a la URL.** Mitigado con la copia local de D2; el test *Escribir rápido* (`userEvent.type` de una frase con espacios) lo fija.
- **El archivado «desaparece» para quien no conoce el filtro.** El conteo «Mostrando 13 de 14» y el texto de D8 lo señalan; TC-57 y B8 lo documentan.
- **Tests vigentes que asumen la lista completa.** `ProfilesPage.test.tsx` (*distingue un perfil publicado de un duplicado y de un archivado*) monta un archivado y espera verlo: pasa a montar la ruta con `?estado=todos`. Los de Postulaciones que leen el `<select>` nativo pasan al `Select` (rol `combobox`).
- **`useViewParam` compartido con el change 1.** La opción es aditiva; los tests del change 1 (`?tab=`, `?dias=`) siguen verdes sin tocarlos.
- **Conflictos al apilar.** Los changes 6 y 7 tocan las mismas filas (Perfiles, Experiencias, Skills). Este va tercero; los siguientes salen de su punta. Los TC están reservados (TC-57).

## Migration Plan

Sin migración de datos ni de contrato. Despliegue normal del frontend; el arranque público no cambia (`perf:budget` igual). Vuelta atrás: revertir el commit. Un enlace con `?q=` o `?agrupar=` abierto con la versión anterior muestra la lista completa (los parámetros se ignoran).

## Open Questions

Ninguna bloqueante. Tres decisiones de este change que el owner puede pedir cambiar sin tocar el resto:

1. **[no bloqueante]** ¿Perfiles agrupado por tipo de rol por defecto? Opciones: A) no, se activa con el Switch (`?agrupar=rol`); B) sí, y el Switch lo apaga (`?agrupar=no`). Recomiendo **A**: la URL de la propuesta lo nombra como opción y la lista plana conserva el orden de creación.
2. **[no bloqueante]** ¿**Exportar CSV** respeta `?q=`? Opciones: A) no, exporta por estado como hoy y B15 lo aclara; B) sí, con un `q` en `GET /api/admin/applications/export` (contrato nuevo, change aparte). Recomiendo **A**: el CSV es para respaldo y planillas, donde se filtra mejor; B rompe el «solo frontend» de este change.
3. **[no bloqueante]** ¿La búsqueda de Skills mira también los tags? Opciones: A) no, solo el nombre, igual que la pestaña Selección; B) sí, en las dos pantallas a la vez (un cambio en `filterSkillCategories`). Recomiendo **A** por ahora: el change 10 (autocompletar tags) es el lugar natural para trabajar los tags.
