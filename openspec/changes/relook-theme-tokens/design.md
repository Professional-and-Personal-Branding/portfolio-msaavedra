# Design — relook-theme-tokens

## Context

Ver `proposal.md`. Estado verificado el 2026-12-26 sobre la punta de `feat/add-ai-translation-assist` (`3155e5e`), que ya trae los changes 1 a 15 del backoffice:

- **Derivados.** `themes/css-vars.ts` arma el mapa `--t-*` con `tokensToCssVars`. Ya deriva `--t-accent-ink`, `--t-success-ink`, `--t-danger-ink`, `--t-accent2-ink`, `--t-text-dim` y `--t-ring` con las funciones puras de `themes/contrast.ts` (`accentInk`, `textDim`, `mix`, `contrastRgb`). `SUCCESS = '#00bc7d'` y `DANGER = '#dc2626'` son constantes de ese archivo y no se emiten.
- **Superficies del acento.** `inkSurfaces(tokens, tint, amount)` devuelve `bg`, `bgSoft`, `card` y el tinte mezclado al `amount` sobre `bg` y `card` (10 % para el acento, 15 % para el verde). El rojo se valida solo contra los tres fondos.
- **`theme.css`.** `@theme inline` tiene `--color-success: #00bc7d`, `--color-destructive: #dc2626` y `--color-input: var(--t-border)`. `:root` define los defaults de `modern-dark` y no declara `color-scheme`.
- **Bordes medidos** (mezcla en sRGB, cuantizada a 8 bits, contra `bg`, `bgSoft` y `card`): `modern-dark` 1,23:1, `modern-light` 1,13:1, `minimal` 1,22:1, `elegant` 1,25:1, `corporate` 1,13:1 y `paper` 1,92:1. Con la mezcla hacia `text` se llega a 3:1 en el 31, 43, 41, 32, 44 y 23 % respectivamente (`#616979`, `#878e9b`, `#909093`, `#746f64`, `#888c95` y `#949494`). La tabla de la propuesta (`#636a7b`, 3,10:1, etc.) se midió con otra granularidad; la spec fija el umbral, no el valor.
- **`color-scheme`.** `ThemeProvider` pone `style={{ colorScheme: tokens.mode }}` en su `div`, y `theme-provider.test.tsx` lo verifica. `PrintableSheet` fija `colorScheme: 'light'` en la hoja. Hay cinco `ThemeProvider` en producción: la vista pública (`CuratedProfileView`), el 404 (`NotFoundPage`), el panel (`AdminShell`) y tres en `PreviewPanel` (uno dentro del `iframe` de Móvil).
- **Auditoría.** `check-a11y.mjs` ya mide el contraste del indicador de foco de cada control en el recorrido de teclado (≥ 3:1). No mide el contorno del control en reposo, y axe tampoco (solo mide texto).

## Goals / Non-Goals

**Goals:** que todo campo del sitio y del panel tenga un contorno de 3:1 o más con cualquier preset, override o la hoja de papel; que los estados salgan de variables y no de literales; que los tintes que va a usar la F3 estén validados antes de usarse; que el documento declare el esquema del tema. Sin tocar los tokens guardados.

**Non-Goals:** ver `proposal.md` § Non-goals.

## Decisions

### D1 — `--t-border-strong` se deriva en TS, mezclando `border` hacia `text`

`borderStrong(border, text, surfaces)` en `contrast.ts`: si `border` ya llega a 3:1 contra todas las superficies, devuelve `border`; si no, prueba la mezcla sRGB de `border` hacia `text` del 1 al 100 % y devuelve la primera que, cuantizada, llega a 3:1 contra `bg`, `bgSoft` y `card`. Conserva el tono del borde del tema y queda lo más cerca posible del original.

Alternativas descartadas:
- **`color-mix()` en CSS con un porcentaje fijo.** No se puede garantizar el 3:1 con overrides arbitrarios ni probar en Vitest lo que se pinta.
- **Un token guardado `borderStrong`.** Cambia el esquema `Theme.tokens` del backend y del seed, y obliga a que el owner elija un color que el sistema ya puede calcular.
- **Subir `--t-border` directamente.** Oscurece separadores y tarjetas que no son controles y cambia el aspecto de todo el sitio.

### D2 — Respaldo cuando la mezcla no alcanza

Si ninguna mezcla llega (por ejemplo, un override con `text` igual a `bg`), se elige entre `text`, `#0a0e1a` y `#ffffff` el de mayor contraste mínimo contra las tres superficies. Contra un solo fondo opaco, blanco o casi negro siempre dan 4,5:1 o más; el respaldo solo puede quedar corto si `bg`, `bgSoft` y `card` mezclan claros y oscuros, caso que `contrast.spec` documenta como límite conocido con el mejor valor posible. `paper` no necesita el respaldo (llega en el 23 %).

Alternativa descartada: **devolver `border` y avisar en consola.** Deja el campo invisible justo en el caso que el respaldo tiene que cubrir (O-8).

### D3 — Los tintes se calculan en hex, no con `color-mix` en oklab

`--t-accent-tint` es la mezcla sRGB del acento al 12 % sobre `card`, y `--t-surface-raised` la de `card` al 8 % hacia `text`, las dos cuantizadas a hex en `css-vars.ts`. Así el color que se valida es exactamente el que se pinta. Se suman a las superficies de `--t-accent-ink` (tinte y elevada), `--t-success-ink`, `--t-danger-ink` y `--t-text-dim` (elevada).

Alternativa descartada: **`color-mix(in oklab, …)` en `theme.css`**, como en la propuesta. El panel del re-look ya refutó que hubiera un desvío entre sRGB y oklab que justificara oklab (Tailwind compone en sRGB), y un tinte calculado en CSS no se puede validar en los tests.

Efecto: algunos `*-ink` pueden moverse uno o dos puntos de luminosidad para cumplir también sobre la superficie elevada. El escenario «`#38bdf8` sin cambios» de `web-accessibility` se mantiene (mide 6,3:1 contra la elevada de `modern-dark`) y queda como prueba de regresión.

### D4 — `--t-success` y `--t-danger` son constantes emitidas, no tokens

Se emiten desde `SUCCESS` y `DANGER` en cada tema, sin agregarlos a `Theme.tokens`. El tono del estado no es una elección de marca del owner; lo que depende del tema es su derivado legible (`*-ink`), que ya existe.

Alternativa descartada: **sumarlos al esquema de tokens.** Cambia el contrato con el backend para un color que ningún perfil personaliza.

### D5 — `color-scheme` del documento por una prop explícita del `ThemeProvider`

`ThemeProvider` suma `documentColorScheme?: boolean`. Con `true`, un efecto fija `document.documentElement.style.colorScheme = tokens.mode` y lo restaura al desmontar. Lo usan `CuratedProfileView`, `NotFoundPage` y `AdminShell`; los `ThemeProvider` de `PreviewPanel` no, para que el preview de un perfil claro no cambie el esquema del panel. `theme.css` declara `color-scheme: dark` en `:root` para el primer pintado, igual que los demás defaults de `modern-dark`. El `div` sigue declarando su propio `color-scheme`, así los previews siguen teniendo controles nativos del esquema correcto.

Alternativas descartadas:
- **`<meta name="color-scheme" content="dark light">` en `index.html`.** Es el genérico que la objeción O-7 descarta: deja al navegador elegir y no sigue al tema.
- **Que todo `ThemeProvider` toque el documento.** Los tres del constructor pelearían con el del panel.

### D6 — Solo los controles usan el borde fuerte

`--color-input` pasa a `--t-border-strong`. `--color-border` (separadores, tarjetas, `surface`, `chip`) queda en `--t-border`: WCAG 1.4.11 aplica a los componentes de interfaz, no a la decoración, y el re-look busca campos que se vean, no un sitio más pesado. La utilidad `border-border-strong` queda disponible para la F3 (ítem activo del menú, pestañas).

### D7 — `a11y:check` mide el contorno de los controles en reposo

En cada página auditada, después de axe, el script mide cada control visible (`input` salvo `hidden`, `checkbox` y `radio` nativos ocultos; `textarea`; `[role="combobox"]`; `[role="checkbox"]`; el riel de `[role="switch"]`): el color de su borde (o del riel, en el switch) contra el primer fondo opaco de sus ancestros. Un control por debajo de 3:1 es un problema y el script sale con 1, con el selector y la razón en el reporte. Se excluyen los controles deshabilitados (WCAG los exime) y los que no tienen borde porque su relleno ya contrasta 3:1 (botones primarios).

Alternativa descartada: **confiar solo en `contrast.spec`.** Valida el token, pero no encuentra un control que pinte su contorno con `border-border` en lugar de `border-input`.

### D8 — Un test estático impide colores literales en `@theme inline`

`themes/theme-css.spec.ts` lee `theme.css`, aísla el bloque `@theme inline` y falla si encuentra un hex, `rgb(`, `hsl(` u `oklch(` literal. Los defaults de `:root` quedan permitidos (son el primer pintado de `modern-dark`).

### D9 — Manual: TC-71 y una captura

**TC-71 — Los campos se ven con cualquier tema**: el formulario de token de un perfil `PROTECTED` del ejemplo con `?theme=modern-light` y `?theme=modern-dark`, el login del panel y un diálogo de alta, con la medición de `a11y:check` como evidencia. Captura nueva `tc71-campos-visibles` (el formulario de token con `modern-light`). B1 menciona el contorno de los campos y R5 explica que el borde de los controles se deriva y no se elige.

### D10 — Solo frontend

El backend no valida ni deriva colores: `mergeThemeTokens` solo hace el merge y la vista pública recibe los tokens ya combinados. Todo derivado vive en el cliente, como los de `web-accessibility`. No hay nada que respetar de Clean Architecture en el backend porque no se toca.

## Risks / Trade-offs

- **Los `*-ink` cambian un poco** al sumar superficies → la prueba de regresión del acento por defecto y el recorrido de `a11y:check` con los acentos de los perfiles lo cubren; los valores no se guardan.
- **El riel del switch apagado se ve más oscuro** (usa `bg-input`) → es el efecto buscado (1.4.11); se revisa en la captura de TC-71 y en `a11y:check`.
- **Un control que pinta su borde a mano** queda por debajo de 3:1 → lo encuentra la medición de D7 y se corrige en este mismo change (tarea 3.3).
- **El respaldo de D2 no siempre llega a 3:1** con fondos de gris medio → límite documentado; no hay preset ni perfil así.
- **`color-scheme` del documento en la vista Móvil del constructor** → fuera de alcance; el `iframe` conserva su manejo.

## Migration Plan

Sin migración de datos: ningún token guardado cambia. Se despliega con el frontend; volver atrás es revertir el PR.

## Open Questions

Ninguna bloqueante. La política de navegadores (pregunta 4 del re-look) sigue abierta: este change no usa nada fuera de Baseline Widely available (supuesto: se respeta el destino por defecto de Vite 8 y los mínimos de Tailwind 4, que es lo único que rige hoy).
