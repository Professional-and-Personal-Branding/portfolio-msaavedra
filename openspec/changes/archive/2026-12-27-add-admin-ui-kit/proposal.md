# add-admin-ui-kit — Kit compartido del panel

> Change **2 de 16** del plan del backoffice (`docs/backoffice/PROPUESTA-BACKOFFICE.md` § 4.2 «Kit compartido», § 5 fila 2 y § 6). El owner aceptó todas las recomendaciones el 2026-12-23 (§ 9): P1 = A (los 16 changes en orden; del 1 al 4 antes del deploy 1.0.0). Se apila sobre el change 1, `fix-admin-quick-frictions`, y sale de `main` después de su merge. Caso de prueba reservado: **TC-56**.

## Why

Los changes 3, 4, 6 y 7 necesitan las mismas piezas (buscar en una lista, guardar desde una barra, confirmar un borrado, botones de solo ícono) y hoy cada pantalla las resuelve a mano. Además el relevamiento encontró cuatro defectos de interfaz que comparten causa (verificados en `main`, `fd04b15`):

- **E8 — Botones de solo ícono sin ayuda visible.** Hay 30 `Button` con `size="icon*"` en el panel (Perfiles, Skills, Proyectos, Postulaciones, el constructor, `ChipListField`…). Tienen `aria-label`, pero quien usa el mouse o el teclado no ve qué hacen. `BackofficeApp.tsx` monta un `TooltipProvider` desde `improve-mobile-performance` (D3) y **ningún componente lo usa**.
- **E7 — Las confirmaciones destructivas se ven igual que las demás.** `ConfirmDialog` pinta el botón de confirmar con la variante por defecto. «Borrar categoría» (borra también sus skills) se ve igual que «Duplicar perfil curado» o «Probar la conexión».
- **E10 — Insignias de estado sin ícono.** Postulaciones distingue sus siete estados solo por el texto y el color (`STATUS_TONE`). Integraciones, IA, enlaces de seguimiento y «Actual» en Experiencias repiten el patrón, cada una con su mapa de clases.
- **E3 (parte) — El guardado de Portada no se ve al editar abajo.** «Guardar portada» y «Cambios sin guardar» quedan al final de un formulario largo. El constructor tiene el mismo problema, pero lo resuelve el change 4 con esta misma pieza.

## What Changes

- **Solo frontend, en el chunk del panel** (D1). Sin cambios en `backend/`, la base, `openapi.json` ni `api.d.ts`. Usa los tokens actuales y el preset `modern-dark`: **no re-tematiza** (eso es el change 16). Sin dependencias nuevas. `perf:budget` y la CSP no cambian.
- **`IconButton`** (D2): exige `label`, lo usa como nombre accesible y lo muestra en un Tooltip al recibir foco o el puntero. Reemplaza los 30 botones de solo ícono del panel. Un test de código fuente impide volver a escribir `size="icon…"` fuera de él.
- **`StatusBadge`** (D3): insignia con ícono y texto y un tono cerrado (`muted`, `brand`, `brand-2`, `success`, `danger`) sobre las clases `*-ink` actuales. Se adopta en Postulaciones (siete estados), Integraciones (estado y atraso), IA, enlaces de seguimiento y «Actual» en Experiencias.
- **`ConfirmDialog` con `tone`** (D4): `'destructive' | 'neutral'`, obligatorio. El destructivo suma un ícono de advertencia en el título y la variante `destructive` en el botón de confirmar; el foco inicial sigue en **Cancelar**. Las 18 confirmaciones del panel declaran su tono.
- **`StickyActionBar`** (D5, D6): barra fija al pie del contenido, con el estado en `role="status"` («Cambios sin guardar»), **Guardar** deshabilitado sin cambios y una acción secundaria opcional. Mientras está montada, los avisos (Toaster) suben para no taparla. Se adopta en **Portada**; el constructor la adopta en el change 4.
- **`ListToolbar`** (D7): barra de búsqueda y filtros **presentacional y controlada** (`role="search"`, campo con etiqueta, **Limpiar búsqueda**, Escape, conteo en `role="status"` y un hueco para filtros). **No se cablea** en ninguna lista: el change 3 la conecta a `?q=` y a los filtros.
- **`EmptyState` con acción** (D8): ya lo entrega el change 1 (`action` y `headingLevel`). Este change no lo modifica.
- **Auditoría** (D9): `a11y:check` suma `admin-confirm-destructive` (diálogo de borrado abierto, sin ningún `DELETE`) y `admin-icon-tooltip` (tooltip visible al dar foco a un botón de solo ícono).
- **Manual** (D10): **TC-56 — Kit del panel**, B3, B4, B5, B15 y B18 actualizados, una captura nueva y tres regeneradas.

## Non-goals

- **Cablear la búsqueda y los filtros** (`?q=`, `?estado=`, `?agrupar=`): change 3, `add-admin-list-toolbar`.
- **La barra fija en el constructor, Ctrl/Cmd+S y el preview sticky**: change 4, `add-builder-action-bar-and-preview-modes`.
- **Impacto del borrado, «Ocultar en su lugar» y el menú «Más»**: change 7, `add-safe-delete-with-impact`. Acá el texto de cada confirmación no cambia.
- **`KpiTile`, `RankBar` y la tabla apilable `@container`** (§ 4.2): van con el Dashboard y el shell del change 16.
- **Re-tematizar**: ni `--t-danger`, ni `--t-accent-tint`, ni `--t-control-h-sm`, ni objetivos táctiles de 44 px. Los tamaños de los botones de ícono no cambian (E2 queda para el change 16).
- **Personalizar sonner** (colores, forma): espera la F0 del re-look. Acá solo se corre su posición vertical cuando hay una barra fija.
- **Las insignias de Perfiles** (visibilidad, «Archivado», «No enumerado») y **`HiddenBadge`**: ya tienen ícono y texto, con el contraste validado en `fix-admin-contrast`.
- **Los botones del encabezado con texto responsive** (`ACTION_LABEL`): no son botones de ícono; los rehace el change 16.

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `admin-backoffice-shell`: ADDED *Botones de solo ícono con su nombre a la vista*, *Insignias de estado con ícono y texto*, *Confirmaciones con tono*, *Barra de acciones fija* y *Barra de búsqueda de listas*.
- `admin-content-management`: ADDED *La Portada guarda desde la barra fija*.
- `web-accessibility`: ADDED *La auditoría ve la confirmación destructiva y el tooltip de un botón de ícono*.
- `platform-manual`: ADDED *Caso TC-56 del kit del panel*.

## Impact

- **Frontend (`frontend/src/features/backoffice/`):**
  - Nuevos en `shared/`: `IconButton.tsx`, `StatusBadge.tsx`, `StickyActionBar.tsx`, `action-bar-inset.tsx` (contexto que mueve el Toaster), `ListToolbar.tsx` y sus tests; `icon-button-usage.spec.ts` (test de código fuente).
  - `shared/ConfirmDialog.tsx` (`tone`) y `shared/UnsavedChangesPrompt.tsx`; `shared/AdminShell.tsx` (proveedor del contexto, `offset` del Toaster y el botón **Abrir menú**).
  - Las 18 confirmaciones declaran su tono: Postulaciones, Perfiles (2), constructor (archivar), enlaces de seguimiento, Experiencias, Formación, IA, Integraciones, vacantes, Portada (idioma), Proyectos (3), Skills (2), customizador.
  - `IconButton` en Postulaciones, Perfiles, enlaces de seguimiento, Experiencias, Formación, vacantes, Portada, Proyectos, Skills, constructor (Subir y Bajar), `ChipListField` y `AdminShell`.
  - `StatusBadge` en `applications/` (`application-status.ts` cambia `STATUS_TONE` por `STATUS_BADGE`), `integrations/` (`integration-text.ts`, `ai-text.ts`), `ShareLinksPanel.tsx` y `ExperiencesPage.tsx`.
  - `portada/PortadaPage.tsx`: la fila de guardado pasa a `StickyActionBar`.
- **Scripts:** `frontend/scripts/check-a11y.mjs` (dos entradas) y `frontend/scripts/capture-manual.mjs` (una entrada).
- **Backend, base y contrato:** sin cambios.
- **Docs:** `docs/MANUAL.md` y `docs/manual/index.html` (TC-56, B3, B4, B5, B15, B18, suite § 6), `docs/CHANGELOG.md`, `docs/backoffice/PROPUESTA-BACKOFFICE.md` § 5 (fila 2) y la línea del roadmap en `CLAUDE.md` al archivar.
- **Sin cambios** en el arranque público (`perf:budget`), `frontend/src/app/providers.tsx`, Caddy, la CSP, `package.json` ni `frontend/src/test/setup.ts`.
