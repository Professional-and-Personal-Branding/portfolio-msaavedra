# browser-support Specification

## Purpose
Política de navegadores del frontend por disponibilidad Baseline: el destino declarado (`browserslist` y `build.target` de Vite) no baja de lo que exigen Vite y Tailwind, y las funciones Newly available se usan solo detrás de `@supports` o de una detección, con un respaldo liviano.

## Requirements

### Requirement: Destino de navegadores declarado y coherente con el build
`frontend/package.json` SHALL declarar `browserslist` como `["baseline widely available", "not firefox < 128"]` y `vite.config.ts` SHALL fijar `build.target` en `'baseline-widely-available'`. La versión mínima que resuelve `browserslist` para Chrome, Edge, Firefox, Safari e iOS MUST ser mayor o igual que el destino de Vite y que el piso de Tailwind 4; un test del frontend SHALL verificarlo.

#### Scenario: Consulta declarada
- **WHEN** se corre `npm run test` en `frontend/`
- **THEN** `browser-support.spec.ts` encuentra en `package.json` exactamente la consulta `["baseline widely available", "not firefox < 128"]`

#### Scenario: Piso por encima del build
- **WHEN** el test resuelve la consulta con `browserslist`
- **THEN** la versión mínima de cada navegador es mayor o igual que la de `chrome111`, `edge111`, `firefox114`, `safari16.4` e `ios16.4` (Vite 8) y que la de Chrome 111, Firefox 128 y Safari 16.4 (Tailwind 4)

#### Scenario: Cambio de major de Vite
- **WHEN** `node_modules/vite/package.json` declara una major distinta de 8
- **THEN** el test falla y pide revisar el destino de Vite que copia

### Requirement: Funciones Newly available solo con detección
El CSS propio de `frontend/src` (sin las hojas de `@fontsource`) y las propiedades arbitrarias de Tailwind en sus `.tsx` MUST NOT usar una función de la lista curada de Newly available fuera de un `@supports` que la pruebe o de la variante `supports-[…]:`; todo `startViewTransition` propio MUST ir con detección. Las funciones Limited MAY usarse solo como mejora que no rompe nada si falta. Un test estático SHALL verificarlo.

#### Scenario: Código actual en regla
- **WHEN** se corre `npm run test` en `frontend/`
- **THEN** `browser-support-usage.spec.ts` no encuentra ningún uso fuera de regla, y `MotionSection` aplica `content-visibility` solo con la variante `supports-[content-visibility:auto]:`

#### Scenario: Uso sin detección
- **WHEN** el escáner recibe un CSS sintético con `animation-timeline: view()` fuera de un `@supports`
- **THEN** lo señala con el id `scroll-driven` y la línea

#### Scenario: Uso con detección
- **WHEN** el escáner recibe la misma declaración dentro de `@supports (animation-timeline: view())`
- **THEN** no la señala

#### Scenario: Clase arbitraria
- **WHEN** el escáner recibe la clase `[content-visibility:auto]` sin variante y luego `supports-[content-visibility:auto]:[content-visibility:auto]`
- **THEN** señala solo la primera

#### Scenario: View transition sin detección
- **WHEN** un archivo sintético llama a `document.startViewTransition(` sin `'startViewTransition' in document` ni `typeof document.startViewTransition`
- **THEN** el escáner lo señala
