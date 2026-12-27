# Design — fix-admin-duplicate-analytics-request

## Context

Se vio el agregado de visitas pedido dos veces en el Dashboard en un viewport móvil. La lectura del código (ver `proposal.md`) no muestra una causa en la app y sí tres explicaciones externas: las recargas del arnés de `a11y:check`, el reintento ante un error y el reenvío tras la reautenticación.

## Goals / Non-Goals

**Goals:** confirmar o descartar el defecto con la app real; dejar escrita la regla «un pedido por combinación de filtros» y una prueba que la sostenga en móvil y en escritorio.

**Non-Goals:** cambiar la caché, los reintentos o la reautenticación; tocar el backend o `a11y:check`.

## Decisions

### D1 — Reproducir con la app real antes de tocar código

- Base descartable (`portfolio_dup_check`) con `seed:example` y un administrador de prueba, API en un puerto libre con `NODE_ENV=production`, imagen de `frontend/Dockerfile` en otro puerto.
- Un script de Puppeteer de un solo uso (en el scratchpad, fuera del repo) inicia sesión por la API, abre cada URL **una vez y sin recargar**, espera la red en reposo y registra cada `GET /api/admin/analytics/views` con su query y su estado. Viewports: `375 × 812` con `isMobile` y `hasTouch` (el mismo de `check-a11y.mjs`) y `1280 × 800`.
- **Criterio de cierre:** por cada URL y viewport, un solo pedido por combinación de `from`, `to` y `profileId`, con estado 200, y ningún pedido sin `profileId` en `/admin?perfil=<id>&dias=7`. Se descartan del conteo, y se anotan aparte, los reintentos que sigan a un estado distinto de 200.
- La salida se guarda en `verification/1-reproduccion.txt`.

Alternativa descartada: **corregir a ciegas** (por ejemplo, subir `staleTime` o quitar `StrictMode`). Ninguna de esas piezas causa un pedido doble según la lectura, y cambiarlas toca a todo el panel.

### D2 — Si la reproducción encuentra un defecto

- Se identifica el componente o la clave que dispara el segundo pedido y se corrige en su origen (una clave inestable, un montaje doble, una URL que se reescribe después del primer render).
- La corrección va con el mismo test de D4 y se describe en este design como D5, con la causa (archivo y línea) y la alternativa descartada.
- Si la causa resulta del arnés o de un reintento legítimo, no se toca la app y se deja la explicación en `verification/1-reproduccion.txt`.

### D3 — La regla

Un pedido por combinación de filtros **por carga de la pantalla**. Queda fuera de la regla:

- el reintento automático tras un error distinto de 401 y 404;
- el reenvío del pedido después de la reautenticación;
- **Reintentar** del panel de error y una carga nueva de la página (otro `QueryClient`).

### D4 — Prueba de regresión en un archivo nuevo

- `DashboardPage.requests.test.tsx` monta la pantalla dentro de `AdminLayout`, con `StrictMode`, un `QueryClient` de prueba y `fetch` simulado en el propio archivo (sin tocar `src/test/setup.ts`).
- Fija el ancho con `window.innerWidth` y un `matchMedia` simulado en el archivo, para un teléfono (375) y para escritorio (1280).
- Casos: `/admin`, `/admin?dias=7`, `/admin?perfil=<id>&dias=7` (con la lista de perfiles que llega después) y un cambio de rango de 30 a 7 y vuelta a 30 (el regreso no pide).

Alternativa descartada: **sumar los casos a `DashboardPage.test.tsx`**. #97 modifica ese archivo y el choque de merge no aporta nada.

## Risks / Trade-offs

| Riesgo | Mitigación |
|---|---|
| jsdom no reproduce un montaje doble que solo pasa en un navegador real | D1 usa la imagen de producción en Chrome; el test es la red de regresión, no la prueba de que no hay defecto. |
| El conteo del test depende de detalles de TanStack Query | Se cuenta en `fetch`, no en la caché. |

## Resultado de D1 (2026-12-27)

La reproducción (`verification/1-reproduccion.txt`) dio un pedido con estado 200 por combinación en las cuatro URLs y los dos viewports, y con una recarga salen dos: no hay defecto en la app. D2 no aplica y el change queda como regla (D3) más la prueba de regresión (D4). Desvío menor: la API corrió con `NODE_ENV=development` por el requisito de https de producción; el frontend es el build de producción de la imagen.

## Migration Plan

Sin datos ni contrato. Si D1 no encuentra defecto, el change entrega la regla y la prueba.

## Open Questions

Ninguna.
