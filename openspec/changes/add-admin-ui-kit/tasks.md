# Tasks — add-admin-ui-kit

> Referencias: `proposal.md`, `design.md` (D1–D10) y los deltas de `specs/` (`admin-backoffice-shell`, `admin-content-management`, `web-accessibility`, `platform-manual`). La evidencia va en `verification/`, como en `fix-admin-quick-frictions`.
>
> **Precondición:** `fix-admin-quick-frictions` (change 1) fusionado en `main`. La rama sale de `main` después de ese merge (`git merge-base --is-ancestor <commit del change 1> HEAD`). Si el change 1 no está en `main`, no se empieza.
>
> **Orden:** 1 → 2 → 3 → 4 → 5 → 6 → 7 → 8 → 9. Cada grupo de código va en el mismo commit que sus tests. El 8 (docs) puede escribirse en paralelo con el 6, salvo las capturas, que necesitan la app de 7.
>
> **Sin backend ni tokens (D1):** si una tarea parece pedir un cambio en `backend/src`, `backend/prisma`, `backend/scripts`, en un `--t-*` o en `package.json`, se detiene y se consulta al arquitecto. **No se toca `frontend/src/test/setup.ts`** ni `frontend/src/app/providers.tsx`.
>
> **Bases:**
> - `portfolio` (la del owner, `localhost:5434`): **ninguna** tarea le escribe ni corre `a11y:check`, `manual:capture` o la app contra ella.
> - `portfolio_ui_kit_check`: base descartable **nueva** en el mismo contenedor, sembrada con el ejemplo, para la app real (7); se borra al terminar. En PowerShell: `$env:DATABASE_URL = "postgresql://portfolio:portfolio@localhost:5434/portfolio_ui_kit_check?schema=public"`.
>
> Antes de cada comando que escriba en una base, correr `npm run prisma:status` en `backend/` y confirmar el destino.

## 1. Punto de partida

- [x] 1.1 Confirmar en la rama lo que describe el Context de `design.md`: 30 `size="icon…"` en producción del panel, 18 `<ConfirmDialog` sin tono, `STATUS_TONE`/`STATE_TONE` sin íconos, la fila de guardado de Portada al final del `<form>`, el Toaster en `bottom-right` sin `offset` y las piezas del change 1 (`EmptyState` con `headingLevel`, menú **Cuenta**, `SECTION_LABELS`). Verificar: `npm run lint`, `npm run typecheck`, `npm test` y `npm run build` verdes en `frontend/`, y `npm run perf:budget` anotado como referencia; salida en `verification/1.1-punto-de-partida.txt` con los conteos de `grep`.

## 2. Componentes del kit (D2, D3, D5, D6, D7)

- [x] 2.1 `shared/IconButton.tsx` con la firma de D2 (`label` obligatorio, `size` de ícono, `tooltipSide`, reenvío de `ref` y props, `asChild`). Verificar: `IconButton.test.tsx` (dentro de un `TooltipProvider` en el test) con *Foco con el teclado* (Tab → `role="tooltip"` con el `label`; nombre accesible igual), *Puntero encima* (hover abre; Escape cierra), *Enlace con forma de botón* (`asChild` con `Link`: navega y conserva el nombre) y *Disparador de una confirmación* (dentro de `AlertDialogTrigger asChild`: Enter y clic abren el diálogo y no queda ningún `role="tooltip"` visible).
- [x] 2.2 `shared/icon-button-usage.spec.ts`: recorre `src/features/backoffice/**/*.tsx` sin tests y falla si una línea fuera de `shared/IconButton.tsx` contiene `size="icon`; exporta su detector y lo prueba con un caso que lo atrapa y otro que no. Verificar: el test falla sobre el código de 1.1 (se anota la cantidad) y pasa al cerrar 3.1.
- [x] 2.3 `shared/StatusBadge.tsx` (`icon`, `label`, `tone`, `className`) con el mapa de tonos de D3. Verificar: `StatusBadge.test.tsx` comprueba texto visible, ícono con `aria-hidden="true"` y la clase de cada tono; `themes/status-color-usage.spec.ts` sigue verde.
- [x] 2.4 `shared/action-bar-inset.tsx`: `ActionBarInsetProvider` (contador) y `useRegisterActionBar()`; `useActionBarInset()` devuelve si hay al menos una barra. Verificar: test con dos barras montadas y desmontadas en distinto orden (el contador vuelve a 0, sin valores negativos).
- [x] 2.5 `shared/StickyActionBar.tsx` con la firma de D5 (`dirty`, `saving`, `saveLabel`, `onSave` o `type="submit"`, `formId`, `secondary`, `statusText`) y `--admin-action-bar-h: 4rem` definido en el propio componente o en el contenedor del panel (no en `theme.css` ni en un preset). Verificar: `StickyActionBar.test.tsx` con *Sin cambios*, *Con cambios*, *Guardando*, `onSave` (botón) frente a `submit` (dentro de un `<form>` dispara `onSubmit`) y `secondary` renderizado.
- [x] 2.6 `shared/AdminShell.tsx`: monta `ActionBarInsetProvider` alrededor de `children` y del Toaster, y pasa `offset`/`mobileOffset` de D6 solo con una barra registrada. Verificar: test *El aviso no tapa la barra* (con una `StickyActionBar` montada y un `notifySuccess`, el `[data-sonner-toaster]` lleva `--offset-bottom: calc(var(--admin-action-bar-h) + 24px)`; al desmontarla vuelve a `24px`).
- [x] 2.7 `shared/ListToolbar.tsx` con la firma de D7. Verificar: `ListToolbar.test.tsx` con *Escribir* (cada valor a `onQueryChange`; `location.search` sin cambios en un `MemoryRouter`), *Limpiar* (botón visible solo con texto, foco al campo), *Escape* (vacía y no cierra un `Dialog` que la contiene), Escape con el campo vacío (no llama a `onQueryChange`), *Conteo filtrado* («Mostrando 3 de 14 perfiles», «14 perfiles», «1 perfil») y el landmark `role="search"` con su nombre.

## 3. Adopción de `IconButton` (D2)

- [x] 3.1 Reemplazar los 30 botones de ícono por `IconButton` con el `aria-label` actual como `label` (sin cambiar íconos, variantes ni tamaños): Postulaciones, constructor (Subir y Bajar), Perfiles (Abrir y Editar con `asChild`, Duplicar y Borrar como disparadores), enlaces de seguimiento, Experiencias, Formación, vacantes, Portada, Proyectos, Skills, `ChipListField` y **Abrir menú** de `AdminShell`. Verificar: 2.2 verde; `npm test` verde sin `skip` nuevos (los tests que buscan por nombre accesible no cambian); `providers.test.tsx` verde (ningún `TooltipProvider` nuevo).

## 4. Confirmaciones con tono (D4)

- [x] 4.1 `shared/ConfirmDialog.tsx`: props con la unión de D4 (`tone` obligatorio; `confirmLabel` obligatorio en `neutral`), `TriangleAlert` con `text-danger-ink` en el título destructivo y `AlertDialogAction variant="destructive"`. Verificar: `ConfirmDialog.test.tsx` con los dos tonos (ícono presente o ausente, `data-variant` del botón), foco inicial en **Cancelar** en ambos, *Enter no confirma* (sin llamar a `onConfirm`) y Escape cancela; un `// @ts-expect-error` documenta que `tone="neutral"` sin `confirmLabel` no compila.
- [x] 4.2 Declarar el tono en las 18 confirmaciones según la tabla de D4 (`UnsavedChangesPrompt` con `destructive`; Duplicar, Archivar y Probar la conexión con `neutral`). Verificar: `npm run typecheck` verde; tests de *Borrar una experiencia*, *Duplicar un perfil* y *Cambios sin guardar* en sus pantallas; los tests vigentes de *Borrado con confirmación* (*Confirmar* y *Cancelar*) siguen verdes.

## 5. Insignias y barra de Portada (D3, D5)

- [x] 5.1 `applications/application-status.ts`: `STATUS_BADGE: Record<ApplicationStatus, { icon; tone }>` con los íconos de D3 en lugar de `STATUS_TONE`; `ApplicationsPage.tsx` pinta `StatusBadge`. Verificar: test *Estados de una postulación* con los siete estados (texto e ícono `aria-hidden`); el CSV y `STATUS_LABELS` sin cambios.
- [x] 5.2 Integraciones (`statusLabel` devuelve `{ text, tone, icon }` con `StatusTone`; la insignia de atraso), IA (`STATE_BADGE` en lugar de `STATE_TONE`), enlaces de seguimiento (Activo y Revocado) y «Actual» en Experiencias pasan a `StatusBadge` con los íconos de D3. Verificar: tests *Integración atrasada* y *Enlace revocado*; los escenarios vigentes de *Pantalla Integraciones* (*Atrasado*) y del bloque IA siguen verdes con los mismos textos.
- [x] 5.3 `portada/PortadaPage.tsx`: la fila de guardado pasa a `<StickyActionBar dirty={dirty} saving={replace.isPending} saveLabel="Guardar portada" />` dentro del `<form>`. Verificar: tests *Guardar sin bajar* (`PUT /api/admin/profile` con el borrador), *Sin cambios* (deshabilitado, sin «Cambios sin guardar») y los de *La Portada avisa antes de descartar cambios sin guardar* sin cambios.
- [x] 5.4 Cierre del código: `npm run lint`, `npm run typecheck`, `npm test` y `npm run build` en `frontend/`; `npm run perf:budget` igual al de 1.1 (el arranque público no cambia, D1). Verificar: salida en `verification/5.4-frontend.txt` con la diferencia de `perf:budget` (esperado: 0 bytes en el arranque público) y `git diff --exit-code backend/openapi.json frontend/src/shared/types/api.d.ts`.

## 6. Auditoría (D9)

- [x] 6.1 `frontend/scripts/check-a11y.mjs`: entradas `admin-confirm-destructive` (`/admin/experiencias`; `setup` cuenta `DELETE` a `/api/admin/`; `prepare` pulsa el primer «Borrar …», espera `[role="alertdialog"]` con «Borrar experiencia» y exige 0 `DELETE`) y `admin-icon-tooltip` (`/admin/perfiles`; `prepare` lleva el foco con Tab al primer «Editar …» y espera `[role="tooltip"]` en 5 s). Verificar: revisión del diff; la corrida va en 7.2.

## 7. App real sobre base descartable

- [x] 7.1 Preparar `portfolio_ui_kit_check`: en `backend/`, `npm run prisma:deploy`, `SEED_DISPOSABLE_DB=1 npm run seed:example` y `npm run admin:bootstrap` con credenciales de prueba generadas para la sesión (no las del owner); API en un puerto libre y la imagen de `frontend/Dockerfile` contra ella, como en TC-54. Verificar: `npm run prisma:status` muestra `portfolio_ui_kit_check`; `GET /health` 200.
- [x] 7.2 Correr `A11Y_CHECK_DISPOSABLE_DB=1 A11Y_CHECK_PROFILE=ejemplo-backend A11Y_CHECK_ADMIN_EMAIL=… A11Y_CHECK_ADMIN_PASSWORD=… npm run a11y:check -- <base>` contra la app de 7.1. Verificar: sale con 0; `admin-confirm-destructive` y `admin-icon-tooltip` figuran en los dos viewports con 0 `serious`/`critical` y 0 `DELETE`; `admin-portada`, `admin-postulaciones`, `admin-integraciones` y `admin-experiencias` siguen sin violaciones bloqueantes; salida en `verification/7.2-a11y.txt`.
- [x] 7.3 Recorrer **TC-56** completo en Chrome (pasos del manual, 8.1) contra la app de 7.1, en escritorio y a 375 × 812, con la sesión abierta por `fetch('/api/auth/login')` sin escribir la contraseña en un campo. Verificar: transcripción en `verification/7.3-tc56.txt` con el `role="tooltip"` leído del DOM, el `data-variant` del botón de cada confirmación, la ausencia de `DELETE` al cancelar, el `--offset-bottom` del Toaster con la barra de Portada, la barra visible a mitad del formulario en 375 px (y si el teclado virtual tapa el campo enfocado, el riesgo de `design.md`) y la consola sin errores. Si algo difiere del caso, anotar lo observado y corregir el texto del manual.

## 8. Documentación

- [x] 8.1 `docs/MANUAL.md`: **TC-56 — Kit del panel** (sección 3, después de TC-55; precondición con la base de ejemplo descartable; pasos y resultados de los cuatro puntos de D10; nota de que algunos lectores de pantalla leen el nombre dos veces); B3 (barra fija con «Guardar portada» y avisos por encima), B4 y B5 (tooltips de los botones de ícono y confirmación destructiva), B15 (insignias con ícono) y B18 (insignias de Integraciones e IA); fila de TC-56 en la suite (§ 6). Verificar: revisión del diff.
- [x] 8.2 Capturas con `npm run manual:capture -- <base> --only tc56-confirmar-borrado,tc25-portada,bo-postulaciones,bo-integraciones` (con `MANUAL_CAPTURE_DISPOSABLE_DB=1`) contra la app de 7.1; `capture-manual.mjs` suma `tc56-confirmar-borrado` (`/admin/experiencias`, `sesion: true`, esperar «Cobalto Ejemplo», pasos `click` en `aria/Borrar Cobalto Ejemplo`, `esperarTexto` «Borrar experiencia», `esperar` 500; nunca pulsa **Borrar**). Verificar: las cuatro imágenes en `docs/manual/`, cada una ≤ 150 KB y el total ≤ 8 MB; «Cobalto Ejemplo» sigue en `GET /api/admin/experiences` después de capturar.
- [x] 8.3 `docs/manual/index.html` alineado con `MANUAL.md` (caso TC-56 con su `article`, índice lateral, imagen nueva, B-pantallas actualizadas). Verificar: `npm run manual:check` verde en `frontend/` e `index.html` ≤ 1 MB.
- [x] 8.4 `docs/CHANGELOG.md` (entrada del change) y `docs/backoffice/PROPUESTA-BACKOFFICE.md` § 5 (fila 2 marcada como hecha, con lo que se adoptó y lo que queda para los changes 3, 4 y 7). Verificar: revisión del diff.
- [ ] 8.5 Al archivar, `CLAUDE.md` § Roadmap suma la línea: `- [x] \`add-admin-ui-kit\` — kit del panel sobre los tokens actuales: \`IconButton\` con tooltip en los 30 botones de ícono (y un test que impide el botón de ícono suelto), \`StatusBadge\` con ícono y texto, \`ConfirmDialog\` con tono destructivo o neutral, \`StickyActionBar\` en Portada con los avisos por encima y \`ListToolbar\` lista para el change 3; solo frontend, sin cambios de contrato (archivado AAAA-MM-DD)`. Verificar: revisión del diff del archivado.

## 9. Cierre

- [x] 9.1 `frontend/`: `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`, `npm run perf:budget` y `npm run manual:check`; `backend/`: `npm run openapi:export` sin diferencias en `openapi.json`. Verificar: todo verde; salida en `verification/9.1-cierre.txt`.
- [x] 9.2 `npx --no-install openspec validate add-admin-ui-kit --strict` y `npx --no-install openspec validate --all --strict`, sin «Archive would refuse» y sin fallas nuevas respecto de `main` (las de requisitos de más de 500 caracteres ya archivados se reportan aparte). Verificar: salida en `verification/9.2-validacion.txt`.
- [x] 9.3 `git diff --stat main -- backend/src backend/prisma backend/scripts frontend/src/test/setup.ts frontend/src/app/providers.tsx frontend/src/themes/theme.css frontend/src/themes/presets frontend/package.json` vacío (D1), la base `portfolio` del owner sin escrituras y `portfolio_ui_kit_check` borrada. Verificar: nota en `verification/9.3-alcance.txt`.
