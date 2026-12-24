# Tasks — add-tag-autocomplete

> Referencias: `proposal.md`, `design.md` (D1–D11) y los deltas de `specs/` (`admin-backoffice-shell`, `admin-content-management`, `curated-profile-builder`, `web-accessibility`, `platform-manual`). La evidencia va en `verification/`, como en los changes 1 a 9.
>
> **Precondición:** existe la rama del change 9, `add-application-follow-up` (y debajo `IconButton` del change 2 en `ChipListField`, `SaveShortcutProvider` y `useSaveShortcut` del change 4 cableados en `useDialogDiscardGuard`, y el middleware de reautenticación del change 5). No hace falta su merge: la rama de este change sale de la **punta de la rama del change 9** (`git merge-base --is-ancestor <punta de la rama del change 9> HEAD`) y el PR va con base `main`, como el resto de la pila. Si la rama del change 9 no existe, no se empieza. Antes de abrir el PR, si los changes anteriores ya entraron a `main`, se rebasa sobre `main`.
>
> **Orden:** 1 → 2 → 3 → 4 → 5 → 6 → 7 → 8. Cada grupo de código va en el mismo commit que sus tests. El 7 (docs) puede escribirse en paralelo con el 5, salvo las capturas, que necesitan la app de 6.
>
> **Límites:** solo frontend. Sin cambios en `backend/` (ni `openapi.json`), `frontend/src/shared/types/api.d.ts`, `package.json` (ni dependencias nuevas: nada de `cmdk` ni Popover), `frontend/src/app/`, `frontend/src/features/navigation/` ni la ruta pública. En `frontend/src/shared/components/ui/` solo se toca `dialog.tsx` (D9). **No se toca `frontend/src/test/setup.ts`.** Si una tarea parece pedir un dato que la API no da, se detiene y se consulta al arquitecto.
>
> **Bases:**
> - `portfolio` (la del owner, `localhost:5434`): **ninguna** tarea le escribe ni corre `a11y:check`, `manual:capture` o la app contra ella.
> - `portfolio_tag_autocomplete_check`: base descartable **nueva** en el mismo contenedor, sembrada con el ejemplo (`npm run seed:example`), para la app real (6); se borra al terminar.
>
> Antes de cada comando que escriba en una base, correr `npm run prisma:status` en `backend/` y confirmar el destino.

## 1. Punto de partida

- [x] 1.1 Confirmar en la rama lo que describe el Context de `design.md`: los diez usos de `ChipListField` (cinco de tags), `tagUniverse` en `profile-draft.ts`, `filterTags` y `archivedAt` en `AdminCuratedProfileResponse`, `visible` en experiencias, proyectos y repositorios (`api.d.ts`), `useDialogDiscardGuard` con `useSaveShortcut` (change 4), `IconButton` en `ChipListField` (change 2) y que `DialogContent` no define `onEscapeKeyDown`. Verificar: `npm run lint`, `npm run typecheck`, `npm test` y `npm run build` verdes en `frontend/`; `npm run perf:budget` anotado como referencia; salida en `verification/1.1-punto-de-partida.txt`.

## 2. Vocabulario (D4, D5, D6)

- [x] 2.1 Mover `tagUniverse` a `shared/tags/tag-vocabulary.ts` y re-exportarlo desde `curated-profiles/profile-draft.ts` sin cambiar firma ni resultado. Verificar: los tests existentes de `profile-draft` y de `ProfileBuilderPage` verdes sin tocarlos.
- [x] 2.2 `buildTagVocabulary`, `suggestTags`, `findExistingTag` y `describeTagEvidence` (puros). Verificar: `tag-vocabulary.spec.ts` con: tags de las cuatro listas y de `filterTags` de perfiles no archivados; perfil archivado que no cuenta en `profiles`; ítem con un tag repetido cuenta una vez; experiencia oculta en `items` pero no en `visibleItems`; skill siempre visible; `extraFilterTags` con el perfil editado excluido de `profiles`; prefijo antes que contenido; orden por `items` y luego alfabético; sin mayúsculas ni acentos («Ñ», «é»); tope de 8; ya elegidos fuera; campo vacío con los 8 más usados; `findExistingTag` con dos variantes (gana la de más `items`); y los textos literales de D7 para `item` y `filter`.
- [x] 2.3 `shared/tags/use-tag-vocabulary.ts` con las cinco consultas existentes. Verificar: test con MSW de *Las cinco listas* (devuelve vocabulario), *Una lista falla* (devuelve `null`) y *Caché* (con las listas ya en la caché no hay `GET` nuevos al montar).

## 3. Campo combobox (D1, D2, D3, D7, D8)

- [ ] 3.1 `shared/fields/TagComboboxField.tsx`: atributos ARIA de D2, lista en línea, `role="status"`, teclado y mouse de D3, opción de crear y marcas de D7 (texto visible en la opción y, en `filter`, junto al chip), regla de reuso de D6 y modo sin vocabulario. Verificar: `TagComboboxField.test.tsx` con los escenarios *Elegir con las flechas*, *Enter agrega la opción activa*, *Enter sin opción activa*, *Tab no agrega*, *Elegir con el mouse*, *Cantidad anunciada*, *Reusar el existente*, *Ya elegido*, *Tag nuevo*, *Solo lo filtra un perfil archivado*, *Filtro sin ítems*, *Solo en ítems ocultos*, *Chip sin ítems antes de guardar* y *Una lista falla*; Ctrl+S con la lista abierta no se detiene (el evento llega a `window`); `icon-button-usage.spec.ts` del change 2 verde.
- [ ] 3.2 `axe-core` (como en `RevisionPage.test.tsx` y `AiUsageBlock.test.tsx`) sobre el campo con la lista abierta, sin violaciones `serious` ni `critical`. Verificar: el test queda en `TagComboboxField.test.tsx` y no requiere cambios en `setup.ts`.

## 4. Escape en el diálogo (D9)

- [ ] 4.1 `shared/components/ui/dialog.tsx`: `DialogContent` hace `preventDefault()` en `onEscapeKeyDown` si `event.target` es `[role="combobox"][aria-expanded="true"]` y después llama al `onEscapeKeyDown` recibido. Verificar: `dialog.test.tsx` con *Primer Escape* (la lista se cierra, `onOpenChange` no se llama), *Segundo Escape* (se llama `onOpenChange(false)`), *Otro diálogo sin combobox* (igual que antes) y que un `onEscapeKeyDown` propio sigue recibiendo el evento.

## 5. Pantallas

- [ ] 5.1 `experiences/ExperienceForm.tsx`, `skills/SkillsPage.tsx` (diálogo de skill), `proyectos/ProjectForm.tsx` y `proyectos/RepositoryForm.tsx`: el campo Tags pasa a `TagComboboxField` con `context="item"` y `useTagVocabulary()`; Tecnologías, Sector y Logros siguen en `ChipListField`. Ajustar la descripción del campo con la aclaración de D7. Verificar: tests de cada formulario con *Sugerencias del vocabulario*, *Otros campos de lista sin cambios* y, en `ExperienceForm`, *Primer Escape*, *Segundo Escape* (aviso «Tenés cambios sin guardar») y *Guardar con la lista abierta* (un solo `PATCH`, sin el texto sin agregar); los tests de los changes 1, 4, 6 y 7 verdes.
- [ ] 5.2 `curated-profiles/ProfileBuilderPage.tsx`: **Tags de filtrado** pasa a `TagComboboxField` con `context="filter"` y el vocabulario con `extraFilterTags: draft.filterTags` y el id del perfil excluido; la fila «Tags disponibles en los datos» sigue. Verificar: `ProfileBuilderPage` tests con *Filtro sin ítems*, *Tag de otro perfil sin ítems*, *Skills siempre cuentan* y *Sin cambios en el preview* (el `POST …/preview` lleva el nuevo `filterTags`); los tests del constructor de los changes 4 y 8 verdes.
- [ ] 5.3 Cierre del código del frontend: `npm run lint`, `npm run typecheck`, `npm test` y `npm run build` en `frontend/`; `npm run perf:budget` igual al de 1.1. Verificar: salida en `verification/5.3-frontend.txt` con la diferencia de `perf:budget` (esperado: 0 bytes en el arranque público; el cambio vive en el chunk del panel).

## 6. App real, auditoría y capturas (D10, D11)

- [ ] 6.1 Crear `portfolio_tag_autocomplete_check`, migrarla y sembrarla con `npm run seed:example` (`npm run prisma:status` antes); levantar API y frontend contra ella. Verificar: `GET /api/profile` devuelve el perfil ficticio; salida en `verification/6.1-base.txt`.
- [ ] 6.2 `frontend/scripts/check-a11y.mjs`: entrada `admin-tags-combobox` (D10) en móvil y escritorio, con su recorrido de teclado y el registro de peticiones de escritura. Verificar: `A11Y_CHECK_DISPOSABLE_DB=1` con credenciales de prueba sobre la base de 6.1: `admin-tags-combobox` con 0 `serious` y 0 `critical`, teclado ok, ninguna escritura a `/api/admin/`, y el resto de las entradas igual que en el change 9; salida en `verification/6.2-a11y.txt`. Romper a propósito el `preventDefault` de D9 en una copia local y confirmar que la entrada falla (no se commitea).
- [ ] 6.3 `frontend/scripts/capture-manual.mjs`: `tc64-tags-sugerencias` (diálogo de experiencia con «Jav» escrito y la lista abierta) y `tc64-tag-nuevo` (opción «tag nuevo: no lo usa ningún perfil»), sin guardar. Verificar: `MANUAL_CAPTURE_DISPOSABLE_DB=1 npm run manual:capture -- <base>` contra la API de 6.1; ninguna escritura a `/api/admin/`; cada imagen ≤ 150 KB y el total de imágenes ≤ 8 MB.
- [ ] 6.4 Recorrer **TC-64** a mano en la app de 6.1, en escritorio y a 375 px, incluido Ctrl/Cmd+S con la lista abierta y el lector de pantalla (NVDA o VoiceOver) leyendo la opción con su marca. Verificar: notas en `verification/6.4-tc64.md`; los datos que se guardaron en el paso 6 solo en la base descartable.

## 7. Documentación (D11)

- [ ] 7.1 `docs/MANUAL.md`: **TC-64 — Agregar tags sin inventar variantes** (sección 3, después de TC-63; precondición con la base de ejemplo descartable; los siete pasos de D11 con resultados literales); B4, B5 y B7 (campo Tags con sugerencias, reuso salvo mayúsculas y marcas), B10 (Tags de filtrado como combobox, marcas y la fila de chips que sigue; tabla de campos); fila de TC-64 en la suite (§ 6). Verificar: `npm run manual:check` verde.
- [ ] 7.2 `docs/manual/index.html` alineado con `MANUAL.md` (caso TC-64, las dos imágenes y los mensajes literales). Verificar: `npm run manual:check` verde y por debajo del tope de 1 MB.
- [ ] 7.3 `docs/CHANGELOG.md` (entrada del change) y `docs/backoffice/PROPUESTA-BACKOFFICE.md` § 5 (fila 10 marcada al archivar). Verificar: diff revisado; ningún otro documento cambia.

## 8. Cierre

- [ ] 8.1 Verificación final en `frontend/`: `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`, `npm run perf:budget` y `npm run manual:check`. Verificar: todo verde; salida en `verification/8.1-final.txt`; `git diff --stat` sin archivos en `backend/`, `api.d.ts`, `package.json`, `package-lock.json` ni `frontend/src/test/setup.ts`.
- [ ] 8.2 `npx --no-install openspec validate add-tag-autocomplete --strict` y `npx --no-install openspec validate --all --strict`. Verificar: el change valida; las fallas de `--all` son solo las conocidas (requisitos de más de 500 caracteres en specs archivadas) y ninguna nueva.
- [ ] 8.3 Borrar `portfolio_tag_autocomplete_check` (`DROP DATABASE`, confirmando antes con `prisma:status` que no es `portfolio`). Verificar: `\l` sin la base; `portfolio` intacta.
- [ ] 8.4 Al archivar: línea del roadmap en `CLAUDE.md` con lo que entró y la fecha. Verificar: `openspec archive add-tag-autocomplete` sin avisos «Archive would refuse».
