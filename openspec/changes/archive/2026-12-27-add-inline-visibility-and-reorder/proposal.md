# add-inline-visibility-and-reorder — Visibilidad y orden desde la fila

> Change **6 de 16** del plan del backoffice (`docs/backoffice/PROPUESTA-BACKOFFICE.md` § 3 hallazgo F3, § 4.1 ítem 3, § 5 fila 6 y § 6). El owner aceptó todas las recomendaciones el 2026-12-23 (§ 9): P1 = A (los 16 changes en el orden de la § 5; del change 5 en adelante conviene entrar después del deploy 1.0.0, porque tocan backend). Se apila después de los changes 1 a 5. **Precondición: la rama del change 5**, `add-admin-session-reauth`, no su merge. Caso de prueba reservado: **TC-60**.

## Why

Cambiar el orden o la visibilidad de un ítem del portafolio obliga hoy a abrir su formulario completo (F3, impacto alto). Verificado en `main` (`fd04b15`):

- **Orden tipeado a mano.** El orden es un campo numérico «Orden» en cada formulario (`ExperienceForm.tsx`, los diálogos de categoría y skill de `SkillsPage.tsx`, `FormacionForms.tsx`, `ProjectForm.tsx`, `RepositoryForm.tsx`, `SocialLinkForm.tsx`). Para poner una certificación primera hay que editar el número de varias, y dos ítems con el mismo número quedan en un orden que decide la base: los adaptadores ordenan solo por `order asc`, sin desempate.
- **Sin endpoints de reordenamiento.** Los controllers del panel solo tienen CRUD por id. No hay forma de aplicar un orden completo de una vez.
- **Ocultar exige el formulario.** `visible` existe en experiencias, formación, certificaciones, proyectos, enlaces sociales y repositorios destacados, pero solo se cambia desde el diálogo de edición. El `PATCH` parcial ya acepta `{ visible }` solo (`PartialType` en los seis DTO de edición).
- **El orden de las experiencias engaña.** El portafolio las ordena por fecha de inicio (D1 de `add-curated-profile-resolution`, `sortExperiences`); `order` solo desempata entre las que empiezan el mismo mes. El formulario no lo dice.

Lo que llega al portafolio: el orden de formación, certificaciones, proyectos, enlaces sociales, repositorios y skills se ve igual en la página pública, en los perfiles curados, en el PDF y en el JSON Resume, porque todos leen de los mismos repositorios ordenados por `order`.

## What Changes

- **Backend: `PUT …/order` por lista** (D1, D2, D3). Ocho rutas nuevas, autenticadas, con el cuerpo `{ ids: string[] }` y respuesta 204:
  - `PUT /api/admin/experiences/order`
  - `PUT /api/admin/skill-categories/order`
  - `PUT /api/admin/skill-categories/:categoryId/skills/order`
  - `PUT /api/admin/education/order`
  - `PUT /api/admin/certifications/order`
  - `PUT /api/admin/projects/order`
  - `PUT /api/admin/social-links/order`
  - `PUT /api/admin/featured-repositories/order`
- **Un caso de uso por lista** (D2): `ReorderExperiencesUseCase`, `ReorderSkillCategoriesUseCase`, `ReorderSkillsUseCase`, `ReorderEducationUseCase`, `ReorderCertificationsUseCase`, `ReorderProjectsUseCase`, `ReorderSocialLinksUseCase` y `ReorderFeaturedRepositoriesUseCase`, cada uno con un solo `execute()`. Validan con un servicio de dominio puro que `ids` sea una **permutación exacta** de los ítems actuales (`Result` con `ReorderMismatchError` → 422) y piden al puerto `applyOrder(ids)`, que el adaptador Prisma ejecuta en **una transacción** con `order` = posición (0, 1, 2…).
- **DTO** `ReorderDto` (D3) con `class-validator`: arreglo de hasta 200 strings no vacíos y sin repetidos (400 si no).
- **Visibilidad desde la fila** (D4): un Switch «Visible en el portafolio: <nombre>» por fila en Experiencias, Formación (formación y certificaciones) y Proyectos (proyectos, repositorios y enlaces). Reusa el `PATCH` existente con `{ visible }` solo, con actualización optimista y vuelta atrás si falla. Skills no tiene `visible` y no suma Switch.
- **Mover con el teclado** (D5, D6): un botón **Mover <nombre>** (`IconButton` del change 2, con `aria-pressed`) pone la fila en modo mover. Las flechas la desplazan, Inicio y Fin la llevan a los extremos, cada paso se anuncia en `role="status"` («Atlas Demo: posición 2 de 6») y **Enter** o **Listo** guardan con **un solo** `PUT`. **Escape** o **Cancelar** devuelven el orden anterior sin ninguna petición. Para el puntero y el táctil, la fila en modo mover muestra **Subir una posición** y **Bajar una posición**. Sin arrastrar y soltar ni dependencias nuevas.
- **Guardado optimista del orden** (D7): la lista se reordena en la caché de TanStack Query al confirmar; si el `PUT` falla, vuelve al orden anterior y avisa. Con el change 5, un `PUT` que recibe 401 queda retenido y se reenvía una vez después de reautenticar: es idempotente.
- **Listas filtradas** (D8): con una búsqueda o un filtro del change 3 activos (`?q=` en Skills y Experiencias, `?estado=` en Experiencias), **Mover** no se ofrece y la lista dice «Limpiá la búsqueda y los filtros para reordenar».
- **Experiencias** (D9): una leyenda explica que el portafolio las ordena por fecha de inicio y que mover solo cambia el orden entre las que empiezan el mismo mes. **Mover** aparece solo en esas filas y no las saca de su grupo.
- **Contrato** (D10): `backend/openapi.json` y `frontend/src/shared/types/api.d.ts` se regeneran con `openapi:export` y `api:types`.
- **Auditoría** (D11): `a11y:check` suma `admin-mover-item` (modo mover abierto en Formación, sin guardar).
- **Manual** (D12): **TC-60 — Ocultar y reordenar desde la fila**, B4, B5, B6 y B7 actualizados, una captura nueva y cuatro regeneradas.

## Non-goals

- **Arrastrar y soltar.** No es obligatorio y sumaría una dependencia o mucho código de puntero; el modo mover cubre teclado, mouse y táctil.
- **Sacar el campo «Orden» de los formularios.** Sigue en los formularios como hoy; el reordenamiento desde la fila lo vuelve secundario (pregunta abierta 1).
- **Reordenar perfiles curados, idiomas, postulaciones o enlaces de seguimiento.** Ninguno tiene `order` en `schema.prisma` (los perfiles se listan por creación).
- **Cambiar el orden canónico de las experiencias** (D1 de `add-curated-profile-resolution`): no se re-litiga.
- **Cambiar Subir y Bajar de las secciones del constructor.** Siguen como las deja el change 2 (`IconButton`); solo se extrae `moveSection` a una función compartida sin cambiar su comportamiento.
- **Menú «Más», borrado con impacto y «Ocultar en su lugar»**: change 7. El Switch de este change es la base de «Ocultar».
- **Migraciones.** No cambia `schema.prisma`; los ítems con `order` repetido se ordenan bien después del primer reordenamiento.
- **Re-tematizar o tamaños táctiles de 44 px**: change 16.

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `admin-experience-crud`: ADDED *Reordenamiento de experiencias*.
- `admin-skill-crud`: ADDED *Reordenamiento de categorías y de skills*.
- `admin-content-management`: ADDED *Reordenamiento de formación, certificaciones, proyectos, enlaces y repositorios*, *Visibilidad desde la fila*, *Modo mover de los listados*, *Guardado del orden*, *Reordenar con una búsqueda o un filtro activos* y *Orden de las experiencias en el panel*.
- `api-contract-types`: ADDED *Reordenamiento en el contrato generado*.
- `web-accessibility`: ADDED *La auditoría ve el modo mover*.
- `platform-manual`: ADDED *Caso TC-60 de la visibilidad y el orden desde la fila*.

## Impact

- **Backend (`backend/src/`):**
  - `shared/domain/ordering/check-exact-permutation.ts` (servicio puro) y su spec; `shared/domain/errors/reorder-mismatch.error.ts` (`RuleViolationError`, `REORDER_MISMATCH`) exportado en `errors/index.ts`.
  - `shared/infrastructure/http/reorder.dto.ts` (`ReorderDto`) y su spec de validación.
  - Por módulo, en el puerto de `domain/repositories/`: `applyOrder(ids)` (`experience`, `education` para formación y certificaciones, `project`, `social-link`, `featured-repository`) y `applyCategoryOrder(ids)` y `applySkillOrder(categoryId, ids)` en `skill`. Su implementación en `infrastructure/persistence/prisma-*.repository.ts` con `$transaction`.
  - Por módulo, el caso de uso en `application/use-cases/admin/*-admin.use-cases.ts` con su spec (repositorio mockeado), la ruta `@Put('order')` en el controller admin y el cableado en `*.module.ts`.
  - E2E: `test/reorder.e2e-spec.ts` (nuevo).
- **Contrato:** `backend/openapi.json` y `frontend/src/shared/types/api.d.ts`, regenerados.
- **Frontend (`frontend/src/features/backoffice/`):**
  - Nuevos en `shared/`: `move-item.ts` (`moveItem`, del que pasa a depender `moveSection`), `use-move-mode.ts`, `MoveHandle.tsx`, `VisibilitySwitch.tsx`, `use-reorder-mutation.ts` y `use-visibility-mutation.ts`, con sus tests.
  - `shared/use-admin-api.ts` y los hooks de `formacion/use-formacion-api.ts` y `proyectos/use-proyectos-api.ts`: mutaciones de orden y de visibilidad.
  - `experiences/ExperiencesPage.tsx` (Switch, Mover en los grupos del mismo mes, leyenda), `experiences/experience-tie-groups.ts` (nuevo, puro), `skills/SkillsPage.tsx` (Mover en categorías y en skills), `formacion/FormacionPage.tsx` y `proyectos/ProyectosPage.tsx` (Switch y Mover en sus cinco listas), `curated-profiles/profile-draft.ts` (`moveSection` sobre `moveItem`).
- **Scripts:** `frontend/scripts/check-a11y.mjs` (una entrada) y `frontend/scripts/capture-manual.mjs` (una captura).
- **Docs:** `docs/MANUAL.md` y `docs/manual/index.html` (TC-60, B4, B5, B6, B7 y suite § 6), `docs/CHANGELOG.md`, `docs/backoffice/PROPUESTA-BACKOFFICE.md` § 5 (fila 6) y la línea del roadmap en `CLAUDE.md` al archivar.
- **Sin cambios** en `backend/prisma` (ni migraciones), `backend/scripts`, la ruta pública y su orden canónico, el arranque público (`perf:budget`), `frontend/src/test/setup.ts`, Caddy, la CSP ni `package.json`.
