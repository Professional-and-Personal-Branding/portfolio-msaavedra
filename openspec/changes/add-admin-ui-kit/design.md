# Design — add-admin-ui-kit

## Context

Ver `proposal.md`. Estado verificado el 2026-12-23 sobre `main` (`fd04b15`) y sobre la spec del change 1 (`openspec/changes/fix-admin-quick-frictions/`), que entra antes:

- **Tooltip.** `shared/components/ui/tooltip.tsx` (Radix) existe. `BackofficeApp.tsx` envuelve todo el panel, también `/admin/login`, con `<TooltipProvider delayDuration={200}>`. `app/providers.test.tsx` fija que `TooltipProvider` aparece solo en `BackofficeApp.tsx` y en `tooltip.tsx`, porque el arranque público no carga Radix Tooltip (D3 de `improve-mobile-performance`). Hoy ningún componente usa `Tooltip`.
- **Botones de ícono.** Hay 30 `Button` con `size="icon"`, `"icon-sm"` o `"icon-xs"` en el código de producción del panel, todos con `aria-label`: Postulaciones (2), constructor (Subir y Bajar, 2), Perfiles (4, dos de ellos `asChild` con `Link`), enlaces de seguimiento (2), Experiencias (2), Formación (2), vacantes (1), Portada (2), Proyectos (6), `AdminShell` (**Abrir menú**, 1), `ChipListField` (2) y Skills (4). Varios son el `trigger` de un `ConfirmDialog` (`AlertDialogTrigger asChild`).
- **Confirmaciones.** `shared/ConfirmDialog.tsx` envuelve `AlertDialog` con `confirmLabel = 'Borrar'` por defecto y `AlertDialogAction` sin variante. `AlertDialogAction` ya acepta `variant` (`alert-dialog.tsx`, línea 140). Radix pone el foco inicial en **Cancelar**. Hay 18 usos: 15 borran, revocan o descartan algo y 3 no (Duplicar perfil, Archivar perfil, Probar la conexión). `UnsavedChangesPrompt` lo reusa para «Tenés cambios sin guardar».
- **Color de peligro.** `theme.css` expone `--color-destructive: #dc2626` (fijo) y `--color-danger-ink` (derivado del tema, `fix-error-contrast-and-date-modified`). La variante `destructive` de `button.tsx` pinta `bg-destructive text-white` (4,83:1). El panel no usa la clase `.dark`, así que `dark:bg-destructive/60` no aplica. `themes/status-color-usage.spec.ts` prohíbe `text-destructive` como texto, pero no `bg-destructive`.
- **Insignias de estado.** `application-status.ts` define `STATUS_TONE` (clases `text-*-ink` por estado) y `ApplicationsPage.tsx` (línea 195) pinta `<Badge variant="outline" className={STATUS_TONE[…]}>` sin ícono. `integration-text.ts` (`statusLabel` → `{ text, tone }`), `ai-text.ts` (`STATE_TONE`), `ShareLinksPanel.tsx` (Activo/Revocado) y `ExperiencesPage.tsx` («Actual») siguen el mismo patrón. Las insignias de Perfiles y `HiddenBadge` ya llevan ícono.
- **Guardado de Portada.** `PortadaPage.tsx` (líneas 188 a 194) cierra el `<form>` con una fila `justify-end`: «Cambios sin guardar» (`text-text-dim`, solo con cambios) y `Button type="submit"` «Guardar portada», que pasa a «Guardando…» y se deshabilita sin cambios o mientras guarda. El preview es `lg:sticky lg:top-20`. `main` (en `AdminLayout`) no tiene `overflow`, así que `position: sticky` funciona dentro de él.
- **Avisos.** `AdminShell` monta `<Toaster position="bottom-right" richColors closeButton />` fuera del `main`. Sonner acepta `offset` y `mobileOffset` por lado; los valores de texto pasan tal cual a `--offset-bottom` (24 px y 16 px por defecto).
- **Change 1.** Entrega `EmptyState` con `action` y `headingLevel?: 1`, los estados vacíos con su acción, `useViewParam`, el menú **Cuenta** (con lo que el botón suelto **Cerrar sesión** desaparece) y `SECTION_LABELS` («Subir Experiencia»). Este change no redefine ninguna de esas piezas.
- **Auditoría y manual.** `check-a11y.mjs` arma las entradas del panel con `[id, path]` y funciones `setup`/`prepare` (como `dialogErrorEntry`). `capture-manual.mjs` admite pasos `click`, `esperarTexto` y `esperar`, y `--only <ids>`. El change 1 reserva TC-55; este, **TC-56**.

## Goals / Non-Goals

**Goals:** que los changes 3, 4, 6 y 7 encuentren las piezas hechas y probadas; que todo botón de solo ícono muestre qué hace; que una confirmación destructiva se distinga de una neutral; que un estado se lea por ícono y texto, no solo por color; que Portada se pueda guardar sin bajar hasta el final. Todo sin tocar el contrato, los tokens ni el arranque público.

**Non-Goals:** ver `proposal.md` § Non-goals.

## Decisions

### D1 — Solo frontend, sobre los tokens actuales

Todo vive en `frontend/src/features/backoffice/` (chunk diferido) y en dos scripts. Los componentes usan las utilidades que ya existen (`text-*-ink`, `bg-card`, `border-border`, `bg-destructive`, `rounded-theme`) y el preset `modern-dark`. No se agrega ningún `--t-*` ni ninguna dependencia. El único valor nuevo es una constante de diseño, `--admin-action-bar-h` (4 rem), local al panel; no es un token del tema.

Alternativas descartadas:
- **Esperar al change 16 y hacer el kit con los tokens nuevos.** Bloquea los changes 3, 4, 6 y 7, y el change 16 depende de las F1 a F3 del re-look, que el owner todavía no decidió. El riesgo de re-tematizar dos veces (§ 6) se evita justamente porque el kit no toca tokens.
- **Un paquete o carpeta `ui-kit/` aparte.** El panel ya agrupa lo compartido en `backoffice/shared/`; una carpeta nueva no aporta.

### D2 — `IconButton`: `label` obligatorio, Tooltip al foco y al puntero, y un test que impide el botón de ícono suelto

```ts
type IconButtonProps = Omit<ComponentProps<typeof Button>, 'size' | 'aria-label'> & {
  label: string;                                  // nombre accesible y texto del Tooltip
  size?: 'icon' | 'icon-sm' | 'icon-xs' | 'icon-lg'; // por defecto 'icon-sm'
  tooltipSide?: 'top' | 'right' | 'bottom' | 'left'; // por defecto 'top'
};
```

Renderiza `Tooltip` > `TooltipTrigger asChild` > `Button aria-label={label}` con el resto de las props, y `TooltipContent` con el mismo `label`. Reenvía `ref` y props, así que funciona como `trigger` de `ConfirmDialog` o de un `DropdownMenuTrigger` (`asChild`) y con `asChild` propio para un `Link`. El Tooltip abre al recibir foco con teclado o con el puntero encima, con el retardo del proveedor (200 ms), y se cierra con Escape o al salir.

Adopción: los 30 botones de ícono del panel pasan a `IconButton` con su `aria-label` actual como `label` (el change 1 ya deja los de secciones como «Subir Experiencia»). Un test de código fuente, `shared/icon-button-usage.spec.ts` (como `status-color-usage.spec.ts`), falla si una línea de `features/backoffice/**/*.tsx` que no sea `IconButton.tsx` ni un test contiene `size="icon`.

Alternativas descartadas:
- **`title` nativo.** No aparece con el foco del teclado, tarda en mostrarse y no se puede estilar con los tokens.
- **Texto visible en todos los botones.** Las filas de Proyectos y Skills no tienen ancho para «Editar» y «Borrar» con texto en 375 px; se revisa con el shell del change 16.
- **Adoptar solo en las pantallas que tocan los changes siguientes.** Dejaría el patrón mezclado y el test de código fuente no podría cerrarse.

### D3 — `StatusBadge` con tono cerrado; cada módulo mapea sus estados

```ts
type StatusTone = 'muted' | 'brand' | 'brand-2' | 'success' | 'danger';
function StatusBadge(props: { icon: LucideIcon; label: string; tone: StatusTone; className?: string }): JSX.Element;
```

Pinta `Badge variant="outline"` con el ícono (`size-3`, `aria-hidden`) y el texto, con el color del texto según el tono: `text-text-muted`, `text-brand-ink`, `text-brand-2-ink`, `text-success-ink` y `text-danger-ink`. Son las clases que ya usa cada pantalla, con su contraste AA validado. El significado está en el texto; el ícono lo refuerza y el color también.

| Dónde | Estado → ícono (tono) |
|---|---|
| Postulaciones (`STATUS_BADGE` en `application-status.ts`, reemplaza a `STATUS_TONE`) | Por postular → `Circle` (muted) · Postulada → `Send` (brand) · En entrevistas → `MessagesSquare` (brand-2) · Oferta → `Gift` (success) · Aceptada → `CheckCircle2` (success) · Rechazada → `XCircle` (danger) · Retirada → `Undo2` (muted) |
| Integraciones (`statusLabel` devuelve `{ text, tone, icon }`) | Activo → `CheckCircle2` (success) · En pausa hasta… → `Clock` (brand-2) · Pausado → `CirclePause` (muted) · «Sin sincronizar hace más de 48 h» → `TriangleAlert` (danger) |
| IA (`STATE_BADGE` en `ai-text.ts`, reemplaza a `STATE_TONE`) | OK → `CheckCircle2` (success) · NEAR_LIMIT → `Gauge` (brand-2) · EXHAUSTED → `Ban` (danger) · PROVIDER_BLOCKED → `ShieldAlert` (danger). DISABLED sigue sin insignia |
| Enlaces de seguimiento | Activo → `Link2` (success) · Revocado → `Link2Off` (muted) |
| Experiencias | Actual → `CircleDot` (success) |

Los textos no cambian. Los íconos de Postulaciones son los de la § 4.2 de la propuesta.

Alternativas descartadas:
- **Un `StatusBadge` que reciba el estado de la postulación.** Ata el kit a un módulo; el mapa vive en cada módulo y el kit solo sabe de tonos.
- **Rellenar la insignia con el color del estado.** Exige tintes nuevos (`--t-accent-tint`) que son del change 16.
- **Migrar también las insignias de Perfiles y `HiddenBadge`.** Ya cumplen (ícono y texto, contraste validado); tocarlas solo agrega riesgo.

### D4 — `ConfirmDialog` con `tone` obligatorio

```ts
type ConfirmDialogProps = Base & (
  | { tone: 'destructive'; confirmLabel?: string } // por defecto «Borrar»
  | { tone: 'neutral'; confirmLabel: string }      // sin valor por defecto
);
```

- **Destructivo:** el título lleva `TriangleAlert` (`aria-hidden`, `text-danger-ink`) antes del texto y el botón de confirmar usa `variant="destructive"` (`bg-destructive text-white`, 4,83:1).
- **Neutral:** el título sin ícono y el botón con la variante por defecto.
- En los dos, el foco inicial queda en **Cancelar** (comportamiento de Radix, que se fija con un test), Escape cancela y el texto de la descripción no cambia.
- **Criterio:** es `destructive` si confirmar borra, revoca o descarta algo que no se recupera desde el panel. Son destructivas: Borrar postulación, perfil curado, experiencia, formación o certificación, credencial, vacante, idioma, proyecto, repositorio, enlace social, categoría y skill; Revocar enlace; «Tenés cambios sin guardar» (`UnsavedChangesPrompt`), y «Cambiar el tema base» (pierde los ajustes del borrador). Son neutrales: Duplicar perfil curado, Archivar perfil curado («Se puede desarchivar») y Probar la conexión.

Que `tone` sea obligatorio hace que el compilador obligue a clasificar cada confirmación, también las de los changes siguientes. Que `confirmLabel` sea obligatorio en el neutral evita un «Borrar» por defecto en una acción que no borra.

Alternativas descartadas:
- **`tone` opcional con `destructive` por defecto.** Una confirmación nueva hereda el rojo sin que nadie lo decida.
- **Sumar ahora el texto de impacto («Lo usan 3 perfiles…») o «Ocultar en su lugar».** Es el change 7; este solo agrega el tono, que el change 7 reusa.
- **Foco inicial en el botón de confirmar en las neutrales.** Un Enter apurado duplicaría un perfil; la regla única (foco en Cancelar) es más simple de probar.

### D5 — `StickyActionBar`: estado en `role="status"`, Guardar deshabilitado sin cambios

```ts
function StickyActionBar(props: {
  dirty: boolean;
  saving: boolean;
  saveLabel: string;            // «Guardar portada», «Guardar»
  onSave?: () => void;          // sin onSave, el botón es type="submit" del formulario que la contiene
  formId?: string;              // para usarla fuera del <form>
  secondary?: ReactNode;        // p. ej. «Volver» (lo usa el change 4)
  statusText?: string;          // por defecto «Cambios sin guardar» con dirty
}): JSX.Element;
```

- `position: sticky; bottom: 0` dentro del contenido, con `bg-card`, borde superior `border-border` y alto `--admin-action-bar-h` (4 rem). Ocupa el ancho de su contenedor y no tapa contenido: al final de la página queda en su lugar.
- A la izquierda, un `<p role="status">` (cortés) con «Cambios sin guardar» cuando `dirty` y vacío cuando no; a la derecha, `secondary` y **Guardar**.
- **Guardar**: con `Save`, deshabilitado si `!dirty || saving`; mientras guarda dice «Guardando…», como hoy en Portada. El éxito o el error siguen saliendo por los avisos de siempre.
- Sin Ctrl/Cmd+S: lo suma el change 4, para el constructor, Portada y los formularios de contenido.

**Adopción:** Portada reemplaza su fila de guardado por `<StickyActionBar dirty saving saveLabel="Guardar portada" />` dentro del `<form>`. Mantiene el nombre «Guardar portada», el aviso de cambios sin guardar y el guardián de salida (*La Portada avisa antes de descartar cambios sin guardar*). El constructor la adopta en el change 4, que también resuelve su conmutador de preview; acá no se toca `ProfileBuilderPage`.

Alternativas descartadas:
- **`position: fixed` al pie de la ventana.** Tapa el final del contenido y obliga a reservar un margen en cada página.
- **Adoptarla también en el constructor.** Choca con el change 4, que reorganiza el encabezado y el preview de esa misma página.
- **Mostrar «Sin cambios» o «Guardado» en el estado.** Agrega anuncios en cada guardado que el aviso de éxito ya da.

### D6 — Los avisos suben mientras hay una barra fija

`shared/action-bar-inset.tsx` exporta un contexto `ActionBarInsetProvider` (lo monta `AdminShell`, alrededor de las páginas y del Toaster) y el hook `useRegisterActionBar()`, que `StickyActionBar` llama al montarse y libera al desmontarse (un contador, para que dos barras no se pisen). Con al menos una barra registrada, `AdminShell` pasa al Toaster `offset={{ bottom: 'calc(var(--admin-action-bar-h) + 24px)' }}` y `mobileOffset={{ bottom: 'calc(var(--admin-action-bar-h) + 16px)' }}`; sin barras, los valores por defecto de sonner. Es posición, no apariencia: no cambia colores, forma ni duración, que esperan la F0 del re-look.

Alternativas descartadas:
- **Pasar los avisos a `top-right`.** Cambia el comportamiento en todo el panel y es la personalización de sonner que espera la F0.
- **Medir la barra con `ResizeObserver`.** La barra tiene alto fijo, y jsdom tiene un `ResizeObserver` de mentira en `setup.ts` (que no se toca): el test no podría probarlo.

### D7 — `ListToolbar` presentacional y controlada; el change 3 la cablea

```ts
function ListToolbar(props: {
  searchLabel: string;               // «Buscar perfiles»: rótulo del landmark y etiqueta del campo
  query: string;
  onQueryChange: (next: string) => void;
  placeholder?: string;              // por defecto «Buscar…»
  count?: { shown: number; total: number; noun: PluralForms }; // con formatCount
  children?: ReactNode;              // filtros (Select, Switch…)
}): JSX.Element;
```

- Contenedor `role="search"` con `aria-label={searchLabel}` y `flex-wrap`: en 375 px el campo ocupa una línea y los filtros la siguiente.
- Campo `type="search"` con `<Label className="sr-only">` (o equivalente) ligado por `htmlFor`. Cada tecla llama a `onQueryChange`. La barra no debouncea ni escribe la URL: lo decide el change 3.
- Con texto, aparece **Limpiar búsqueda** (`IconButton` con `X`), que llama a `onQueryChange('')` y devuelve el foco al campo. Escape en el campo con texto hace lo mismo y no se propaga; con el campo vacío no hace nada.
- `count`, si viene, se pinta en `<p role="status">`: «Mostrando 3 de 14 perfiles» si `shown < total`, «14 perfiles» si no (`formatCount`).

**Adopción:** ninguna pantalla la usa en este change. Sus tests montan el componente solo. El change 3 la conecta en Perfiles, Skills, Experiencias y Postulaciones con `?q=` y sus filtros.

Alternativas descartadas:
- **Que la barra lea y escriba `?q=` sola.** Ataría el kit al router y a una decisión (debounce, `replace`) que es del change 3.
- **Adoptarla ya en una lista sin filtrar.** Un buscador que no busca es una regresión visible.

### D8 — `EmptyState` queda como lo deja el change 1

`EmptyState` con `action` y `headingLevel` es entrega del change 1 (D2 y D10 de `fix-admin-quick-frictions`). La fila 2 de la § 5 lo nombra porque forma parte del kit, pero este change no le agrega props ni cambia su render, para no redefinir una pieza que el change 1 especifica.

Alternativa descartada: **sumarle un ícono ilustrativo.** No hay hallazgo que lo pida y el ícono se decide con el lenguaje visual del change 16.

### D9 — Dos entradas nuevas en `a11y:check`

- `admin-confirm-destructive` → `/admin/experiencias`: pulsa el primer botón «Borrar …», espera `[role="alertdialog"]` con el título «Borrar experiencia» y audita con el diálogo abierto. Cuenta las peticiones `DELETE` a `/api/admin/`: debe haber cero (nunca se confirma).
- `admin-icon-tooltip` → `/admin/perfiles`: da foco con el teclado al primer «Editar …» y espera `[role="tooltip"]` con ese texto. Si no aparece en 5 segundos, es un problema.

Suman 4 cargas (dos entradas por dos viewports). Las pantallas con `StatusBadge` (Postulaciones, Integraciones, Experiencias) y con la barra fija (Portada) ya se auditan con `admin-postulaciones`, `admin-integraciones`, `admin-experiencias` y `admin-portada`. Como siempre, el script exige `A11Y_CHECK_DISPOSABLE_DB=1`.

Alternativa descartada: **una entrada por cada tono de confirmación.** La neutral comparte todo menos el ícono y la variante del botón; los tests de Vitest cubren la diferencia.

### D10 — TC-56 y capturas solo de lo que cambia

El manual suma **TC-56 — Kit del panel** (sección 3, después de TC-55): el tooltip de un botón de solo ícono con mouse y con teclado; una confirmación destructiva (Borrar experiencia: ícono, botón rojo, foco en Cancelar, Cancelar no borra) frente a una neutral (Duplicar perfil curado); las insignias de Postulaciones con ícono; y la barra fija de Portada con un aviso que no la tapa. Se actualizan B3 (la barra de guardado), B4 y B5 (tooltips y confirmación destructiva), B15 (insignias con ícono) y B18 (insignias de Integraciones e IA), más la tabla de la suite (§ 6).

Capturas con `npm run manual:capture -- <base> --only …` contra la API de ejemplo: nueva `tc56-confirmar-borrado` (diálogo «Borrar experiencia» abierto, sin confirmar) y regeneradas `tc25-portada`, `bo-postulaciones` y `bo-integraciones`. Las demás capturas del panel siguen sin tooltips visibles, que no cambian su contenido.

Alternativa descartada: **regenerar todas las capturas del panel.** Lo hace el change 16 cuando re-tematice.

## Risks

- **Nombre leído dos veces.** Radix liga el Tooltip abierto al botón con `aria-describedby`, y el texto coincide con el `aria-label`: algunos lectores de pantalla lo repiten. axe no lo marca y es preferible a un botón sin descripción visual. Se anota en TC-56; si molesta, el change 16 puede quitar la descripción.
- **Botón deshabilitado sin tooltip.** `disabled:pointer-events-none` impide el hover y el botón no recibe foco. Los botones de ícono deshabilitados (Subir en el primero, Bajar en el último) conservan su nombre accesible; el tooltip no aparece. Aceptado.
- **`IconButton` como disparador de otro componente Radix.** Tres `asChild` anidados (AlertDialog, Tooltip, Button) tienen que fusionar eventos y `ref`. Hay un test que abre un `ConfirmDialog` desde un `IconButton` con teclado y con clic, y verifica que el tooltip no queda abierto encima del diálogo.
- **Tests que buscan por clase o texto.** Los que leen `STATUS_TONE`, `STATE_TONE` o el `<Badge>` de Postulaciones cambian al nuevo mapa; los que buscan botones por nombre accesible no cambian, porque el `aria-label` es el mismo. Los de `ConfirmDialog` suman el tono.
- **Barra fija y teclado en móvil.** Con el teclado virtual abierto, una barra `sticky` puede quedar sobre el campo enfocado. Se revisa en TC-56 a 375 px. Si pasa, el campo enfocado se desplaza con `scroll-margin-bottom: var(--admin-action-bar-h)` en el formulario.
- **Conflictos al apilar.** Los changes 3, 4, 6 y 7 tocan las mismas pantallas. Este va segundo y los siguientes salen de `main` después de su merge.

## Migration Plan

Sin migración de datos ni de contrato. Despliegue normal del frontend; el arranque público no cambia (`perf:budget` igual). Vuelta atrás: revertir el commit.

## Open Questions

Ninguna bloqueante. Hay dos decisiones de diseño de este change que el owner puede pedir cambiar sin tocar el resto:

1. **[no bloqueante]** ¿«Cambiar el tema base» es una confirmación destructiva? Opciones: A) destructiva, porque se pierden los ajustes del borrador; B) neutral, porque nada se guarda hasta **Guardar**. Recomiendo **A**: es el mismo criterio que «Tenés cambios sin guardar».
2. **[no bloqueante]** ¿La barra fija de Portada entra en este change o espera al change 4, junto con el constructor? Opciones: A) en este, como primer uso real del componente; B) en el change 4. Recomiendo **A**: prueba el componente en una pantalla más simple y deja al change 4 solo el constructor y Ctrl/Cmd+S.
