# Design — add-builder-action-bar-and-preview-modes

## Context

Ver `proposal.md`. Estado verificado el 2026-12-23 sobre `main` (`fd04b15`), sobre la rama del change 1 (`wt-backoffice`, commits `8622e32` a `08b2532`) y sobre la spec del change 2 (`openspec/changes/add-admin-ui-kit/`):

- **Constructor.** `ProfileBuilderPage.tsx` pone **Volver** (`Link` a `/admin/perfiles`) y **Guardar** (`disabled={save.isPending}`, sin mirar `dirty`) en `PageHeader actions`. Debajo, `grid grid-cols-1 gap-6 xl:grid-cols-2` con las `Tabs` y el `PreviewPanel`. `dirty` compara `toProfileBody(draft)` con `baseline`; `useUnsavedChangesGuard(dirty)` bloquea solo los cambios de `pathname` (no la query ni `/admin/login`) y `markSaved()` baja la ref antes del `navigate` del alta. `handleSave` valida con `validateDraft`, llama a `save.mutate` y en el éxito hace `markSaved`, `setBaseline` y, si es nuevo, `navigate('/admin/perfiles/{id}?tab={tab}', { replace: true })` (change 1).
- **Change 1.** `useViewParam<T>(name, allowed, fallback)` devuelve `[value, setValue]`, lee contra una lista blanca sin reescribir la URL y escribe con `replace` conservando los demás parámetros. El constructor lo usa para `?tab=`.
- **Change 2.** `StickyActionBar({ dirty, saving, saveLabel, onSave?, formId?, secondary?, statusText? })`: `sticky bottom-0`, alto `--admin-action-bar-h` (4 rem), estado en `role="status"`, **Guardar** deshabilitado con `!dirty || saving` y «Guardando…». Al montarse se registra en `ActionBarInsetProvider` (en `AdminShell`) y el Toaster sube. `ConfirmDialog` y `UnsavedChangesPrompt` son `AlertDialog` (`role="alertdialog"`). Portada adopta la barra dentro de su `<form>` con `type="submit"`.
- **Preview.** `PreviewPanel` recibe `data` (de `usePreview(draft, locale)`, con la clave `adminKeys.preview(debouncedKey, locale)`), `tokens`, `layout`, `locale`; envuelve `ProfileLayout` en `ThemeProvider profileTokens={tokens}` dentro de un lienzo `max-h-[70vh] overflow-y-auto`. El conmutador ES/EN es un `Tabs` (`PreviewLocaleTabs`) cuyo `tabpanel` es el lienzo.
- **Responsive público.** Los layouts y las secciones usan puntos de quiebre de ventana (`sm:`, `md:grid-cols-*`, `lg:grid-cols-*`, `lg:sticky`): no hay `@container` en el render público. En una columna de 375 px dentro de una ventana de 1280 px seguirían aplicando `lg:`.
- **Hoja imprimible.** `PrintableSheet({ data, locale })` arma el modelo con `buildPrintSheet(data, locale, origin)` y lo pinta con `hidden … print:block`, `aria-hidden="true"` y `data-print-sheet`, con la paleta de `paperTokens(tokens)` (lee `useTheme()`). `CuratedProfileView.tsx` la importa de forma estática y `CuratedProfilePage` está en el arranque (`router.tsx` importa estático; solo el panel es `lazyWithPreload`): la hoja ya viaja en el arranque público. `print-sheet.ts` exporta `estimatePrintLines(blocks)` y `PRINT_CAPACITY_LINES = 63`, calibrado como el mayor valor con el que `print:check` da una página **en A4 y en Letter** (D9 de `add-featured-repositories`).
- **Atajos.** No hay ningún `keydown` con `ctrlKey`/`metaKey` en el panel.
- **Formularios en diálogo.** Diez usan `useDialogDiscardGuard({ dirty, onClose })`: `ExperienceForm`, `FormacionForms` (formación y certificación), `ProjectForm`, `RepositoryForm`, `SocialLinkForm`, Skills (categoría y skill; en la rama del change 1 pasan a `SkillDialogs.tsx` con React Hook Form), el idioma de `PortadaPage` y `ApplicationDialog`. Todos envían con `<form onSubmit>`.
- **CSP del sitio** (`frontend/Caddyfile`): `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' …; frame-ancestors 'none'`. No hay `frame-src` propio (cae en `default-src 'self'`).
- **Auditoría y manual.** `check-a11y.mjs` inyecta axe con `page.evaluate(axeSource)` (CDP, no lo frena la CSP) y corre `axe.run(document)`. La entrada `admin-builder` va a `/admin/perfiles/{id}` con recorrido de teclado; el change 1 suma `admin-builder-diseno`. `capture-manual.mjs` tiene 12 capturas del constructor (`tc12b-identidad`, `tc13-seleccion`, `tc43-overrides`, `tc14-secciones`, `tc15-tema`, `bo-constructor-diseno`, `tc16-publicacion`, `tc41-enlaces`, `tc22-archivado`, `tc23-dirigido`, `tc17-preview-en`, `tc32-faltantes`). El total de imágenes es 4,7 MB (tope 8 MB). Los changes 1, 2 y 3 reservan TC-55, TC-56 y TC-57; este, **TC-58**.

## Goals / Non-Goals

**Goals:** guardar el perfil sin buscar el botón, con el mouse o con Ctrl/Cmd+S, sin que el atajo abra el «Guardar como» ni rompa el aviso de cambios sin guardar; ver el resultado mientras se edita, también en el teléfono; ver antes de enviar cómo queda el perfil en un teléfono y en una hoja A4 o Carta. Todo sin tocar el contrato, la hoja pública ni el arranque público.

**Non-Goals:** ver `proposal.md` § Non-goals.

## Decisions

### D1 — Solo frontend; `PrintableSheet` se reusa con una presentación de pantalla

Todo lo nuevo vive en `features/backoffice/` (chunk diferido). El único cambio fuera del panel es una prop opcional en `PrintableSheet`:

```ts
interface PrintableSheetProps {
  data: CuratedProfile;
  locale: Locale;
  presentation?: 'print' | 'screen'; // por defecto 'print': el render público no cambia
}
```

Con `'screen'`, la raíz no lleva `hidden`, `print:block`, `aria-hidden` ni `data-print-sheet`, y lleva `data-print-preview`. Modelo, orden, límites, paleta de papel y tipografía son los mismos. Sacar `data-print-sheet` evita que el panel tenga algo que `print:check`, los tests de la vista pública o el CSS de impresión confundan con la hoja real; sacar `aria-hidden` evita esconder enlaces enfocables (axe `aria-hidden-focus`).

Como `PrintableSheet`, `buildPrintSheet` y `estimatePrintLines` ya están en el arranque público, importarlos desde el chunk del panel no crea chunks ni `modulepreload` nuevos: Rollup deja el módulo en el chunk de entrada y el panel lo importa de ahí. El arranque crece solo por la prop (unos bytes).

Alternativas descartadas:
- **Una copia de la hoja en el panel.** Dos renders que pueden divergir; justo lo que el preview evita al reusar los componentes públicos.
- **Mostrar la hoja con CSS desde el panel** (`[&_[data-print-sheet]]:block`). Deja `aria-hidden` sobre enlaces enfocables y mantiene `data-print-sheet` en el DOM del panel.
- **Mover la hoja a un chunk diferido compartido.** Cambia el arranque público y el `print:check`, sin ganancia.

### D2 — La barra fija reemplaza las acciones del encabezado

El constructor monta, después de la grilla y fuera de ella (para que siga a la vista con el editor o con la vista previa):

```tsx
<StickyActionBar
  dirty={dirty}
  saving={save.isPending}
  saveLabel="Guardar"
  onSave={handleSave}
  secondary={<Button asChild variant="outline" size="sm"><Link to="/admin/perfiles">…Volver</Link></Button>}
/>
```

`PageHeader` queda sin `actions`. Los nombres **Guardar** y **Volver** no cambian, así que los tests que buscan por nombre accesible siguen encontrando un solo botón de cada uno. **Guardar** pasa a deshabilitarse sin cambios (`!dirty`), también en un perfil nuevo antes de escribir nada; los errores de validación aparecen al guardar con cambios, como hoy.

Alternativas descartadas:
- **Dejar Guardar también en el encabezado.** Dos «Guardar» en la misma página: ambiguo para el lector de pantalla y para los tests por rol.
- **Barra dentro de la columna del editor.** Con «Vista previa» elegida por debajo de `xl`, la barra desaparecería.

### D3 — Un atajo del panel con registro apilado

`shared/save-shortcut.tsx`:

```ts
function SaveShortcutProvider(props: { children: ReactNode }): JSX.Element; // lo monta AdminShell
function useSaveShortcut(options: { enabled: boolean; onSave: () => void }): void;
```

- El proveedor escucha `keydown` en `window` (una sola escucha) y mantiene una pila de registros; cada `useSaveShortcut` se apila al montarse y se quita al desmontarse. `enabled` y `onSave` se leen de refs, así que no se re-registra en cada render.
- La tecla es `s` o `S` con `ctrlKey` o `metaKey`, sin `altKey` ni `shiftKey`. Se ignora si `event.repeat` o `event.isComposing`.
- Con la pila no vacía, el atajo **siempre** hace `preventDefault()`: Ctrl+S nunca abre el «Guardar como» de la página del panel. Con la pila vacía (Dashboard, Perfiles, Cuenta…) no se intercepta.
- Lo atiende **solo el registro de arriba** (el último montado: un diálogo abierto sobre la Portada gana).
- **No guarda** si `event.target` está dentro de un `[role="alertdialog"]`: con «Tenés cambios sin guardar», «Cambiar el tema base» o cualquier confirmación abierta (Radix atrapa el foco ahí), el atajo no hace nada. Así un guardado no corre debajo de un `blocker` bloqueado.
- Si el registro de arriba tiene `enabled` en falso (sin cambios o guardando), no hace nada más.

Alternativas descartadas:
- **Una escucha por pantalla con `stopPropagation` en los diálogos.** Depende del orden de los listeners y de dónde Radix porta el diálogo; la pila es explícita y se prueba sin DOM real.
- **Dejar pasar Ctrl+S sin cambios** (que abra el «Guardar como»). Guarda un HTML del panel que no sirve y desorienta; el atajo es del panel mientras la pantalla lo ofrece.
- **Guardar también con una confirmación abierta.** Con el aviso de cambios sin guardar abierto, el `blocker` queda esperando una respuesta sobre un estado que ya cambió.

### D4 — Quién registra el atajo y cómo no se duplica un guardado

- **Constructor:** `useSaveShortcut({ enabled: dirty && !save.isPending, onSave: handleSave })`. `handleSave` suma un candado `savingRef` que se activa antes de `save.mutate` y se libera en `onSettled`: dos invocaciones seguidas (doble Ctrl+S o doble clic antes de que `isPending` llegue al render, que TanStack Query notifica en un `setTimeout`) hacen una sola petición. Esto importa en el alta, donde un segundo `POST` crearía otro perfil. El éxito sigue el camino de hoy (`markSaved` → `setBaseline` → `navigate`), así que el atajo y el botón dejan la ficha igual de limpia, y un 409 la deja sucia.
- **Portada:** `useSaveShortcut({ enabled: dirty && !replace.isPending, onSave: () => formRef.current?.requestSubmit() })`. `requestSubmit()` dispara la misma validación y el mismo `submit` que **Guardar portada** en la barra.
- **Formularios en diálogo:** `useDialogDiscardGuard` suma `saving` y devuelve `formRef`; registra `useSaveShortcut({ enabled: dirty && !saving, onSave: () => formRef.current?.requestSubmit() })`. Cada uno de los diez formularios pone `ref={guard.formRef}` en su `<form>` y pasa el `isPending` de su mutación. Un diálogo cerrado se desmonta y su registro sale de la pila.

Alternativas descartadas:
- **Llamar al `submit` del formulario directamente.** Saltea la validación nativa y la de React Hook Form; `requestSubmit()` pasa por el mismo camino que el botón.
- **Un candado por tiempo** (ignorar 500 ms). Arbitrario; el candado por petición en vuelo es exacto.
- **Cablear el atajo en cada uno de los diez formularios.** El guardián ya es el punto común de todos.

### D5 — Vista previa fija en `xl` y conmutador «Editar / Vista previa» por debajo

- Desde `xl` (≥ 1280 px), la columna del preview es `xl:sticky xl:top-20 xl:self-start` (el mismo `top` que el preview de Portada, bajo el encabezado fijo del panel) y el lienzo usa el alto disponible menos el encabezado del panel, el del preview y `--admin-action-bar-h`, con desplazamiento propio. Al bajar por Selección, el preview sigue a la vista.
- Por debajo de `xl`, arriba de la grilla aparece un `SegmentedControl` (D9) «Mostrar»: **Editar** / **Vista previa**, que empieza en Editar. La columna no elegida lleva `hidden` (sigue montada: el borrador, el foco previo y la caché del preview no se pierden). Desde `xl` el conmutador no se muestra y las dos columnas están a la vista.
- Es estado de vista en memoria (`useState`): no va a la URL, no cambia el borrador ni pide preview, y vuelve a Editar al recargar.

Alternativas descartadas:
- **`?panel=` en la URL.** Es un estado de un momento, solo por debajo de `xl`; compartir un enlace con la vista previa abierta no aporta.
- **Desmontar la columna oculta.** Perdería el estado local de los bloques (búsqueda de skills, edición de enlaces) y obligaría a re-renderizar el preview.
- **Preview en un `Sheet` lateral por debajo de `xl`.** Tapa el editor y suma foco atrapado para algo que es conmutar dos vistas.

### D6 — Modo y papel en la URL, como estado de vista

`PreviewPanel` suma un selector **Modo** (`SegmentedControl`: Escritorio, Móvil, Impresión) y, solo en Impresión, **Papel** (A4, Carta). El constructor los lee con `useViewParam`:

```ts
const PREVIEW_MODES = ['escritorio', 'movil', 'impresion'] as const;   // ?vista=, por defecto 'escritorio'
const PAPER_SIZES = ['a4', 'carta'] as const;                         // ?papel=, por defecto 'a4'
```

- Valor ausente o desconocido → el de por defecto, sin reescribir la URL (`useViewParam`).
- Cambiar de modo o de papel es solo render: usa el mismo `preview.data` y la misma clave de `usePreview`, así que **no** sale otro `POST …/preview`, no cambia `dirty` y el `blocker` no salta (cambia la query, no el `pathname`).
- El idioma (ES/EN) se mantiene al cambiar de modo y vale para los tres.
- Al crear un perfil, la navegación del alta conserva **toda** la query vigente (`?tab=`, `?vista=`, `?papel=`), no solo `?tab=`.

Alternativas descartadas:
- **Modo en memoria.** Recargar o compartir el enlace del constructor perdería «estoy revisando el PDF»; `?tab=` ya sentó el criterio.
- **Un solo parámetro con `a4` y `carta` como modos.** Mezcla dos ejes y complica el selector.

### D7 — Móvil: un `iframe` del mismo origen de 375 px con portal

`curated-profiles/PreviewFrame.tsx` renderiza un `<iframe>` **sin `src`** (documento `about:blank` del mismo origen) con `title="Vista previa en móvil"`, ancho 375 y alto 812 (o el disponible, si es menor), y monta el preview dentro con `createPortal` sobre el `body` del documento del marco:

- Al montarse (y tras el `load` del marco, que algunos navegadores disparan sobre el `about:blank` inicial), copia al `head` del marco los `<link rel="stylesheet">` y `<style>` del documento del panel, y los mantiene sincronizados con un `MutationObserver` sobre `document.head` (fuentes que se agregan después, estilos de Vite en desarrollo).
- Pone `<title>Vista previa en móvil</title>` y `lang` igual al idioma del preview en el `html` del marco.
- Adentro va el mismo árbol que Escritorio: `ThemeProvider profileTokens={tokens}` → `ProfileLayout`. Los tokens viajan como variables `--t-*` en el contenedor del `ThemeProvider`, no en `documentElement`, así que no hace falta copiarlos.
- Como el ancho de la ventana del marco es 375 px, `sm:`, `md:` y `lg:` se evalúan a ese ancho: el render es el del teléfono. Si el panel es más angosto que 375 px (un teléfono real), el marco se escala con `transform: scale(fitScale(ancho disponible, 375))` y un contenedor del alto escalado; el ancho de diseño del marco no cambia.
- No carga ninguna ruta: no hay `GET /api/curated-profiles/:slug`, no se registra ninguna visita y `frame-ancestors 'none'` no aplica (el marco no tiene respuesta HTTP). Un `iframe` sin `src` no es una navegación que `default-src 'self'` bloquee; los estilos copiados son del mismo origen (`style-src 'self' 'unsafe-inline'`). Se verifica con la imagen de producción (CSP activa) en `a11y:check` (D10) y en TC-58.

`fitScale(available, design) = Math.min(1, available / design)` vive en `preview-modes.ts`, pura y probada. El ancho disponible se mide con `ResizeObserver`; en jsdom el de `setup.ts` es un stub, así que los tests prueban `fitScale` por separado y el marco con escala 1.

Alternativas descartadas:
- **Un contenedor de 375 px en el mismo documento.** Los puntos de quiebre siguen a la ventana del panel: en 1280 px se verían las columnas de `lg:` en 375 px, que no es lo que ve nadie.
- **`@container` en los layouts públicos.** Cambia el CSS y el render públicos (y su `perf:check` y `a11y:check`) para servir al panel.
- **Un `iframe` a la ruta pública** (`/{slug}?…`). Lo bloquea `frame-ancestors 'none'`, registraría visitas y mostraría lo guardado, no el borrador.
- **`srcdoc`.** Su tratamiento por la CSP varía entre navegadores; el `about:blank` heredado es el caso más estable.

### D8 — Impresión: la hoja sobre una página A4 o Carta y un aviso orientativo

`curated-profiles/PrintPreview.tsx` pinta, con fondo blanco y borde, una página del papel elegido y adentro `<PrintableSheet data locale presentation="screen" />`, dentro del mismo `ThemeProvider profileTokens={tokens}` (la hoja toma la tipografía del perfil y la paleta de papel, como la pública):

| Papel | Página | Márgenes (`@page`) | Área útil |
|---|---|---|---|
| A4 | 210 × 297 mm | 12 mm | 186 × 273 mm |
| Carta | 215,9 × 279,4 mm | 12 mm | 191,9 × 255,4 mm |

- La página se dibuja en `mm` (CSS a 96 ppp) y se escala con `fitScale` como el marco móvil.
- Una línea discontinua con la leyenda «Fin de la página 1» marca el final del área útil (273 o 255,4 mm desde el borde superior del área). El contenido que sigue se ve debajo, sin recortar: muestra dónde cortaría el papel, sin prometer el corte exacto (en pantalla no rige `break-inside`).
- Arriba de la página, un aviso en `role="status"`, según `estimatePrintLines(buildPrintSheet(data, locale, origin).blocks)` frente a `PRINT_CAPACITY_LINES`:
  - mayor: «Puede ocupar más de una hoja. Es un cálculo aproximado: el PDF real puede variar.»
  - si no: «Entra en una hoja según un cálculo aproximado.»
  El aviso es el mismo en A4 y en Carta porque la capacidad está calibrada para los dos. No impide guardar ni publicar.
- El modo no llama a `window.print()` ni hace peticiones. La fuente de verdad sigue siendo `npm run print:check` sobre una base descartable.

Alternativas descartadas:
- **Medir el DOM** (alto de la hoja contra el área útil) para el aviso. Depende de fuentes y del motor de pantalla, que no son los de impresión; en jsdom no se puede probar. El estimado es determinístico y es el mismo que decide la línea de repositorios.
- **Avisar solo cuando excede.** El proyecto avisa también la ausencia de problema (*Aviso de faltantes antes de copiar el link*) para que no se confunda con «no se comprobó»; acá el texto dice que es aproximado.
- **Paginar en pantalla** (cortar el contenido en dos páginas). Prometería un corte exacto que solo da el motor de impresión.

### D9 — `SegmentedControl` con radios nativos

`shared/SegmentedControl.tsx`: un `fieldset` con `legend` (visible o `sr-only`) y un `<input type="radio">` por opción, estilado como botones segmentados (`peer-checked`, foco visible con el anillo del tema). Lo usan «Mostrar» (Editar / Vista previa), «Modo» y «Papel». Los radios nativos dan flechas, Tab y anuncio de «1 de 3» sin código propio.

Alternativas descartadas:
- **Otro `Tabs`.** El lienzo ya es el `tabpanel` del conmutador ES/EN; un segundo `tablist` sobre el mismo panel no puede rotularlo.
- **`ToggleGroup` de Radix.** Es una dependencia nueva.
- **Botones con `aria-pressed`.** Hay que programar la navegación con flechas y la exclusión mutua.

### D10 — Dos entradas nuevas en `a11y:check`, con axe dentro del marco

- `admin-builder-movil` → `/admin/perfiles/{id}?vista=movil`: espera `iframe[title="Vista previa en móvil"]` con un `h1` dentro de su documento, inyecta `axeSource` también en ese marco (`frame.evaluate`) para que `axe.run(document)` lo recorra, y audita. Si el `h1` no aparece en 5 segundos, es un problema.
- `admin-builder-impresion` → `/admin/perfiles/{id}?vista=impresion&papel=carta`: espera `[data-print-preview]` y el aviso en `role="status"`, y audita. Si no aparecen en 5 segundos, es un problema.

Suman 4 cargas (dos entradas por dos viewports); a 375 px el conmutador queda en Editar y las entradas lo pasan a **Vista previa** antes de auditar. Como siempre, el script exige `A11Y_CHECK_DISPOSABLE_DB=1`. La entrada `admin-builder` (con recorrido de teclado) cubre la barra fija en Escritorio.

Alternativa descartada: **auditar solo el documento del panel.** El contenido del marco quedaría fuera (axe marca el marco como no analizado) y es justo lo nuevo.

### D11 — TC-58 y capturas

El manual suma **TC-58 — Guardar desde la barra y ver el perfil en el teléfono y en papel** (sección 3, después de TC-57): la barra (sin cambios, con cambios, guardar), Ctrl/Cmd+S con y sin cambios y con el aviso de cambios sin guardar abierto, un 409 que sigue sucio, el preview fijo al bajar por Selección, el conmutador a 375 × 812, los modos Móvil e Impresión (A4 y Carta, el aviso, recargar con `?vista=`), que cambiar de modo no pide nada, y Ctrl/Cmd+S en Portada y en un diálogo abierto sobre ella. Cierra comparando el aviso con `npm run print:check` sobre la misma base descartable.

Se actualizan B3 (Ctrl/Cmd+S en Portada), B4 a B7 y B15 (Ctrl/Cmd+S en los diálogos), B9 (la barra, **Guardar** deshabilitado sin cambios, el conmutador), B12 (el atajo guarda el perfil aunque el foco esté en un enlace de seguimiento) y B13 (modos y aviso), más la tabla de la suite (§ 6).

Capturas con `npm run manual:capture -- <base> --only …` contra la API de ejemplo: nuevas `tc58-vista-movil` (`ejemplo-backend?vista=movil`) y `tc58-vista-impresion` (`ejemplo-backend?vista=impresion&papel=a4`), y regeneradas las 12 del constructor, porque todas muestran el encabezado y ahora la barra al pie.

Alternativa descartada: **regenerar solo `tc12b-identidad`.** Las otras 11 seguirían mostrando **Guardar** en el encabezado.

## Risks

- **El `iframe` y la CSP o un navegador.** Si un navegador bloquea o vacía el `about:blank` del marco, el modo Móvil se vería en blanco. Mitigación: se prueba con la imagen de producción (CSP activa) en `a11y:check` y en TC-58 en Chrome y Firefox; el `load` vuelve a montar el portal. Si falla en uno, se anota en TC-58 y se corrige antes de archivar.
- **Estilos desincronizados en el marco.** Un `<style>` que Vite reemplaza en desarrollo o una fuente que llega tarde. Mitigación: el `MutationObserver` de D7; en producción el CSS es un solo `<link>`.
- **Animaciones dentro del marco.** `whileInView` usa `IntersectionObserver`; dentro de un marco del mismo origen observa contra la ventana principal, y una sección que no se ve podría quedar con opacidad 0. Se verifica en TC-58; si pasa, el `ThemeProvider` del marco se monta con las animaciones apagadas (`effects.animations: false` en los tokens del marco), lo que no cambia el borrador.
- **El aviso de una hoja no coincide con el PDF.** Es un estimado (§ 6). El texto lo dice, y `print:check` sigue en la suite y en TC-58.
- **El atajo en un campo de otro formulario dentro del constructor.** En Publicación, con el foco en la etiqueta de un enlace de seguimiento, Ctrl+S guarda el perfil, no la etiqueta. Se anota en TC-58 y B12; el enlace se guarda con su propio botón.
- **Doble `POST` desde un diálogo.** El candado de D4 cubre el constructor; los diálogos se apoyan en `saving` y en ignorar `event.repeat`, igual que su botón hoy ante un doble clic. Un `POST` doble en «Nueva postulación» crearía dos filas, borrables.
- **Guardar deshabilitado en un perfil nuevo vacío.** Ya no aparece «Revisá los campos marcados» sin haber escrito nada. Aceptado: con cualquier cambio vuelve a validar al guardar.
- **Conflictos al apilar.** `ProfileBuilderPage`, `AdminShell`, `PortadaPage`, `use-dialog-discard-guard` y el manual los tocan también los changes 1 a 3. Se apila sobre la rama del change 2 y se revisa `main` antes de abrir el PR.

## Migration Plan

Sin migración de datos ni de contrato. Despliegue normal del frontend; el arranque público solo suma la prop de `PrintableSheet` (`perf:budget` lo mide). Los enlaces con `?vista=` o `?papel=` que se compartan con la versión anterior abren el constructor normal (el parámetro se ignora). Vuelta atrás: revertir el commit.

## Open Questions

Ninguna bloqueante. Decisiones de diseño de este change que el owner puede pedir cambiar sin tocar el resto:

1. **[no bloqueante]** ¿Ctrl/Cmd+S también en **Nueva postulación / Editar postulación**? Opciones: A) sí, en los diez formularios con aviso de descarte, por uniformidad; B) solo en los nueve de contenido del CV. Recomiendo **A**: el owner no tiene que recordar en qué diálogo funciona, y el riesgo de doble `POST` es el mismo que el del botón.
2. **[no bloqueante]** ¿El aviso de Impresión se muestra también cuando entra? Opciones: A) sí, «Entra en una hoja según un cálculo aproximado»; B) solo cuando puede exceder. Recomiendo **A**, con el mismo criterio que el aviso de faltantes de traducción.
3. **[no bloqueante]** ¿**Volver** solo en la barra o también en el encabezado? Opciones: A) solo en la barra, junto a **Guardar**; B) en los dos lugares. Recomiendo **A**: un solo **Volver**, como pide la § 4.1, y la barra siempre está a la vista.
