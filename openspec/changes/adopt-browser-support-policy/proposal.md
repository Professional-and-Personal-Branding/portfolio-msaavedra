# adopt-browser-support-policy — Política de navegadores

> Pregunta 4 de `docs/relook/PROPUESTA-RELOOK.md`, respondida por el owner el 2026-12-28: **se adopta la política de navegadores propuesta** («Condiciones y supuestos» de la propuesta) y va a `CLAUDE.md` y a `browserslist`. Primero de tres changes en orden, antes del deploy 1.0.0: este, `relook-motion` (F4) y `relook-view-transitions` (F5). Sale de `main`. No materializa una fase de `docs/SPECS-POR-FASE.md`: es una convención transversal del frontend, condición común de todos los candidatos del re-look. Sin caso de prueba en el manual.

## Why

Verificado contra el código de esta punta (`73925e9`):

- **No hay ninguna política declarada.** `frontend/package.json` no tiene `browserslist`, no existe `.browserslistrc` y `frontend/vite.config.ts` no fija `build.target`. El destino real lo deciden dos valores por defecto que nadie eligió:
  - Vite 8.2.2 transpila para `'baseline-widely-available'` (en su código: `chrome111`, `edge111`, `firefox114`, `safari16.4`, `ios16.4`);
  - Tailwind 4 pasa su CSS por Lightning CSS con `safari 16.4`, `firefox 128` y `chrome 111` (`@tailwindcss/node`).
- **Cada change decide por su cuenta.** La «Open Question» de `relook-components` dice que no se usa nada más nuevo que Widely available «supuesto: el destino por defecto de Vite 8 y los mínimos de Tailwind 4». La F4 (scroll-driven) y la F5 (view transitions) usan funciones Newly available, y la F2 ya puso `font-size-adjust` detrás de `@supports` (`theme.css:220`) sin una regla escrita que lo pida.
- **Hay un uso Newly available sin detección.** `MotionSection` aplica `content-visibility: auto` con una clase arbitraria de Tailwind (`motion-section.tsx:18`). Hoy no rompe nada, porque el navegador que no la conoce la ignora, pero la política adoptada pide `@supports` o detección para todo lo Newly available.

## What Changes

- **`browserslist`** en `frontend/package.json` (D1): `["baseline widely available", "not firefox < 128"]`. Hoy resuelve a Chrome y Edge 125, Firefox 128 y Safari 17.5 (también en iOS). La exclusión respeta el piso de Tailwind 4 mientras la consulta de Baseline no lo supere.
- **`build.target` explícito** en `frontend/vite.config.ts` (D2): `'baseline-widely-available'`, igual que el valor por defecto, pero ya como decisión escrita y con un comentario que remite a la política.
- **Test de coherencia** `frontend/src/themes/browser-support.spec.ts` (D2):
  - el piso que resuelve `browserslist` no es más bajo que el destino de Vite ni que el piso de Tailwind 4;
  - la consulta es la declarada.

  `browserslist` pasa a ser `devDependency` directa: hoy solo llega como dependencia transitiva de `eslint-plugin-react-hooks`.
- **Check de funciones Newly available** `frontend/src/themes/browser-support-usage.spec.ts` (D3): un test estático, en la misma línea que `gradient-usage.spec.ts` y `panel-motion.spec.ts`. Recorre el CSS propio (`src/**/*.css`) y las propiedades arbitrarias de Tailwind en `src/**/*.tsx`. Falla si una propiedad, función o pseudo-elemento de una lista curada de funciones Newly available aparece fuera de un `@supports` que la pruebe (o de la variante `supports-[…]:` de Tailwind). Además, todo `startViewTransition` del código propio tiene que ir con detección.
- **El código actual queda en regla** (D4): `content-visibility` y `contain-intrinsic-size` de `MotionSection` pasan a la variante `supports-[content-visibility:auto]:`. `font-size-adjust` ya cumple. `text-wrap: pretty` (Limited) y `field-sizing` (Limited) quedan como mejora que no rompe nada.
- **`CLAUDE.md`** (D5): una subsección «Política de navegadores» en «Convenciones de código», con la tabla adoptada, la consulta de `browserslist` y los dos tests, más una línea en «Decisiones tomadas».
- **`docs/relook/PROPUESTA-RELOOK.md`**: la sección «Decisiones del owner (2026-12-28)» y el estado actualizados. Ya se escribieron junto con este change.

## Non-goals

- **Auditar el CSS que genera Tailwind** o el de las dependencias: el check solo mira el código propio. El CSS de Tailwind ya respeta su propio piso.
- **Clasificar todo el catálogo de Baseline.** La lista del check es curada: arranca con los ejemplos de la tabla adoptada más lo que hoy usa el código, y crece cuando un change use una función nueva (D3).
- **Polyfills** o builds diferenciados (`@vitejs/plugin-legacy`). La política no promete nada para los navegadores que quedan debajo del piso.
- **Un aviso de navegador no soportado** en la interfaz.
- **El manual HTML** (`docs/manual/index.html`): es documentación, no la app.
- **Backend**: sin cambios.

## Capabilities

### New Capabilities

- `browser-support`: destino de navegadores declarado y coherente con el build, y funciones Newly available usadas solo con detección.

### Modified Capabilities

Ninguna.

## Impact

- **Frontend:**
  - `package.json` (`browserslist` y `browserslist` como `devDependency`) y `package-lock.json`;
  - `vite.config.ts` (`build.target`);
  - `src/themes/motion-section.tsx` (clase con `supports-[…]:`);
  - dos tests nuevos en `src/themes/` y el ajuste de `motion-section.test.tsx`, que hoy verifica la clase `[content-visibility:auto]`.
- **Docs:** `CLAUDE.md`, `docs/relook/PROPUESTA-RELOOK.md` (ya actualizado) y `docs/CHANGELOG.md`.
- **Sin impacto en:** backend, contrato, base, CSP, `.github/workflows/ci.yml` (los dos tests corren dentro de `npm run test` del frontend), `perf:budget` (no cambia JS) ni el manual.
- **Dependencias:** `browserslist` pasa a ser directa. Ya está en el árbol: 4.28.9, con `baseline-browser-mapping` 2.11.21.
