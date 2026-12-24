# add-builder-action-bar-and-preview-modes — Barra fija, Ctrl/Cmd+S y vista previa fiel en el constructor

> Change **4 de 16** del plan del backoffice (`docs/backoffice/PROPUESTA-BACKOFFICE.md` § 4.1 ítem 4, § 4.3 «Vista previa fiel», § 5 fila 4 y § 6). El owner aceptó todas las recomendaciones el 2026-12-23 (§ 9): P1 = A (los 16 changes en orden; del 1 al 4 antes del deploy 1.0.0, porque son solo cliente) y P4 = A (sin paleta Ctrl/Cmd+K). Se apila sobre el change 2, `add-admin-ui-kit` (entrega `StickyActionBar` y el desplazamiento del Toaster), y este sobre el change 1, `fix-admin-quick-frictions` (entrega `useViewParam` y `?tab=` en el constructor). **Precondición: la rama del change 2**, no su merge. Caso de prueba reservado: **TC-58**.

## Why

El constructor de perfiles curados es la pantalla donde más tiempo pasa el owner, y el relevamiento encontró tres fricciones (verificadas en `main`, `fd04b15`, y en la rama del change 1):

- **E3 — Guardar queda lejos.** **Guardar** y **Volver** están en el encabezado (`ProfileBuilderPage.tsx`, `PageHeader actions`). En Selección, con cuatro bloques largos, hay que volver arriba para guardar, y nada dice que hay cambios sin guardar hasta que se intenta salir. **Guardar** está habilitado aunque no haya cambios.
- **Sin atajo de teclado.** El panel no tiene ningún manejador de `keydown` con Ctrl o Cmd. Ctrl+S abre el «Guardar como» del navegador sobre la página del panel, en el constructor, en Portada y en los diez formularios en diálogo.
- **La vista previa solo muestra el escritorio.** El preview (`PreviewPanel.tsx`) se pinta en la mitad de una ventana de 1280 px o más, con los puntos de quiebre de esa ventana: no muestra cómo lo ve un reclutador en el teléfono ni cómo queda el PDF de una hoja. Además, al bajar por una pestaña larga el preview queda arriba, fuera de la vista, y por debajo de `xl` queda al final de la página, después de todo el formulario.

## What Changes

- **Solo frontend, en el chunk del panel** (D1). Sin cambios en `backend/`, la base, `openapi.json` ni `api.d.ts`. Sin dependencias nuevas. La CSP no cambia. El único archivo público que se toca es `PrintableSheet.tsx`, que suma una presentación de pantalla opcional; ya está en el arranque público, así que reusarla desde el panel no mueve código entre chunks. `perf:budget` lo confirma.
- **Barra fija en el constructor** (D2): `StickyActionBar` del change 2 con **Volver** y **Guardar**, que salen del encabezado. **Guardar** se deshabilita sin cambios y la barra dice «Cambios sin guardar».
- **Ctrl/Cmd+S** (D3, D4): un atajo del panel con un registro apilado (el diálogo de encima gana), que cancela siempre el «Guardar como» del navegador y guarda solo si hay cambios. Lo usan el constructor, la Portada y los diez formularios en diálogo que ya tienen aviso de descarte. Con una confirmación abierta, como «Tenés cambios sin guardar», no guarda. El guardián de cambios sin guardar sigue igual: un guardado por atajo limpia la ficha y uno fallido la deja sucia.
- **Vista previa a la vista** (D5): desde `xl` queda fija junto al editor; por debajo, un conmutador «Editar / Vista previa» muestra una columna u otra sin desmontar ninguna.
- **Modos de la vista previa** (D6, D7, D8): **Escritorio** (el de hoy), **Móvil** (un `iframe` del mismo origen de 375 px, para que los puntos de quiebre se evalúen a ese ancho) e **Impresión** (la `PrintableSheet` sobre una página A4 o Carta con márgenes de 12 mm, la marca «Fin de la página 1» y un aviso orientativo «Puede ocupar más de una hoja»). El modo va en `?vista=` y el papel en `?papel=`, como estado de vista: no ensucian el borrador ni piden otro preview. `npm run print:check` sigue siendo la fuente de verdad del PDF.
- **Auditoría** (D10): `a11y:check` suma `admin-builder-movil` y `admin-builder-impresion`, con axe también dentro del `iframe`.
- **Manual** (D11): **TC-58 — Guardar desde la barra y ver el perfil en el teléfono y en papel**, B3, B4 a B7 y B15 (atajo en los diálogos), B9, B12 y B13 actualizados, dos capturas nuevas y las del constructor regeneradas.

## Non-goals

- **Paleta Ctrl/Cmd+K y otros atajos** (Escape para volver, Ctrl+Enter): P4 = A, no por ahora.
- **Reemplazar `print:check`** o medir el DOM para decidir si la hoja entra: el aviso es orientativo (§ 6, «El preview de impresión difiere del PDF real»).
- **Cambiar la hoja pública**: límites, orden, paleta de papel, `PRINT_CAPACITY_LINES` y el botón «Imprimir / Guardar PDF» quedan iguales.
- **Imprimir desde el panel** (un botón que llame a `window.print()` con el borrador): se imprime desde la vista pública, con lo guardado.
- **Container queries en los layouts públicos** para el modo Móvil: tocaría el CSS y el render públicos.
- **Más anchos de dispositivo** (tablet, 414 px) o rotación: solo Móvil 375, como dice la § 4.3.
- **La barra fija en las pantallas con diálogos** (Experiencias, Skills…): guardan desde su diálogo.
- **Reautenticación al vencer la sesión**: change 5, `add-admin-session-reauth`.
- **Re-tematizar**: el change 16.

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `curated-profile-builder`: ADDED *Barra de acciones fija en el constructor*, *Guardar con Ctrl/Cmd+S en el constructor*, *Vista previa a la vista mientras se edita*, *Modos de la vista previa*, *Modo Móvil de la vista previa* y *Modo Impresión de la vista previa*.
- `admin-backoffice-shell`: ADDED *Atajo de guardado del panel*.
- `admin-content-management`: ADDED *Guardar con Ctrl/Cmd+S en la Portada y en los formularios en diálogo*.
- `printable-curated-profile`: ADDED *La hoja en pantalla para la vista previa del panel*.
- `web-performance`: ADDED *Los modos de la vista previa no tocan el arranque público*.
- `web-accessibility`: ADDED *La auditoría ve los modos Móvil e Impresión del constructor*.
- `platform-manual`: ADDED *Caso TC-58 de la barra del constructor y los modos de la vista previa*.

## Impact

- **Frontend (`frontend/src/features/backoffice/`):**
  - Nuevos en `shared/`: `save-shortcut.tsx` (`SaveShortcutProvider` y `useSaveShortcut`), `SegmentedControl.tsx` y sus tests.
  - Nuevos en `curated-profiles/`: `PreviewFrame.tsx` (el `iframe` con portal), `PrintPreview.tsx` (página A4/Carta y aviso), `preview-modes.ts` (modos, papeles, medidas y `fitScale`) y sus tests.
  - `shared/AdminShell.tsx` monta `SaveShortcutProvider`. `shared/use-dialog-discard-guard.tsx` suma `saving` y devuelve `formRef`, y registra el atajo.
  - `curated-profiles/ProfileBuilderPage.tsx`: barra fija, encabezado sin acciones, conmutador «Editar / Vista previa», `?vista=`/`?papel=`, candado de guardado en vuelo y la navegación del alta con toda la query.
  - `curated-profiles/PreviewPanel.tsx`: selector de modo y papel, preview fijo en `xl` y alto del lienzo.
  - `portada/PortadaPage.tsx` y los diez formularios en diálogo (`ExperienceForm`, `FormacionForms` ×2, `ProjectForm`, `RepositoryForm`, `SocialLinkForm`, los dos de Skills, el idioma de Portada y `ApplicationDialog`): pasan `saving` y el `ref` del `<form>`.
- **Frontend público:** `features/curated-view/print/PrintableSheet.tsx` suma `presentation?: 'print' | 'screen'` (por defecto `'print'`, sin cambios de render).
- **Scripts:** `frontend/scripts/check-a11y.mjs` (dos entradas y axe dentro del `iframe`) y `frontend/scripts/capture-manual.mjs` (dos entradas).
- **Backend, base y contrato:** sin cambios.
- **Docs:** `docs/MANUAL.md` y `docs/manual/index.html` (TC-58, B3, B4 a B7, B9, B12, B13, B15, suite § 6), `docs/CHANGELOG.md`, `docs/backoffice/PROPUESTA-BACKOFFICE.md` § 5 (fila 4) y la línea del roadmap en `CLAUDE.md` al archivar.
- **Sin cambios** en `frontend/src/test/setup.ts`, `frontend/src/app/providers.tsx`, `theme.css`, los presets, Caddy, la CSP ni `package.json`.
