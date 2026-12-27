## 0. Línea base

- [x] 0.1 Antes de tocar código, con el build actual (F1 fusionada) servido por la imagen de `frontend/Dockerfile` contra una base descartable sembrada con `npm run seed`: `npm run perf:budget`, `perf:check` con la emulación por defecto y `perf:check` a 375 × 812 (con la opción de 4.1 aplicada solo al script, o con `npx lighthouse … --screenEmulation.width=375` si 4.1 todavía no está). Verificar: salidas en `verification/0.1-linea-base.txt` con LCP, CLS y KB por página.

## 1. Escala tipográfica

- [x] 1.1 `theme.css`: pasos `--t-step--1` a `--t-step-4` según D1 (mínimos en `:root`, `clamp()` dentro de `@media screen`), `--text-step-*` en `@theme inline`, `text-wrap: balance` en `h1`–`h3` y `font-size-adjust: from-font` detrás de `@supports` (D2). Verificar: `npm run build` y un test que lea `theme.css` y compruebe que cada `clamp()` está dentro de `@media screen` y que máximo ≤ 2,5 × mínimo.
- [x] 1.2 Adoptar los pasos en `Hero`, `SectionHeading`, `Stats`, `Presence`, `SkillsGrid`, `ExperienceTimeline` y `NotFound` (h1, títulos, subtítulos y cifras con `tabular-nums`), y `text-pretty` en los resúmenes. Verificar: `npm test` y revisión visual en 5.3.
- [x] 1.3 Reemplazar los 12 `text-[10px]`/`text-[11px]` y los 2 `text-[15px]` de `src/` (vista pública y panel, D3) y bajar los eyebrows a `tracking-[0.08em]`. Verificar: `git grep -nE "text-\[[0-9.]+px\]" frontend/src -- '*.tsx'` sin resultados fuera de pruebas.
- [x] 1.4 `themes/type-scale-usage.spec.ts` (D3): falla con `text-[<n>px]` y con `text-[<n>rem]` < 0,75 en los `.tsx` de producción, permite `pt` solo en `features/curated-view/print/`. Verificar: el test pasa y un caso sintético con `text-[10px]` lo hace fallar.

## 2. Controles

- [x] 2.1 `theme.css`: `--t-control-h` (2,5rem y 2,75rem con `@media screen and (pointer: coarse)`), `--t-radius-sm`/`--t-radius-md` proporcionales y su mapeo a `--radius-sm`/`--radius-md` (D4, D5). Verificar: revisión del diff y `npm run build`.
- [x] 2.2 `button.tsx` (`default`, `icon`, `lg` con `min-h`/`min-w` por token), `input.tsx`, `select.tsx` (`size="default"`) y `tabs.tsx` (`TabsList`) sin `h-9` ni `size-9`; `sm`, `xs`, `icon-sm` e `icon-xs` sin cambios. Verificar: `shared/components/ui/controls.test.tsx` (D7) verde.
- [x] 2.3 Barra pública y hero compacto en tamaño completo (D6): `menu-triggers.tsx`, `LayoutSwitcher.tsx` y `Hero.tsx`. Verificar: `DeferredMenu.test.tsx` sigue verde (el provisional y el real son el mismo componente) y `TopBar.test.tsx` pasa por rol.

## 3. Pruebas por rol

- [x] 3.1 Pasar a rol y nombre accesible las pruebas que fijaban clases de tamaño o de texto en px: `ExperienceTimeline.test.tsx`, `layouts.test.tsx`, `TopBar.test.tsx`, `ProfileMenu.test.tsx` y las del panel que miren `h-9`, `h-8` o `text-[…]` (D7). Verificar: `npm test` verde en `frontend/` y `git grep -n "toHaveClass(.*\(h-9\|text-\[\)" frontend/src` sin resultados.

## 4. Gates

- [x] 4.1 `check-lighthouse.mjs`: `PERF_CHECK_MAX_CLS` (default 0,1) que falla con la mediana de CLS de una página pública por encima, y `PERF_CHECK_SCREEN_WIDTH` opcional (alto 812) que pasa `--screenEmulation.*` a Lighthouse y queda anotado en el reporte (D9); el comentario de cabecera documenta las dos variables. Verificar: la corrida de 4.4 muestra la columna de CLS con el tope y un caso forzado (`PERF_CHECK_MAX_CLS=0`) sale con 1 (salida en `verification/4.1-cls-forzado.txt`).
- [x] 4.2 `check-a11y.mjs`: medición de objetivos táctiles en las páginas públicas en móvil (barra superior y hero, D9), con su sección en el reporte y salida 1 ante un control por debajo de 44 × 44 px; el panel no se mide. Verificar: la corrida de 4.3 lista la medición; un caso forzado con un disparador en `icon-sm` falla con 1 (salida en `verification/4.2-tactil-forzado.txt`).
- [x] 4.3 Preparar `portfolio_relook_f2_check` (`prisma:deploy`, `SEED_DISPOSABLE_DB=1 npm run seed:example`, `admin:bootstrap` con credenciales de prueba generadas para la sesión) con la API en un puerto libre y la imagen de `frontend/Dockerfile`; correr `a11y:check` con panel y `A11Y_CHECK_PROFILE=ejemplo-backend`, y otra vez sobre una base sembrada con `npm run seed`. Verificar: las dos salen con 0, sin violaciones `serious`/`critical`, sin problemas de contorno ni de tamaño táctil; salidas en `verification/4.3-a11y-*.txt`.
- [x] 4.4 `perf:check` con `PERF_CHECK_RUNS=5 PERF_CHECK_MIN_PERFORMANCE=85` (como el CI) y otra corrida con `PERF_CHECK_SCREEN_WIDTH=375`, en la misma máquina que 0.1. Verificar: salen con 0; CLS ≤ 0,1 en todas las páginas y LCP a 375 px sin regresión de más del 10 % frente a 0.1; comparación en `verification/4.4-perf.txt`.
- [x] 4.5 `PRINT_CHECK_DISPOSABLE_DB=1 npm run print:check` en A4 y Letter contra una base sembrada con `npm run seed`. Verificar: sale con 0, una hoja por caso y contraste ≥ 4,5:1; salida en `verification/4.5-print.txt`.

## 5. App real y manual

- [x] 5.1 Recorrer **TC-72** en Chrome contra la app de 4.3: zoom 200 % y 500 % en una ventana de 1280 px (h1 en píxeles del dispositivo y `scrollWidth` igual a `clientWidth`), 375 × 812 con emulación táctil (tamaño de los disparadores), escala `large` desde el customizador (sin guardar) y vista de impresión. Verificar: transcripción en `verification/5.1-tc72.txt`; si algo difiere del caso, corregir el texto del manual.
- [x] 5.2 `docs/MANUAL.md`: **TC-72** (sección 2, después de TC-71), C5 (escala fluida y `typography.scale`) y R8 (la hoja no cambia); fila de TC-72 en la suite (§ 6). Verificar: revisión del diff.
- [x] 5.3 `capture-manual.mjs` suma `tc72-zoom-200` (`/ejemplo-backend` con zoom 200 % por `Emulation.setPageScaleFactor` o `deviceScaleFactor`, según lo que el script ya use); correr `manual:capture` con `--only` sobre la captura nueva y las de la vista pública (las del panel no; D10). Verificar: imágenes en `docs/manual/`, cada una ≤ 150 KB y el total ≤ 8 MB.
- [x] 5.4 `docs/manual/index.html` alineado (caso TC-72, índice, imagen y C5/R8). Verificar: `npm run manual:check` verde e `index.html` ≤ 1 MB.
- [x] 5.5 `docs/CHANGELOG.md` (entrada del change). Verificar: revisión del diff.

## 6. Cierre

- [x] 6.1 `frontend/`: `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`, `npm run perf:budget` (≤ 155 KB gzip, un solo JS de módulo; diferencia con 0.1 anotada) y `npm run manual:check`; `backend/`: `npm run openapi:export` sin diferencias. Verificar: todo verde; salida en `verification/6.1-cierre.txt`.
- [x] 6.2 `npx --no-install openspec validate relook-typography-and-controls --strict` y `npx --no-install openspec validate --all --strict`, sin «Archive would refuse» y sin fallas nuevas respecto de la base. Verificar: salida en `verification/6.2-validacion.txt`.
- [x] 6.3 `git diff --stat <base> -- backend frontend/package.json frontend/Caddyfile .github` vacío (D8), la base `portfolio` del owner sin escrituras y `portfolio_relook_f2_check` borrada. Verificar: nota en `verification/6.3-alcance.txt`.
- [x] 6.4 `docs/relook/PROPUESTA-RELOOK.md`: marcar la fila **F2** del «Plan por fases» como hecha (con el change y la fecha), anotar en «Supuestos sin verificar» el CLS medido a 375 px (D9) y confirmar en «Decisiones del owner (2026-12-26)» las respuestas registradas por la F1 (pregunta 1 aprobada con F1 a F3; pregunta 2, F0 aparte y después; preguntas 3 a 5 abiertas), agregándolas si la F1 no se fusionó todavía. Verificar: revisión del diff.
- [x] 6.5 Al archivar, `CLAUDE.md` § Roadmap suma la línea: `- [x] \`relook-typography-and-controls\` — F2 del re-look: escala fluida \`--t-step-*\` solo en pantalla, nada por debajo de 0,75rem (test estático), \`--t-control-h\` (40 px, 44 en táctil) en botones, campos, selects y pestañas, barra pública de 44 px, tope de CLS en \`perf:check\` y objetivos táctiles en \`a11y:check\`; solo frontend (archivado AAAA-MM-DD)`. Verificar: revisión del diff del archivado.
