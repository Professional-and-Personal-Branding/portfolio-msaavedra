# Design — add-dashboard-profile-filter

## Context

Ver `proposal.md`. Estado verificado el 2026-12-23 sobre `main` (`fd04b15`) y sobre las specs de los changes 1 a 9 (`openspec/changes/fix-admin-quick-frictions/`, `add-admin-ui-kit/`, `add-admin-list-toolbar/`, `add-builder-action-bar-and-preview-modes/`, `add-admin-session-reauth/`, `add-inline-visibility-and-reorder/`, `add-safe-delete-with-impact/`, `add-application-from-job-posting/` y `add-application-follow-up/`). El change 10 (`add-tag-autocomplete`) no toca nada de esto. El change 11 (`add-curated-profile-health`) se escribe en paralelo: este diseño no depende de su texto, solo de que su panel vive en la pestaña Publicación (§ 4.3 de la propuesta).

- **Esquema** (`backend/prisma/schema.prisma`): `ProfileView` tiene `curatedProfileId` (`onDelete: Cascade`), `locale?`, `referrer?`, `userAgent?`, `ipHash?`, `viewedAt`, `kind` (`HUMAN`, `OWNER` o `BOT`), `shareLinkId?` (`SetNull`) y `source?`, con índices en `curatedProfileId`, `viewedAt`, `shareLinkId` y `source`. Borrar un perfil borra sus visitas; archivarlo las conserva.
- **Módulo `analytics`** (`backend/src/modules/analytics/`):
  - `AdminAnalyticsController` (`GET /api/admin/analytics/views`, `JwtAuthGuard`, `adminValidationPipe`) con `ViewsRangeQueryDto` (`from?`, `to?`, `@IsISO8601`). Pasa `parseRangeStart(from)`, `parseRangeEnd(to)` y `siteUrl` al caso de uso, y mapea el error con `toHttpException`.
  - `range-boundaries.ts`: una fecha sin hora vale la medianoche UTC en `from` y el último milisegundo del día en `to`; un instante completo se respeta.
  - `AggregateProfileViewsUseCase`: default `to = now` y `from = to − 30 días`; `from > to` → `ValidationError` (400). Lanza en paralelo `aggregate`, `countByReferrer`, `countByKind`, `countByShareLink` y `countBySource`, todas con `DateRange`.
  - `PrismaProfileViewRepository`: `aggregate` cuenta `HUMAN` con `count` y tres agrupaciones (`byProfile` por `curatedProfileId` con un `findMany` de slugs, `byLocale`, y `byDay` en SQL crudo con `date_trunc`). `countByKind` no filtra por tipo. `countByShareLink` resuelve etiqueta, portal, revocado y slug vigente del perfil del enlace.
  - El repositorio ya lee `CuratedProfile` (slugs) y `ShareLink` para armar el agregado. `curated-profile` y `application-tracking` importan `AnalyticsModule` para usar el puerto; `analytics` no importa ningún módulo de dominio.
  - El change 9 suma `countHumanViewsByProfileSince(since)`: un `groupBy` de todos los perfiles desde una fecha, sin tope superior.
- **Frontend:**
  - `DashboardPage.tsx`: `useAnalytics(from, to)` con la clave `['admin', 'analytics', from, to]`; mapa `slug → { id, archived }` armado con `useCuratedProfilesAdmin()` (la lista incluye archivados); `StatCard` «Visitas en el rango», «Perfiles vistos» e «Idiomas»; secciones **Visitas por día**, **Por perfil** (enlace a la ficha, marca `archivado`, enlace **ver** si no está archivado), **Por idioma**, **Por origen**, **Por enlace**, **Por portal** y **Por tipo**.
  - `ranges.ts`: `rangeOfDays(days)` da el rango cerrado `[hoy − (days − 1), hoy]` en días UTC.
  - El change 1 cambia el rango a `useViewParam('dias', …)` (D7 de `fix-admin-quick-frictions`); el change 3 suma `{ omitFallback }` a `useViewParam`.
  - El change 4 pone la barra de acciones fija y el preview sticky en el constructor. El change 1 lleva la pestaña a `?tab=identidad|seleccion|diseno|publicacion`.
  - En la pestaña Publicación, `ShareLinksPanel` lista los enlaces con `opens` y `lastOpenedAt` de **toda su historia** (requisito *Aperturas por enlace* de `share-links`).
  - Las `TabsContent` de Radix desmontan la pestaña inactiva (no hay `forceMount` en `ProfileBuilderPage.tsx` ni en `ui/tabs.tsx`).
  - `query-client.ts`: `staleTime` de 5 minutos y `refetchOnWindowFocus: false`.
- **Auditoría y manual:**
  - `check-a11y.mjs` siembra visitas `HUMAN` con enlace y portal al perfil `all` (`seedShareLinkVisits`) y audita `admin` y `admin-dashboard-tablas` en `/admin`.
  - `capture-manual.mjs` tiene `tc18-dashboard` (esperar «Por origen»).
  - La base de ejemplo siembra visitas por perfil en los últimos 10 a 25 días (`exampleViews` de `cv-data.example.json`), relativas al momento del seed.

## Goals / Non-Goals

**Goals:** que el owner vea las visitas de un solo perfil con todos sus desgloses; que cada total diga cuánto cambió frente al período anterior equivalente; que la ficha de un perfil muestre su actividad reciente sin ir al Dashboard. Todo con los datos que ya existen, las reglas vigentes de `HUMAN` y `byKind`, y sin superficie pública.

**Non-Goals:** ver `proposal.md`. En particular, ni eventos de conversión (P10 = A) ni migraciones.

## Decisions

### D1 — El filtro es el id del perfil, no el slug

`ViewsRangeQueryDto` suma `profileId?: string` con `@IsOptional()`, `@IsString()` y `@MaxLength(64)`, igual que `curatedProfileId` en los DTO de postulaciones. No se valida la forma del cuid: un valor que no es un id de perfil es simplemente un perfil inexistente (D3).

En la URL del panel el parámetro es `?perfil=<id>`, en español como `?dias=` y `?tab=`. En la API se llama `profileId`, como los demás parámetros de la API.

*Alternativa descartada:* filtrar por `slug`. El slug cambia (renombres con alias de `add-curated-profile-lifecycle`) y un enlace guardado con el slug viejo filtraría un perfil distinto o ninguno. Las visitas se guardan por `curatedProfileId`.

### D2 — El filtro se aplica a todo el agregado, en el repositorio

Con `profileId`, cada lectura del agregado se limita a ese perfil: `total`, `byProfile` (una fila o ninguna), `byLocale`, `byDay`, `byReferrer`, `byShareLink`, `bySource`, `byKind` y `previous`. Las reglas no cambian: los desgloses suman solo `HUMAN` y `byKind` cuenta los tres tipos, ahora del perfil.

El puerto suma un tipo:

```ts
export interface ViewScope extends DateRange {
  /** Solo las visitas de este perfil; ausente = todos. */
  readonly curatedProfileId?: string;
}
```

`aggregate`, `countByReferrer`, `countByKind`, `countByShareLink` y `countBySource` pasan a recibir `ViewScope` en lugar de `DateRange`. Como `ViewScope` extiende `DateRange`, los llamadores que pasan `{ from, to }` siguen compilando. En Prisma, cada `where` suma `curatedProfileId` cuando viene. En el SQL crudo de `byDay`, la condición se arma con `Prisma.sql` (`AND "curatedProfileId" = ${id}` o `Prisma.empty`), siempre parametrizada.

`countByShareLink` filtra por el `curatedProfileId` **de la visita**, no por el perfil del enlace. Son el mismo: la atribución exige que el enlace sea del mismo perfil (D7 de `add-share-links`).

*Alternativa descartada:* filtrar en la capa de aplicación sobre el agregado completo. `byLocale`, `byDay`, `byReferrer` y `bySource` no traen el perfil de cada fila, así que no se pueden recortar después.

### D3 — Perfil inexistente: 404; archivado: 200 con sus visitas

El caso de uso, si recibe `profileId`, consulta `ProfileViewRepository.findProfileRef(id)` → `{ id, slug, archived } | null`:

- `null` → `NotFoundError('Perfil curado no encontrado')` → **404** con el cuerpo de error estándar, sin consultar visitas.
- archivado → **200** con sus visitas. Un perfil archivado ya no recibe visitas nuevas (su link responde 404), pero conserva las pasadas y el Dashboard ya lo lista marcado (D8 de `add-curated-profile-lifecycle`).
- `PRIVATE` o `PROTECTED` → 200, igual que cualquier otro. La visibilidad no cambia lo que el owner puede ver de sus visitas.

El orden de validación es: forma del query (400 por `class-validator`), `from > to` (400 del caso de uso) y después el perfil (404). Así un rango inválido da siempre 400, venga o no `profileId`.

`findProfileRef` vive en el puerto de `analytics` y su adaptador lee `CuratedProfile` con un `findUnique` de `id`, `slug` y `archivedAt`, como el repositorio ya hace para los slugs.

*Alternativas descartadas:*
- **200 con ceros.** Un `?perfil=` viejo (perfil borrado) mostraría «sin visitas» y el owner creería que el perfil existe y no rinde. Con el 404 el cliente lo distingue (D6).
- **Un puerto de `curated-profile`.** `curated-profile` ya importa `AnalyticsModule` para registrar visitas; que `analytics` importe `curated-profile` armaría un ciclo entre módulos.

### D4 — `previous`: el período inmediatamente anterior, de la misma longitud

La respuesta suma `previous: { from, to, total }`:

- `total` cuenta las visitas `HUMAN` del período anterior **con el mismo filtro de perfil**.
- No trae desgloses (pregunta abierta 1).

Los bordes salen de una función pura en `domain/services/range-boundaries.ts`:

```ts
/** Período inmediatamente anterior al rango cerrado [from, to], con la misma longitud. */
export function previousRange(range: DateRange): DateRange {
  const length = range.to.getTime() - range.from.getTime() + 1; // rango cerrado, en ms
  const to = new Date(range.from.getTime() - 1);
  return { from: new Date(to.getTime() - length + 1), to };
}
```

Con el rango cerrado en milisegundos, el anterior termina 1 ms antes de `from` y dura lo mismo: sin superposición y sin hueco. Ejemplos:

| Rango pedido | `previous` |
|---|---|
| `from=2026-12-01&to=2026-12-07` (resueltos a `2026-12-01T00:00:00.000Z` y `2026-12-07T23:59:59.999Z`) | `2026-11-24T00:00:00.000Z` a `2026-11-30T23:59:59.999Z` (los 7 días anteriores) |
| `from=2026-11-24&to=2026-12-23` (el rango de 30 días del panel) | `2026-10-25T00:00:00.000Z` a `2026-11-23T23:59:59.999Z` |
| Sin `from` ni `to`, con el reloj en `2026-12-23T15:00:00.000Z` (`from = to − 30 días`) | `2026-10-24T14:59:59.999Z` a `2026-11-23T14:59:59.999Z` |
| `from=2026-10-05T12:00:00Z&to=2026-10-05T13:00:00Z` | `2026-10-05T10:59:59.999Z` a `2026-10-05T11:59:59.999Z` |

En el rango por defecto el anterior dura 30 días más 1 ms, porque el rango pedido también es cerrado en sus dos puntas. Es la misma regla y no vale la pena un caso especial.

El total sale de un método nuevo, `countHuman(scope): Promise<number>` (un `count` con `kind: 'HUMAN'`, el rango y el perfil). Se lanza en el mismo `Promise.all` que las demás lecturas.

*Alternativas descartadas:*
- **Llamar a `aggregate` con el rango anterior.** Son cuatro consultas para usar un número.
- **Reusar `countHumanViewsByProfileSince` del change 9.** No tiene tope superior y agrupa todos los perfiles.
- **El mes calendario anterior.** No coincide con los rangos del panel (7, 30, 90 y 365 días) y compara períodos de distinto largo.

### D5 — `profileId` en cada fila de `byProfile`

`byProfile` pasa a `[{ profileId, slug, views }]`. El repositorio ya agrupa por `curatedProfileId`, así que es un campo más en el mapeo. Lo usan **Solo este** (D7) y el enlace a la ficha, que deja de depender del mapa `slug → id`. El mapa sigue solo para la marca `archivado`.

*Alternativa descartada:* mantener el mapeo en el cliente. Si la lista de perfiles falla o todavía no llegó, el Dashboard no podría armar los enlaces de filtro.

### D6 — `?perfil=` en el Dashboard

- **Lectura:** `useViewParam('perfil', ['todos', ...ids], 'todos', { omitFallback: true })`, con `ids` de `useCuratedProfilesAdmin()`. Elegir «Todos los perfiles» borra el parámetro; elegir un perfil escribe `?perfil=<id>` con `replace` y conserva `?dias=` (el hook ya conserva los demás parámetros).
- **Mientras la lista de perfiles carga** y la URL trae `?perfil=`, la consulta de visitas espera (`enabled: false`). Así no se pide el agregado global para reemplazarlo un instante después por el filtrado.
- **Id desconocido** (la lista cargó y no lo tiene, por ejemplo un perfil borrado): el selector muestra «Todos los perfiles», se pide el agregado sin filtro y la URL no se reescribe, como `?dias=15` en el change 1.
- **Si la lista de perfiles falla:** el selector queda deshabilitado con «Todos los perfiles» y el Dashboard pide sin filtro. Las cifras globales no dependen de esa lista.
- **404 de la API** (el perfil se borró entre la carga de la lista y la consulta): `ErrorPanel` con «Ese perfil ya no existe.» y el botón **Ver todos los perfiles**, que quita `?perfil=` e invalida la lista.
- **Selector:** `Select` con `aria-label="Perfil"`, junto al de rango. Las opciones son «Todos los perfiles», los perfiles no archivados por slug en orden alfabético y después los archivados como «<slug> (archivado)».
- **Clave de caché:** `['admin', 'analytics', from, to, profileId ?? 'todos']`.

*Alternativa descartada:* guardar el perfil elegido en el estado del componente. Se pierde al recargar y no se puede enlazar desde el constructor (D8).

### D7 — Qué cambia en la pantalla

**Con un perfil elegido:**
- Arriba de los totales aparece una franja «Mostrando solo **<slug>**», con la marca `archivado` si corresponde y los enlaces **Editar** (`/admin/perfiles/<id>`), **Ver** (la vista pública, solo si no está archivado) y **Quitar filtro**, que vuelve a «Todos los perfiles».
- No se muestran la tarjeta «Perfiles vistos» ni la sección **Por perfil**: con un perfil, las dos dicen lo mismo que el total.
- El resto de las secciones se muestra igual, con los datos del perfil.
- El estado vacío dice «Este perfil no tuvo visitas de personas en el rango.» y, como hoy, convive con **Por tipo** si hubo visitas propias o de bots.

**Sin filtro:** cada fila de **Por perfil** suma el enlace **Solo este** (nombre accesible «Ver solo <slug>»), que lleva a `?perfil=<profileId>` conservando `?dias=`.

**Comparación con el período anterior**, con o sin filtro, bajo la cifra de «Visitas en el rango». La arma una función pura, `formatPeriodDelta(total, previousTotal, days)` en `dashboard/period-delta.ts`:
- «+4 frente a los 30 días anteriores (8)» si sube;
- «−2 frente a los 30 días anteriores (8)» si baja, con el signo menos tipográfico;
- «Igual que los 30 días anteriores (8)» si no cambia;
- «Sin visitas de personas en los 30 días anteriores» si el anterior es 0.

Con «Último año», el texto dice «el año anterior». La dirección se lee en el texto (signo y palabras), no en un color, y la línea se lee como parte de la tarjeta.

*Alternativa descartada:* el porcentaje. Con volúmenes chicos («de 1 a 3 visitas: +200 %») exagera, y con el anterior en 0 no está definido (pregunta abierta 2).

### D8 — Bloque «Actividad» en la pestaña Publicación

`ProfileActivity.tsx` es una `section` con `aria-labelledby` y el título «Actividad · últimos 30 días». Va en Publicación, después de **Enlaces de seguimiento**:

- **Perfil guardado:** una consulta `useAnalytics({ ...rangeOfDays(30), profileId: id })`, la misma clave que el Dashboard con `?perfil=<id>` y el rango por defecto, así que comparten caché. Muestra:
  - las visitas de personas con la comparación de D7;
  - **Aperturas por enlace**: la lista de `byShareLink` del rango (etiqueta, portal, `revocado` y visitas), con una fila final «Sin enlace» igual a `total` menos la suma;
  - el enlace **Ver en el Dashboard** (`/admin?perfil=<id>`).
- **Sin visitas de personas en el rango:** «Nadie abrió este perfil en los últimos 30 días.» y el enlace al Dashboard, que puede tener visitas propias o de bots en **Por tipo**.
- **Perfil nuevo sin guardar:** «Guardá el perfil para ver su actividad.» y ninguna petición, como **Enlaces de seguimiento**.
- **Error de la consulta:** un mensaje en línea con **Reintentar**, sin afectar el resto de la pestaña ni la barra fija del change 4.

El bloque mira lo **guardado**: los cambios sin guardar del borrador no le cambian nada y no participan del aviso de cambios sin guardar. Como Radix desmonta la pestaña inactiva, la consulta solo sale al abrir Publicación.

Las aperturas de este bloque son **del rango** y las de **Enlaces de seguimiento**, de **toda la historia**. Los dos títulos lo dicen («últimos 30 días» frente a «aperturas»), y el manual lo explica en B12.

*Alternativas descartadas:*
- **Sumar las aperturas del rango a `ShareLinksPanel`.** Mezcla dos períodos en la misma fila y obliga a cambiar `GET …/share-links`.
- **Un endpoint por perfil** (`GET /api/admin/curated-profiles/:id/activity`). Devuelve lo mismo que el agregado filtrado y duplicaría las reglas de `HUMAN`.

### D9 — Clean Architecture

- `previousRange` es pura y vive en `domain/services/`.
- El caso de uso recibe el puerto por el token `PROFILE_VIEW_REPOSITORY` y devuelve `Result`: `ValidationError` o `NotFoundError`, nunca excepciones.
- Prisma queda en `infrastructure/persistence/`.
- No se importa ningún módulo nuevo. `test/architecture.spec.ts` sigue verde sin cambios.
- Los dobles de prueba que implementan `ProfileViewRepository` en `analytics`, `application-tracking` y `curated-profile` suman `countHuman` y `findProfileRef`.

### D10 — Contrato

El cambio es aditivo:
- `GET /api/admin/analytics/views` suma el query `profileId` (opcional) y la respuesta 404 documentada;
- `ProfileViewsResponse` suma `previous` (schema `PreviousPeriodResponse` con `from`, `to` y `total`, todos obligatorios);
- `CountBySlug` suma `profileId` (obligatorio).

Un cliente viejo ignora los campos nuevos. `openapi.json` y `api.d.ts` se regeneran con `npm run openapi:export` y `npm run api:types`, nunca a mano. `ProfileViews` del frontend sigue siendo `Schemas['ProfileViewsResponse']`.

### D11 — Auditoría

`check-a11y.mjs` suma dos entradas con sesión, en móvil y escritorio, sobre el perfil `all`, que ya recibe las visitas con enlace y portal de `seedShareLinkVisits`:
- `admin-dashboard-perfil`: `/admin?perfil=<id de all>`. Espera la franja «Mostrando solo all» y la tabla **Por enlace** con filas.
- `admin-builder-actividad`: `/admin/perfiles/<id de all>?tab=publicacion`. Espera la región «Actividad · últimos 30 días» con al menos una fila de **Aperturas por enlace**.

Ninguna de las dos escribe a `/api/admin/`. La preparación cuenta las escrituras y exige 0.

### D12 — TC-66 y capturas

El manual suma **TC-66 — Ver cómo rinde un perfil** (sección 3, después de TC-65), con la base de ejemplo descartable recién sembrada:
1. En **Por perfil**, **Solo este** sobre `ejemplo-backend`: la URL suma `?perfil=`, aparece la franja y desaparece **Por perfil**.
2. Las cifras del perfil y la comparación «Sin visitas de personas en los 30 días anteriores». El ejemplo siembra sus visitas en los últimos 14 días.
3. **Últimos 7 días**: la URL conserva `?perfil=` y suma `?dias=7`.
4. Recargar: se mantienen el rango y el perfil.
5. Abrir `/admin?perfil=no-existe`: «Todos los perfiles» y la URL sin cambios.
6. **Quitar filtro**.
7. En el constructor de `ejemplo-backend`, pestaña Publicación: el bloque **Actividad** y **Ver en el Dashboard**.
8. En un perfil nuevo sin guardar: el mensaje de guardar primero.

Las cifras exactas del ejemplo dependen del día del seed. El caso dice qué se ve y no fija números, salvo la comparación del paso 2, que es estable si el seed es del mismo día.

Se actualizan B2 (selector **Perfil**, franja, **Solo este**, comparación y mensajes) y B12 (bloque **Actividad**, mensajes y la diferencia con las aperturas de **Enlaces de seguimiento**), más la fila de la suite (§ 6). Capturas nuevas con `manual:capture`: `tc66-dashboard-perfil` (`/admin?perfil=<id de ejemplo-backend>`, esperar «Mostrando solo») y `tc66-actividad` (`/admin/perfiles/<id>?tab=publicacion`, esperar «Actividad»). Las dos resuelven el id por slug con la sesión y no escriben nada.

## Risks

- **Dos «visitas de 30 días» que no coinciden.** La salud del perfil del change 11 cuenta las visitas de 30 días. Si usa `countHumanViewsByProfileSince(now − 30 días)`, es una ventana móvil de 720 horas. El bloque **Actividad** usa 30 días calendario UTC completos, hoy incluido. El mismo perfil puede mostrar 12 en un panel y 13 en el otro, en la misma pestaña. Mitigación: el título del bloque dice «últimos 30 días» y la pregunta abierta 3 propone alinear el change 11 al mismo rango.
- **Un perfil nuevo compara contra un período vacío.** Siempre va a decir «Sin visitas de personas en los 30 días anteriores». Es verdad y no engaña; el porcentaje sí lo haría (D7).
- **Visitas sembradas por `a11y:check`.** Las entradas nuevas leen visitas que la propia corrida sembró en una base descartable. No cambian `seedShareLinkVisits`.
- **Costo de la consulta.** Con `profileId` hay siete lecturas en paralelo en lugar de cinco (`countHuman` y `findProfileRef` más las de hoy). Son `count` y `groupBy` sobre índices existentes, con el volumen de un portafolio personal. Si algún día pesa, el índice compuesto `(curatedProfileId, viewedAt)` es una migración aditiva aparte.
- **Conflictos al apilar.** `DashboardPage.tsx` viene de los changes 1 y 2 (y el 16 lo re-tematiza después). `ProfileBuilderPage.tsx` viene de los changes 1, 4, 5, 8, 10 y 11. El manual tiene TC-55 a TC-65 antes. Este change sale de la punta del change 11 y se rebasa sobre `main` antes del PR.
- **Un MODIFIED que cruce con el change 11.** Si el change 11 también modifica *Lectura agregada para el administrador* o *Panel de visitas*, el segundo en archivarse tiene que partir del texto que dejó el primero. Se revisa en la tarea 1.1.

## Migration Plan

Sin migración de datos ni de esquema. Despliegue normal: primero `api`, después `web`.
- Un `web` nuevo contra un `api` viejo no recibe `previous` ni `profileId` y el filtro no funciona; el orden lo evita.
- Un `web` viejo contra un `api` nuevo ignora los campos nuevos.

Vuelta atrás: revertir el commit. Los enlaces con `?perfil=` que se hayan guardado siguen abriendo el Dashboard; con la versión anterior, el parámetro se ignora.

## Open Questions

Ninguna bloqueante.

1. **[no bloqueante]** ¿`previous` con desgloses, para mostrar la diferencia de cada perfil en **Por perfil**? Opciones:
   - A) no: solo el total, como en este change;
   - B) `previous.byProfile`, con una columna de diferencia en **Por perfil**.

   Recomiendo **A**. Con un perfil elegido, el total ya es la diferencia de ese perfil. B suma una agrupación por consulta y una columna que, con pocas visitas, va a ser casi siempre «+1» o «−1».
2. **[no bloqueante]** ¿La comparación en porcentaje? Opciones:
   - A) diferencia absoluta y total anterior (D7);
   - B) porcentaje;
   - C) las dos.

   Recomiendo **A**. Con el volumen actual el porcentaje exagera, y con el anterior en 0 no está definido.
3. **[no bloqueante]** ¿Cómo se alinean las «visitas de 30 días» del bloque **Actividad** y de la salud del perfil (change 11)? Opciones:
   - A) cada uno con su ventana, y el riesgo documentado;
   - B) el change 11 cuenta con el mismo rango cerrado que el panel: desde la medianoche UTC de hace 29 días hasta el final de hoy. Es el `from` de `rangeOfDays(30)` y lo puede calcular el caso de uso del change 11;
   - C) la salud deja de mostrar el número y enlaza al bloque **Actividad**.

   Recomiendo **B** si el change 11 todavía no está implementado: el owner ve un solo número. Si ya lo está, **A**, y que el texto de cada panel diga su ventana. La decisión toca el change 11 y la tiene que coordinar la sesión principal.
