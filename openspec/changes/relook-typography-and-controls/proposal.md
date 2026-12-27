# relook-typography-and-controls — Tipografía fluida y controles (F2)

> Fase **F2** de `docs/relook/PROPUESTA-RELOOK.md` («Plan por fases»), con la dirección aprobada por el owner el 2026-12-26 (pregunta 1; la F0 va aparte, pregunta 2). Segundo de cuatro changes en orden: después de `relook-theme-tokens` (F1) y antes de `relook-components` (F3) y `restyle-admin-shell-and-components` (change 16). Sale de la rama de la F1 después de su merge. No materializa una fase de `docs/SPECS-POR-FASE.md`: es pulido de las capacidades `runtime-theming` y `web-accessibility`. Caso de prueba reservado: **TC-72**.

## Why

Verificado contra el código de esta punta (`3155e5e`):

- **Tamaños en px.** Hay 12 usos de `text-[10px]` y `text-[11px]` (rótulos del menú de perfiles, contacto, educación, la insignia «Actual», presencia, barras del Dashboard, tags de Skills y la etiqueta de la vista Impresión) y dos de `text-[15px]` (`ExperienceTimeline` y `SkillsGrid`). Con el texto del sistema agrandado no escalan igual que el resto, y 10 px está por debajo de un mínimo legible.
- **Alturas fijas.** `button.tsx` (`h-9`, `size-9`), `input.tsx` (`h-9`), `select.tsx` (`data-[size=default]:h-9`) y `tabs.tsx` (`h-9`) fijan 36 px: con texto grande se recorta, y en el teléfono los objetivos táctiles quedan por debajo de 44 px. Los disparadores de la barra superior pública son todavía más chicos (`size="sm"` e `icon-sm`, 32 px).
- **Escala tipográfica rígida.** El h1 del hero salta de `text-4xl` a `text-6xl` por breakpoint, sin relación con `--t-scale` ni con el ancho real; los eyebrows usan `tracking-[0.12em]` en 10 px.
- **Pruebas que miran clases.** Varias pruebas fijan clases de tamaño (`ExperienceTimeline.test`, `layouts.test`, `TopBar.test`): cualquier ajuste de la escala las rompe sin que cambie el comportamiento.

## What Changes

- **Solo frontend** (D8). Sin cambios en `backend/`, la base, `Theme.tokens`, `openapi.json`, la CSP ni el workflow de CI.
- **Escala fluida solo en pantalla** (D1, D2): `--t-step--1` a `--t-step-4` con `clamp(rem + vw)` multiplicado por `--t-scale`, con el máximo de cada paso en 2,5 veces su mínimo o menos, dentro de `@media screen`; fuera de pantalla valen su mínimo fijo. Utilidades `text-step--1` a `text-step-4` por `@theme inline`. `text-wrap: balance` en títulos y `pretty` en resúmenes; `font-size-adjust` detrás de `@supports`.
- **Mínimo de 0,75rem** (D3): fuera `text-[10px]`, `text-[11px]` y `text-[15px]` de todo `src/` (vista pública y panel), y un test estático que impide volver a escribir tamaños de texto en px. Eyebrows con `tracking-[0.08em]`. La hoja imprimible conserva sus tamaños en `pt`.
- **Controles por token** (D4, D5): `--t-control-h` (2,5rem; 2,75rem con `pointer: coarse` en pantalla) como altura mínima de `Button` (`default`, `icon` y `lg`), `Input`, `Select` (`size="default"`) y `TabsList`; `--t-radius-sm` y `--t-radius-md` proporcionales al radio del tema. Los tamaños `sm`, `xs`, `icon-sm` e `icon-xs` no cambian acá: los resuelve `--t-control-h-sm` en el change 16.
- **Barra superior y hero en tamaño completo** (D6): los disparadores públicos (perfiles, tema, layout, menú móvil) y los botones del hero compacto pasan de `sm`/`icon-sm` a `default`/`icon`, así llegan a 44 px en pantallas táctiles.
- **Pruebas por rol** (D7): las pruebas que fijaban clases de tamaño pasan a consultas por rol y nombre, y el contrato de tamaños queda en un solo test de `button`, `input`, `select` y `tabs`.
- **Gates** (D9): `print:check` en A4 y Letter; `perf:check` con un tope nuevo de CLS (`PERF_CHECK_MAX_CLS`, 0,1 por defecto, bloqueante) y una corrida de evidencia a 375 px (`PERF_CHECK_SCREEN_WIDTH=375`) que compara LCP y CLS con la línea base tomada antes de empezar; `a11y:check` suma una medición de objetivos táctiles de 44 px en las páginas públicas en móvil.
- **Manual** (D10): **TC-72 — El texto crece con el sistema y los controles se tocan con el dedo**, R8 y C5 actualizados, una captura nueva y las capturas de la vista pública regeneradas.

## Non-goals

- **F0** (CSP, sonner, fuentes): change aparte, después (pregunta 2 del re-look).
- **Componentes** (Badge, menú activo, pestañas con subrayado, tarjeta como contenedor, tabla responsive, hero sin degradado, `forced-colors`): F3, `relook-components`. Acá el h1 cambia de tamaño, no de color.
- **Movimiento y view transitions** (F4, F5) y el modo «Semillas» (F6): siguen esperando las preguntas 3 a 5.
- **`--t-control-h-sm`** y los tamaños `sm`/`xs`/`icon-sm`/`icon-xs` del panel: change 16.
- **Regenerar las capturas del panel**: el change 16 cambia el shell y las regenera todas; acá solo se regeneran las de la vista pública y la nueva.
- **Adoptar una política de navegadores** (pregunta 4, abierta): ver el supuesto de `design.md`.

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `runtime-theming`: escala tipográfica fluida acotada a la pantalla y altura mínima de los controles por token.
- `web-accessibility`: mínimo de 0,75rem sin tamaños en px y objetivos táctiles de 44 px en la vista pública, medidos por `a11y:check`.
- `web-performance`: tope de CLS en `perf:check` y corrida a 375 px.
- `platform-manual`: caso TC-72.

## Impact

- **Frontend:** `themes/theme.css`, `themes/css-vars.ts` (si `--t-scale` necesita la forma numérica), `shared/components/ui/{button,input,select,tabs,textarea}.tsx`, `features/navigation/{menu-triggers,LayoutSwitcher,ProfileMenu}.tsx`, `shared/components/portfolio/{Hero,SectionHeading,Stats,SkillsGrid,ExperienceTimeline,Contact,Education,Presence}.tsx`, `features/curated-view/components/NotFound.tsx` y las cuatro líneas en px del panel (`DashboardPage`, `SkillsPage`, `PrintPreview`). Pruebas: un test estático nuevo (`themes/type-scale-usage.spec.ts`), un test de contrato de tamaños de controles y las pruebas que fijaban clases (`ExperienceTimeline.test`, `layouts.test`, `TopBar.test`, `ProfileMenu.test`, `table.test` si aplica).
- **Scripts:** `frontend/scripts/check-lighthouse.mjs` (CLS y ancho), `frontend/scripts/check-a11y.mjs` (objetivos táctiles) y `frontend/scripts/capture-manual.mjs` (captura de TC-72).
- **Docs:** `docs/MANUAL.md`, `docs/manual/index.html`, `docs/CHANGELOG.md` y `docs/relook/PROPUESTA-RELOOK.md`.
- **Sin impacto en:** backend, contrato, CSP, `.github/workflows/ci.yml` (el tope de CLS rige por el default del script), `perf:budget` (solo CSS; se confirma).
- **Dependencias:** ninguna nueva.
