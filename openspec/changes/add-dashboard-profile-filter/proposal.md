# add-dashboard-profile-filter — Dashboard por perfil y período anterior

> Change **12 de 16** del plan del backoffice (`docs/backoffice/PROPUESTA-BACKOFFICE.md` § 3 hallazgo F12, § 4.3 «Dashboard por perfil y período anterior», § 5 fila 12 y § 8). El owner aceptó todas las recomendaciones el 2026-12-23 (§ 9): P1 = A (los 16 changes en orden; del 5 en adelante, después del deploy 1.0.0) y P10 = A (los eventos de conversión públicos quedan fuera hasta después del deploy). Se apila después de los changes 1 a 11. **Precondición: la rama del change 11**, `add-curated-profile-health`, no su merge. Caso de prueba reservado: **TC-66**.

## Why

El Dashboard responde «cuántas visitas hubo», pero no «qué perfil rinde» ni «cómo cambió». Verificado en `main` (`fd04b15`) y en las specs de los changes 1 a 9 (el 11 se escribe en paralelo):

- **No se puede mirar un solo perfil.** `GET /api/admin/analytics/views` acepta solo `from` y `to` (`ViewsRangeQueryDto`, `admin-analytics.controller.ts:25-43`; el handler en las líneas 134-153). Para saber de qué idioma, portal o enlace vinieron las visitas de `tech-lead-dotnet`, el owner tiene que deducirlo de las tablas globales, que mezclan todos los perfiles.
- **No hay comparación.** El total del rango es un número suelto. 12 visitas en 30 días no dice si es más o menos que el mes anterior, y el owner no tiene forma de saberlo sin cambiar el rango a mano y restar.
- **El constructor no muestra el resultado de un perfil.** La pestaña Publicación lista los enlaces de seguimiento con sus aperturas **históricas** (`ShareLinksPanel`, `opens` y `lastOpenedAt` de toda la vida del enlace). No dice cuántas personas abrieron el perfil este mes ni por qué enlace, que es lo que importa al decidir si se reenvía o se ajusta.
- **El desglose por perfil no trae el id.** `byProfile` devuelve `{ slug, views }` y el Dashboard reconstruye el id con la lista de perfiles (`DashboardPage.tsx:38-44`). Un filtro por perfil necesita el id sin depender de esa lista.

Lo que llega al portafolio: el owner ve qué perfil curado funciona y cuál no, y ajusta o archiva con datos. No hay datos nuevos, ni migración, ni superficie pública: todo sale de las filas de `ProfileView` que ya se registran.

## What Changes

- **Filtro por perfil en el agregado** (D1 a D3): `ViewsRangeQueryDto` suma `profileId` opcional (string de hasta 64, como los demás ids del panel).
  - Con `profileId`, **todos** los desgloses cuentan solo las visitas de ese perfil, también `byKind`. Las reglas vigentes no cambian: `total` y los desgloses suman solo `HUMAN`, y `byKind` cuenta los tres tipos.
  - Un perfil **archivado** responde 200 con sus visitas: las conserva (D8 de `add-curated-profile-lifecycle`).
  - Un id que no corresponde a ningún perfil responde **404**. El rango inválido sigue respondiendo 400 y se valida antes.
- **Período anterior** (D4): la respuesta suma `previous: { from, to, total }`, el período **inmediatamente anterior con la misma longitud**, con el mismo filtro de perfil y solo visitas `HUMAN`. Los bordes salen de una función pura del dominio, `previousRange`, que no deja huecos ni superposición con el rango pedido.
- **Id en el desglose por perfil** (D5): cada fila de `byProfile` suma `profileId`.
- **Selector de perfil en el Dashboard** (D6, D7):
  - **Perfil** junto al rango, en `?perfil=<id>` con el `useViewParam` del change 1 (`omitFallback` del change 3). Conserva `?dias=`.
  - Un id desconocido muestra «Todos los perfiles» sin reescribir la URL.
  - Con un perfil elegido: una franja «Mostrando solo <slug>» con **Editar**, **Ver** y **Quitar filtro**; sin la tarjeta «Perfiles vistos» ni la sección **Por perfil**.
  - Cada fila de **Por perfil** suma el enlace **Solo este**.
- **Comparación con el período anterior** (D7): bajo «Visitas en el rango», la diferencia absoluta y el total anterior («+4 frente a los 30 días anteriores (8)»). Sin porcentajes.
- **Bloque «Actividad» en Publicación** (D8): para un perfil guardado, las visitas de personas de los últimos 30 días con la misma comparación, las aperturas por enlace de seguimiento en esos 30 días (con «Sin enlace») y **Ver en el Dashboard** (`/admin?perfil=<id>`). Usa la misma consulta y la misma clave de caché que el Dashboard filtrado. Un perfil sin guardar no hace ninguna petición.
- **Contrato** (D10): `openapi.json` y `api.d.ts` regenerados.
- **Auditoría y manual** (D11, D12): `a11y:check` suma `admin-dashboard-perfil` y `admin-builder-actividad`. El manual suma **TC-66 — Ver cómo rinde un perfil** y actualiza B2 y B12.

## Non-goals

- **Eventos de conversión públicos** (clic en contacto, PDF, JSON Resume, credencial o repositorio). Siguen fuera por la P10 = A.
- **Datos nuevos o migraciones.** Ni columnas, ni índices, ni tablas. `ProfileView` ya tiene `@@index([curatedProfileId])` y `@@index([viewedAt])`.
- **Comparación por fila** (la diferencia de cada perfil en **Por perfil** o de cada idioma). `previous` trae solo el total (pregunta abierta 1).
- **Porcentajes de variación** (pregunta abierta 2).
- **Filtrar por más de un perfil, por idioma o por portal.**
- **Rango personalizado** (fechas libres). Siguen los cuatro rangos de `?dias=`.
- **Cambiar el registro de visitas,** la clasificación `HUMAN`/`OWNER`/`BOT` o la ruta pública.
- **Cambiar la salud del perfil del change 11** (pregunta abierta 3).
- **Re-tematizar el Dashboard** o quitar los degradados de las cifras. Es del change 16.

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `profile-view-analytics`: MODIFIED *Lectura agregada para el administrador* (`profileId` en `byProfile` y `previous` en la forma); ADDED *Filtro por perfil en el agregado* y *Período anterior en el agregado*.
- `admin-analytics-dashboard`: MODIFIED *Panel de visitas* (la sección **Por perfil** solo sin filtro); ADDED *Filtro por perfil en el Dashboard* y *Comparación con el período anterior en el Dashboard*.
- `curated-profile-builder`: ADDED *Bloque Actividad en la pestaña Publicación*.
- `api-contract-types`: ADDED *Filtro por perfil y período anterior en el contrato generado*.
- `web-accessibility`: ADDED *La auditoría ve el Dashboard filtrado y el bloque Actividad*.
- `platform-manual`: ADDED *Caso TC-66 del Dashboard por perfil*.

## Impact

- **Backend (`backend/src/modules/analytics/`):**
  - `domain/services/range-boundaries.ts`: `previousRange(range)` (pura, con spec);
  - `domain/repositories/profile-view.repository.ts`: `ViewScope` (rango más `curatedProfileId?`), los métodos de lectura del agregado reciben el alcance, y suman `countHuman(scope)` y `findProfileRef(id)`;
  - `application/use-cases/aggregate-profile-views.use-case.ts`: `profileId`, el 404 y `previous`;
  - `infrastructure/persistence/prisma-profile-view.repository.ts`: el filtro en los `where` (también en el SQL de `byDay`), `profileId` en `byProfile`, `countHuman` y `findProfileRef`;
  - `infrastructure/controllers/admin-analytics.controller.ts`: `profileId` en el DTO, `previous` y `profileId` en la respuesta documentada, `@ApiNotFoundResponse`.
  - Los dobles de prueba que implementan `ProfileViewRepository` suman los dos métodos.
  - Tests: los unitarios de `previousRange` y del caso de uso, y `test/analytics-profile-filter.e2e-spec.ts` (nuevo).
- **Contrato:** `backend/openapi.json` y `frontend/src/shared/types/api.d.ts`, regenerados.
- **Frontend (`frontend/src/features/backoffice/`):**
  - `shared/use-admin-api.ts`: `useAnalytics({ from, to, profileId }, { enabled })` y la clave `adminKeys.analytics` con el perfil;
  - `dashboard/period-delta.ts` (nuevo, puro) y `dashboard/ProfileFilter.tsx` (nuevo);
  - `dashboard/DashboardPage.tsx` (selector, franja, comparación, **Solo este**);
  - `curated-profiles/ProfileActivity.tsx` (nuevo) y `curated-profiles/ProfileBuilderPage.tsx` (lo monta en Publicación).
- **Scripts:** `frontend/scripts/check-a11y.mjs` (dos entradas) y `frontend/scripts/capture-manual.mjs` (dos capturas).
- **Docs:**
  - `docs/MANUAL.md` y `docs/manual/index.html`: TC-66, B2, B12 y la suite § 6;
  - `docs/CHANGELOG.md`;
  - `docs/backoffice/PROPUESTA-BACKOFFICE.md` § 5 (fila 12) y la línea del roadmap en `CLAUDE.md`, al archivar.
- **Sin cambios** en:
  - `backend/prisma` (esquema y migraciones), `backend/scripts`, el seed y los datos de ejemplo;
  - el registro de visitas (`record`), `countOpensByShareLink`, `countHumanViewsByProfileSince` (change 9) y la salud del perfil (change 11);
  - la ruta pública, el head, el sitemap y el JSON Resume;
  - el arranque público (`perf:budget`), `frontend/src/test/setup.ts`, Caddy, la CSP y `package.json` (sin dependencias nuevas).
