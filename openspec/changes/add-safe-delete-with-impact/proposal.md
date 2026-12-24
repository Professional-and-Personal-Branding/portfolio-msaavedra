# add-safe-delete-with-impact — Borrar sabiendo qué se pierde

> Change **7 de 16** del plan del backoffice (`docs/backoffice/PROPUESTA-BACKOFFICE.md` § 3 hallazgo F4, § 4.1 ítem 6, § 5 fila 7 y § 8). El owner aceptó todas las recomendaciones el 2026-12-23 (§ 9): P1 = A (los 16 changes en el orden de la § 5). Se apila después de los changes 1 a 6. **Precondición: la rama del change 6**, `add-inline-visibility-and-reorder`, no su merge. Caso de prueba reservado: **TC-61**.

## Why

Los borrados del panel son definitivos y no dicen qué rompen (F4, impacto medio). Verificado en `main` (`fd04b15`):

- **El impacto en los perfiles curados no se ve.** `includeIds` y `excludeIds` guardan ids crudos de experiencias, skills, proyectos y repositorios (`schema.prisma`, `CuratedProfile`; `selection-overrides.ts`). Borrar uno de esos ítems deja la referencia huérfana sin aviso: el perfil que lo incluía a mano deja de mostrarlo y el hallazgo aparece recién en **Revisión** (`curated.rule.ts`, `curated.orphan-reference`). El diálogo de «Borrar experiencia» solo dice «Esta acción no se puede deshacer» (`ExperiencesPage.tsx`).
- **La cascada de una categoría.** `DELETE /api/admin/skill-categories/:id` (`admin-skill.controller.ts:98-100`) borra también sus skills (`onDelete: Cascade`, `prisma-skill-category.repository.ts:59`). El diálogo cuenta las skills, pero no dice qué perfiles las eligen a mano, y el botón de confirmar dice solo «Borrar».
- **Borrar un perfil curado se lleva más de lo que dice.** El diálogo de `ProfilesPage.tsx` avisa de las visitas, pero no de que sus enlaces de seguimiento se borran (`ShareLink`, `onDelete: Cascade`) ni de que sus postulaciones pierden el perfil vinculado (`Application`, `onDelete: SetNull`).
- **No hay alternativa a la vista.** Ocultar (todo lo que tiene `visible`) o archivar (perfiles) conserva todo y se revierte, pero el diálogo de borrado no lo ofrece. El change 6 deja el Switch de visibilidad en la fila; falta usarlo desde el momento del borrado.
- **Borrar está pegado a lo que se usa seguido.** Después del change 6, cada fila tiene el Switch, **Mover**, **Editar** y **Borrar** en una línea; en Perfiles hay cuatro botones de ícono (`ProfilesPage.tsx:147-185`). Un toque de más en 375 px abre un borrado.

Todo lo que el diálogo necesita ya está en la caché del panel: `GET /api/admin/curated-profiles` devuelve `includeIds`, `excludeIds`, `archivedAt` y `views` de cada perfil (`AdminCuratedProfileResponse`). Por eso la § 8 descartó un endpoint nuevo.

## What Changes

- **Impacto calculado en el cliente** (D1, D2, D3): una función pura, `computeDeleteImpact`, cruza los ids que se van a borrar (uno, o la categoría con sus skills) con los perfiles curados del caché y devuelve qué perfiles los **incluyen** a mano y cuáles los **excluyen**, separando los archivados. El diálogo lo muestra con nombres («2 perfiles curados incluyen este proyecto a mano: …») y explica que esas referencias quedan huérfanas y que **Revisión** y el constructor ofrecen quitarlas. Abrir el diálogo vuelve a pedir la lista de perfiles; mientras no hay datos, **Borrar** espera, y si la lista falla se avisa sin bloquear el borrado.
- **Confirmación con detalle y acción alternativa** (D4): `ConfirmDialog` (con el `tone` del change 2) suma `details` (contenido debajo de la descripción, dentro de la región que se lee al abrir), `secondaryAction` (un botón neutro entre **Cancelar** y **Borrar**) y `confirmDisabled`. El foco inicial sigue en **Cancelar**.
- **«Ocultar en su lugar»** (D5): en todo ítem con `visible` (experiencias, formación, certificaciones, proyectos, repositorios y enlaces sociales), si está visible, el diálogo ofrece ocultarlo con el `PATCH { visible: false }` y la mutación optimista del change 6. Skills y categorías no tienen `visible` y no lo ofrecen. Sin backend nuevo.
- **«Archivar en su lugar»** (D6): en Perfiles, si el perfil no está archivado, con el `POST …/archive` existente.
- **Consecuencia en el botón** (D7): «Borrar categoría y sus 7 skills»; el perfil curado detalla visitas, enlaces de seguimiento y postulaciones vinculadas con las listas que ya existen (`GET …/share-links` y `GET /api/admin/applications`).
- **Menú «Más»** (D8): en Perfiles, **Abrir** y **Editar** quedan a la vista y **Duplicar** y **Borrar** pasan a un menú «Más acciones de <nombre>». En Experiencias, Skills (categorías y skills), Formación (formación y certificaciones) y Proyectos (proyectos, repositorios y enlaces), **Borrar** pasa al mismo menú; **Editar**, el Switch y **Mover** siguen a la vista. El ítem «Borrar» se pinta con `--t-danger-ink`.
- **Foco después de borrar u ocultar** (D9): vuelve al «Más» de la fila siguiente (o de la anterior, o al botón de alta si la lista quedó vacía), nunca al `body`.
- **Auditoría** (D10): `a11y:check` suma `admin-menu-mas` y `admin-borrar-con-impacto`, y `admin-confirm-destructive` (change 2) abre el diálogo desde el menú.
- **Manual** (D11): **TC-61 — Borrar sabiendo qué se pierde**, B4 a B8 actualizados, dos capturas nuevas y siete regeneradas.

## Non-goals

- **«Deshacer» con el borrado diferido en el cliente.** Vetado (§ 8): se pierde al cerrar la pestaña y agrega estados raros. Lo reemplazan el tono, el impacto visible y «Ocultar en su lugar».
- **`GET /api/admin/curated-profiles/references` u otro endpoint.** Innecesario (§ 8): el impacto sale de la caché. Este change no toca `backend/`.
- **Limpiar las referencias al borrar.** El panel no reescribe `includeIds`/`excludeIds` de otros perfiles: serían varios `PATCH` con riesgo de fallo parcial (el mismo motivo del veto al renombrado de tags en lote). Las limpian **Revisión** y el aviso de huérfanas del constructor (pregunta abierta 1).
- **Calcular en qué perfiles aparece un ítem por sus tags.** Repetir `selectByTags` en el cliente podría divergir del servidor; el diálogo solo dice, en general, que el ítem deja de verse donde entraba por sus tags (pregunta abierta 2).
- **Borrado lógico, papelera o historial.** Sin migraciones ni cambios de contrato.
- **Menú «Más» en Postulaciones, enlaces de seguimiento, idiomas, credenciales y vacantes.** Sus filas no tienen Switch ni **Mover** y no referencian perfiles; quedan como las deja el change 2 (Postulaciones la retoma el change 9 con las transiciones desde la fila).
- **Re-tematizar, `--t-danger` nuevo o 44 px táctiles**: change 16.

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `admin-backoffice-shell`: ADDED *Confirmación con detalle y acción alternativa* y *Menú «Más» en las filas*.
- `admin-content-management`: ADDED *Impacto del borrado en los perfiles curados*, *Borrar una categoría muestra su cascada*, *Ocultar en lugar de borrar* y *Foco después de borrar u ocultar*.
- `curated-profile-builder`: ADDED *Borrar un perfil curado muestra lo que se pierde*.
- `web-accessibility`: ADDED *La auditoría ve el menú «Más» y el borrado con impacto*.
- `platform-manual`: ADDED *Caso TC-61 del borrado con impacto*.

## Impact

- **Frontend (`frontend/src/features/backoffice/`):**
  - Nuevos en `shared/`: `delete-impact.ts` (`computeDeleteImpact` y `describeDeleteImpact`, puros), `use-delete-impact.ts`, `DeleteImpact.tsx`, `RowActionsMenu.tsx` y `use-row-focus-after-removal.ts`, con sus tests.
  - `shared/ConfirmDialog.tsx`: `details`, `secondaryAction` y `confirmDisabled`.
  - `curated-profiles/ProfilesPage.tsx` (menú, impacto del perfil y «Archivar en su lugar»), `experiences/ExperiencesPage.tsx`, `skills/SkillsPage.tsx`, `formacion/FormacionPage.tsx` y `proyectos/ProyectosPage.tsx` (menú, impacto y «Ocultar en su lugar» donde corresponde).
- **Scripts:** `frontend/scripts/check-a11y.mjs` (dos entradas y el ajuste de `admin-confirm-destructive`) y `frontend/scripts/capture-manual.mjs` (dos capturas y el paso del menú en `tc56-confirmar-borrado`).
- **Docs:** `docs/MANUAL.md` y `docs/manual/index.html` (TC-61, TC-56 con el menú, B4 a B8, suite § 6), `docs/CHANGELOG.md`, `docs/backoffice/PROPUESTA-BACKOFFICE.md` § 5 (fila 7) y la línea del roadmap en `CLAUDE.md` al archivar.
- **Sin cambios** en `backend/` (ni contrato, ni `openapi.json`, ni `api.d.ts`), `backend/prisma`, `backend/scripts`, la ruta pública, el arranque público (`perf:budget`), `frontend/src/test/setup.ts`, `package.json` (sin dependencias nuevas: `DropdownMenu` de `radix-ui` ya está en `shared/components/ui/dropdown-menu.tsx`), Caddy ni la CSP.
