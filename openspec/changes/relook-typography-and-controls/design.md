# Design — relook-typography-and-controls

## Context

Ver `proposal.md`. Estado verificado el 2026-12-26 sobre `3155e5e` (punta de `feat/add-ai-translation-assist`), suponiendo `relook-theme-tokens` (F1) fusionado:

- **Tipografía.** `body` usa `font-size: calc(1rem * var(--t-scale))` y `--t-scale` vale 0,94, 1 o 1,08 según `typography.scale` (`css-vars.ts`, `TYPE_SCALE`). Los títulos usan clases de Tailwind fijas (`Hero`: `text-4xl md:text-6xl`; `SectionHeading`, `Stats` y `NotFound`: `text-3xl`/`text-4xl`/`text-6xl`).
- **Tamaños en px** (`text-\[\d+px\]` en `.tsx` de producción): `ProfileMenu.tsx` (3), `Contact.tsx` (2), `Education.tsx` (1), `ExperienceTimeline.tsx` (2, uno de 15 px), `Presence.tsx` (1), `SkillsGrid.tsx` (1, 15 px), `DashboardPage.tsx` (2), `SkillsPage.tsx` (1) y `PrintPreview.tsx` (1). `PrintableSheet.tsx` usa `pt` (`text-[18pt]`, etc.), que es lo correcto para papel.
- **Controles.** `button.tsx`: `default` `h-9`, `icon` `size-9`, `lg` `h-10`, `sm` `h-8`, `xs` `h-6`, `icon-sm` `size-8`, `icon-xs` `size-6`. `input.tsx` `h-9`; `select.tsx` `data-[size=default]:h-9` y `data-[size=sm]:h-8`; `tabs.tsx` `group-data-[orientation=horizontal]/tabs:h-9`; `textarea.tsx` `min-h-16`. Radios: `--radius-md: calc(var(--t-radius) - 2px)` y `--radius-sm: calc(var(--t-radius) - 4px)`.
- **Barra pública.** `menu-triggers.tsx`: `ThemeTrigger` y `MobileMenuTrigger` con `icon-sm`, `ProfilesTrigger` con `sm`; `LayoutSwitcher` con `icon-sm`. El menú provisional de `DeferredMenu` usa los mismos componentes (D3 de `improve-mobile-performance`), así que el tamaño no puede divergir. El hero compacto (layout `sidebar`) usa `size="sm"`.
- **Gates.** `check-lighthouse.mjs` ya resume LCP, TBT y CLS por página, pero solo bloquea por las categorías; usa la emulación móvil por defecto de Lighthouse (412 px). `check-a11y.mjs` audita móvil con `{ width: 375, isMobile: true, hasTouch: true }`, que hace coincidir `(pointer: coarse)`. `check-print-pages.mjs` mide A4 y Letter.
- **Navegadores.** No hay `browserslist` ni `build.target`: rige el destino por defecto de Vite 8 y los mínimos de Tailwind 4.

## Goals / Non-Goals

**Goals:** texto que respeta el zoom y el escalado del sistema sin recortes; nada por debajo de 0,75rem; controles que llegan a 44 px con el dedo; pruebas que no se rompen por un cambio de escala; la hoja impresa sin cambios.

**Non-Goals:** ver `proposal.md` § Non-goals.

## Decisions

### D1 — Pasos fluidos acotados a la pantalla

`theme.css` define en `:root` los pasos fijos (su mínimo por `--t-scale`) y los redefine dentro de `@media screen` con `clamp()`:

| Paso | Mínimo | Fluido | Máximo |
|---|---|---|---|
| `--t-step--1` | 0,8125rem | — (fijo) | 0,8125rem |
| `--t-step-1` | 1,125rem | 1,05rem + 0,3vw | 1,25rem |
| `--t-step-2` | 1,375rem | 1,2rem + 0,7vw | 1,75rem |
| `--t-step-3` | 1,75rem | 1,4rem + 1,4vw | 2,5rem |
| `--t-step-4` | 2,25rem | 1,5rem + 3,2vw | 4rem |

Todos multiplicados por `--t-scale`. El máximo de cada paso es 2,5 veces su mínimo o menos (el mayor es 1,78), que es la condición para que, con el zoom máximo del navegador (500 %), el texto llegue al doble de su tamaño al 100 % (WCAG 1.4.4) aunque el término en `vw` se achique al angostarse el viewport. En una ventana de 1280 px, al 200 % el h1 pasa de 64 a unos 89 px del dispositivo (44 px CSS): crece menos del doble pero no se achica ni desborda; el doble se alcanza al 500 % (36 px CSS, 180 px del dispositivo). Con `print` los pasos valen su mínimo y la hoja, que usa `pt`, no los toca.

Alternativa descartada: **pasos fluidos sin `@media screen`**. El `vw` de impresión depende del papel y movería el layout de pantalla que se imprime cuando alguien no usa la hoja.

### D2 — Las utilidades vienen de `@theme inline`

`--text-step--1` a `--text-step-4` en `@theme inline` generan `text-step-*` con su `line-height`. El hero usa `text-step-4`, los títulos de sección `text-step-3`, los subtítulos `text-step-2` y las cifras de `Stats` y `Presence` `text-step-3` con `tabular-nums`. `text-wrap: balance` va en `h1`/`h2`/`h3` por `@layer base`; `text-pretty` en el resumen del hero y en los resúmenes de las experiencias. `font-size-adjust: from-font` va detrás de `@supports (font-size-adjust: from-font)`: es Newly available y solo mejora el respaldo cuando una familia de Google no carga.

### D3 — Mínimo de 0,75rem y una regla estática

Los rótulos de 10 y 11 px pasan a `text-xs` (0,75rem) y los de 15 px a `text-step--1` o `text-base`, según su jerarquía. `themes/type-scale-usage.spec.ts` recorre los `.tsx` de producción de `src/` y falla con `text-[<n>px]` o `text-[<n>rem]` por debajo de 0,75rem; las unidades `pt` quedan permitidas solo en `features/curated-view/print/`. Los eyebrows bajan el tracking a `0.08em` (con 0,75rem ya no hace falta el espaciado de 10 px).

Alternativa descartada: **corregir solo la vista pública**. Las cuatro líneas del panel son triviales y dejarlas obligaría a excepciones en la regla estática hasta el change 16.

### D4 — `--t-control-h` como altura mínima, no fija

`--t-control-h: 2.5rem` y `@media screen and (pointer: coarse) { --t-control-h: 2.75rem }`. `Button` (`default`, `icon`, `lg`), `Input`, `Select` (`size="default"`) y `TabsList` usan `min-h-(--t-control-h)` (y `min-w-(--t-control-h)` en `icon`), no `h-*`: con texto grande crecen en vez de recortar. `lg` conserva su padding horizontal mayor. `Textarea` ya tiene `min-h-16`.

Alternativas descartadas:
- **Cambiar también `sm`, `xs`, `icon-sm` e `icon-xs`.** El panel los usa en decenas de lugares (el relevamiento contó 26 `sm` y 23 `icon-sm`) y el change 16 define `--t-control-h-sm` para ellos (P6 y § 4.2 de `PROPUESTA-BACKOFFICE.md`); hacerlo acá re-tematizaría dos veces.
- **`h-(--t-control-h)` fijo.** Recorta con texto agrandado, que es justamente lo que se corrige.

Efecto colateral aceptado: los botones `default` del panel pasan de 36 a 40 px en escritorio (44 en táctil). Las pruebas del panel que miraban clases de altura se pasan a rol en D7; el aspecto del panel lo revisa el change 16.

### D5 — Radios proporcionales

`--t-radius-sm: calc(var(--t-radius) * .5)` y `--t-radius-md: calc(var(--t-radius) * .75)`, mapeados a `--radius-sm` y `--radius-md`. Con el radio por defecto (16 px) quedan en 8 y 12 px (antes 12 y 14); con un tema de radio chico (4 px) dejan de dar 0 o negativo, que es lo que pasaba con `- 4px`.

### D6 — La barra pública y el hero compacto en tamaño completo

`ProfilesTrigger` pasa a `size="default"`; `ThemeTrigger`, `MobileMenuTrigger` y el botón de `LayoutSwitcher`, a `size="icon"`; los botones del hero compacto, a `default`. Como `DeferredMenu` usa los mismos componentes, el provisional y el real siguen idénticos y la barra no salta al llegar el chunk (CLS). La altura de la barra cambia una sola vez, en el HTML inicial.

### D7 — Pruebas por rol y un contrato de tamaños

Las pruebas que fijaban clases de tamaño (`ExperienceTimeline.test`, `layouts.test`, `TopBar.test`, `ProfileMenu.test` y las del panel que miren `h-9` o `text-[…]`) pasan a consultas por rol y nombre accesible. El contrato visual queda en un solo lugar: `shared/components/ui/controls.test.tsx` verifica que `Button`, `Input`, `Select` y `TabsList` llevan la clase de altura mínima por token y no un `h-9`. jsdom no calcula layout; las medidas reales las toma `a11y:check` (D9).

### D8 — Solo frontend

Nada de esto toca el contrato ni el backend: `typography.scale` sigue con los tres valores actuales y `--t-scale` es el mismo número.

### D9 — Gates: CLS bloqueante, 375 px como evidencia y objetivos táctiles

- **`perf:check`** suma `PERF_CHECK_MAX_CLS` (default 0,1, el umbral «bueno» de Core Web Vitals) y falla si la mediana de CLS de una página pública lo supera. Rige también en el CI por el default del script, sin tocar `ci.yml`: hoy el CLS medido es 0 o cercano, y la barra de 44 px es justamente el riesgo O-6.
- **375 px:** `PERF_CHECK_SCREEN_WIDTH` (opcional) pasa `--screenEmulation.width/height` a Lighthouse. La evidencia del change es una corrida a 375 × 812 antes y otra después, en la misma máquina: CLS ≤ 0,1 y LCP sin regresión de más del 10 % frente a la línea base. El CI sigue midiendo con la emulación por defecto.
- **`a11y:check`** suma, en las páginas públicas en móvil, una medición de los controles visibles de la barra superior y del hero (`button`, `a[data-slot="button"]`, `[role="combobox"]`): cada uno mide 44 × 44 px o más. El panel no se mide acá (los `sm` siguen en 32 px hasta el change 16).
- **`print:check`** en A4 y Letter con la base del seed: una hoja por caso y contraste ≥ 4,5:1, sin cambios esperados.

Alternativa descartada: **LCP como gate del CI.** Es ruidoso entre corridas del runner; el umbral de Performance ≥ 85 ya lo cubre indirectamente.

### D10 — Manual: TC-72

**TC-72 — El texto crece con el sistema y los controles se tocan con el dedo**: zoom al 200 % y al 500 % en `/ejemplo-backend` en una ventana de 1280 px (sin recortes ni desplazamiento horizontal; al 500 % el h1 llega al doble), 375 px con emulación táctil (barra de 44 px), `typography.scale: large` desde el customizador y la vista de impresión sin cambios. Captura nueva `tc72-zoom-200`; se regeneran las capturas de la vista pública (las del panel las regenera el change 16). C5 menciona la escala fluida y R8 que la hoja no cambia.

## Risks / Trade-offs

- **La barra a 375 px crece de 32 a 44 px** → CLS y LCP medidos antes y después (D9); el menú provisional y el real comparten componente.
- **Los títulos cambian de tamaño en escritorio** (el h1 pasa de 60 a 64 px máximo) → capturas regeneradas y revisión visual en TC-72.
- **Botones del panel más altos** antes del re-look del panel → aceptado (D4); el change 16 mide el panel a 375 px.
- **`clamp` con `vw` y el zoom** → la regla del 2,5 de D1 y el paso de zoom de TC-72.
- **El tope de CLS falla en el CI por ruido** → el CLS de la app es casi determinístico (sin anuncios ni imágenes sin tamaño); si falla, se investiga la causa, no se sube el umbral en el mismo PR.

## Migration Plan

Sin migración de datos. Antes de empezar se toman las líneas base de `perf:budget` y `perf:check` (a 375 px y con la emulación por defecto) con el build actual, como pide la sección «Condiciones» del re-look. Volver atrás es revertir el PR.

## Open Questions

Ninguna bloqueante.

- **Política de navegadores (pregunta 4 del re-look, abierta).** Supuesto de este change: se usa sin respaldo solo lo que ya exige el stack (destino por defecto de Vite 8 y mínimos de Tailwind 4: `clamp`, `color-mix`, `:has`); `font-size-adjust` va detrás de `@supports` y `text-wrap: pretty` es solo una mejora. Si el owner adopta la tabla de la propuesta, no cambia nada de lo especificado acá.
