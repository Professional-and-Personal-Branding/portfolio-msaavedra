# restyle-admin-shell-and-components — Tema, barra lateral y componentes del panel

> Change **16 de 16** del plan del backoffice (`docs/backoffice/PROPUESTA-BACKOFFICE.md` § 4.2 «Lenguaje visual del panel», § 5 fila 16 y § 6). Decisiones del owner que lo rigen: **P6 = A** (`admin-light` y `admin-dark` por `prefers-color-scheme`, con conmutador por cookie; nunca localStorage) y **P3 = A** (se mantiene D25: Integraciones sin ítem en la navegación), ambas del 2026-12-23 (§ 9); y del 2026-12-26, la dirección del re-look aprobada (pregunta 1) con la F0 como change aparte (pregunta 2). Va **después** de `relook-theme-tokens` (F1), `relook-typography-and-controls` (F2) y `relook-components` (F3) y sale de la rama de la F3 después de su merge. No materializa una fase de `docs/SPECS-POR-FASE.md`: es pulido de la Fase 5. Caso de prueba reservado: **TC-70**.

## Why

Verificado contra el código de esta punta (`3155e5e`), más lo que entregan F1 a F3:

- **E1 — El panel solo existe en oscuro y atado a un preset público.** `AdminShell.tsx` monta `<ThemeProvider presetSlug="modern-dark">`: si el preset público cambia, cambia el panel, y no hay versión clara.
- **E9 — Navegación horizontal de nueve ítems.** La barra entra recién desde `xl` (con `px-1.5` para que quepa) y por debajo todo va al menú lateral. El activo se marca solo con color (`bg-brand/15 text-brand-ink`).
- **E2 — Objetivos táctiles de 32 y 24 px.** La F2 llevó `default`, `icon` y `lg` a `--t-control-h`, pero `sm`, `xs`, `icon-sm` e `icon-xs` (la mayoría de los botones de las filas del panel) siguen en 32 y 24 px.
- **E12 — Degradados como estado.** El tag activo del constructor (`bg-brand-gradient`), las cifras del Dashboard (`text-gradient`) y las barras por día (`bg-brand-gradient`).
- **E6 — Dashboard sin jerarquía.** Tres avisos sueltos (postulaciones, integraciones e IA), tres tarjetas con cifras en degradado, «Idiomas» como KPI y las tablas que más importan (**Por enlace**, **Por portal**) al final.
- **E11 — Postulaciones no apilable.** Su tabla se desplaza en horizontal en el teléfono.
- **E4 — El customizador permite combinaciones ilegibles.** No muestra contraste, `FONTS` (`Inter`, `Poppins`, `Georgia`, `Playfair Display`, `JetBrains Mono`) no coincide con `themes/fonts.ts` (que también carga `Lora` y `Merriweather`), el radio es texto libre y la etiqueta de cada color no está asociada a su campo.

## What Changes

- **Solo frontend, más el workflow de CI** (D11). Sin cambios en `backend/`, la base, `openapi.json` ni la CSP. Todo vive en el chunk del panel salvo `--t-control-h-sm` (en `theme.css`) y el tamaño de `Button`/`Select` `sm`, que la vista pública ya no usa desde la F2.
- **Tema propio del panel** (D1, D2): `admin-light` y `admin-dark` en `themes/presets/admin.ts` (fuera de `THEME_PRESETS` y del catálogo de la API). Sin preferencia guardada, sigue `prefers-color-scheme` y sus cambios en vivo; el menú **Cuenta** suma «Tema del panel: Sistema / Claro / Oscuro», que guarda la cookie `admin_theme` (`Path=/admin`, `SameSite=Strict`, un año, `Secure` con HTTPS). Nunca `localStorage`. Cubre el login.
- **Barra lateral** (D3): desde `lg`, agrupada en Dashboard, **Contenido** (Portada, Experiencias, Skills, Formación, Proyectos), **Distribución** (Perfiles curados, Postulaciones), **Calidad** (Revisión, con su contador) y **Sistema** (Cuenta). Integraciones no suma ítem (D25, P3). El activo lleva `aria-current="page"`, una barra de 3 px y peso de texto. Colapsable a íconos (cookie `admin_nav`), con tooltip y nombre accesible. Por debajo de `lg`, el mismo árbol en el menú lateral. Un solo ancho de contenido.
- **`--t-control-h-sm`** (D4): 2rem (y su par `--t-control-h-xs`, 1,5rem); los dos en 2,75rem con `pointer: coarse` en pantalla, para `sm`, `xs`, `icon-sm`, `icon-xs` y `Select` `sm`. Se mide a 375 px en Perfiles y Postulaciones.
- **Sin degradados como estado** (D5): el tag activo del constructor con tinte, borde fuerte y `Check`; cifras y barras en color sólido con `tabular-nums`; se borra la utilidad `text-gradient` y la regla estática de la F3 se extiende a todo `src/` (el degradado queda solo en el ícono de marca del login y del formulario de token). Transiciones del panel de 150 ms o menos, apagadas con `prefers-reduced-motion`.
- **Dashboard con jerarquía** (D6): una sola franja de avisos (postulaciones, integraciones e IA), «Para hacer hoy» debajo, `KpiTile` sólidos («Visitas atribuidas» reemplaza a «Idiomas»), **Por enlace** y **Por portal** juntas y arriba, **Por perfil** con `RankBar`, origen, idioma y tipo en un bloque «Detalle», «¿Cómo se cuenta?» como `<details>` y, con más de 45 días, barras por semana.
- **Tabla de Postulaciones apilable** (D7): `caption` y `stackBelow` de la F3, sin `regionLabel` (sus filas tienen controles).
- **Customizador** (D8): insignia de contraste por color con su pareja crítica (`themes/contrast.ts`, con ícono y texto, sin bloquear el guardado), fuentes desde una lista exportada por `themes/fonts.ts`, radio como `Select` en rem que conserva un valor guardado fuera de la lista y etiqueta de color con `htmlFor`.
- **Auditoría y CI** (D9, D10): `a11y:check` suma `A11Y_CHECK_PANEL_THEME` (`dark` por defecto, `light`) y `A11Y_CHECK_SCOPE=admin`, entradas nuevas del panel (`admin-tema-claro`, `admin-nav-colapsada`, `admin-customizador-contraste`, `admin-postulaciones-movil`) y la medición de 44 px extendida al panel en móvil. `web-quality` suma la pierna **`a11y-admin-light`** (datos de ejemplo, solo el panel, tema claro); las piernas `a11y` y `a11y-example` auditan el panel en `admin-dark` de forma explícita.
- **Pruebas**: se reescriben `AdminLayout.responsive.test.tsx` y `AdminShell.a11y.test.tsx` por rol (barra lateral, grupos, colapso, `aria-current`, tema y cookie) y se ajustan `AdminShell.test.tsx`, `DashboardPage.test.tsx`, `ApplicationsPage.test.tsx` y las del customizador.
- **Manual** (D12): **TC-70 — Tema del panel y barra lateral**, §1, B1, B2, B11, B14 y B15 actualizados, dos capturas nuevas y **todas** las del panel regeneradas.

## Non-goals

- **F0** (CSP, reemplazo de sonner, fuentes alojadas): change aparte, después. El Toaster no se re-tematiza; sigue subiendo por encima de la barra fija.
- **F4 a F6** del re-look (movimiento, view transitions, modo «Semillas» en OKLCH): esperan las preguntas 3 a 5. Las insignias de contraste son el adelanto barato de la F6 que prevé la § 4.2, no el modo «Semillas».
- **Integraciones en la barra** (P3 = A, D25) y **paleta Ctrl/Cmd+K** (P4 = A).
- **`?panelTheme=` en la URL**: la P6 pide cookie; la auditoría pone la cookie desde el navegador (D9).
- **Temas guardables** (P8 = A).
- **Cambiar los presets públicos** o el tema de los perfiles: el preview del constructor sigue con el tema del perfil.

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `admin-backoffice-shell`: estructura del panel con barra lateral y tema propio; preferencia en cookie; controles compactos con objetivo táctil; sin degradados como estado; tabla de Postulaciones apilable.
- `admin-analytics-dashboard`: jerarquía del Dashboard y serie por semana en rangos largos.
- `theme-customizer`: contraste en vivo, fuentes alineadas, radio en rem y etiquetas asociadas.
- `web-accessibility`: auditoría del panel con cada variante del tema y objetivos táctiles de 44 px en el panel.
- `web-performance`: pierna de `web-quality` por variante del tema del panel.
- `platform-manual`: caso TC-70.

## Impact

- **Frontend:** `themes/presets/admin.ts` (nuevo), `themes/theme.css` (`--t-control-h-sm`, sin `text-gradient`), `themes/theme-provider.tsx` (prop de tokens y nombre), `themes/fonts.ts` (lista exportada), `shared/components/ui/{button,select}.tsx`, `features/backoffice/shared/{AdminShell,admin-theme,admin-nav,KpiTile,RankBar}.tsx` (algunos nuevos), `features/backoffice/dashboard/*`, `features/backoffice/applications/ApplicationsPage.tsx`, `features/backoffice/curated-profiles/ProfileBuilderPage.tsx` (tag activo), `features/backoffice/theme-customizer/ThemeCustomizerPanel.tsx` y `theme-draft.ts`. Pruebas: las listadas en What Changes, más `gradient-usage.spec.ts` extendida y tests nuevos del tema del panel, `KpiTile`, `RankBar` y la serie semanal.
- **Scripts:** `frontend/scripts/check-a11y.mjs` y `frontend/scripts/capture-manual.mjs`.
- **CI:** `.github/workflows/ci.yml`, job `web-quality`: una pierna nueva `a11y-admin-light` y `A11Y_CHECK_PANEL_THEME` explícito en las piernas de accesibilidad. Es el único cambio del workflow en los cuatro changes del re-look.
- **Docs:** `docs/MANUAL.md`, `docs/manual/index.html`, `docs/CHANGELOG.md`, `docs/backoffice/PROPUESTA-BACKOFFICE.md` (fila 16) y `docs/relook/PROPUESTA-RELOOK.md`.
- **Sin impacto en:** backend, contrato, CSP, `perf:budget` (todo en el chunk del panel; se confirma) y la vista pública (más allá de `--t-control-h-sm`, que no usa).
- **Dependencias:** ninguna nueva.
