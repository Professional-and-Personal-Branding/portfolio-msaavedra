# relook-theme-tokens — Tokens del re-look (F1)

> Fase **F1** de `docs/relook/PROPUESTA-RELOOK.md` («Plan por fases»). El owner aprobó la dirección «shadcn/ui re-tematizado» el 2026-12-26 (pregunta 1) y decidió que la **F0** (CSP sin `'unsafe-inline'`, reemplazo de sonner y fuentes) va como change aparte, después (pregunta 2). Primero de cuatro changes en orden: este, `relook-typography-and-controls` (F2), `relook-components` (F3) y `restyle-admin-shell-and-components` (change 16 del backoffice). No materializa una fase de `docs/SPECS-POR-FASE.md`: es pulido posterior a la Fase 6, sobre la capacidad `runtime-theming` de la Fase 4. Caso de prueba reservado: **TC-71**.

## Why

El diagnóstico del re-look, verificado contra el código de esta punta (`3155e5e`):

- **Bordes de campos invisibles.** `theme.css` mapea `--color-input` a `--t-border`, que mide entre 1,13 y 1,25:1 contra `bg`, `bgSoft` y `card` en los cinco presets (y 1,92:1 en la hoja de papel). WCAG 1.4.11 pide 3:1 o más para el contorno de un control. Es el problema más serio del re-look y lo marcaron los tres jueces.
- **Colores de estado literales.** `@theme inline` escribe `--color-success: #00bc7d` y `--color-destructive: #dc2626`, aunque el propio archivo dice que no se escriben colores literales fuera de `presets/`. Las constantes `SUCCESS` y `DANGER` ya viven en `css-vars.ts`, pero no se emiten como variables.
- **Tintes sin validar.** `inkSurfaces` valida `--t-accent-ink` contra el acento al 10 % sobre `bg` y `card` (el `bg-brand/10` actual), pero el re-look suma un tinte de acento y una superficie elevada (menús y diálogos) que todavía no existen ni se validan (objeción O-3).
- **`color-scheme` solo en el contenedor.** El `ThemeProvider` ya pone `colorScheme: tokens.mode` en su `div`, pero el documento (`<html>`) no declara ninguno: la barra de desplazamiento de la página y el lienzo fuera del contenedor siguen en claro con un tema oscuro (objeción O-7).

## What Changes

- **Solo frontend** (D10). Sin cambios en `backend/`, la base, `Theme.tokens`, `openapi.json` ni `api.d.ts`. Todo lo nuevo es **derivado**: se calcula en `themes/css-vars.ts`, igual que `--t-accent-ink`, y nunca se guarda.
- **`--t-border-strong`** (D1, D2): mezcla de `border` hacia `text` en pasos de 1 % hasta llegar a 3:1 o más contra `bg`, `bgSoft` y `card`, con un respaldo para `paper` y para `themeOverrides` arbitrarios. `--color-input` pasa a `--t-border-strong` (inputs, textareas, selects, checkboxes y el riel de los switches) y se suma la utilidad `border-border-strong`. `--t-border` no cambia: sigue para separadores y tarjetas (D6).
- **`--t-success` y `--t-danger`** emitidos desde `SUCCESS` y `DANGER` (D4); `@theme inline` deja de tener colores literales y un test lo impide (D8).
- **`--t-accent-tint` y `--t-surface-raised`** (D3): calculados en hex en `css-vars.ts`, con sus utilidades `bg-brand-tint` y `bg-surface-raised`. Entran en las superficies contra las que se validan `--t-accent-ink`, `--t-success-ink`, `--t-danger-ink` y `--t-text-dim`. Este change los emite y los valida; los adopta la F3.
- **`color-scheme` del documento según el modo** (D5): `theme.css` declara `color-scheme: dark` en `:root` (el default es `modern-dark`) y el `ThemeProvider` raíz de la vista pública y del panel lo fija en `<html>` según `tokens.mode` con una prop explícita; los previews del constructor no lo tocan.
- **Pruebas** (D7): `contrast.spec` exige 3:1 o más para `--t-border-strong` en los cinco presets, en `paper`, con los 14 acentos de los perfiles y con overrides adversos; `css-vars.spec` cubre las variables nuevas. `a11y:check` suma una medición bloqueante: el borde de cada control visible (campo, combobox, checkbox y riel del switch) mide 3:1 o más contra su fondo.
- **Manual** (D9): **TC-71 — Los campos se ven con cualquier tema**, B1 y R5 actualizados y una captura nueva.

## Non-goals

- **F0**: CSP sin `'unsafe-inline'`, reemplazo de sonner, fuentes alojadas o retiradas. Change aparte, después (decisión del owner, pregunta 2).
- **F2 a F6**: escala tipográfica, alturas de controles, componentes, movimiento, view transitions y el modo «Semillas» del customizador. F2 y F3 son los changes siguientes; F4, F5 y F6 siguen esperando las preguntas 3 a 5.
- **Tema propio del panel** (`admin-light`/`admin-dark`) e insignias de contraste del customizador: change 16.
- **Cambiar los tokens guardados** o el esquema `Theme.tokens`: los ocho colores siguen igual en la base y en los presets.
- **`--t-shadow-*`, `--t-radius-sm/md`, `--t-step-*`, `--t-control-h` y `--t-dur-*`**: van con la fase que los usa (F2, F3 o F4).
- **El documento del `iframe` de la vista Móvil** del constructor: conserva su manejo actual en `frame-styles.ts`.

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `runtime-theming`: variables derivadas nuevas (`--t-border-strong`, `--t-success`, `--t-danger`, `--t-accent-tint`, `--t-surface-raised`), `@theme inline` sin literales y `color-scheme` del documento.
- `web-accessibility`: contorno de los controles con 3:1 o más y su medición en `a11y:check`; tinta del acento legible sobre el tinte y la superficie elevada.
- `platform-manual`: caso TC-71.

## Impact

- **Frontend:** `themes/css-vars.ts`, `themes/contrast.ts` (función de borde), `themes/theme.css`, `themes/theme-provider.tsx`, `features/curated-view/CuratedProfileView.tsx`, `features/curated-view/NotFoundPage.tsx` y `features/backoffice/shared/AdminShell.tsx` (la prop del documento); controles que hoy pintan su contorno con `border-border` en vez de `border-input` (los encuentra la medición nueva). Pruebas: `contrast.spec.ts`, `css-vars.spec.ts`, `theme-provider.test.tsx` y un test estático nuevo de `theme.css`.
- **Scripts:** `frontend/scripts/check-a11y.mjs` (medición de bordes) y `frontend/scripts/capture-manual.mjs` (captura de TC-71).
- **Docs:** `docs/MANUAL.md`, `docs/manual/index.html`, `docs/CHANGELOG.md` y `docs/relook/PROPUESTA-RELOOK.md` (F1 hecha y decisiones del owner).
- **Sin impacto en:** backend, base, contrato OpenAPI, CSP, `.github/workflows/ci.yml`, `perf:budget` (solo CSS y unas líneas de TS en el chunk del tema; se confirma con la corrida).
- **Dependencias:** ninguna nueva.
