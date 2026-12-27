# fix-admin-duplicate-analytics-request — un solo pedido del agregado de visitas por combinación de filtros

> Change chico del panel. Se observó que el Dashboard, en móvil, pide dos veces `GET /api/admin/analytics/views`. La lectura del código **no encuentra una causa en la app**; este change primero reproduce con la app real y una base descartable, y después fija el comportamiento con una regla y una prueba de regresión. Sin caso de prueba nuevo en el manual.

## Why

Lectura de `origin/main` (`2a72406`):

- **Una sola consulta en la pantalla.** `DashboardPage` llama a `useAnalytics` una vez (`frontend/src/features/backoffice/dashboard/DashboardPage.tsx:68`). Ningún otro componente montado en `/admin` la usa: `DashboardAlerts` y `TodayStrip` piden postulaciones, integraciones y uso de IA (`DashboardAlerts.tsx:20-23` y `:51`); el otro consumidor, `ProfileActivity`, vive en el constructor.
- **La clave es estable.** `adminKeys.analytics(from, to, profileId)` (`shared/use-admin-api.ts:63-64`) recibe el rango de `useMemo` sobre `?dias=` (`DashboardPage.tsx:44`), y `useViewParam` no reescribe la URL cuando falta el parámetro (`shared/use-view-param.ts`, «sin reescribir la URL»). Con `?perfil=` en la URL, la consulta espera a la lista de perfiles (`DashboardPage.tsx:65-68`) justamente para no pedir primero el agregado global; lo exige el escenario *Recargar* del requisito *Filtro por perfil en el Dashboard*.
- **Nada la vuelve a pedir sola.** El `QueryClient` tiene `staleTime` de 5 minutos y `refetchOnWindowFocus: false` (`app/query-client.ts:32` y `:38`); `StrictMode` (`main.tsx:13`) monta dos veces en desarrollo, pero TanStack Query deduplica la consulta en vuelo.
- **El shell no monta dos veces la pantalla en móvil.** `AdminLayout` renderiza `{children}` una sola vez, dentro de `<main key={location.pathname}>` (`shared/AdminShell.tsx:246-253`); la barra lateral y el menú del teléfono son navegación y no montan el Dashboard.
- **Causas probables de lo observado, ajenas a la app:**
  1. **El arnés recarga la página.** `a11y:check` hace `page.reload()` después de probar el salto al contenido (`frontend/scripts/check-a11y.mjs:519`) en las entradas con teclado, y `admin` es una de ellas (`check-a11y.mjs:2330`). Cada recarga es un `QueryClient` nuevo y un pedido más, en móvil y en escritorio. Además `admin` y `admin-dashboard-tablas` son dos páginas distintas sobre `/admin`.
  2. **Un reintento.** Ante un error que no sea 401 ni 404 (por ejemplo un 429 del límite de peticiones durante una auditoría larga, o un 5xx), la consulta se reintenta una vez (`app/query-client.ts:33-37`).
  3. **La reautenticación.** Con la sesión vencida, el pedido que dio 401 se repite después de volver a entrar (`add-admin-session-reauth`).

Hasta reproducirlo no se puede afirmar que no haya un defecto (por ejemplo, algo que solo pase en el build de producción en un teléfono). Lo que sí falta es una regla escrita y una prueba que la sostenga.

## What Changes

- **Reproducción primero (D1).** Un script de un solo uso, fuera del repo, abre `/admin` con la imagen de producción y una base descartable, en móvil (375 × 812, táctil) y en escritorio, **sin recargar**, y cuenta los `GET /api/admin/analytics/views` por combinación de `from`, `to` y `profileId` en cuatro URLs: `/admin`, `/admin?dias=7`, `/admin?perfil=<id>&dias=7` y `/admin?perfil=no-existe`. Si hay más de uno por combinación, se busca la causa y se corrige en la app (D2). Si hay uno, el cambio de código se limita a la prueba de regresión.
- **Regla nueva (D3).** El Dashboard pide el agregado una sola vez por combinación de filtros en una carga de la pantalla, en cualquier ancho; cambiar el filtro y volver a uno ya visto en los últimos 5 minutos no pide de nuevo. Los reintentos ante un error y el reenvío tras la reautenticación no cuentan.
- **Prueba de regresión (D4).** Un test de Vitest nuevo monta `DashboardPage` con el shell, en `StrictMode`, con el ancho de un teléfono y con el de escritorio, y cuenta los pedidos al agregado por combinación de filtros.

## Non-goals

- No se cambia `staleTime`, la política de reintentos ni la reautenticación.
- No se cambia `a11y:check`: sus recargas son a propósito (empezar el recorrido de teclado de cero).
- No se toca el backend ni el contrato.

## Capabilities

### Modified Capabilities

- `admin-analytics-dashboard`: se agrega *Un pedido del agregado por combinación de filtros*.

## Impact

- `frontend/src/features/backoffice/dashboard/DashboardPage.requests.test.tsx` (nuevo). Si la reproducción encuentra un defecto, además el archivo que lo cause (probablemente `DashboardPage.tsx` o `AdminShell.tsx`).
- `docs/CHANGELOG.md`; `openspec/specs/admin-analytics-dashboard/spec.md` al archivar; `CLAUDE.md` (Roadmap) al archivar.
- **Base de la rama:** `main`. #97 toca `DashboardPage.test.tsx` y `use-admin-api.ts` (los imports de `toast`); la prueba va en un archivo nuevo para no chocar.
