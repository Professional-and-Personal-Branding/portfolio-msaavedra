# Design — adopt-browser-support-policy

## Context

El owner adoptó el 2026-12-28 la política de navegadores de `docs/relook/PROPUESTA-RELOOK.md` («Condiciones y supuestos»):

| Disponibilidad | Cómo se usa | Ejemplos de la propuesta |
|---|---|---|
| Baseline Widely available | Sin fallback | `:has`, container queries, `:user-invalid`, `color-mix`, `clamp` |
| Newly available | Solo con `@supports` o detección, y un fallback liviano | view transitions, scroll-driven, `light-dark()`, `font-size-adjust` |
| Limited | Solo como mejora que no rompe nada si falta | `text-wrap: pretty`, `meta text-scale`, anchor positioning, select personalizable |

Estado verificado:

- **Sin destino declarado.** No hay `browserslist` ni `.browserslistrc`, y `vite.config.ts` no fija `build.target`.
- **Vite 8.2.2** usa por defecto `'baseline-widely-available'`. En `node_modules/vite/dist/node`, `ESBUILD_BASELINE_WIDELY_AVAILABLE_TARGET` vale `["chrome111", "edge111", "firefox114", "safari16.4", "ios16.4"]`: es una foto fija tomada al publicar esa versión de Vite.
- **Tailwind 4** (`@tailwindcss/node`) optimiza con Lightning CSS para `safari 16.4`, `ios_saf 16.4`, `firefox 128` y `chrome 111`. Es su piso documentado: usa `@property` y `color-mix`.
- **`browserslist` 4.28.9** (transitiva, vía `@babel/helper-compilation-targets`) ya trae `baseline-browser-mapping` 2.11.21. Resolución medida hoy:
  - `baseline widely available` da Chrome y Edge 125, Firefox 127, Safari e iOS 17.5;
  - con `not firefox < 128`, Firefox pasa a 128.
- **Usos de funciones recientes en el código propio:**
  - `font-size-adjust`: ya va detrás de `@supports` (`theme.css:220`);
  - `content-visibility` y `contain-intrinsic-size`: clase arbitraria sin detección (`motion-section.tsx:18`);
  - `text-balance` y `text-pretty`: `Hero.tsx:39` y `:55`, `ExperienceTimeline.tsx:43`, `tooltip.tsx:38`;
  - `field-sizing`: `textarea.tsx:9`;
  - container queries: varios componentes;
  - `overscroll-behavior`: diálogos.
- **Antecedentes de tests estáticos:** `gradient-usage.spec.ts`, `panel-motion.spec.ts`, `type-scale-usage.spec.ts` y `status-color-usage.spec.ts` recorren `src/` con expresiones regulares y tienen casos sintéticos.

## Goals / Non-Goals

**Goals:**
- Un destino de navegadores escrito, que coincida con lo que el build produce.
- Que un uso Newly available sin detección se note en el CI y no en la revisión.
- Dejar en regla el código actual.

**Non-Goals:**
- Un linter general de compatibilidad.
- Polyfills.
- Revisar el CSS de terceros.

## Decisions

### D1 — `browserslist` con la consulta de Baseline y el piso de Tailwind

En `frontend/package.json`:

```json
"browserslist": ["baseline widely available", "not firefox < 128"]
```

- **La consulta nombra la política, no la copia.** «Baseline widely available» es literalmente la primera fila de la tabla. `baseline-browser-mapping` la resuelve contra la fecha, así que el piso sube solo y nunca baja.
- **La exclusión es por Tailwind.** Hoy la consulta incluye Firefox 127, y el CSS de Tailwind 4 pide Firefox 128. Cuando el piso de Baseline pase de 128, la exclusión queda inerte. No hace falta quitarla, pero puede quitarse.
- **Nadie la consume hoy en el build.** Vite no lee `browserslist` y Tailwind fija sus destinos. Es la declaración de la política y la entrada del test de D2. Si más adelante se suma una herramienta que la lea (Autoprefixer, Lightning CSS directo), ya está.

Alternativa descartada: **versiones fijas** (`chrome >= 125, …`). Son deterministas, pero se desactualizan sin que nadie lo note y dejan de decir «Widely available».

Alternativa descartada: **`.browserslistrc`**. Es un archivo más, y `package.json` ya concentra la configuración del frontend.

### D2 — `build.target` explícito y un test de coherencia

- `vite.config.ts` fija `build.target: 'baseline-widely-available'`, con un comentario que remite a la política de `CLAUDE.md`. Es el valor por defecto; escribirlo evita que un cambio de default en una major de Vite pase sin que nadie lo vea.
- `cssTarget` hereda de `target`, como hoy.

`src/themes/browser-support.spec.ts`:

1. **La consulta es la declarada.** Lee `package.json` y comprueba que `browserslist` es exactamente la de D1.
2. **El piso no es más bajo que el destino del build.** Resuelve la consulta con `browserslist` y toma la versión mínima de `chrome`, `edge`, `firefox`, `safari` e `ios_saf`. Cada una tiene que ser mayor o igual que:
   - el destino de Vite (`VITE_WIDELY_TARGET`, copiado de Vite 8.2.2 con su origen en un comentario);
   - el piso de Tailwind 4 (`TAILWIND_FLOOR`: `chrome 111`, `firefox 128`, `safari 16.4`).

   Si el piso queda por debajo, el build produciría JS o CSS que algún navegador declarado no entiende.
3. **Vite sigue en la major 8.** Lee `node_modules/vite/package.json` y exige la major 8. Al subir de major, el test falla a propósito para que se revise `VITE_WIDELY_TARGET`. Vite no exporta esa constante y leerla de `dist/` sería frágil.

Para no ensuciar la salida del CI con avisos de datos viejos, el test fija `BROWSERSLIST_IGNORE_OLD_DATA=1` y `BASELINE_BROWSER_MAPPING_IGNORE_OLD_DATA=1` antes de importar.

Alternativa descartada: **derivar `build.target` de `browserslist`** (con `browserslist-to-esbuild` o un mapeo propio). Haría que el destino del JS suba solo con la fecha y cambie el bundle sin un commit. Que el piso declarado quede por encima del destino del build es lo seguro: el build sigue funcionando en navegadores más viejos que el piso.

### D3 — Check estático de funciones Newly available

`src/themes/browser-support-usage.spec.ts` (Vitest, sin dependencias nuevas):

- **Lista curada** `NEWLY_AVAILABLE`, con fecha de revisión (2026-12-28) y enlace a webstatus.dev en un comentario. Cada entrada tiene:
  - un `id` legible;
  - el patrón que la delata en CSS (propiedad, función o pseudo-elemento);
  - la condición de `@supports` que la habilita.

  Entradas iniciales:

  | id | Patrón | `@supports` aceptado |
  |---|---|---|
  | scroll-driven | `animation-timeline`, `view-timeline`, `scroll-timeline`, `animation-range` | `animation-timeline` |
  | view transitions | `view-transition-name`, `view-transition-class`, `::view-transition` | `view-transition-name` |
  | `light-dark()` | `light-dark(` | `color: light-dark(…)` |
  | `font-size-adjust` | `font-size-adjust` | `font-size-adjust` |
  | `content-visibility` | `content-visibility` | `content-visibility` |

- **CSS propio** (`src/**/*.css`, sin las hojas de `themes/fonts/`, que son de `@fontsource`):
  - un recorrido por llaves lleva la pila de bloques abiertos;
  - una declaración que coincide con una entrada tiene que estar dentro de un `@supports` cuya condición nombre la propiedad de esa entrada.

  Excepción: los selectores `::view-transition-*` dentro de `@media (prefers-reduced-motion: reduce)`. Solo apagan animaciones, y si la función falta no hacen nada.
- **Clases de Tailwind** (`src/**/*.tsx`, sin tests): una propiedad arbitraria `[prop:valor]` de la lista tiene que llevar en la misma clase la variante `supports-[prop…]:`.
- **JS propio**: un archivo que llame a `startViewTransition` tiene que contener también una detección: `'startViewTransition' in document` o `typeof document.startViewTransition`. El `viewTransition` de React Router no cuenta, porque detecta por dentro (`react-router/dist/development/lib/components.js:142`).
- **Casos sintéticos.** El test comprueba que la función de escaneo:
  - señala `animation-timeline: view()` suelto;
  - acepta el mismo dentro de `@supports (animation-timeline: view())`;
  - señala `[content-visibility:auto]` sin variante;
  - acepta `supports-[content-visibility:auto]:[content-visibility:auto]`.
- **Limited no se verifica.** «Mejora que no rompe nada» depende del uso y no se puede comprobar con un patrón. Queda para la revisión, con la tabla de `CLAUDE.md` como guía.

Alternativa descartada: **`stylelint` con `stylelint-no-unsupported-browser-features` (doiuse).** Suma dos dependencias y una configuración. Se apoya en caniuse y no en Baseline, así que no distingue Newly de Widely. Da falsos positivos con el CSS que genera Tailwind y no mira las clases arbitrarias de los `.tsx`.

Alternativa descartada: **derivar la lista de `web-features`** (los datos oficiales de Baseline). Es la fuente correcta, pero lo difícil sigue siendo mapear cada identificador a los patrones de CSS. Es una dependencia más para una lista que hoy tiene cinco entradas. Queda como mejora si la lista crece.

Proporción: el test cuesta unos milisegundos dentro de `npm run test`, sin red ni navegador.

### D4 — El código actual queda en regla

- `motion-section.tsx`: `OFFSCREEN_SKIP` pasa a `supports-[content-visibility:auto]:[content-visibility:auto] supports-[content-visibility:auto]:[contain-intrinsic-size:auto_640px]`. Sin soporte, la sección se renderiza completa, como en un navegador que hoy ignora la propiedad. `contain-intrinsic-size` sola es Widely available, pero sin `content-visibility` no tiene sentido, así que va junto.
- `theme.css`: `font-size-adjust` ya está dentro de `@supports (font-size-adjust: from-font)`.
- **Quedan como están:**
  - `text-wrap: pretty` (Limited): si falta, el párrafo se corta como siempre;
  - `field-sizing: content` (Limited): sin ella, el `textarea` conserva sus filas;
  - `text-wrap: balance`, container queries, `:has`, `color-mix`, `overscroll-behavior` y `clamp`: Widely available.

  El implementador confirma cada estado en webstatus.dev el día que lo haga y anota la fecha en el comentario de la lista.

### D5 — Dónde queda escrita

**`CLAUDE.md`**, en «Convenciones de código», una subsección nueva:

```markdown
### Política de navegadores (decisión del owner, 2026-12-28)

| Disponibilidad (Baseline) | Cómo se usa | Ejemplos |
|---|---|---|
| Widely available | Sin fallback | `:has`, container queries, `:user-invalid`, `color-mix`, `clamp` |
| Newly available | Solo con `@supports` o detección, y un fallback liviano | view transitions, scroll-driven, `light-dark()`, `font-size-adjust`, `content-visibility` |
| Limited | Solo como mejora que no rompe nada si falta | `text-wrap: pretty`, `field-sizing`, anchor positioning, select personalizable |

- Destino: `browserslist` de `frontend/package.json` (`baseline widely available`, sin Firefox < 128 por Tailwind 4); `build.target` de Vite en `'baseline-widely-available'`. `src/themes/browser-support.spec.ts` verifica que coincidan.
- `src/themes/browser-support-usage.spec.ts` falla si el CSS propio o una clase arbitraria usa una función Newly available de su lista fuera de `@supports`. Al usar una función nueva, sumala a la lista con su estado en webstatus.dev.
```

En «Decisiones tomadas», una línea:

> Política de navegadores: Baseline Widely available sin fallback, Newly available solo con detección y Limited solo como mejora (change `adopt-browser-support-policy`).

Alternativa descartada: **ponerla solo en `docs/ARCHITECTURE.md`.** El owner pidió `CLAUDE.md`, que es lo que leen los agentes en cada sesión.

## Risks / Trade-offs

- **La consulta de Baseline depende de la fecha.** El resultado de `browserslist` cambia con el tiempo o al actualizar `baseline-browser-mapping` en el lockfile. Mitigación: el test solo exige pisos mínimos, que con el tiempo suben y no bajan, así que no se vuelve rojo con la fecha. Un `npm update` que baje el mapeo sería raro y se vería en el diff del lockfile.
- **Avisos de datos viejos** de `browserslist` o `baseline-browser-mapping` en la salida del CI. Mitigación: las dos variables de entorno de D2, solo dentro del test.
- **La lista curada se desactualiza.** Algo Newly pasa a Widely a los 30 meses. Ejemplo: `light-dark()` salió en mayo de 2024 y puede que ya sea Widely available; se confirma en la tarea 2.1. Un falso positivo obliga a un `@supports` innecesario pero inocuo. Mitigación: la fecha de revisión en el comentario y la instrucción en `CLAUDE.md`.
- **Falsos negativos.** Una función Newly available que no está en la lista pasa sin aviso. Es aceptado: la lista crece con cada change que use algo nuevo, y la tabla de `CLAUDE.md` guía la revisión.
- **El escáner por llaves** no entiende comentarios con llaves ni cadenas con `{`. Mitigación: quita los comentarios `/* … */` antes de recorrer, y el CSS propio no tiene cadenas con llaves.

## Migration Plan

Sin migración de datos. Volver atrás es revertir el PR.

## Open Questions

Ninguna bloqueante. Las decisiones D1 a D5 se tomaron sin preguntar porque implementan la política adoptada sin cambiarla:

- la consulta exacta;
- el check como test de Vitest;
- la lista inicial;
- `content-visibility` detrás de `supports-[…]:`.
