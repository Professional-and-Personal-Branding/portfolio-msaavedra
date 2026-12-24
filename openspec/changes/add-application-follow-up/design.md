# Design — add-application-follow-up

## Context

Ver `proposal.md`. Estado verificado el 2026-12-23 sobre `main` (`fd04b15`) y sobre las specs de los changes 1 a 8 (`openspec/changes/fix-admin-quick-frictions/`, `add-admin-ui-kit/`, `add-admin-list-toolbar/`, `add-builder-action-bar-and-preview-modes/`, `add-admin-session-reauth/`, `add-inline-visibility-and-reorder/`, `add-safe-delete-with-impact/` y `add-application-from-job-posting/`):

- **Esquema** (`backend/prisma/schema.prisma`):
  - `Application`: `company`, `role`, `jobUrl?`, `portal?`, `notes?`, `status` (`ApplicationStatus`, `DRAFT` por defecto), `appliedAt DateTime? @db.Date`, `statusChangedAt DateTime @default(now())`, `curatedProfileId?` y `shareLinkId? @unique` (los dos `SetNull`), `createdAt` y `updatedAt`. El change 8 suma `jobPostingId?` y `registrationKey? @unique`.
  - `ProfileView`: `curatedProfileId` (`Cascade`), `kind` (`HUMAN`, `OWNER` o `BOT`), `viewedAt` con índice, `shareLinkId?` y `source?`.
  - `CuratedProfile`: `visibility` (`PUBLIC` por defecto), `archivedAt?`, `listed` (`true` por defecto), `views`, `createdAt` y `updatedAt`.
  - Hay 15 migraciones en `main`; el change 8 suma `add_application_job_posting` (16).
- **`application-tracking`** (`backend/src/modules/application-tracking/`):
  - `domain/application-status.ts` define los siete estados, `APPLICATION_TRANSITIONS` (la tabla de la spec), `ACTIVE_APPLICATION_STATUSES` (`DRAFT`, `APPLIED`, `INTERVIEWING`, `OFFER`) e `isApplicationStatus`.
  - `Application` (entidad inmutable) expone `nextStatuses()`, `transitionTo(next, now)` (el mismo estado es un no-op que conserva `statusChangedAt`; salir de `DRAFT` sin fecha fecha con el día UTC del reloj), `withFields`, `withAppliedAt(raw, now)` (400 con `DRAFT` y fecha, o fuera de `DRAFT` sin fecha) y `withLinks`.
  - `InvalidApplicationTransitionError extends RuleViolationError` → 422. `ValidationError` → 400.
  - `UpdateApplicationUseCase` arma la postulación nueva en memoria (campos → estado → fecha → vínculos) y escribe **una vez**; si algo falla no escribe nada (escenario *Edición atómica*).
  - `buildApplicationOutputs(views, rows)` resuelve las aperturas con **una** llamada a `countOpensByShareLink` (sin N+1). `ApplicationOutput` trae `shareLink.opens`, `firstOpenedAt` y `lastOpenedAt` (solo `HUMAN`, toda la historia) y `nextStatuses`.
  - El módulo importa `AnalyticsModule` y usa `PROFILE_VIEW_REPOSITORY`; los casos de uso que escriben reciben `CLOCK`; `ListApplicationsUseCase` y `GetApplicationUseCase` no.
  - El controller aplica `adminValidationPipe` (`whitelist` y `forbidNonWhitelisted`): un campo desconocido da 400.
- **`cv-consistency`** (`backend/src/modules/cv-consistency/`):
  - `CV_ISSUE_CODES` (14 códigos) con `CV_ISSUE_SEVERITY` fija; `runCvRules(snapshot, { asOf })` corre siete reglas puras sobre un `CvSnapshot`. `CvCuratedProfileSnapshot` solo tiene `id`, `slug`, `archived`, los filtros y los textos: **no** tiene `visibility`, `listed` ni `createdAt`.
  - `buildCvReport(snapshot, asOf, locale)` es puro y lo comparten `RunCvConsistencyCheckUseCase` (nueve repositorios, una consulta cada uno, sin escrituras) y `backend/scripts/lib/cv-lint-runner.ts` (`seedToCvSnapshot` del archivo del seed, **sin base**).
  - El módulo «no tiene persistencia propia: lee por los puertos que ya exportan los demás módulos» (comentario de `cv-consistency.module.ts`).
  - Specs que fijan el catálogo: `cv-rules.seeded.spec.ts` (*el catálogo tiene 14 códigos*; cada código tiene su mutación sobre `runCvRules`), `cv-issue-messages.spec.ts` (plantilla ES y EN por código) y `as-of.spec.ts` (ninguna regla `error` depende de `asOf`).
  - El frontend (`revision/RevisionPage.tsx`) pinta cualquier código con su `message` y enlaza con `issueHref(entityType, entityId)`; el perfil curado va a `/admin/perfiles/:id`.
- **`analytics`:** `ProfileViewRepository` tiene `aggregate`, `countByReferrer`, `countByKind`, `countByShareLink`, `countBySource` y `countOpensByShareLink`. Ninguno cuenta visitas `HUMAN` por perfil desde una fecha con una sola consulta: `aggregate` hace cuatro y además devuelve el `slug`, no el id.
- **Home.** `HOME_SLUG = 'all'` en `curated-profile/application/services/profile-path.ts`.
- **Frontend (`frontend/src/features/backoffice/applications/`):**
  - `application-status.ts`: `STATUS_LABELS`, `ACTIVE_STATUSES`, `FILTER_OPTIONS`, `parseFilter`, `filterStatuses`, `formatDay` (sin pasar por `Date`), `formatInstant` (fecha local) y `localToday()` (`AAAA-MM-DD` local).
  - `ApplicationsPage.tsx`: tabla con Empresa y puesto, Estado, Portal, Perfil, Enlace («Abierto el…» con `firstOpenedAt` o «Sin abrir») y Postulada, más **Editar** y **Borrar** con `ConfirmDialog`. Un 422 al guardar muestra `APPLICATION_MESSAGES.transition`.
  - `ApplicationDialog.tsx` y `application-form.ts`: React Hook Form y Zod con mensajes literales; al editar, el selector ofrece el estado actual y sus `nextStatuses`; la fecha se oculta con *Por postular*.
  - `shared/components/ui/dropdown-menu.tsx` existe en el chunk del panel.
- **Changes previos:**
  - Change 1: `useViewParam(name, allowed, fallback)` (`shared/use-view-param.ts`), que escribe con `replace: true` y conserva los demás parámetros.
  - Change 2: `IconButton` con Tooltip, `StatusBadge` (tonos `muted`, `brand`, `brand-2`, `success`, `danger`) con `STATUS_BADGE` en `application-status.ts`, `ConfirmDialog` con `tone` y `EmptyState` con acción. Su spec usa el botón **Borrar** de una postulación como ejemplo de tooltip.
  - Change 3: `ListToolbar` en Postulaciones con `?q=` (filtro en el cliente por empresa o puesto) y el `Select` «Estado»; «Ningún resultado» con **Limpiar filtros**, que quita `q` y `estado` en una escritura.
  - Change 5: un `PATCH` que recibe 401 se retiene y se reenvía una vez después de reautenticar; los `POST` no.
  - Change 7: el menú «Más» deja afuera a Postulaciones porque «el change 9 rehace sus filas».
  - Change 8: `POST /api/admin/applications/register` crea en `DRAFT` con `buildNewApplication`; `ApplicationOutput` suma `jobPosting`; **no toca la fila** de Postulaciones (D12 del change 8) para dejarle el lugar a este.
- **Auditoría y manual.** `check-a11y.mjs` siembra cinco postulaciones «Auditoría a11y …» (una por tono) y audita `admin-postulaciones` y `admin-postulaciones-error`. `capture-manual.mjs` crea tres postulaciones de ejemplo (*Cobalto Ejemplo* en entrevistas con enlace, *Atlas Demo* postulada, *Nimbus Ejemplo* rechazada) para `bo-postulaciones`. B15 es Postulaciones y B16 Revisión, con la tabla «Las 14 reglas». Los changes 1 a 8 reservan TC-55 a TC-62; este, **TC-63**.

## Goals / Non-Goals

**Goals:** que el owner abra Postulaciones y sepa qué tiene que hacer hoy; que lo quieto se note sin que él lo busque; que una apertura reciente del perfil se vea como una señal para escribir; que mover un proceso sea un clic; y que Revisión proponga archivar los perfiles públicos que nadie visita. Todo con reglas puras y testeables, sin superficie pública nueva y con una migración aditiva.

**Non-Goals:** ver `proposal.md`. En particular, nada de email ni de tareas programadas: todo se calcula al leer.

## Decisions

### D1 — `nextActionAt` es una fecha de calendario, como `appliedAt`

`Application.nextActionAt DateTime? @db.Date`, expuesta como `AAAA-MM-DD` o `null`. Es «el día en que quiero volver a mirar esto», no un instante: el owner piensa en días, los atajos suman días y una hora exacta no agrega nada sin notificaciones.

Validación en el dominio (`domain/services/next-action-at.ts`, puro, `Result`):
- forma `AAAA-MM-DD` y fecha real (`2026-02-30` → 400);
- no más de 365 días después del día UTC del reloj (un `2062` por error de tipeo → 400). El pasado se admite: una próxima acción vencida es un dato válido.

Alternativa descartada: **`DateTime` con hora.** Obliga a elegir zona horaria en el servidor y a mostrar horas que nadie fijó.

### D2 — La próxima acción solo existe en procesos activos

- `CLOSED_APPLICATION_STATUSES` = `ACCEPTED`, `REJECTED`, `WITHDRAWN` (el complemento de `ACTIVE_APPLICATION_STATUSES`).
- `Application.transitionTo(next, now)` vacía `nextActionAt` cuando `next` es cerrado, en la misma instancia que cambia el estado; el `PATCH` sigue siendo una sola escritura. Reabrir (`REJECTED` → `APPLIED`) no la restaura.
- `withNextActionAt(raw, now)` con un estado cerrado y una fecha → `ValidationError` «Una postulación cerrada no tiene próxima acción» (400). Con `null` siempre es válido.
- Orden en `UpdateApplicationUseCase`: campos → estado → fecha de postulación → **próxima acción** → vínculos. Así, `PATCH { status: "REJECTED", nextActionAt: "2026-12-30" }` da 400 sin escribir, y `PATCH { status: "REJECTED" }` deja `nextActionAt` en `null`.
- `buildNewApplication` aplica la misma regla al crear (incluido el orquestador del change 8, que crea en `DRAFT`).

Es el mismo patrón que `DRAFT` con `appliedAt` (400), así que el owner ya lo conoce.

Alternativas descartadas:
- **Vaciarla en cualquier cambio de estado.** El owner fija «escribirles el lunes» y pasa la postulación a *En entrevistas* desde la fila: perdería el recordatorio sin pedirlo.
- **Conservarla en los estados cerrados.** Ensucia «Para hacer hoy» con procesos terminados o pide excluirlos en cada lectura.

### D3 — `isStale(status, statusChangedAt, now)` puro en el dominio; la API trae `stale`

`domain/services/is-stale.ts`:

```ts
export const STALE_AFTER_DAYS: Readonly<Record<ActiveApplicationStatus, number>> = {
  DRAFT: 7, APPLIED: 14, INTERVIEWING: 10, OFFER: 5,
};
export function isStale(status: ApplicationStatus, statusChangedAt: Date, now: Date): boolean;
```

- Verdadero si el estado es activo y `now - statusChangedAt >= días × 86 400 000 ms`. Los cerrados, siempre falso. Sin zona horaria: es tiempo transcurrido.
- Los umbrales salen de cuánto se espera razonablemente en cada etapa: un borrador de una semana ya debería enviarse o descartarse; dos semanas sin respuesta es el momento habitual del seguimiento; entre entrevistas, diez días; una oferta no espera más de cinco.
- `ApplicationOutput.stale: boolean`. `buildApplicationOutputs(views, rows, now)` recibe el reloj; `ListApplicationsUseCase`, `GetApplicationUseCase` y `ExportApplicationsUseCase` pasan a inyectar `CLOCK` (el CSV no cambia).

Alternativas descartadas:
- **Calcularlo en el cliente.** La propuesta pide la regla en el dominio, y así queda probada con el reloj inyectado.
- **Que `isStale` mire también `nextActionAt`.** Rompe la firma acordada y mezcla dos ideas. La combinación es de la vista (D4).

### D4 — «Para hoy» se decide con el día local del navegador

`follow-up.ts` (frontend, puro):
- `isDue(app, today)`: estado activo, `nextActionAt !== null` y `nextActionAt <= today`, comparando cadenas `AAAA-MM-DD`.
- `isStaleInView(app, today)`: `app.stale` y **sin** una próxima acción futura (`nextActionAt === null || nextActionAt <= today`). Agendar una próxima acción «pospone» la estancada hasta ese día.
- `today = localToday()`, la misma función con la que el diálogo propone la fecha de postulación.

El servidor no decide «hoy»: con el owner en UTC−3, de 21 a 24 h el día UTC ya es mañana y «Para hoy» mostraría lo de mañana. La próxima acción es una fecha del calendario del owner, así que se compara con su calendario.

Alternativa descartada: **`due` calculado en la API.** Exige mandar el día local en la petición (`?today=`) o aceptar el corrimiento de tres horas.

### D5 — Columna **Seguimiento** y «La abrieron hace N días»

La tabla suma la columna **Seguimiento** después de **Estado**. Las columnas existentes no cambian (tampoco «Abierto el…»). La celda muestra, en este orden y solo lo que aplica:
1. La próxima acción: «Hoy» (`text-brand-ink`), «Vencida el DD/MM/AAAA» (`text-danger-ink`) o «DD/MM/AAAA» (`formatDay`, sin `Date`).
2. `StatusBadge` **Estancada** (ícono `Hourglass`, tono `brand-2`) si `isStaleInView`, con `title` «Sin cambios de estado desde el DD/MM/AAAA».
3. «La abrieron hoy», «La abrieron ayer» o «La abrieron hace N días» (`text-success-ink`, ícono `Eye` decorativo) si `appliedAt` y `shareLink.lastOpenedAt` existen y `lastOpenedAt >= appliedAt` a las 00:00 UTC. N es la diferencia en días de calendario locales entre hoy y `lastOpenedAt`.
4. Sin nada de lo anterior, «—».

`appliedAt` es un día UTC en el backend (D4 de `add-application-tracking`), así que la comparación se hace contra su medianoche UTC. `lastOpenedAt` ya viaja en la respuesta, así que no hace falta otra consulta.

Alternativa descartada: **reemplazar «Abierto el…» por «La abrieron…».** Cambia un requisito vigente (*Abierto el*) que el change 8 también toca, y se pierde la fecha de la primera apertura.

### D6 — Filtro **Seguimiento** en la URL

- `?seguimiento=` ∈ `hoy`, `estancadas`; ausente = *Todas*. Se lee con `useViewParam('seguimiento', …, 'todas', { omitFallback: true })`: elegir *Todas* lo quita de la URL, y un valor desconocido cae a *Todas* sin reescribir.
- Es un segundo `Select` en el hueco de filtros de `ListToolbar`, con la etiqueta «Seguimiento» y las opciones *Todas*, *Para hoy* y *Estancadas*.
- Filtra en el cliente, sobre lo que devolvió la API para `?estado=` y combinado con `?q=`. El conteo de la barra sigue siendo «Mostrando N de M postulaciones», con M lo que devolvió la API.
- Orden: con *Para hoy*, por `nextActionAt` ascendente (lo más vencido primero) y después por empresa; con *Estancadas*, por `statusChangedAt` ascendente. Con *Todas*, el de la API (`updatedAt` descendente).
- **Limpiar filtros** quita `q`, `estado` y `seguimiento` en una sola escritura.
- **Exportar CSV** no cambia: exporta por estado, como con `?q=` (D7 del change 3).

### D7 — Bloque **Para hacer hoy**

- Una `section` con `aria-labelledby` hacia su `h2` «Para hacer hoy», entre el `PageHeader` y la barra.
- Lee `useApplications(ACTIVE_STATUSES)`, la misma clave que el filtro *Activas*: con el filtro por defecto no suma ninguna petición; con otro filtro, suma una lectura de las activas. Así los conteos no dependen del filtro elegido.
- Texto: «2 para hoy · 1 estancada» (`formatCount`) y dos botones, **Ver para hoy** y **Ver estancadas**, que escriben `seguimiento` y quitan `estado` (vuelve a *Activas*) en una sola escritura. Un conteo en cero no muestra su botón.
- Solo se pinta si alguno de los dos conteos es mayor que cero. Si la consulta falla, no se pinta: la lista muestra su propio error.

Alternativa descartada: **un endpoint `GET …/follow-up`.** Los datos ya están en la lista, y «hoy» es del cliente (D4).

### D8 — Menú **Seguimiento de <empresa>** en la fila

En la fila, entre **Editar** y **Borrar**, que siguen a la vista (el change 2 usa **Borrar** de una postulación como ejemplo de tooltip), un `IconButton` (`CalendarClock`) con la etiqueta «Seguimiento de <empresa>» abre un `DropdownMenu`:

- Grupo **Pasar a**: un ítem por estado de `nextStatuses`, con su `STATUS_LABELS`. Manda `PATCH { status }`.
- Grupo **Próxima acción** (solo en estados activos): **En 3 días** y **En 1 semana** (`localToday()` más 3 o 7 días de calendario), y **Quitar próxima acción** si hay una. Manda `PATCH { nextActionAt }`.
- En *Aceptada* no hay acciones y el botón no se pinta.
- **Pasar a Aceptada** abre un `ConfirmDialog` (tono neutral): «¿Marcar como Aceptada?», «Es un estado final: después no se puede cambiar.», botón **Marcar como Aceptada**.

Comportamiento:
- Sin actualización optimista. Mientras el `PATCH` está en vuelo, el botón del menú queda deshabilitado.
- Al terminar se invalida la lista, como al guardar el diálogo. Avisos: «Cobalto Ejemplo: En entrevistas», «Próxima acción: 26/12/2026» y «Próxima acción quitada».
- Un 422 muestra el aviso «Ese cambio de estado no está permitido. Elegí uno de la lista.» (`APPLICATION_MESSAGES.transition`) y refresca la lista: otra pestaña cambió el estado. Cualquier otro error usa `notifyError`.
- El foco vuelve al botón del menú, que sigue montado aunque la fila suba al primer lugar (las filas tienen `key` por id). Si la fila sale de la vista por el filtro (por ejemplo, posponer con *Para hoy*), el foco pasa al campo de búsqueda de la barra, cuyo `role="status"` anuncia el conteo nuevo.
- Las transiciones usan el mismo `PATCH` y el mismo `UpdateApplicationUseCase` que el diálogo, así que cualquier regla posterior sobre los cambios de estado (por ejemplo, el snapshot al pasar a *Postulada* del change 14) aplica igual desde la fila.
- Con el change 5, un `PATCH` que recibe 401 se reenvía después de reautenticar. Reenviar una transición ya aplicada es un no-op (mismo estado), y reenviar una fecha es idempotente.

Alternativas descartadas:
- **Un `Select` de estado en la celda.** Doce controles nativos por pantalla en el móvil, y el cambio se dispara con las flechas del teclado.
- **Mover Borrar al menú.** Rompería el escenario del change 2 y el patrón «Editar y Borrar a la vista» de Postulaciones.

### D9 — Regla `curated.no-recent-views` (sugerencia)

Se emite sobre un perfil curado (`entityType` `curatedProfile`, `field` null, `params` `{ days: 30 }`) si se cumple todo esto:
- no está archivado, es `PUBLIC`, tiene `listed` en verdadero y no es la home (`HOME_SLUG`);
- `createdAt <= now − 30 días`. Un perfil recién creado no tuvo tiempo de recibir visitas, y sin `createdAt` la regla no emite;
- no tiene ninguna visita `HUMAN` con `viewedAt >= now − 30 días`. Las de `OWNER` y `BOT` no cuentan, igual que en `views`.

Mensajes:
- ES: «Es público y figura en los listados, pero nadie lo visitó en {days} días: considerá archivarlo.»
- EN: «It is public and listed, but nobody visited it in {days} days: consider archiving it.»

Severidad `info` («Sugerencia»): un perfil de nicho puede no tener visitas y estar bien. No suma a los errores ni a la insignia de Revisión del change 11.

La home queda afuera: archivarla deja la raíz del sitio en 404. Los `PROTECTED` y los `PRIVATE` quedan afuera porque no figuran en listados ni en el sitemap.

Alternativa descartada: **`warning`.** Con 13 plantillas sin compartir, Revisión se llenaría de avisos el primer mes después del deploy.

### D10 — Reglas de actividad: solo en el panel, con un puerto de `analytics`

- `CV_ISSUE_CODES` pasa a ser la unión de `CV_CONTENT_ISSUE_CODES` (los 14 de hoy) y `CV_ACTIVITY_ISSUE_CODES` (`curated.no-recent-views`). `runCvRules` y `CV_RULES` no cambian.
- `domain/cv-activity.ts` define `CvActivitySnapshot`: `now` y, por perfil curado, `id`, `visibility`, `listed`, `archived`, `isHome`, `createdAt` y `humanViewsInWindow`. `domain/rules/no-recent-views.rule.ts` es una función pura `(activity) => CvIssue[]`.
- `buildCvReport(snapshot, asOf, locale, activity?)`: con `activity`, agrega los hallazgos de actividad antes de ordenar. Sin `activity`, devuelve lo mismo que hoy.
- `RunCvConsistencyCheckUseCase` arma la actividad con los perfiles que ya lee (`CuratedProfile` tiene `visibility`, `listed`, `isArchived` y `createdAt`) y con **una** llamada nueva: `ProfileViewRepository.countHumanViewsByProfileSince(since)` (un `groupBy` por `curatedProfileId` con `kind = HUMAN` y `viewedAt >= since`). `CvConsistencyModule` importa `AnalyticsModule`, como ya hace `application-tracking`.
- `npm run cv:lint` no cambia: llama a `buildCvReport` sin actividad, y su salida sobre `docs/cv-data.json` y sobre el ejemplo es idéntica a la de antes. `backend/scripts` no se toca.

Por qué no va en `cv:lint`:
1. Corre sin base, sobre el archivo del seed, que no tiene visitas ni fecha de alta: la regla no tiene con qué decidir.
2. Corre en el CI, donde una regla que depende del día y del tráfico daría resultados distintos para el mismo commit.
3. Es una señal de uso, no de consistencia del contenido: el archivo del seed puede estar perfecto y el perfil igual no rendir.

Tests:
- `cv-rules.seeded.spec.ts` pasa a verificar 14 códigos **de contenido**;
- `cv-issue-messages.spec.ts` recorre los 15 códigos;
- `no-recent-views.rule.spec.ts` cubre cada condición y los bordes de 30 días.

Alternativas descartadas:
- **Sumar `visibility`, `listed` y `createdAt` a `CvSnapshot`.** Obliga a tocar `seedToCvSnapshot` en `backend/scripts` y metería en `cv:lint` una regla que ahí no puede decidir.
- **Reusar `aggregate`.** Son cuatro consultas, incluido un `date_trunc` por día, para usar una, y devuelve el `slug` en lugar del id.
- **Un lector Prisma propio en `cv-consistency`.** Contradice su diseño: el módulo no tiene persistencia propia.

### D11 — Migración aditiva `add_application_next_action`

`ALTER TABLE "Application" ADD COLUMN "nextActionAt" DATE;` y nada más: sin índice (la lista cabe en memoria y se filtra en el cliente), sin valor por defecto y sin reescribir filas. Se genera con `prisma migrate dev --create-only` sobre una base descartable y se revisa a mano. Es segura para el `preDeployCommand`, y el código anterior la ignora. Con el change 8, la lista pasa de 16 a 17 migraciones.

### D12 — Contrato

- `ApplicationOutput` (y `ApplicationResponse` en Swagger) suma `nextActionAt: string | null` (`AAAA-MM-DD`) y `stale: boolean`. La respuesta de `register` del change 8 los trae porque usa la misma salida.
- `CreateApplicationDto` y `UpdateApplicationDto` suman `nextActionAt?: string | null`, con `@Matches(DAY)` como `appliedAt`. Las reglas reales son del dominio (D1 y D2).
- `CvIssueCode` suma `curated.no-recent-views`.
- `openapi.json` y `api.d.ts` se regeneran con `openapi:export` y `api:types`, nunca a mano.

### D13 — Auditoría

- `seedApplications` de `check-a11y.mjs` le pone a la postulación `APPLIED` `nextActionAt` igual al día de la corrida, así `admin-postulaciones` audita el bloque **Para hacer hoy**, la columna y «Hoy». Sigue siendo idempotente.
- Entrada nueva `admin-postulaciones-seguimiento`: en `/admin/postulaciones?estado=todas`, `prepare` da foco al primer **Seguimiento de …**, lo abre con Enter y espera el grupo «Pasar a». El `setup` cuenta `POST`, `PATCH`, `PUT` y `DELETE` a `/api/admin/` y la entrada exige cero. Al terminar, Escape.

Suma 2 cargas (una entrada por dos viewports). Como siempre, exige `A11Y_CHECK_DISPOSABLE_DB=1`.

### D14 — TC-63 y capturas

**TC-63 — Seguimiento de postulaciones: Para hacer hoy** (sección 3, después de TC-62), sobre la base de ejemplo **descartable**:
1. En *Atlas Demo*, **Seguimiento de Atlas Demo** → **En 3 días**: «Próxima acción: …» y la fecha en la columna.
2. Editar *Atlas Demo* y pulsar **Quitar**; después elegir hoy en **Próxima acción**: la fila dice «Hoy» y aparece **Para hacer hoy** con «1 para hoy».
3. **Ver para hoy**: la URL lleva `?seguimiento=hoy` y la lista muestra solo *Atlas Demo*.
4. Con *Cobalto Ejemplo* (en entrevistas, con enlace), abrir su enlace `?via=` en una ventana privada: la fila dice «La abrieron hoy».
5. **Seguimiento de Cobalto Ejemplo** → **Pasar a Oferta**: aviso «Cobalto Ejemplo: Oferta» y la insignia nueva. Después **Pasar a Aceptada**: pide confirmación; **Cancelar** no cambia nada.
6. Editar *Nimbus Ejemplo* (rechazada): el campo **Próxima acción** no aparece.
7. Revisión: con un perfil público y listado creado hace más de 30 días y sin visitas (en la base descartable, con `UPDATE "CuratedProfile" SET "createdAt" = now() - interval '40 days'` sobre `ejemplo-backend`, documentado como paso de preparación), aparece la sugerencia «… considerá archivarlo.».

La estancada se cubre con los tests (e2e con `statusChangedAt` movido por Prisma en la base descartable), no con un paso manual: exige esperar días o tocar la base.

Capturas con `manual:capture` contra la API de ejemplo:
- nueva `tc63-para-hacer-hoy` (`/admin/postulaciones?seguimiento=hoy`): *Atlas Demo* se crea con `nextActionAt` del día de la captura. Si ya existe con otra fecha, el script le hace **un** `PATCH { nextActionAt }` para que la imagen sea reproducible;
- regenerada `bo-postulaciones`, con la columna nueva.

B15 suma la columna, el bloque, el filtro, el menú, el campo y sus mensajes. B16 pasa a «Las 15 reglas», con la fila de `curated.no-recent-views` y la aclaración de que no corre en `cv:lint`.

## Risks

- **Revisión llena de sugerencias después del deploy.** Treinta días después, cada plantilla que no se compartió aparece como «considerá archivarlo». Lo mitigan la severidad `info` (no cuenta como error ni como aviso) y que la acción es del owner. Si molesta, se reevalúa con datos reales (pregunta abierta 3).
- **Perfil desarchivado.** No hay fecha de desarchivado: un perfil viejo que se desarchiva hoy aparece como frío hasta que reciba una visita. Es un caso raro y la sugerencia es inofensiva.
- **Desfase entre `stale` y la vista.** `stale` se calcula al leer y «hoy» al pintar. El panel tiene `refetchOnWindowFocus: false` y `staleTime` de 5 minutos (`app/query-client.ts`), así que una pestaña abierta de un día para otro muestra lo de ayer hasta que se vuelve a entrar a la pantalla o se recarga. Es el comportamiento del resto del panel y este change no lo cambia.
- **Dos relojes.** `stale` usa el reloj del servidor y «Para hoy», el del navegador. Son preguntas distintas (tiempo transcurrido frente a fecha de calendario) y cada una usa el reloj que le corresponde (D3 y D4).
- **Conflictos al apilar.** `ApplicationsPage.tsx`, `ApplicationDialog.tsx` y `application-status.ts` vienen de los changes 2, 3 y 8. El manual tiene a TC-55 a TC-62 antes. La lista de migraciones del deploy la toca también el change 8. Este change sale de la punta del change 8 y se rebasa sobre `main` antes del PR.
- **Tests que fijan el catálogo de 14 códigos.** Se ajustan a «14 de contenido y 15 en total» en el mismo commit que el código nuevo (D10).
- **Doble fuente para «activos».** `ACTIVE_STATUSES` del frontend y `ACTIVE_APPLICATION_STATUSES` del backend ya existen por separado. `follow-up.ts` usa la misma constante que el filtro *Activas*, y el e2e verifica que el backend vacía `nextActionAt` exactamente en los tres estados que el frontend trata como cerrados.

## Migration Plan

1. La migración `add_application_next_action` corre en el `preDeployCommand` de `api` (`prisma migrate deploy`). Es aditiva y no hace falta un `pg_dump` específico más allá del respaldo habitual antes de un deploy con migraciones (`docs/DEPLOY-RAILWAY.md`, «Deploys siguientes»).
2. Se despliega `api` y después `web`. Un `web` nuevo contra un `api` viejo no recibiría `stale` ni `nextActionAt`, y la columna quedaría en «—»; el orden lo evita.
3. Vuelta atrás: revertir el código alcanza. La columna queda sin uso y el código anterior la ignora.

## Open Questions

Ninguna bloqueante.

1. **[no bloqueante]** Umbrales de estancamiento (D3): *Por postular* 7 días, *Postulada* 14, *En entrevistas* 10 y *Oferta* 5. Opciones:
   - A) esos, como constantes del dominio;
   - B) otros valores que el owner prefiera, también constantes;
   - C) configurables desde el panel.

   Recomiendo **A**: cambiarlos es editar una constante y su test. C suma una tabla y una pantalla para un solo usuario.
2. **[no bloqueante]** ¿Aviso al registrar una segunda postulación para la misma vacante (pregunta 2 del change 8, opción C)? Opciones:
   - A) no en este change;
   - B) sí: un aviso no bloqueante en el diálogo de alta del change 8 cuando la vacante ya tiene una postulación.

   Recomiendo **A**: este change no toca el diálogo de registro y el caso es raro. Si aparece, entra en el change 13, que también trabaja sobre la vacante.
3. **[no bloqueante]** ¿La regla del perfil frío mira 30 días y solo perfiles listados? Opciones:
   - A) sí, como dice la propuesta;
   - B) 60 días, para dar más margen a perfiles de nicho;
   - C) incluir también los no listados (`listed: false`), que solo se abren por enlace.

   Recomiendo **A**, y revisarlo con datos reales un par de meses después del deploy. C marcaría justamente los perfiles pensados para una sola empresa.
4. **[no bloqueante]** ¿Una apertura reciente después de postular cuenta para «Para hoy»? Opciones:
   - A) no: se muestra en la columna, pero no entra en el filtro ni en los conteos;
   - B) sí: una postulación *Postulada* abierta en los últimos 3 días entra en «Para hoy».

   Recomiendo **A**: «Para hoy» queda bajo control del owner (las fechas las pone él), y la señal ya se ve en la fila. B mezcla una regla de producto nueva que la propuesta no pidió.
