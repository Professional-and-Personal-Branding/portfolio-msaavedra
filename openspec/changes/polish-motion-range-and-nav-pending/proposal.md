# polish-motion-range-and-nav-pending — Fundido más corto e indicio de carga del cambio de perfil

> Dos ajustes chicos que quedaron de la F4 (`relook-motion`) y la F5 (`relook-view-transitions`), ambos archivados el 2026-12-28. Pedido del owner del 2026-12-30. Sin backend ni contrato. Caso de prueba: se extiende **TC-76** (el fundido ya está en TC-75).

## Why

- **El fundido deja una medición en 96.** Con `perf:check` (5 corridas) sobre los datos de ejemplo, `/ejemplo-backend` da Accessibility 96 por un `color-contrast` de 4,42:1 en `section#stats p.mt-1` (`text-text-dim`). La sección asoma en el pliegue del móvil de Lighthouse (412 × 823) con el 15 % de su entrada recorrido, y con `animation-range: entry 0% entry 40%` su opacidad todavía es 0,85: el texto atenuado se mide mezclado con el fondo.
- **En escritorio el cambio de perfil no se ve.** `useProfileNavigation` espera el perfil hasta 1 s antes de navegar, pero el estado de espera (`pendingSlug`) era local de cada instancia del hook. Radix cierra el menú al elegir y desmonta el enlace con su `aria-busy` y `cursor-progress`: durante la espera no queda nada a la vista. Solo el panel móvil, que se mantiene abierto, mostraba la espera.

## What Changes

- **Fundido más corto** (D1): `animation-range: entry 0% entry 20%` en lugar de `entry 0% entry 40%`. El punto de partida de la opacidad no cambia (`from { opacity: 0 }`). El valor se eligió midiendo (ver `design.md`).
- **Espera compartida** (D2): un store mínimo de Zustand (`pending-profile-store.ts`) con el perfil pendiente y el número de intento. `useProfileNavigation` lo usa en lugar de su `useState`; gana el último clic y un intento viejo ya no limpia la espera del nuevo.
- **Indicio en la barra superior** (D3): `ProfileLoadingBar`, una barra indeterminada de 3 px en el borde inferior de `TopBar`, con `role="progressbar"` y nombre localizado, que aparece pasados 150 ms. El `<header>` lleva `aria-busy` mientras hay espera. Estática con movimiento reducido, oculta en impresión, color `--t-accent-ink` y todo el estilo en `theme.css` (CSP estricta).
- **Se mantienen** el `aria-busy` y el `cursor-progress` del panel móvil y del nombre de la barra.
- **Manual y changelog**: TC-76 suma el paso del indicio y la nota del tramo; entrada en `docs/CHANGELOG.md`.

## Non-goals

- Cambiar la duración del cambio de perfil (1 s), la view transition o el foco al título.
- Un indicador global de red o de carga de la vista (esqueleto): solo la espera previa a navegar.
- Retocar el `from` de `t-enter`: con opacidad inicial distinta de 0 el fundido dejaría de ser perceptible sin ganar contraste.

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `web-performance`: requisito nuevo del tramo de la entrada scroll-driven.
- `public-portfolio-frontend`: requisito nuevo del indicio de carga al cambiar de perfil.
- `platform-manual`: TC-76 suma el indicio de carga.
