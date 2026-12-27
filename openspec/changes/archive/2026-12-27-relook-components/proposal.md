# relook-components — Componentes del re-look (F3)

> Fase **F3** de `docs/relook/PROPUESTA-RELOOK.md` («Plan por fases» y «Componentes»), con la dirección aprobada por el owner el 2026-12-26 (pregunta 1; la F0 va aparte, pregunta 2). Tercero de cuatro changes en orden: después de `relook-theme-tokens` (F1) y `relook-typography-and-controls` (F2), y antes de `restyle-admin-shell-and-components` (change 16 del backoffice). Sale de la rama de la F2 después de su merge. No materializa una fase de `docs/SPECS-POR-FASE.md`: es pulido de `public-portfolio-frontend`, `web-accessibility` y `admin-analytics-dashboard`. Caso de prueba reservado: **TC-73**.

## Why

Verificado contra el código de esta punta (`3155e5e`):

- **Estados que dependen solo del color.** El perfil activo del menú (`ProfileMenu.tsx`, `ProfileLink`) se marca con `bg-brand-gradient`; la pestaña activa de `tabs.tsx` (variante `default`) solo cambia el fondo y el color del texto, y el subrayado de la variante `line` es un `after:` con fondo, que el modo de colores forzados borra. La insignia «Actual» de la línea de tiempo y la de educación no tienen ícono.
- **Texto con degradado.** El h1 del hero usa `bg-linear-to-br from-text to-text-muted bg-clip-text text-transparent`; `Stats`, `Presence` y el 404 usan `text-gradient`. Es el cliché de plantilla que el re-look retira y, en `forced-colors`, depende de que el navegador repinte el texto transparente.
- **La línea de tiempo mueve el texto** al pasar el puntero (`hover:translate-x-1.5` y una barra con degradado).
- **Tarjetas por viewport.** Las tarjetas de las secciones reaccionan a `md:` del viewport, no a su propio ancho: en el layout `sidebar` y en el preview del constructor se ven como en móvil o como en escritorio según la ventana, no según el espacio que tienen.
- **Tablas del Dashboard.** **Por enlace** y **Por portal** se desplazan en horizontal en el teléfono, sin `caption`, sin encabezado fijo ni versión apilada (guía `responsive-table`). Hoy la auditoría exige justamente que **Por enlace** desborde a 375 px.
- **Superficies flotantes y cierre.** Menús, selects y diálogos usan `--t-card` como fondo (la superficie elevada de la F1 todavía no se adoptó) y el botón de cierre de `Dialog` y `Sheet` dice «Close» en inglés, también en el menú móvil público y en el panel.

## What Changes

- **Solo frontend** (D9). Sin cambios en `backend/`, la base, `openapi.json`, la CSP ni el workflow de CI.
- **Menú de perfiles** (D1): el ítem activo lleva `bg-brand-tint`, borde `border-border-strong`, el ícono `Check` y `aria-current="page"` (ya presente); en pantallas táctiles cada ítem mide 44 px o más.
- **Pestañas** (D2): la activa se marca además con un subrayado de 2 px hecho con borde (no con fondo), en las dos variantes de `tabs.tsx`.
- **Insignias y chips** (D3): `Badge` suma la variante `tint` (mono de 0,75rem con `tabular-nums` sobre `bg-brand-tint` y texto `text-brand-ink`); `--t-font-mono` y la utilidad `font-mono` salen del tema; `chip` pasa a mono; «Actual» y la insignia de educación llevan ícono y texto.
- **Hero y cifras sin degradado** (D4): h1 en `text-text` sólido con una línea de acento de 3 px debajo del headline (decorativa); el brillo queda solo en el CTA principal; `Stats`, `Presence` y el 404 en color sólido. Un test estático impide `text-gradient` y `bg-clip-text` en la vista pública.
- **Tarjetas como contenedor** (D5): `Card` y las tarjetas de Experiencia, Proyectos, Repositorios y Certificaciones con `@container`, y su grilla interna por container queries; al pasar el puntero solo cambia el borde (a `border-border-strong`), sin mover el texto; con un enlace interno enfocado, el borde de la tarjeta pasa a `border-border-strong` como pista secundaria (el indicador de foco sigue siendo el del enlace).
- **Tabla responsive** (D6): `Table` suma `caption`, `stickyHeader` (con alto máximo del contenedor), `stickyFirstColumn` y `stackBelow` (versión apilada con `@container` por debajo de 36rem, con roles explícitos y el encabezado de cada celda visible). Se adopta en **Por enlace** y **Por portal** del Dashboard; Postulaciones la adopta el change 16.
- **Superficies flotantes y cierre localizado** (D7): `--color-popover` pasa a `--t-surface-raised` (menús, selects, popovers y diálogos) y el overlay usa `color-mix` con el texto del tema; `overscroll-behavior: contain` en diálogos y paneles; el botón de cierre de `Dialog` y `Sheet` recibe su nombre por prop (`closeLabel`, «Cerrar» por defecto; «Close» en la vista pública en inglés).
- **`forced-colors`** (D8): reglas `@media (forced-colors: active)` para que el ítem activo, la pestaña activa, las insignias y los bordes de los controles se sigan viendo con los colores del sistema; `a11y:check` suma dos entradas con colores forzados emulados (menú de perfiles abierto en la home y pestañas del constructor).
- **Auditoría** (D6): `admin-dashboard-tablas` pasa a exigir, en móvil, **Por enlace** apilada y sin desborde horizontal (en lugar de exigir que desborde), con el contenedor todavía como región con nombre.
- **Manual** (D10): **TC-73 — Estados que se ven sin color y tablas que se leen en el teléfono**, B2 y TC-05/TC-18 actualizados, una captura nueva y las del Dashboard y la vista pública regeneradas.

## Non-goals

- **F0** (CSP, reemplazo de sonner, fuentes): change aparte, después. El Toaster no cambia.
- **F4 a F6**: animación scroll-driven, view transitions entre perfiles y modo «Semillas».
- **El panel** (tema `admin-light`/`admin-dark`, barra lateral, `--t-control-h-sm`, KPI sólidos, tabla de Postulaciones, insignias de contraste del customizador): change 16. Acá el panel recibe solo lo que viene de los componentes compartidos (pestañas, insignias, tabla, superficies, cierre) y las dos tablas del Dashboard.
- **Quitar la utilidad `text-gradient`**: el Dashboard del panel todavía la usa; la retira el change 16.
- **La marca del login** y el ícono del formulario de token: el degradado decorativo de un ícono no expresa estado y se conserva.

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `web-accessibility`: estados que no dependen solo del color, modo de colores forzados, cierre localizado y las dos auditorías del Dashboard adaptadas a la tabla apilada.
- `public-portfolio-frontend`: hero sin texto con degradado, tarjetas como contenedor e insignias con ícono.
- `admin-analytics-dashboard`: tablas **Por enlace** y **Por portal** con `caption`, encabezado fijo y versión apilada.
- `platform-manual`: caso TC-73.

## Impact

- **Frontend:** `themes/theme.css` (`--t-font-mono`, `forced-colors`, utilidades), `shared/components/ui/{badge,tabs,table,card,dialog,sheet,dropdown-menu,select,alert-dialog}.tsx`, `features/navigation/ProfileMenu.tsx` (menú de escritorio y panel móvil), `shared/components/portfolio/{Hero,Stats,Presence,ExperienceTimeline,Education,Projects,Repositories,Certifications}.tsx`, `features/curated-view/components/NotFound.tsx`, `features/backoffice/dashboard/DashboardPage.tsx` (dos tablas) y los usos de `DialogContent`/`SheetContent` que necesiten `closeLabel`. Pruebas: `table.test.tsx`, `dialog.test.tsx`, `ProfileMenu.test.tsx`, `ExperienceTimeline.test.tsx`, `DashboardPage.test.tsx`, un test estático nuevo de degradados en la vista pública.
- **Scripts:** `frontend/scripts/check-a11y.mjs` (entradas con colores forzados y `admin-dashboard-tablas` apilada) y `frontend/scripts/capture-manual.mjs`.
- **Docs:** `docs/MANUAL.md`, `docs/manual/index.html`, `docs/CHANGELOG.md` y `docs/relook/PROPUESTA-RELOOK.md`.
- **Sin impacto en:** backend, contrato, CSP, `.github/workflows/ci.yml`, `perf:budget` (el ícono `Check` va en el chunk diferido del menú; se confirma).
- **Dependencias:** ninguna nueva.
