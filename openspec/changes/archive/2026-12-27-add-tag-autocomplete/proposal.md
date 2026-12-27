# add-tag-autocomplete — Tags con autocompletado

> Change **10 de 16** del plan del backoffice (`docs/backoffice/PROPUESTA-BACKOFFICE.md` § 3 hallazgo F8, § 4.3 «Tags con autocompletado», § 5 fila 10 y § 8). El owner aceptó todas las recomendaciones el 2026-12-23 (§ 9): P1 = A (los 16 changes en el orden de la § 5) y P4 = A (sin paleta Ctrl/Cmd+K y, por lo tanto, sin `cmdk`). Funcionalmente no depende de nada, pero se apila después de los changes 1 a 9. **Precondición: la rama del change 9**, `add-application-follow-up`, no su merge. Caso de prueba reservado: **TC-64**.

## Why

Los tags deciden qué entra en cada perfil curado: `selectByTags` incluye un ítem si comparte al menos un tag con `filterTags`, con comparación **exacta y sensible a mayúsculas** (`select-by-tags.ts`, `matchesAnyTag`). Hoy los tags se escriben a mano en un campo de texto sin ayuda (F8, impacto medio). Verificado en `main` (`fd04b15`):

- **`ChipListField` no sugiere nada** (`shared/fields/ChipListField.tsx`): un `Input` que agrega lo escrito con Enter o con **+**. Lo usan cinco campos de tags (Experiencias, Skills, Proyectos, Repositorios y **Tags de filtrado** del constructor) y otros cinco que no son tags (Tecnologías y Sector de experiencias, Tecnologías de proyectos y de repositorios, y los Logros en ES y EN, multilínea).
- **El vocabulario existe solo en el constructor.** `tagUniverse` (`curated-profiles/profile-draft.ts:173-188`) une los tags de experiencias, skills, proyectos y repositorios y se usa únicamente en `ProfileBuilderPage.tsx:164-174` para la fila «Tags disponibles en los datos». En los formularios de contenido, donde nace la deriva, no hay nada.
- **La deriva cuesta.** «Dotnet» frente a «dotnet» son dos tags distintos para el sitio: un ítem etiquetado con la variante no entra en el perfil que filtra por la otra, sin ningún aviso. Del lado del perfil, un tag de filtrado que ningún ítem visible usa termina en **Revisión** como `curated.unmatched-filter-tag` (`curated.rule.ts`), recién después de guardar.

Todo lo necesario ya está en la caché del panel: las cuatro listas de contenido (`GET /api/admin/experiences`, `skill-categories`, `projects` y `featured-repositories`) traen `tags` y, salvo las skills, `visible`; `GET /api/admin/curated-profiles` trae `filterTags` y `archivedAt`. No falta ningún dato: el change es solo frontend.

## What Changes

- **`TagComboboxField`** (D1, D2, D3): campo nuevo en `shared/fields/`, un combobox accesible según el patrón de la APG (`role="combobox"`, `aria-expanded`, `aria-controls`, `aria-autocomplete="list"`, `aria-activedescendant` y un `listbox` con `option`), con los chips y el **+** de `ChipListField`. Sin dependencias nuevas (P4 = A, § 8: sin `cmdk`). `ChipListField` queda igual para los cinco campos que no son tags.
- **Vocabulario compartido** (D4, D5): `shared/tags/tag-vocabulary.ts`, puro, arma el vocabulario con `tagUniverse` (que pasa a `shared/tags/` y se re-exporta desde `profile-draft.ts`) más los `filterTags` de los perfiles no archivados, y cuenta para cada tag los ítems que lo llevan, los ítems **visibles** que lo llevan y los perfiles no archivados que filtran por él. `useTagVocabulary()` lo arma con las cinco consultas que ya existen; sin endpoint nuevo.
- **Sugerencias** (D6): coincidencia sin distinguir mayúsculas ni acentos, primero los que empiezan con lo escrito, hasta 8; los tags ya elegidos no se ofrecen. Si lo escrito coincide con un tag existente **salvo mayúsculas**, se agrega el existente y no se ofrece crear la variante.
- **Marcas** (D7), según el campo:
  - En los tags de un ítem: lo escrito que no está en el vocabulario se ofrece como «Agregar "x" — tag nuevo: no lo usa ningún perfil» (el texto de la § 4.3), y una sugerencia existente que ningún perfil no archivado filtra lleva «ningún perfil lo filtra».
  - En **Tags de filtrado**: lo escrito que ningún ítem usa se ofrece como «Agregar "x" — tag nuevo: ningún ítem lo usa», y una sugerencia que solo llevan ítems ocultos, «solo en ítems ocultos». Es el mismo criterio que `curated.unmatched-filter-tag`, así que se ve antes de guardar.
- **Teclado y convivencia** (D8, D9): Enter agrega la opción activa o, sin opción activa, lo escrito (como hoy); Escape con la lista abierta la cierra **sin cerrar el diálogo** ni abrir «Tenés cambios sin guardar» (`DialogContent` no descarta mientras el foco está en un combobox expandido); Ctrl/Cmd+S del change 4 sigue guardando desde el campo.
- **Auditoría** (D10): `a11y:check` suma `admin-tags-combobox`, con la lista abierta dentro del diálogo de una experiencia y un recorrido de teclado (flechas, `aria-activedescendant`, Escape que cierra la lista y deja el diálogo abierto), sin escrituras.
- **Manual** (D11): **TC-64 — Agregar tags sin inventar variantes**, B4, B5, B7 y B10 actualizados y dos capturas nuevas.

## Non-goals

- **Renombrar o fusionar tags en lote.** Vetado (§ 8): un fallo parcial deja el vocabulario inconsistente y cambia perfiles públicos. Las variantes que ya existen se ven juntas en las sugerencias, pero se corrigen a mano, ítem por ítem.
- **Sinónimos o normalización** («.net» = «dotnet», pasar todo a minúsculas al guardar). Cambiaría la selección pública, que compara exacto; queda la regla de reuso por mayúsculas del lado del panel (D6).
- **`cmdk`, Radix Popover u otra dependencia** (P4 = A, § 8).
- **Autocompletado de Tecnologías y Sector.** No deciden la selección; siguen en `ChipListField` (pregunta abierta 2).
- **Sugerir tags con IA.** Descartado en la § 8 (P5 = A eligió la traducción EN).
- **Endpoint de vocabulario** o cambios en `backend/`, el contrato, `api.d.ts` o la ruta pública.
- **Retirar la fila «Tags disponibles en los datos»** del constructor (pregunta abierta 1).
- **Re-tematizar o 44 px táctiles:** change 16.

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `admin-backoffice-shell`: ADDED *Campo de tags con autocompletado accesible* y *Escape en un combobox abierto dentro de un diálogo*.
- `admin-content-management`: ADDED *Vocabulario de tags en los formularios de contenido* y *Marca de tag que ningún perfil filtra*.
- `curated-profile-builder`: ADDED *Sugerencias de los tags de filtrado con su evidencia*.
- `web-accessibility`: ADDED *La auditoría recorre el combobox de tags con el teclado*.
- `platform-manual`: ADDED *Caso TC-64 del autocompletado de tags*.

## Impact

- **Frontend (`frontend/src/features/backoffice/`):**
  - Nuevos: `shared/tags/tag-vocabulary.ts` (`tagUniverse` movido, `buildTagVocabulary`, `suggestTags`, `findExistingTag` y `describeTagEvidence`, puros), `shared/tags/use-tag-vocabulary.ts` y `shared/fields/TagComboboxField.tsx`, con sus tests.
  - `curated-profiles/profile-draft.ts`: re-exporta `tagUniverse` (sin cambio de firma ni de resultado).
  - `experiences/ExperienceForm.tsx`, `skills/SkillsPage.tsx`, `proyectos/ProjectForm.tsx`, `proyectos/RepositoryForm.tsx` y `curated-profiles/ProfileBuilderPage.tsx`: el campo de tags pasa a `TagComboboxField`.
- **Frontend (`frontend/src/shared/components/ui/dialog.tsx`):** `DialogContent` no descarta con Escape si el evento sale de un `[role="combobox"][aria-expanded="true"]` (D9), componiendo el `onEscapeKeyDown` que reciba.
- **Scripts:** `frontend/scripts/check-a11y.mjs` (una entrada con recorrido de teclado) y `frontend/scripts/capture-manual.mjs` (dos capturas).
- **Docs:** `docs/MANUAL.md` y `docs/manual/index.html` (TC-64, B4, B5, B7, B10 y la suite § 6), `docs/CHANGELOG.md`, `docs/backoffice/PROPUESTA-BACKOFFICE.md` § 5 (fila 10) y la línea del roadmap en `CLAUDE.md` al archivar.
- **Sin cambios** en `backend/` (ni contrato, ni `openapi.json`, ni `api.d.ts`), `backend/prisma`, `backend/scripts`, la ruta pública, el arranque público (`perf:budget`), `frontend/src/test/setup.ts`, `package.json` (sin dependencias), Caddy ni la CSP.
