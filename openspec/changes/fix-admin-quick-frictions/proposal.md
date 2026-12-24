# fix-admin-quick-frictions — Arreglos de fricción inmediata del panel

> Change **1 de 16** del plan del backoffice (`docs/backoffice/PROPUESTA-BACKOFFICE.md` § 4.1 ítem 1 y § 5 fila 1). El owner aceptó todas las recomendaciones el 2026-12-23 (§ 9): P1 = A (los 16 changes en el orden de la § 5, con el 1 al 4 antes del deploy 1.0.0), P3 = A (se mantiene D25: Integraciones sin ítem en la barra) y P4 = A (sin paleta Ctrl/Cmd+K). Caso de prueba reservado: **TC-55**.

## Why

El panel tiene siete fricciones chicas que no piden contrato nuevo y que hoy obligan a rodeos o dan señales falsas (verificadas en el código de `main`, `fd04b15`):

- **Una ruta inexistente bajo `/admin` muestra el layout vacío.** El `<Routes>` interno de `BackofficeApp.tsx` (líneas 32 a 47) no tiene comodín: `/admin/postulacion` (sin la «es») deja la barra y un `main` en blanco, sin decir nada.
- **Un perfil inexistente ofrece «Reintentar».** `ProfileBuilderPage.tsx` (líneas 100 a 103) usa `ErrorPanel` con el mensaje «Ese perfil no existe» y un botón **Reintentar** que en realidad navega a la lista. Reintentar no va a hacer aparecer el perfil.
- **No se puede mover una skill de categoría desde el panel.** `PATCH /api/admin/skills/:id` acepta `categoryId` (`UpdateSkillDto`, `UpdateSkillUseCase` valida la categoría destino), pero el diálogo de `SkillsPage.tsx` solo muestra la categoría como texto (línea 249) y `toSkillBody` no la envía. El manual (B5) dice «Una skill se mueve de categoría editándola», y no es cierto.
- **Validaciones silenciosas.** Con el nombre vacío, **Guardar** en los diálogos de categoría y de skill hace `return` sin avisar (`SkillsPage.tsx`, líneas 102 y 120). El manual lo documenta como «Sin mensaje en línea». El orden acepta cualquier número sin validar.
- **El estado de la vista se pierde al recargar.** La pestaña del constructor es `defaultValue="identidad"` (línea 283) y el rango del Dashboard un `useState` (línea 32). Recargar, compartir el enlace o volver atrás devuelve siempre a Identidad y a 30 días. Postulaciones ya resolvió esto con `?estado=` y `replace: true`.
- **Las secciones se listan con su id técnico en inglés.** La lista **Secciones** de la pestaña Diseño muestra `experience`, `presence`, `repositories` y los `aria-label` dicen «Mostrar presence» o «Subir stats» (líneas 451 a 477).
- **El nombre del administrador nunca se ve.** `AdminShell.tsx` (línea 123) lo pinta con la clase `hidden` y sin variante que lo muestre; el requisito *Login del backoffice* dice que la barra lo muestra. Y los estados vacíos de las listas («Todavía no hay experiencias», «Creá la primera para empezar.») mandan a buscar el botón al encabezado en lugar de ofrecerlo.

## What Changes

- **Solo frontend, en el chunk del panel** (D1): sin cambios en `backend/`, en `schema.prisma`, en `openapi.json` ni en `api.d.ts`. `perf:budget` y la CSP no cambian.
- **Pantalla inexistente** (D2): `<Route path="*">` dentro del `<Routes>` interno con el estado vacío «Esta pantalla no existe» como título de nivel 1 y la acción **Ir al Dashboard**. La URL no se reescribe.
- **Perfil inexistente** (D3): el constructor muestra «Ese perfil no existe» con **Volver a perfiles** en lugar de **Reintentar**. Un error real de la lista sigue con `ErrorPanel` y **Reintentar**.
- **Categoría en el diálogo de skill** (D4): un selector **Categoría** con las categorías en su orden. Al editar, `PATCH /api/admin/skills/{id}` lleva `categoryId` solo si cambió; en un alta, la categoría elegida va en la ruta del `POST`, nunca en el cuerpo.
- **Diálogos de categoría y skill con React Hook Form + Zod** (D5), como `ApplicationDialog`: mensajes en línea, `aria-invalid`, `aria-describedby`, `role="alert"` y foco en el primer campo con error. «Qué cuenta como cambio» sigue midiéndose contra el cuerpo que enviaría *Guardar* (D12 de `polish-builder-and-edge`), ahora con la categoría. `LocalizedField` suma `aria-describedby` hacia su mensaje de error.
- **Estado de la vista en la URL** (D6, D7): `?tab=identidad|seleccion|diseno|publicacion` en el constructor y `?dias=7|30|90|365` en el Dashboard, con `replace: true` y conservando los demás parámetros. Un valor ausente o inválido cae al valor por defecto sin reescribir la URL. Crear un perfil nuevo conserva la pestaña.
- **Nombres de sección en español** (D8): `SECTION_LABELS: Record<SectionId, string>` en el chunk del panel, usado en el texto visible y en los `aria-label` de **Mostrar**, **Subir** y **Bajar**.
- **Menú Cuenta** (D9): el botón **Cuenta** del encabezado pasa a abrir un menú (el `DropdownMenu` que ya existe en `shared/components/ui`) con el nombre y el email del administrador, **Cuenta y contraseña** (`/admin/cuenta`) y **Cerrar sesión**. Se retira el `span` oculto y el botón suelto de cerrar sesión.
- **Estados vacíos con su acción** (D10): cada lista vacía ofrece la misma acción de alta que su encabezado (con la misma etiqueta y el mismo manejador). Postulaciones filtradas sin resultados ofrece **Ver todas**.
- **Auditoría** (D11): `a11y:check` suma `admin-404` (`/admin/no-existe`), `admin-skills-error` (diálogo «Nueva categoría» guardado vacío, sin escrituras) y `admin-builder-diseno` (`?tab=diseno`).
- **Manual** (D12): **TC-55 — Arreglos rápidos del panel**, B1, B2, B5, B9, B11 y B14 actualizados, mensajes literales nuevos en la columna *Mensaje* y en `td.msg`, una captura nueva y tres regeneradas con `manual:capture -- --only`.

## Non-goals

- **Búsqueda, filtros y agrupación en las listas** (`?q=`, `?agrupar=`): change 3, `add-admin-list-toolbar`.
- **El kit compartido** (`IconButton` con Tooltip, `StatusBadge`, `ConfirmDialog` con tono, `StickyActionBar`): change 2, `add-admin-ui-kit`. Este change usa los componentes de hoy.
- **Barra fija y Ctrl/Cmd+S del constructor**: change 4.
- **Enlaces de Revisión a una pestaña exacta** (`issue-links.ts` con `?tab=`) y la insignia de Revisión: change 11, `add-curated-profile-health`. Acá solo se deja `?tab=` disponible.
- **Reordenar skills o categorías desde la fila** y el switch de visibilidad: change 6.
- **Re-tematizar el encabezado o pasar a barra lateral**: change 16. El menú Cuenta usa los tokens y el preset `modern-dark` actuales.
- **Mostrar el id técnico de la sección junto al nombre**: el id sigue en la API, el JSON Resume y `docs/DATA-POPULATION.md`; en el panel no aporta.
- **Persistir pestaña o rango entre sesiones** (cookie o almacenamiento): solo la URL, como `?estado=`.
- **Integraciones en el menú Cuenta**: D25 de `add-integrations-foundation` sigue vigente (P3 = A); se llega desde la pantalla Cuenta y desde el aviso del Dashboard.

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `admin-backoffice-shell`: MODIFIED *Login del backoffice* (el nombre se ve en el menú Cuenta). ADDED *Pantalla inexistente dentro del panel*, *Menú Cuenta del encabezado* y *Estados vacíos con su acción*.
- `admin-content-management`: MODIFIED *Gestión de skills por categoría* (mover de categoría desde el diálogo). ADDED *Validación en línea de los diálogos de categoría y skill*.
- `curated-profile-builder`: MODIFIED *Tema, layout y secciones* (nombres en español). ADDED *Pestaña del constructor en la URL* y *Perfil inexistente en el constructor*.
- `admin-analytics-dashboard`: MODIFIED *Rango de fechas* (`?dias=`).
- `web-accessibility`: ADDED *La auditoría ve la pantalla inexistente, el diálogo de categoría con errores y la pestaña Diseño*.
- `platform-manual`: ADDED *Caso TC-55 de los arreglos rápidos del panel*.

## Impact

- **Frontend (`frontend/src/features/backoffice/`):**
  - `BackofficeApp.tsx`: ruta comodín interna. Componente nuevo `shared/NotFoundScreen.tsx` (o dentro de `states.tsx`).
  - `shared/states.tsx`: `EmptyState` suma `headingLevel?: 1` (título como `h1`).
  - `shared/AdminShell.tsx`: menú Cuenta; fuera el `span` `admin-name` y el botón suelto **Cerrar sesión**.
  - `skills/SkillsPage.tsx` y `skills/skills-form.ts`: React Hook Form + Zod, selector de categoría, `SKILL_MESSAGES`, cuerpos de alta y edición separados.
  - `shared/fields/LocalizedField.tsx`: `aria-describedby` hacia el mensaje de error.
  - `shared/use-admin-api.ts`: `useSaveSkill` tipa el `PATCH` con `UpdateSkillDto` (que ya trae `categoryId`).
  - `curated-profiles/ProfileBuilderPage.tsx`: `Tabs` controladas por `?tab=`, perfil inexistente, `SECTION_LABELS`; archivo nuevo `curated-profiles/section-labels.ts`; hook nuevo `shared/use-view-param.ts` (lectura y escritura de un parámetro de vista con lista blanca).
  - `dashboard/DashboardPage.tsx` y `dashboard/ranges.ts`: `?dias=`.
  - `EmptyState` con acción en Experiencias, Skills, Formación (2), Proyectos (3), Portada (idiomas), Perfiles y Postulaciones (2).
  - Tests de Vitest nuevos o ajustados: `BackofficeApp`/`AdminShell`, `SkillsPage.test.tsx`, `skills-form.spec.ts`, `ProfileBuilderPage.test.tsx`, `DashboardPage.test.tsx`, `LoginPage.test.tsx`, `AdminLayout.responsive.test.tsx`, `LocalizedField.test.tsx`, `ranges` y `section-labels`.
- **Scripts:** `frontend/scripts/check-a11y.mjs` (tres entradas) y `frontend/scripts/capture-manual.mjs` (una entrada nueva).
- **Backend, base y contrato:** sin cambios. `backend/openapi.json` y `frontend/src/shared/types/api.d.ts` idénticos (el test de deriva lo comprueba).
- **Docs:** `docs/MANUAL.md` y `docs/manual/index.html` (TC-55, B1, B2, B5, B9, B11, B14, suite § 6), `docs/CHANGELOG.md`, `docs/backoffice/PROPUESTA-BACKOFFICE.md` § 5 (fila 1 hecha) y la línea del roadmap en `CLAUDE.md` al archivar.
- **Sin cambios** en el arranque público (`perf:budget`), Caddy, la CSP, `package.json` ni `frontend/src/test/setup.ts`.
