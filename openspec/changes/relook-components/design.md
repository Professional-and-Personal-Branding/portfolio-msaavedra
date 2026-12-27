# Design — relook-components

## Context

Ver `proposal.md`. Estado verificado el 2026-12-26 sobre `3155e5e`, suponiendo fusionados `relook-theme-tokens` (F1: `--t-border-strong`, `--t-accent-tint`, `--t-surface-raised`, `--t-success`/`--t-danger`, utilidades `border-border-strong`, `bg-brand-tint` y `bg-surface-raised`) y `relook-typography-and-controls` (F2: pasos `--t-step-*`, `--t-control-h`, mínimo de 0,75rem):

- **Menú de perfiles.** `ProfileMenu.tsx` arma el `DropdownMenu` de escritorio y el `Sheet` móvil con `ProfileLink` (`Link` con `aria-current="page"` si es el activo). El activo suma `border-transparent bg-brand-gradient text-brand-foreground`; el `techFocus` del activo va con `opacity-80`.
- **Pestañas.** `tabs.tsx` (shadcn new-york): variante `default` con fondo `bg-muted` y la activa con `bg-background` y `shadow-sm`; variante `line` con un `after:` de 2 px pintado con `bg-foreground`. El panel las usa en el constructor (`?tab=`), en Portada y en los campos bilingües; la vista pública, en ningún lugar visible.
- **Insignias.** `badge.tsx` con seis variantes; el panel usa `StatusBadge` (del change 2, con ícono). En la vista pública, «Actual» (`ExperienceTimeline`) y la insignia de educación son `span` con `bg-success/15` y `bg-brand/10`, sin ícono. La utilidad `chip` usa `bg-bg-soft text-text-muted`.
- **Degradados como texto.** `Hero.tsx` (h1 con `bg-clip-text text-transparent`), `Stats.tsx`, `Presence.tsx` y `NotFound.tsx` (`text-gradient`); en el panel, `DashboardPage.tsx` (`text-gradient` en `StatCard` y `bg-brand-gradient` en las barras) y el tag activo del constructor. `LoginPage` y `AccessTokenForm` usan `bg-brand-gradient` en un ícono decorativo.
- **Línea de tiempo.** `ExperienceTimeline` pone `hover:translate-x-1.5` en cada `li` y una barra de 3 px con degradado que aparece al pasar el puntero.
- **Tabla.** `table.tsx`: contenedor `overflow-x-auto` con `regionLabel` opcional (región enfocable, D7 de `polish-pre-deploy-cleanup`). Usos: Dashboard (**Por enlace** y **Por portal** con `regionLabel`), Postulaciones y la pantalla de vacantes, sin `regionLabel`.
- **Auditoría vigente.** `web-accessibility` § «La auditoría ve las tablas del Dashboard con filas» exige que, en móvil, **Por enlace** tenga `scrollWidth` mayor que `clientWidth`, y § «Regiones desplazables alcanzables con teclado» que la flecha derecha la desplace. Con la tabla apilada eso deja de ser cierto: este change modifica los dos requisitos (ningún change en curso los toca).
- **Cierre.** `dialog.tsx` y `sheet.tsx` traen `<span className="sr-only">Close</span>`; `DialogFooter` con `showCloseButton` pinta un botón «Close».
- **`--color-popover`** es `var(--t-card)` en `theme.css`.

## Goals / Non-Goals

**Goals:** que ningún estado (activo, actual, seleccionado) dependa solo del color y que se vea con colores forzados; que el hero y las cifras no usen texto con degradado; que las tarjetas respondan a su propio ancho; que las tablas del Dashboard se lean en el teléfono; que las superficies flotantes y el cierre usen el tema y el idioma.

**Non-Goals:** ver `proposal.md` § Non-goals.

## Decisions

### D1 — Ítem activo del menú: tinte, borde fuerte, ícono y `aria-current`

El activo pasa a `bg-brand-tint border-border-strong text-text` con un `Check` (decorativo, `aria-hidden`) al final; `techFocus` vuelve a `text-text-dim` (validado contra el tinte en la F1, no hace falta opacidad). Con colores forzados, el borde se pinta con `Highlight` y el ícono se mantiene. En pantallas táctiles, `DropdownMenuItem` y los enlaces del panel móvil usan `min-h-(--t-control-h)`.

Alternativa descartada: **solo `aria-current` y un borde más grueso.** El borde solo, sin ícono, sigue siendo una diferencia sutil para quien no distingue el tinte.

### D2 — Pestaña activa con subrayado por borde

Las dos variantes marcan la activa con `border-b-2` del color `--t-accent-ink` (o `CanvasText` con colores forzados) además del cambio de fondo. Se usa borde y no un pseudo-elemento con fondo, porque `forced-colors` reemplaza los fondos por `Canvas` y conserva los bordes con colores del sistema.

### D3 — Insignias y chips en mono sobre tinte

`--t-font-mono: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace` (sin bytes nuevos) y `--font-mono` en `@theme inline`. `Badge` suma `variant="tint"`: `font-mono text-xs tabular-nums bg-brand-tint text-brand-ink border-border`. `chip` pasa a `font-mono`. «Actual» lleva `CircleDot` y la insignia de educación `GraduationCap`, los dos `aria-hidden`, siempre con su texto; el verde de «Actual» sigue con `text-success-ink`.

### D4 — Hero y cifras en color sólido

El h1 usa `text-text`. Debajo del headline (`text-brand-ink`, que ya existe) va una línea decorativa de 3 px de ancho fijo (`3rem`) en `bg-brand`, `aria-hidden`. `glow-brand` queda solo en el CTA principal («Contactar»). `Stats`, `Presence` y el 404 pasan a `text-text` con `tabular-nums`. `themes/gradient-usage.spec.ts` falla con `text-gradient`, `bg-clip-text` o `text-transparent` en `shared/components/portfolio`, `features/curated-view` y `features/navigation`; el panel queda fuera hasta el change 16, que extiende la regla y borra la utilidad.

Alternativa descartada: **conservar el degradado con `@media (forced-colors: none)`.** Mantiene el cliché que el re-look retira y una ruta de estilos más para probar.

### D5 — Tarjetas con `@container`, opt-in

`Card` (`data-slot="card"`) y las tarjetas de Experiencia, Proyectos, Repositorios y Certificaciones llevan `@container` (`container-type: inline-size`), y su grilla interna pasa de `md:` a `@md:`/`@lg:`. No se aplica a la utilidad `surface` en general: `inline-size` hace que el ancho no dependa del contenido, y un `surface` dentro de un `inline-flex` o con `w-fit` colapsaría a 0. Al pasar el puntero solo cambia el borde a `border-border-strong`; se quita la traslación y la barra con degradado. Con `:has(a:focus-visible)` el borde de la tarjeta pasa a `border-border-strong` como pista secundaria; el indicador de foco sigue siendo uno solo, el del enlace (`web-accessibility` § «Indicador de foco visible»).

### D6 — Tabla: `caption`, encabezado fijo y versión apilada

`Table` suma props opt-in:
- `caption`: `<caption>` visible o `sr-only` (`captionHidden`).
- `stickyHeader`: `thead` con `position: sticky` y el contenedor con `max-block-size` (por defecto `24rem`), que es lo que lo hace funcionar (O-4).
- `stickyFirstColumn`: primera columna fija en la versión ancha.
- `stackBelow`: con un contenedor de menos de `36rem`, cada fila se muestra como bloque y cada celda antepone su encabezado (`data-label`, que `TableCell` recibe de `TableHead` por contexto). Como `display: block` en tablas hace perder la semántica en algunos navegadores, la versión apilada fija los roles explícitos (`table`, `rowgroup`, `row`, `columnheader`, `cell`).

El contenedor conserva `regionLabel` (región con nombre y enfocable): con el encabezado fijo puede desplazarse en vertical. **Por enlace** y **Por portal** usan `caption` oculto, `stickyHeader` y `stackBelow`. En móvil ya no desbordan: `admin-dashboard-tablas` pasa a exigir la versión apilada (`scrollWidth` igual a `clientWidth` y al menos una celda con su rótulo visible) y la región sigue enfocable. Esto modifica los requisitos «Regiones desplazables alcanzables con teclado» y «La auditoría ve las tablas del Dashboard con filas». El escenario «Datos que producen scroll» conserva su nombre (el validador estricto no deja renombrar un escenario dentro de un `MODIFIED`) y cambia su resultado esperado: el desplazamiento que queda es el vertical del encabezado fijo.

Alternativa descartada: **mantener el desplazamiento horizontal y solo fijar el encabezado.** En 375 px la etiqueta larga del enlace sigue cortada y hay que desplazar para ver las visitas, que es el dato que importa.

### D7 — Superficies flotantes y cierre localizado

`--color-popover: var(--t-surface-raised)` (menús, selects y popovers). `DialogContent`, `AlertDialogContent` y `SheetContent` usan `bg-surface-raised` y `overscroll-behavior: contain`; el overlay pasa a `color-mix(in srgb, var(--t-text) 40%, transparent)` en claro y `var(--t-bg) 70%` en oscuro, por clase del modo. `DialogContent` y `SheetContent` reciben `closeLabel` (por defecto «Cerrar»); el panel móvil público pasa `t('nav.close')`, una clave nueva de `shared/i18n/messages.ts` («Cerrar»/«Close»). `DialogFooter` con `showCloseButton` usa el mismo `closeLabel`. Los textos sobre la superficie elevada ya se validaron en la F1.

### D8 — Colores forzados: reglas puntuales y dos entradas de auditoría

`theme.css` suma un bloque `@media (forced-colors: active)` con lo mínimo: el ítem activo con `border-color: Highlight`, la pestaña activa con `border-bottom-color: CanvasText`, las insignias y chips con `border: 1px solid CanvasText`, y los controles con `border-color: ButtonText`. Nada usa `forced-color-adjust: none`. `a11y:check` suma `home-menu-colores-forzados` (escritorio; emula `forced-colors: active`, abre el menú de perfiles con el teclado y comprueba que el ítem `aria-current="page"` tiene el ícono y un borde de 1 px o más de color distinto del fondo) y `admin-pestanas-colores-forzados` (`?tab=diseno` del perfil `all`, la pestaña activa con borde inferior de 2 px); las dos corren axe y fallan con 1 si la comprobación no se cumple.

### D9 — Solo frontend

Nada de esto toca el contrato ni el backend.

### D10 — Manual: TC-73

**TC-73 — Estados que se ven sin color y tablas que se leen en el teléfono**: el menú de perfiles con el activo marcado (también con «Contraste alto» de Windows o la emulación de Chrome), el hero sin degradado, la insignia «Actual» con ícono, las pestañas del constructor y el Dashboard a 375 px con **Por enlace** apilada. Captura nueva `tc73-tabla-apilada`; se regeneran `tc18-dashboard`, la del menú de TC-05 y las de la vista pública.

## Risks / Trade-offs

- **Cambiar dos requisitos de auditoría vigentes** → se modifican en este change, copiados completos; ningún change en curso los modifica, así que el archivado no los pisa.
- **`@container` mal aplicado colapsa una tarjeta** → opt-in por componente (D5) y revisión visual en los dos layouts y en el preview del constructor.
- **El subrayado suma 2 px a las pestañas** → `TabsList` ya tiene altura mínima por token (F2); se revisa el constructor en 375 px.
- **La superficie elevada cambia el aspecto de los menús del panel** antes del change 16 → aceptado; el change 16 revisa el panel completo.
- **`forced-colors` no se puede probar en jsdom** → las dos entradas de `a11y:check` lo cubren en Chrome.

## Migration Plan

Sin migración de datos. Volver atrás es revertir el PR.

## Open Questions

Ninguna bloqueante. Política de navegadores (pregunta 4, abierta): container queries, `:has`, `color-mix` y `forced-colors` son Baseline Widely available; no se usa nada más nuevo (supuesto: el destino por defecto de Vite 8 y los mínimos de Tailwind 4).
