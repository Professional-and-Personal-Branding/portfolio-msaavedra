# relook-motion — Movimiento del re-look (F4)

> Fase **F4** de `docs/relook/PROPUESTA-RELOOK.md` («Plan por fases», «Lenguaje visual» → Movimiento, objeción O-1). El owner decidió el 2026-12-28 hacerla **ahora, antes del deploy 1.0.0** (preguntas 3 y 5). Segundo de tres changes en orden: después de `adopt-browser-support-policy`, cuya política y cuyo check aplica, y antes de `relook-view-transitions` (F5), que se apila sobre su rama. No materializa una fase de `docs/SPECS-POR-FASE.md`: es pulido de `web-performance` y `runtime-theming`. Caso de prueba reservado: **TC-75**.

## Why

Verificado contra el código de esta punta (`73925e9`):

- **La entrada de las secciones siempre descarga JS.** `MotionSection` (`motion-section.tsx:38`) importa `entrance-animation`, que trae `inView` de `motion` y `animate` de `motion/mini` (`entrance-animation.ts:1-2`), en todos los navegadores. Pasa también en los que pueden animar la entrada solo con CSS (`animation-timeline: view()`).
- **El estado oculto es estático y depende del JS.** `theme.css:303` declara `[data-motion='on']:not([data-motion-entered]) { opacity: 0; transform: translateY(20px) }`. La sección solo aparece cuando `animateOnEnter` le pone `data-motion-entered` (`entrance-animation.ts:27`).
- **El CSS que propuso el panel tiene dos fallas sobre ese estado.** La primera ya la había anotado el panel como O-1; la segunda se confirmó en el código:
  - el keyframe de la propuesta solo funciona con `to` explícito (O-1);
  - anima `translate`, que es una propiedad distinta de `transform`, así que el `translateY(20px)` de la regla estática quedaría aplicado para siempre y las secciones correrían 20 px.
- **El movimiento no tiene tokens.** La duración vive en una constante de JS (`ENTRANCE_DURATION = 0.55`, `entrance-animation.ts:6`), la curva es `'easeOut'` y `surface-card` usa `150ms` literal (`theme.css`). No hay `--t-dur-*` ni `--t-ease-*`.
- **El ahorro del chunk de `motion` es un supuesto sin verificar** de la propuesta («Supuestos sin verificar»), y se mide en esta fase.

## What Changes

- **Dos ramas decididas al renderizar** (D1): `MotionSection` pone `data-motion` en `off`, `scroll` u `on`.
  - `off`: animaciones apagadas por el tema o por `prefers-reduced-motion`.
  - `scroll`: `CSS.supports('animation-timeline: view()')` da verdadero. La entrada es solo CSS y el módulo de animación no se pide.
  - `on`: sin soporte. Se importa `entrance-animation` (`motion` y `motion/mini`) como hoy.
- **Entrada scroll-driven sin estado oculto estático** (D2). Dentro de `@supports (animation-timeline: view())` y de `@media screen and (prefers-reduced-motion: no-preference)`, `[data-motion='scroll']` anima `t-enter` con `animation-timeline: view()`, `animation-range: entry 0% entry 40%` y `fill-mode: both`. El keyframe declara `from` y `to` explícitos (`opacity` y `translate`). La regla oculta de `theme.css:303` sigue solo para `on`: si la animación no se aplica, la sección `scroll` queda visible.
- **Tokens de movimiento** (D3): `--t-dur-fast` (120 ms), `--t-dur-base` (200 ms × `--t-motion`), `--t-dur-slow` (450 ms × `--t-motion`), `--t-ease-out` y `--t-ease-in-out`.
  - Se declaran en `:root, [data-theme]`, como la escala tipográfica, para que `var(--t-motion)` se resuelva en el contenedor del tema.
  - `@theme inline` los expone como `ease-theme-out` y `ease-theme-in-out`.
  - `surface-card` y la rama `on` los usan. La rama `on` pasa de 550 a 450 ms, con un test que ata la constante de JS al token.
- **Nada en impresión ni con movimiento reducido** (D4): la regla de `@media print` cubre `[data-motion]` en sus dos valores animados (opacidad 1, sin desplazamiento y sin animación).
- **Medición del ahorro** (D5): el tamaño gzip del chunk de la entrada, y la comprobación de que en Chrome (con soporte) no se pide. Se registra en `verification/` y en «Supuestos sin verificar» de la propuesta.
- **Manual** (D6): **TC-75 — La entrada de las secciones acompaña el desplazamiento y nunca deja contenido oculto**. Sin capturas.

## Non-goals

- **View transitions entre perfiles**: es la F5 (`relook-view-transitions`).
- **Escalonar las tarjetas dentro de una sección.** La prop `delay` de `MotionSection` no tiene ningún llamador (`git grep "delay=" frontend/src/shared/components/portfolio` vacío); sigue en la rama `on` y la rama `scroll` la ignora.
- **Retirar `motion` del proyecto**: sigue en el stack y es el respaldo.
- **El panel.** `panel-motion.spec.ts` sigue mandando (150 ms o menos y `motion-reduce:transition-none`). Los tokens nuevos quedan disponibles, pero el panel no se migra acá.
- **Cambiar `content-visibility`**: lo deja en regla `adopt-browser-support-policy`.
- **Backend, contrato, CSP y CI.**

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `web-performance`: «Animación de entrada sin remontar» pasa a tener dos ramas (CSS scroll-driven o Motion), y la entrada no carga JS donde hay soporte.
- `runtime-theming`: tokens de movimiento derivados de `--t-motion`.
- `platform-manual`: caso TC-75.

## Impact

- **Frontend:**
  - `src/themes/motion-section.tsx`, `motion-attributes.ts` (detección), `entrance-animation.ts` (duración y curva por token) y `theme.css` (tokens, keyframe, `@supports`, impresión, `surface-card`);
  - tests: `motion-section.test.tsx` (las dos ramas más `off`), `entrance-animation.test.ts` (duración del token) y `theme-css.spec.ts` (keyframe con `to`, bloque condicionado y tokens en `[data-theme]`).
- **Scripts:** ninguno cambia. `perf:budget` sigue igual (la entrada ya era diferida) y se usa para medir.
- **Docs:** `docs/MANUAL.md` y `docs/manual/index.html` (TC-75), `docs/CHANGELOG.md` y `docs/relook/PROPUESTA-RELOOK.md` (F4 hecha y supuesto medido).
- **Sin impacto en:** backend, contrato, base, CSP (`theme.css` es una hoja servida desde `'self'`; no se agrega `<style>` ni `style=` nuevos), `.github/workflows/ci.yml`.
- **Dependencias:** ninguna nueva.
