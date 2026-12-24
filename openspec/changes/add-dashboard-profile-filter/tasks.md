# Tasks — add-dashboard-profile-filter

> Referencias: `proposal.md`, `design.md` (D1–D12) y los deltas de `specs/`: `profile-view-analytics`, `admin-analytics-dashboard`, `curated-profile-builder`, `api-contract-types`, `web-accessibility` y `platform-manual`. La evidencia va en `verification/`, como en los changes 1 a 11.
>
> **Precondición.** Tiene que existir la rama del change 11, `add-curated-profile-health`; no hace falta su merge.
> - La rama de este change sale de la **punta de la rama del change 11**. Se comprueba con `git merge-base --is-ancestor <punta de la rama del change 11> HEAD`.
> - Si la rama del change 11 no existe, no se empieza.
> - El PR va con base `main`, como el resto de la pila. Si los changes anteriores ya entraron a `main`, se rebasa sobre `main` antes de abrir el PR.
>
> **Orden:** 1 → 2 → 3 → 4 → 5 → 6 → 7 → 8 → 9. Cada grupo de código va en el mismo commit que sus tests. El 8 (docs) puede escribirse en paralelo con el 6, salvo las capturas, que necesitan la app de 7.
>
> **Límites.** No se toca:
> - `backend/prisma` (ni el esquema ni las migraciones), `backend/scripts` ni `package.json` (sin dependencias nuevas);
> - `frontend/src/test/setup.ts`;
> - el registro de visitas (`record`), `countOpensByShareLink`, `countHumanViewsByProfileSince` ni el código de la salud del perfil del change 11;
> - la ruta pública, el composer, el head, el sitemap ni el JSON Resume;
> - `frontend/src/app/` ni `frontend/src/features/navigation/`.
>
> Si una tarea parece pedir alguno, se detiene y se consulta al arquitecto.
>
> **Bases:**
> - `portfolio` (la del owner, `localhost:5434`): **ninguna** tarea le escribe ni corre `test:e2e`, `a11y:check`, `manual:capture` o la app contra ella.
> - `portfolio_dashfilter_e2e`: base descartable **nueva** en el mismo contenedor, migrada y sembrada con `docs/cv-data.json`, solo para `test:e2e`; se borra al terminar. En PowerShell: `$env:DATABASE_URL = "postgresql://portfolio:portfolio@localhost:5434/portfolio_dashfilter_e2e?schema=public"`.
> - `portfolio_dashfilter_check`: base descartable **nueva**, sembrada con el ejemplo, para la app real (7); se borra al terminar.
>
> Antes de cada comando que escriba en una base, correr `npm run prisma:status` en `backend/` y confirmar el destino.

## 1. Punto de partida

- [ ] 1.1 Confirmar en la rama lo que describe el Context de `design.md`:
  - `ViewsRangeQueryDto` con solo `from` y `to`, y `byProfile` sin `profileId`;
  - `ProfileViewRepository` con `DateRange` en las cinco lecturas del agregado y con `countHumanViewsByProfileSince` del change 9;
  - `useViewParam` con `omitFallback`, `?dias=` en el Dashboard y `?tab=publicacion` en el constructor;
  - la barra fija del change 4 y el panel de salud del change 11 en Publicación;
  - que los deltas del change 11 no modifiquen *Lectura agregada para el administrador* ni *Panel de visitas*. Si lo hacen, el MODIFIED de este change parte de su texto y se avisa al arquitecto.

  Verificar:
  - en `backend/`: `npm run lint`, `npm run typecheck` y `npm run test`;
  - en `frontend/`: `npm run lint`, `npm run typecheck`, `npm test` y `npm run build`;
  - `npm run perf:budget` anotado como referencia;
  - salida en `verification/1.1-punto-de-partida.txt`.

## 2. Dominio y aplicación de `analytics` (D2, D3, D4, D9)

- [ ] 2.1 `domain/services/range-boundaries.ts`: `previousRange(range)`. Verificar: `range-boundaries.spec.ts` con los cuatro ejemplos de la tabla de D4, que `previous.to + 1 ms === from` y que los dos rangos duran lo mismo en milisegundos (rango de un instante incluido).
- [ ] 2.2 `domain/repositories/profile-view.repository.ts`: `ViewScope`; `aggregate`, `countByReferrer`, `countByKind`, `countByShareLink` y `countBySource` reciben `ViewScope`; `ProfileViewAggregate.byProfile` con `profileId`; métodos nuevos `countHuman(scope)` y `findProfileRef(id)` (`{ id, slug, archived } | null`). Los dobles de prueba que implementan el puerto (en `analytics`, `application-tracking` y `curated-profile`) suman los dos métodos. Verificar: `npm run typecheck` verde sin tocar los llamadores de `application-tracking` ni de `curated-profile`.
- [ ] 2.3 `AggregateProfileViewsUseCase`: `profileId?` en la entrada; orden `from > to` (400) → `findProfileRef` (`NotFoundError` si es `null`, sin más consultas) → lecturas en un solo `Promise.all` con el alcance, más `countHuman(previousRange(...))`; `previous` en la salida. Verificar en `aggregate-profile-views.use-case.spec.ts`, con el repositorio mockeado:
  - cada lectura recibe `curatedProfileId` cuando viene y no lo recibe cuando no viene;
  - *Perfil inexistente*: `NotFoundError` y ninguna lectura de visitas;
  - *Rango inválido con perfil*: `ValidationError` sin llamar a `findProfileRef`;
  - *Perfil archivado*: `ok`;
  - `previous` con el rango de `previousRange` y el mismo perfil;
  - *Rango por defecto* con el reloj fijo en `2026-12-23T15:00:00.000Z`;
  - los casos vigentes siguen verdes.

## 3. Persistencia y API (D1, D2, D3, D5, D10)

- [ ] 3.1 `PrismaProfileViewRepository`:
  - `curatedProfileId` en cada `where` cuando viene;
  - en el SQL de `byDay`, la condición con `Prisma.sql`/`Prisma.empty`, parametrizada;
  - `profileId` en `byProfile`;
  - `countHuman` (un `count` con `kind: 'HUMAN'`);
  - `findProfileRef` (`findUnique` de `id`, `slug` y `archivedAt`).

  Verificar: `npm run lint` y `npm run typecheck` verdes; ningún `$queryRawUnsafe` ni concatenación de strings en el SQL (revisión del diff).
- [ ] 3.2 `admin-analytics.controller.ts`:
  - `profileId` en `ViewsRangeQueryDto` (`@IsOptional`, `@IsString`, `@MaxLength(64)`, `@ApiPropertyOptional`);
  - `PreviousPeriodResponse` y `previous` en `ProfileViewsResponse`;
  - `profileId` en `CountBySlug`;
  - `@ApiNotFoundResponse({ type: ErrorResponseDto })`;
  - el handler pasa `profileId`.

  Verificar: `npm run test` verde; `test/architecture.spec.ts` verde sin cambios.
- [ ] 3.3 `test/analytics-profile-filter.e2e-spec.ts` (nuevo) contra `portfolio_dashfilter_e2e`. Crea con Prisma visitas en una ventana propia del pasado (por ejemplo, diciembre de 2020), lejos de las visitas reales de otras suites. Cubre:
  - los escenarios de *Filtro por perfil en el agregado*;
  - los de *Período anterior en el agregado* (incluida *Una visita en el borde*, con `viewedAt` exactos);
  - *Id del perfil en el desglose*;
  - el perfil archivado: se archiva por la API y se desarchiva en `afterAll`;
  - 401 sin sesión.

  Borra en `afterAll` las visitas y los enlaces que creó. Verificar:
  - `npm run test:e2e` verde con `DATABASE_URL` apuntando a `portfolio_dashfilter_e2e` (confirmado con `npm run prisma:status` antes);
  - las suites vigentes que leen el agregado (`admin`, `view-kind`, `share-links`, `curated-profile-lifecycle`, `auth` y `content-admin`) siguen verdes;
  - salida en `verification/3.3-e2e.txt`.

## 4. Contrato (D10)

- [ ] 4.1 `npm run openapi:export` en `backend/` y `npm run api:types` en `frontend/`. Verificar:
  - el diff de `openapi.json` suma solo el query `profileId`, la respuesta 404, `PreviousPeriodResponse`, `previous` y `profileId` en `CountBySlug` (escenario *Cambio aditivo*);
  - `api.d.ts` tiene los tipos del escenario *Respuesta tipada*;
  - el test de deriva del frontend pasa.

## 5. Frontend (D6, D7, D8)

- [ ] 5.1 `shared/use-admin-api.ts`: `useAnalytics({ from, to, profileId }, { enabled })` y `adminKeys.analytics(from, to, profileId)` → `['admin', 'analytics', from, to, profileId ?? 'todos']`. Verificar: `npm run typecheck` verde; el único llamador es `DashboardPage.tsx`, actualizado en 5.3.
- [ ] 5.2 `dashboard/period-delta.ts` (puro): `formatPeriodDelta(total, previousTotal, days)`. Verificar con `period-delta.spec.ts`:
  - *Sube*, *Baja* (con «−», U+2212), *Igual*, *Sin período anterior* y *Último año* (365 → «el año anterior»);
  - la combinación de 1 día no la ofrece el selector y no se prueba.
- [ ] 5.3 `dashboard/ProfileFilter.tsx` y `DashboardPage.tsx`:
  - el selector **Perfil** con `useViewParam('perfil', ['todos', ...ids], 'todos', { omitFallback: true })`;
  - `enabled` en falso mientras la lista carga con `?perfil=` presente;
  - la franja «Mostrando solo», sin «Perfiles vistos» ni **Por perfil** con un perfil;
  - **Solo este** por fila, con nombre accesible «Ver solo <slug>»;
  - el enlace a la ficha con `profileId`;
  - la comparación bajo «Visitas en el rango»;
  - el estado vacío del perfil;
  - el 404 con **Ver todos los perfiles**;
  - el selector deshabilitado si la lista falla.

  Verificar en `DashboardPage.test.tsx`, con MSW:
  - los escenarios de *Filtro por perfil en el Dashboard*. En *Recargar*, se cuenta una sola petición y con `profileId`. En *Elegir un perfil*, `MemoryRouter` y el índice del historial;
  - los de *Comparación con el período anterior en el Dashboard*;
  - *Con un perfil elegido* de *Panel de visitas*;
  - los tests vigentes, incluidos los de `?dias=` del change 1, siguen verdes con `previous` y `profileId` agregados a los fixtures.
- [ ] 5.4 `curated-profiles/ProfileActivity.tsx` y su montaje en la pestaña Publicación de `ProfileBuilderPage.tsx`, después de `ShareLinksPanel`. Verificar en `ProfileActivity.test.tsx` y `ProfileBuilderPage.test.tsx`, con MSW:
  - los escenarios de *Bloque Actividad en la pestaña Publicación*;
  - *Misma consulta que el Dashboard*: un `QueryClient` compartido y un contador de peticiones;
  - *Solo al abrir la pestaña*;
  - *Cambios sin guardar*: sin petición nueva y sin efecto en el aviso de cambios sin guardar;
  - los tests vigentes del constructor (changes 1, 4, 5, 8, 10 y 11) siguen verdes.
- [ ] 5.5 Cierre del código del frontend: `npm run lint`, `npm run typecheck`, `npm test` y `npm run build` en `frontend/`; `npm run perf:budget` igual al de 1.1. Verificar: salida en `verification/5.5-frontend.txt` con la diferencia de `perf:budget` (esperado: 0 bytes en el arranque público; el panel es un chunk aparte).

## 6. Auditoría (D11)

- [ ] 6.1 `frontend/scripts/check-a11y.mjs`: entradas `admin-dashboard-perfil` y `admin-builder-actividad` con el id de `all` que ya resuelve `seedShareLinkVisits`. `setup` cuenta escrituras a `/api/admin/`. `prepare` espera la franja y las filas de **Por enlace**, o la región «Actividad · últimos 30 días» con al menos una fila de enlace, y si no aparecen devuelve un problema con el motivo. Exige 0 escrituras. Verificar: revisión del diff; la corrida va en 7.2.

## 7. App real sobre base descartable

- [ ] 7.1 Preparar `portfolio_dashfilter_check`: en `backend/`, `npm run prisma:deploy`, `SEED_DISPOSABLE_DB=1 npm run seed:example` y `npm run admin:bootstrap` con credenciales de prueba generadas para la sesión (no las del owner). API en un puerto libre y la imagen de `frontend/Dockerfile` contra ella. Verificar: `npm run prisma:status` muestra `portfolio_dashfilter_check`; `GET /health` 200.
- [ ] 7.2 Correr `A11Y_CHECK_DISPOSABLE_DB=1 A11Y_CHECK_PROFILE=ejemplo-backend A11Y_CHECK_ADMIN_EMAIL=… A11Y_CHECK_ADMIN_PASSWORD=… npm run a11y:check -- <base>` contra la app de 7.1. Verificar:
  - sale con 0;
  - las dos entradas nuevas figuran en los dos viewports con 0 `serious`/`critical` y 0 escrituras;
  - las entradas vigentes (`admin`, `admin-dashboard-tablas` y `admin-builder`) siguen sin violaciones bloqueantes;
  - salida en `verification/7.2-a11y.txt`.
- [ ] 7.3 Recorrer **TC-66** completo en Chrome (pasos del manual, 8.1) contra la app de 7.1, en escritorio y a 375 × 812. La sesión se abre con `fetch('/api/auth/login')`, sin escribir la contraseña en un campo. Verificar en `verification/7.3-tc66.txt`:
  - cada petición a `/api/admin/analytics/views` con su query (una sola al recargar con `?perfil=`, ninguna al abrir Publicación si el Dashboard ya la pidió en los últimos 5 minutos);
  - las URL con `?perfil=` y `?dias=`;
  - los textos literales de la franja, la comparación y el bloque;
  - la franja y el bloque sin desbordar a 375 px;
  - la consola sin errores.

  Si algo difiere del caso, anotar lo observado y corregir el texto del manual.

## 8. Documentación (D12)

- [ ] 8.1 `docs/MANUAL.md`:
  - **TC-66 — Ver cómo rinde un perfil** (sección 3, después de TC-65), con la precondición de la base de ejemplo descartable recién sembrada y los pasos y resultados de D12;
  - B2: selector **Perfil** en la tabla de campos, franja, **Solo este**, comparación y los mensajes nuevos;
  - B12: bloque **Actividad**, sus mensajes y la diferencia con las aperturas de **Enlaces de seguimiento**;
  - la fila de TC-66 en la suite (§ 6).

  Verificar: revisión del diff.
- [ ] 8.2 Capturas con `npm run manual:capture -- <base> --only tc66-dashboard-perfil,tc66-actividad,tc18-dashboard` (con `MANUAL_CAPTURE_DISPOSABLE_DB=1`) contra la app de 7.1. `capture-manual.mjs` resuelve el id de `ejemplo-backend` por slug con la sesión y no escribe nada. Verificar: las tres imágenes en `docs/manual/`, cada una ≤ 150 KB y el total ≤ 8 MB; `tc18-dashboard` muestra la comparación.
- [ ] 8.3 `docs/manual/index.html` alineado con `MANUAL.md`: TC-66 con su `article`, el índice lateral, las imágenes nuevas, B2 y B12. Verificar: `npm run manual:check` verde en `frontend/` e `index.html` ≤ 1 MB.
- [ ] 8.4 `docs/CHANGELOG.md` (entrada del change) y `docs/backoffice/PROPUESTA-BACKOFFICE.md` § 5 (fila 12 marcada como hecha). Verificar: revisión del diff.
- [ ] 8.5 Al archivar, `CLAUDE.md` § Roadmap suma la línea: `- [x] \`add-dashboard-profile-filter\` — el agregado de visitas acepta \`profileId\` (404 si no existe; un archivado conserva sus visitas) y devuelve \`previous\` (el período anterior de la misma longitud, solo HUMAN) y \`profileId\` en \`byProfile\`; Dashboard con \`?perfil=\`, «Solo este» y la comparación sin porcentajes; bloque «Actividad · últimos 30 días» en Publicación con aperturas por enlace; sin migración (archivado AAAA-MM-DD)`. Verificar: revisión del diff del archivado.

## 9. Cierre

- [ ] 9.1 Correr todo:
  - `backend/`: `npm run lint`, `npm run typecheck`, `npm run test`, `npm run test:e2e` (contra `portfolio_dashfilter_e2e`) y `npm run openapi:export` sin diferencias en `openapi.json`;
  - `frontend/`: `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`, `npm run perf:budget`, `npm run manual:check` y `npm run api:types` sin diferencias en `api.d.ts`.

  Verificar: todo verde; salida en `verification/9.1-cierre.txt`.
- [ ] 9.2 `npx --no-install openspec validate add-dashboard-profile-filter --strict` y `npx --no-install openspec validate --all --strict`, sin «Archive would refuse» y sin fallas nuevas respecto de `main`. Las de requisitos de más de 500 caracteres ya archivados se reportan aparte. Verificar: salida en `verification/9.2-validacion.txt`.
- [ ] 9.3 Comprobar el alcance:
  - `git diff --stat <punta de la rama del change 11> -- backend/prisma backend/scripts frontend/src/test/setup.ts frontend/src/app frontend/src/features/navigation frontend/package.json backend/package.json` vacío;
  - la base `portfolio` del owner sin escrituras;
  - `portfolio_dashfilter_e2e` y `portfolio_dashfilter_check` borradas.

  Verificar: nota en `verification/9.3-alcance.txt`.
