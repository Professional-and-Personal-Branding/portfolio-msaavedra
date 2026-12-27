# Design — fix-admin-quick-frictions

## Context

Ver `proposal.md`. Estado verificado el 2026-12-23 sobre `main` (`fd04b15`), en el worktree de la rama `feat/fix-admin-quick-frictions`:

- **Rutas del panel.** `BackofficeApp.tsx` monta `login` y un `path="*"` exterior que envuelve `RequireSession` y `AdminLayout`. El `<Routes>` interno (líneas 32 a 47) declara `index`, `cuenta`, `portada`, `experiencias`, `skills`, `formacion`, `proyectos`, `perfiles`, `perfiles/desde-vacante`, `perfiles/:id`, `postulaciones`, `revision` e `integraciones`, sin comodín. `AdminLayout` monta `main` con `key={location.pathname}`: cambiar la query no lo remonta.
- **Estados.** `shared/states.tsx` exporta `EmptyState({ title, description, action })` (título en un `<p>`, sin rol), `LoadingRows` y `ErrorPanel` (`role="alert"`, botón **Reintentar**). Hay 15 `EmptyState` en el panel; ninguno usa `action`. `PageHeader` es el único que pinta un `h1`.
- **Perfil inexistente.** `ProfileBuilderPage` busca el id en `useCuratedProfilesAdmin()` y, si no está, renderiza `ErrorPanel message="Ese perfil no existe"` con `onRetry` que navega a `/admin/perfiles`: el botón dice **Reintentar** y hace otra cosa.
- **Skills.** `SkillsPage.tsx` maneja los diálogos con `useState` (`CategoryDraft`, `SkillDraft`), valida con `if (!… .trim()) return;` y mide «sucio» comparando `toCategoryBody`/`toSkillBody` del borrador contra el de apertura (D12 de `polish-builder-and-edge`). `toSkillBody` devuelve `{ name, tags, order }`. `useSaveSkill` tipa el cuerpo como `CreateSkillBody` y elige `PATCH /api/admin/skills/{id}` o `POST /api/admin/skill-categories/{categoryId}/skills`. El backend acepta `categoryId` en el `PATCH` (`UpdateSkillDto`, 404 si la categoría destino no existe) y las rutas del panel usan `adminValidationPipe` con `forbidNonWhitelisted`: un `categoryId` en el cuerpo del `POST` es un 400.
- **Formularios del panel.** `AccountPage` y `ApplicationDialog` usan React Hook Form + `zodResolver`, con `aria-invalid`, `aria-describedby` y `role="alert"`. Experiencias, Formación y Proyectos validan con Zod sobre estado propio. Los mensajes «El nombre en español es obligatorio», «El nombre es obligatorio», «El orden debe ser un entero» y «El orden no puede ser negativo» ya existen en `formacion-form.ts`, `proyectos-form.ts` y `portada-draft.ts`. `LocalizedField` recibe `error`, marca `aria-invalid` y pinta el mensaje con `role="alert"`, pero sin `id` ni `aria-describedby`.
- **Estado de la vista.** El constructor usa `<Tabs defaultValue="identidad">`. El Dashboard, `useState(DEFAULT_RANGE_DAYS)` con `RANGE_OPTIONS` 7, 30, 90 y 365. Postulaciones lee `?estado=` con `parseFilter` y escribe con `setParams({ estado }, { replace: true })`. `useEditParam` (`?editar=`) escribe con la forma funcional y conserva los demás parámetros. `useUnsavedChangesGuard` solo bloquea cuando cambia el `pathname`: un cambio de query no dispara el diálogo.
- **Secciones.** `SectionId` sale del contrato (10 ids). La lista de la pestaña Diseño pinta el id crudo y lo usa en los `aria-label` (`Mostrar ${section}`, `Subir ${section}`, `Bajar ${section}`). Los títulos públicos de `shared/i18n/messages.ts` (`section.*.title`) son textos para el visitante («Hablemos», «Experiencia Profesional») y no existen para `hero` ni `stats`.
- **Encabezado.** `AdminShell` pinta `<span className="hidden …" data-testid="admin-name">` (nunca visible), un enlace **Ver portafolio**, un enlace **Cuenta** y un botón **Cerrar sesión**, los tres con texto `hidden sm:inline lg:hidden` y `title`. `AccountPage` ya muestra nombre y email. `dropdown-menu.tsx` existe y lo usan los menús de la navegación pública (en un chunk diferido).
- **Auditoría y manual.** `check-a11y.mjs` audita 21 entradas del panel en móvil y escritorio, con `dialogErrorEntry(openLabel)` para los diálogos con errores y el recorrido de teclado en `admin` y `admin-builder`. `capture-manual.mjs` admite `--only <ids>`. `manual:check` exige casos alineados, mensajes literales presentes en `frontend/src` y un tope de 8 MB de imágenes. El último caso del manual es TC-54.

## Goals / Non-Goals

**Goals:** que ninguna dirección del panel deje una pantalla en blanco; que los botones digan lo que hacen; mover una skill de categoría sin salir del panel; que un formulario inválido diga por qué no guarda; que recargar o compartir un enlace del constructor o del Dashboard conserve lo que se estaba mirando; que las secciones se lean en español, también con lector de pantalla; que el nombre del administrador se vea; que una lista vacía ofrezca su alta. Todo sin tocar el contrato ni el arranque público.

**Non-Goals:** ver `proposal.md` § Non-goals.

## Decisions

### D1 — Solo frontend, en el chunk del panel

Todo cambia en `frontend/src/features/backoffice/` y en dos scripts. El `PATCH` con `categoryId` ya existe, así que no hay backend, migración ni cambio de OpenAPI. `dropdown-menu.tsx` ya está en el repo y en `package.json`: el panel lo importa desde su chunk diferido y el arranque público no cambia.

Alternativas descartadas:
- **Sumar al change la búsqueda de las listas o la edición rápida** (ítems 2 y 3 de la § 4.1). Son los changes 3 y 6; mezclarlos agranda la revisión y el segundo toca backend.
- **Un endpoint para validar la categoría destino antes de mover.** El `PATCH` ya responde 404 y el selector solo ofrece categorías existentes.

### D2 — Pantalla inexistente: `EmptyState` con título de nivel 1 y **Ir al Dashboard**

El `<Routes>` interno suma `<Route path="*" element={<NotFoundScreen />} />`. `NotFoundScreen` renderiza `EmptyState` con `headingLevel={1}`, título «Esta pantalla no existe», descripción «La dirección no corresponde a ninguna pantalla del panel.» y la acción **Ir al Dashboard** (un `Link` a `/admin` con apariencia de botón). No reescribe la URL ni muestra un toast: el owner ve lo que escribió. Sin sesión, el comodín exterior sigue mandando a `/admin/login` y al volver se ve esta pantalla. `EmptyState` gana la prop opcional `headingLevel?: 1`: con ella el título es un `<h1>`, sin ella sigue siendo un `<p>`, y los 15 usos actuales no cambian.

Alternativas descartadas:
- **Redirigir a `/admin` con un aviso.** Pierde la dirección escrita y el aviso desaparece solo; con un enlace viejo no se entiende qué pasó.
- **`PageHeader` + `EmptyState`.** Repite el mismo mensaje dos veces en pantalla.
- **`ErrorPanel`.** Es `role="alert"` y ofrece **Reintentar**, que es justo lo que se quiere corregir.

### D3 — Perfil inexistente: «Ese perfil no existe» con **Volver a perfiles**

Cuando la lista cargó y el id no está, el constructor renderiza `EmptyState` con `headingLevel={1}`, título «Ese perfil no existe», descripción «Puede que se haya borrado o que el enlace esté mal.» y la acción **Volver a perfiles** (`Link` a `/admin/perfiles`). Un error real de `GET /api/admin/curated-profiles` sigue con `ErrorPanel` y **Reintentar** (`refetch`), porque ahí reintentar sí tiene sentido.

Alternativa descartada: **navegar solo a la lista con un toast.** Igual que en D2, se pierde el contexto.

### D4 — Selector de categoría en el diálogo de skill; `categoryId` solo cuando cambia

El diálogo de skill reemplaza la descripción «Categoría: …» por un campo **Categoría** (`Select` de shadcn, `id="skill-category"`, con `Label`) que lista las categorías de `GET /api/admin/skill-categories` en su orden, por su nombre en español. Por defecto muestra la categoría desde la que se abrió el diálogo (la de la tarjeta en un alta, la actual al editar).

- **Editar:** si la categoría elegida difiere de la original, el `PATCH /api/admin/skills/{id}` lleva `categoryId`; si no, no lo lleva. El orden de la skill no se toca (el backend lo conserva). Al terminar con éxito se invalida `adminKeys.skillCategories` como hoy y la skill aparece bajo la otra categoría.
- **Alta:** la categoría elegida decide la ruta del `POST /api/admin/skill-categories/{categoryId}/skills`; el cuerpo nunca lleva `categoryId` (la API respondería 400 por `forbidNonWhitelisted`).
- **Sucio:** cambiar la categoría cuenta como cambio. `skills-form.ts` separa `toSkillCreate(draft)` (`{ name, tags, order }`) y `toSkillPatch(draft, original)` (suma `categoryId` solo si cambió), y la comparación de D12 usa un cuerpo que incluye la categoría elegida.
- **Error:** un 404 (la categoría se borró en otra pestaña) se muestra con `notifyError` como cualquier error de guardado y el diálogo queda abierto con lo escrito.
- `useSaveSkill` tipa el `PATCH` con `Schemas['UpdateSkillDto']` y el `POST` con `CreateSkillDto`, sin tocar el contrato.

Alternativas descartadas:
- **Arrastrar la skill entre tarjetas.** Exige una interacción alternativa por teclado y choca con el reordenamiento del change 6.
- **Una acción «Mover a…» en la fila.** Suma un control por skill en filas que ya tienen dos botones de 24 px (E2 de la propuesta).

### D5 — Categoría y skill con React Hook Form + Zod; «sucio» sigue midiéndose sobre el cuerpo

Los dos diálogos pasan a `useForm` con `zodResolver`, siguiendo `ApplicationDialog`:

- **Esquemas** en `skills-form.ts` con los mensajes en `SKILL_MESSAGES` (literales, porque los cita el manual): categoría, `name.es` recortado no vacío → «El nombre en español es obligatorio»; skill, `name` recortado no vacío → «El nombre es obligatorio»; las dos, `order` entero → «El orden debe ser un entero» y ≥ 0 → «El orden no puede ser negativo». Son los textos que ya usan Formación y Proyectos.
- **Validación al pulsar Guardar** (modo `onSubmit` y revalidación `onChange`, el valor por defecto de RHF). Con errores no sale ninguna petición y el foco va al primer campo inválido (`shouldFocusError`).
- **Accesibilidad:** cada control inválido lleva `aria-invalid="true"` y `aria-describedby` hacia su mensaje, que tiene `role="alert"` y `text-danger-ink`. `LocalizedField` suma un `id` al mensaje y `aria-describedby` en los dos controles (ES y EN): mejora también los diálogos que ya lo usan, sin cambiar su comportamiento.
- **Sucio:** no se usa `isDirty` de RHF, que cuenta un espacio al final como cambio. El diálogo observa los valores con `useWatch` y compara `JSON.stringify` del cuerpo contra el de apertura, como exige *Qué cuenta como cambio en un formulario en diálogo*. Los chips sin agregar siguen sin contar.
- **`?editar=<id>`** (enlace de Revisión) sigue abriendo el diálogo con los valores del ítem: el `reset` de RHF se hace con los mismos valores de apertura.

Alternativas descartadas:
- **Mantener el estado propio y validar con Zod a mano**, como Experiencias. Es el patrón más cercano en el código, pero el owner aceptó RHF + Zod para estos diálogos y `CLAUDE.md` fija RHF + Zod para formularios; los demás diálogos migran cuando se toquen.
- **Usar `isDirty`.** Rompe el escenario *Espacios al borde* de la spec vigente.

### D6 — `?tab=` en el constructor, con lista blanca y sin ensuciar el borrador

Un hook chico `useViewParam(name, allowed, fallback)` en `shared/use-view-param.ts` lee un parámetro de la URL, devuelve `fallback` si falta o no está en `allowed` (sin reescribir la URL) y escribe con la forma funcional de `setSearchParams` y `replace: true`, conservando los demás parámetros. El constructor lo usa con `tab` ∈ `identidad`, `seleccion`, `diseno`, `publicacion` (los `value` actuales de los `TabsTrigger`) y pasa `Tabs` a controlado (`value`/`onValueChange`).

- Cambiar de pestaña no toca el borrador ni el preview, no cuenta como cambio y el blocker no lo intercepta (mismo `pathname`).
- Al crear un perfil, la navegación a `/admin/perfiles/{id}` (con `replace`) conserva el `?tab=` vigente.
- `?tab=` es estado de vista: no viaja al `PATCH` ni al preview.

Alternativas descartadas:
- **Hash (`#diseno`).** `useSearchParams` no lo cubre y el panel ya fijó el patrón con query (`?estado=`, `?editar=`, `?vacante=`).
- **Guardar la última pestaña por perfil** (cookie o almacenamiento). Persistencia que nadie pidió; el almacenamiento del navegador está excluido en el panel.

### D7 — `?dias=` en el Dashboard

El Dashboard usa `useViewParam('dias', RANGE_OPTIONS.map(o => o.value), DEFAULT_RANGE_DAYS)`. Cambiar el rango escribe `?dias=` con `replace: true`; recargar o abrir el enlace pide a la API ese rango. `?dias=15` o `?dias=abc` cae a 30 sin reescribir. El rango por defecto no se escribe hasta que el owner cambia el selector.

Alternativa descartada: **`from`/`to` explícitos en la URL.** El selector ofrece cuatro rangos relativos; fechas fijas en un enlace guardado dejarían de significar «últimos 30 días».

### D8 — `SECTION_LABELS` propio del panel, en español

`curated-profiles/section-labels.ts` exporta `SECTION_LABELS: Record<SectionId, string>`:

| Id | Nombre |
|---|---|
| `hero` | Encabezado |
| `stats` | Estadísticas |
| `experience` | Experiencia |
| `skills` | Skills |
| `projects` | Proyectos |
| `repositories` | Repositorios |
| `education` | Educación |
| `certifications` | Certificaciones |
| `presence` | Presencia |
| `contact` | Contacto |

La lista de la pestaña Diseño muestra el nombre y los controles se llaman «Mostrar Experiencia», «Subir Experiencia» y «Bajar Experiencia». El tipo `Record` obliga a nombrar una sección nueva del catálogo para compilar, igual que `SECTION_COMPONENTS`. «Skills» sigue el nombre que el panel ya usa en la barra; «Encabezado» evita confundir la sección `hero` con la pantalla **Portada**.

Alternativas descartadas:
- **Reusar `section.*.title` de `messages.ts`.** Son títulos públicos y bilingües, distintos por diseño («Hablemos» para `contact`), y faltan `hero` y `stats`.
- **Mostrar nombre e id.** El id no le sirve al owner en el panel; queda en la API y en `docs/DATA-POPULATION.md`.

### D9 — Menú Cuenta con nombre, email, **Cuenta y contraseña** y **Cerrar sesión**

El enlace **Cuenta** del encabezado pasa a ser el disparador de un `DropdownMenu` (`aria-label="Cuenta"`, ícono `UserCog`, texto visible con la misma regla responsive de hoy). El contenido:

1. una etiqueta (`DropdownMenuLabel`) con el nombre en negrita y el email debajo, tomados de `GET /api/auth/me` (la sesión que ya está en caché);
2. **Cuenta y contraseña** → `/admin/cuenta`;
3. un separador y **Cerrar sesión**, que hace lo mismo que el botón de hoy (`useLogout`) y queda deshabilitado mientras corre.

Se retiran el `span` `admin-name` (siempre oculto) y el botón suelto **Cerrar sesión**: el encabezado pierde un control, lo que alivia la barra horizontal de `lg` a `xl`. El menú se abre con Enter, Espacio o flecha abajo, se recorre con flechas, se cierra con Escape y devuelve el foco al disparador (Radix). **Integraciones** no entra al menú (D25, P3 = A).

Alternativas descartadas:
- **Mostrar el nombre en la barra desde `2xl`.** Era la intención original y se sacó por falta de ancho (`AdminLayout.responsive.test` lo fija); la barra de 9 ítems sigue sin lugar.
- **Tooltip con el nombre sobre Cuenta.** No se ve en táctil y el nombre no es una ayuda del botón.
- **Menú sin Cerrar sesión.** Un menú con un solo ítem es peor que el enlace de hoy.

### D10 — Estados vacíos con la misma acción que el encabezado

Cada lista vacía pasa a `action` un botón con la **misma etiqueta y el mismo manejador** que el alta de su encabezado: **Nueva experiencia**, **Nueva categoría**, **Nueva formación**, **Nueva certificación**, **Nuevo proyecto**, **Nuevo repositorio**, **Nuevo enlace**, **Nuevo idioma**, **Nuevo perfil** y **Nueva postulación**. Postulaciones con un filtro sin resultados ofrece **Ver todas** (`?estado=todas`). No llevan acción los estados que no son una lista por crear: Dashboard sin visitas, Revisión sin hallazgos, Integraciones sin proveedores y vacantes sin importar (el formulario está arriba). Los textos de las descripciones que decían «con «Nueva postulación»» se ajustan para no repetir el botón.

Alternativa descartada: **un enlace genérico «Crear»** en todos. Pierde el nombre de qué se crea, que es lo que lee un lector de pantalla.

### D11 — Tres entradas nuevas en `a11y:check`

- `admin-404` → `/admin/no-existe`: el `h1` «Esta pantalla no existe» y **Ir al Dashboard** sin violaciones.
- `admin-skills-error` → `/admin/skills` con `dialogErrorEntry('Nueva categoría')`: diálogo guardado vacío con su error a la vista y ningún `POST` a `/api/admin/`.
- `admin-builder-diseno` → `/admin/perfiles/{id}?tab=diseno`: la lista de secciones con sus nombres en español. Lleva el recorrido de teclado, como `admin-builder`.

Suman 6 cargas (tres entradas en dos viewports), unos 20 s en la pierna `a11y` del job `web-quality`. El script no se corre contra la base del owner: exige `A11Y_CHECK_DISPOSABLE_DB=1`.

Alternativa descartada: **auditar el menú Cuenta abierto.** Radix ya da los roles `menu`/`menuitem`; abrirlo en el script agrega un paso frágil por un componente que no es nuevo en el repo. El disparador entra en el recorrido de teclado de `admin`.

### D12 — TC-55 y capturas solo de lo que cambia

El manual suma **TC-55 — Arreglos rápidos del panel** (sección 3, después de TC-54): pantalla inexistente, perfil inexistente, mover una skill de categoría, el error en línea de una categoría vacía, `?tab=` y `?dias=` al recargar, secciones en español y el menú Cuenta. Se actualizan B1 (el nombre en el menú Cuenta), B2 (`?dias=`), B5 (campo **Categoría** y mensajes literales, fuera «Sin mensaje en línea»), B9 (`?tab=`), B11 (nombres de sección) y B14 (se llega desde el menú Cuenta), la tabla de la suite (§ 6) y el glosario si hace falta.

Capturas con `npm run manual:capture -- <base> --only …` contra la API de ejemplo: nueva `tc55-pantalla-inexistente` y regeneradas `bo-skills-dialogo`, `tc14-secciones` y `bo-constructor-diseno`. Las demás capturas del panel muestran el encabezado viejo (con **Cerrar sesión** suelto) hasta que el change 16 (`restyle-admin-shell-and-components`) regenere todas; se aclara en la nota de la suite.

Alternativa descartada: **regenerar todas las capturas del panel ahora.** Unas 40 imágenes que el change 16 vuelve a regenerar, con diffs de datos que no tienen que ver con este change.

## Risks

- **Tests que cambian de rol o de texto.** `LoginPage.test`, `ProfileBuilderPage.test` (*El fin de la sesión no se bloquea*) y `AdminLayout.responsive.test` buscan `button` «Cerrar sesión» o el `admin-name`; pasan a abrir el menú y buscar el `menuitem`. Los tests de secciones buscan «Mostrar stats». Se ajustan en el mismo commit que el código; ningún escenario vigente deja de cumplirse.
- **Botones duplicados en una lista vacía.** El encabezado y el estado vacío tienen la misma etiqueta; un test con `getByRole('button', { name: 'Nueva experiencia' })` sobre una lista vacía encuentra dos. Se usa `getAllByRole` o `within`. `clickButton` de `a11y:check` toma el primero visible, que es el del encabezado.
- **`useWatch` en diálogos.** Observar todo el formulario re-renderiza en cada tecla; con 3 o 4 campos no se nota. Si molestara, se observa solo lo que entra al cuerpo.
- **Mover una skill deja órdenes repetidos** en la categoría destino. Dos skills con el mismo `order` se muestran en un orden estable pero no elegido; se corrige editando el orden, y el change 6 trae el reordenamiento.
- **Capturas con el encabezado viejo** hasta el change 16 (D12).
- **Conflictos al apilar** con los changes 2 a 4, que tocan `ProfileBuilderPage`, `AdminShell` y el manual: este va primero y los siguientes salen de `main` después de su merge.

## Migration Plan

Sin migración de datos ni de contrato. Despliegue normal del frontend; el arranque público no cambia. Vuelta atrás: revertir el commit. Los enlaces con `?tab=` o `?dias=` que se hayan compartido siguen abriendo la pantalla (con la versión anterior el parámetro se ignora).

## Open Questions

Ninguna bloqueante. Las decisiones de alcance vienen de la § 9 de la propuesta (P1, P3 y P4 = A). D8 (nombres de sección) y D9 (Cerrar sesión dentro del menú) son decisiones de diseño de este change; si el owner prefiere otros nombres o el botón suelto, se cambian en TC-55 sin tocar el resto.
