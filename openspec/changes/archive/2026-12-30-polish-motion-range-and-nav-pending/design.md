# Design — polish-motion-range-and-nav-pending

## Context

- **Entrada scroll-driven** (D1 y D2 de `relook-motion`): `[data-motion='scroll']` anima `t-enter` (de `opacity: 0; translate: 0 20px` a `opacity: 1; translate: none`) con `animation-timeline: view()` y `animation-range: entry 0% entry 40%`. Sin regla estática que oculte la sección. El rango `entry` mide lo que tarda la sección en entrar entera: su avance es `(alto del viewport - top) / alto de la sección`.
- **Cambio de perfil** (D1 de `relook-view-transitions`): `useProfileNavigation` pide el perfil, navega al llegar o a 1 s, y `pendingSlug` era un `useState` de cada instancia. En escritorio Radix cierra el menú al elegir y desmonta el enlace, con su `aria-busy` y su `cursor-progress`.
- **Medición de partida** (`perf:check`, 5 corridas, imagen de `frontend/Dockerfile`, base de ejemplo, mobile 412 × 823): `/ejemplo-backend` daba Accessibility 96 por `color-contrast` 4,42:1 en `section#stats p.mt-1` (`#768296` sobre `#141b2b`: `text-text-dim` con opacidad parcial).

## Decisions

### D1 — Rango `entry 0% entry 20%`, medido

La sección `#stats` queda en el pliegue del móvil de Lighthouse con `top` en 785 a 787 px de 823 y 240 px de alto: avance de 0,15. Con 40 % su opacidad es 0,85 a 0,90, y el texto atenuado, mezclado con el fondo, queda por debajo de 4,5:1. Mientras el texto esté en el viewport y su opacidad sea parcial, axe lo mide; la ventana de fallo es el tramo de avance en que la opacidad no llegó a ~0,86. Acortar el rango la achica, nunca la elimina (un fundido que llegue a opacidad 1 sin desplazamiento no sería un fundido).

Se midió con axe (`color-contrast`) sobre la imagen de producción en 412 px de ancho, inyectando cada rango con `setBypassCSP` (solo en el navegador de la prueba) y variando el alto del viewport:

| Rango | Alturas con violación, de 101 entre 600 y 1000 px (`/ejemplo-backend`) | idem `/` | idem variante `sidebar` | Ventana en `/ejemplo-backend` (alturas de 1 px entre 780 y 850) |
|---|---|---|---|---|
| `entry 40%` (antes) | 7 | 8 | 20 | 787 a 816 (30 px) |
| 30 % | 6 | 5 | 13 | no medida |
| 25 % | 5 | 5 | 11 | 787 a 804 (18 px) |
| **20 %** | **5** | **5** | **9** | **787 a 800 (14 px)** |
| 15 % | 4 | 3 | 7 | 787 a 797 (11 px) |
| 10 % | 1 | 2 | 6 | 787 a 793 (7 px) |

La medición de Lighthouse (opacidad 0,84 a 0,85) cae, por la fórmula, cerca del final de la ventana de 40 % (unos 815 px de altura equivalente, estimado). Con 20 % la ventana termina en 800 px: unos 15 px de holgura ante diferencias de layout o de fuentes entre el barrido y el runner. Se descartó 10 % y 15 %: la sección de 240 px entraría en 24 a 36 px de desplazamiento (el desplazamiento de 20 px del keyframe pasaría de largo) y el fundido dejaría de percibirse. 20 % deja 48 px en las estadísticas y 115 px en una sección de 576 px: perceptible, y la mitad de largo que antes.

El punto de partida de la opacidad no cambia: con `from { opacity: 0.5 }` el texto fallaría igual hasta ~0,86 y el fundido se vería menos.

Resultado con la imagen nueva (`perf:check`, 5 corridas): Accessibility 100 en las tres páginas (96 antes en `/ejemplo-backend`); Performance 95, 95 y 96, LCP 2,7, 2,7 y 2,4 s y CLS 0,002, idénticos a la línea base.

### D2 — Un store mínimo de Zustand para la espera

`pending-profile-store.ts`: `pendingSlug`, `attempt`, `start(slug)` (devuelve el número) y `finish(attempt)` (limpia solo si es el último). Zustand ya es parte del stack y de `shared/stores/ui.store.ts`; un `useSyncExternalStore` propio pesaría lo mismo en código y no en bytes. El contador de módulo `latestAttempt` pasa al store: antes `setPendingSlug(null)` corría **antes** de comprobar si había un clic posterior, y el segundo clic perdía su `aria-busy`; ahora un intento viejo no limpia al nuevo.

### D3 — `ProfileLoadingBar` en `TopBar`

- Un `<div role="progressbar" aria-label={t('nav.loadingProfile')} class="t-progress">` hijo del `<header>` (que ya es `sticky`, o sea contenedor del `position: absolute`). Sin `aria-valuenow`: es indeterminada.
- Aparece a los 150 ms (`PROFILE_LOADING_DELAY_MS`): un efecto guarda el número de intento cuyo retardo venció, así que no hace falta limpiar estado dentro del efecto y un clic nuevo reinicia el retardo.
- Clave `nav.loadingProfile` en ES («Cargando perfil») y EN («Loading profile»).

### D4 — `aria-busy` en el `<header>`

La región cuyo contenido está por cambiar es toda la vista, pero `TopBar` solo conoce su propia barra. `aria-busy` va en el `<header>` mientras hay espera (sin retardo: es estado, no pintura). El panel móvil y el nombre de la barra conservan `aria-busy` y `cursor-progress` por enlace.

### D5 — Aspecto solo desde `theme.css`

`.t-progress`: 3 px, `inset-inline: 0; bottom: 0`, `overflow: hidden` y un `::before` con `background-color: var(--t-accent-ink)`. `--t-accent-ink` se deriva con 4,5:1 o más contra los fondos de cada preset (`contrast.spec.ts`), más que los 3:1 de un elemento gráfico; la barra es `glass` (80 % del fondo), así que lo que haya detrás solo aporta el 20 % restante. Sin animación el `::before` ocupa todo el ancho (barra llena y quieta); solo dentro de `@media screen and (prefers-reduced-motion: no-preference)` mide 40 % y se desplaza con `@keyframes t-progress` (`translate`, 1,2 s, `--t-ease-in-out`). `@media print` la oculta (la barra ya lleva `print:hidden`). Nada de `style=` ni `<style>`; no usa funciones de `NEWLY_AVAILABLE` (`browser-support-usage.spec.ts`).

Con `prefers-reduced-motion: reduce` el hook no intercepta (`animationsEnabled` es falso) y el enlace navega sin espera, así que en la práctica la barra no se llega a ver; la regla queda como red por si otra vía la monta.

## Risks

- Una ventana de fallo de 14 px sigue existiendo para una sección con texto atenuado justo en el borde del pliegue. Es inherente a cualquier fundido y `a11y:check` ya apaga la entrada por CSSOM para medir el estado final.
- `aria-busy` en el `<header>` puede anunciarse como «ocupado» en un lector de pantalla durante hasta 1 s; es la semántica correcta de la espera y es breve.
