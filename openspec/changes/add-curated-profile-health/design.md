# Design — add-curated-profile-health

## Context

Ver `proposal.md`. Verificamos el estado el 2026-12-23 sobre `main` (`fd04b15`) y sobre las specs de los changes 1 a 10 (`openspec/changes/`), más la del change 12 (`add-dashboard-profile-filter`) por la ventana de visitas.

### Backend: `cv-consistency`

- `RunCvConsistencyCheckUseCase` lee nueve repositorios en paralelo, una consulta cada uno: los de perfil, experiencias, categorías de skills, formación, certificaciones, proyectos, repositorios destacados, enlaces y perfiles curados.
- Arma un `CvSnapshot` con `toCvSnapshot` y llama a `buildCvReport(snapshot, asOf, locale)`. Esa función es pura y también la usa `cv:lint`.
- El módulo «no tiene persistencia propia»: inyecta los puertos de dominio de los demás módulos (`CURATED_PROFILE_REPOSITORY`, entre otros). De `curated-profile` importa solo `domain/` (entidad, repositorio y `select-by-tags`).
- El controller (`admin/consistency`) aplica `JwtAuthGuard`, `@RequestLocale()` y `Cache-Control: no-store`.

### Lo que suma el change 9 (`add-application-follow-up`)

- `CvConsistencyModule` importa `AnalyticsModule`.
- `ProfileViewRepository.countHumanViewsByProfileSince(since)`: un `groupBy` por perfil con `kind = HUMAN` y `viewedAt >= since`.
- `CvActivitySnapshot` y la regla `curated.no-recent-views` (`info`), que corre solo en el panel. Su ventana es `now − 30 días`, un tiempo transcurrido.
- `buildCvReport(snapshot, asOf, locale, activity?)`.
- El catálogo pasa a 15 códigos: 14 de contenido y 1 de actividad.

### Lo que define el change 12 (`add-dashboard-profile-filter`)

- El bloque «Actividad» del constructor cuenta las visitas con `rangeOfDays(30)`: el rango cerrado `[hoy − 29, hoy]` en días UTC, desde la medianoche UTC de hace 29 días hasta el final de hoy (`range-boundaries.ts`).
- Su pregunta abierta sobre este change propone que la salud cuente con ese mismo rango.

### Reglas que ya existen

- **`translationsRule`** recorre los dos idiomas con `isMissingTranslation`, el mismo predicado que `detectMissingTranslations` del constructor. Cubre los mismos campos y entidades: perfil base, idiomas, experiencias, categorías, proyectos, repositorios, formación, certificaciones, enlaces y perfiles curados no archivados.
- **`curatedRule`**: `orphan-reference`, `conflicting-reference`, `unmatched-filter-tag` y `no-experiences`, todas sobre perfiles no archivados.

### `curated-profile`

- **`CuratedProfileComposer.composeWithResolution(curated, locale)`**:
  - lee en paralelo el perfil, las experiencias visibles, las categorías y el tema, y usa `PortfolioSectionsLoader.load()` (cinco lecturas de los ítems visibles);
  - aplica `selectByTags`, `selectSkillCategories`, `resolveSections` y `completeSections(sections, sectionsWithData(output))`;
  - devuelve el DTO más la `resolution`, que tiene las entidades seleccionadas con sus ids.
  - Lo comparten la ruta pública y el preview. Cada llamada vuelve a leer todo.
- **`sectionsWithData(output)`** es la única definición de «sección con datos». `MIN_REPOSITORIES_FOR_SECTION = 2`. Con `sectionsOrder` vacío, `resolveSections` usa el catálogo completo.
- **`ShareLinkRepository`** tiene `listByProfile`, `findByCode`, `findById`, `create`, `save` y `findActiveLinkedIn`, pero ningún conteo por perfil. `ShareLink.isActive()` es `revokedAt === null`.
- **Puertos que exporta** (change 8): `SHARE_LINK_ISSUER` en `application/ports/`, con su adaptador en `infrastructure/adapters/`. `test/architecture.spec.ts` controla `job-posting` ↔ `curated-profile` y `application-tracking` → `curated-profile` con reglas que tienen autocontrol.
- **Rutas.** `admin/curated-profiles` ya tiene `GET :id`. Un `GET admin/curated-profiles/health` quedaría capturado por `:id`.

### Frontend (`frontend/src/features/backoffice/`)

- **`AdminShell.tsx`.** `NAV` tiene nueve ítems; **Revisión** usa el ícono `ListChecks`. `NavLinks` se pinta dos veces: en la barra desde `xl` y en el `Sheet` móvil.
- **`useCvConsistency`** (`use-admin-api.ts:276-285`) usa la clave `adminKeys.consistency` = `['admin','consistency']`, con `staleTime: 0` y `refetchOnMount: 'always'`. Lo usa solo `RevisionPage`.
- **`invalidate(client, key)`** es el helper único con el que todas las mutaciones del panel invalidan su lista (`use-admin-api.ts`, `use-formacion-api.ts`, `use-proyectos-api.ts`, `use-portada-api.ts`, `use-job-postings-api.ts` y otros). La caché global tiene `staleTime` de 5 minutos y `refetchOnWindowFocus: false` (`app/query-client.ts`).
- **`issue-links.ts`.** `issueHref(entityType, entityId)` lleva cada lista a `?editar=<id>` y el perfil curado a `/admin/perfiles/<id>`.
- **Pestaña Publicación** (`ProfileBuilderPage.tsx`), en este orden:
  - visibilidad y token;
  - enumeración y archivado;
  - el link con su aviso de que no resuelve y `MissingTranslationsNotice` (borrador, idioma del preview);
  - `ResumeDownload`;
  - LinkedIn;
  - `ShareLinksPanel`;
  - las visitas.
  - El change 8 le suma **Registrar postulación**.
- **Perfiles** (`ProfilesPage.tsx`): una fila por perfil con título, insignias de visibilidad, «Archivado» y «No enumerado», el slug y las visitas.
  - El change 3 suma la barra (`?q=`, `?estado=`, `?agrupar=rol`) y oculta los archivados por defecto.
  - El change 7 deja a la vista **Abrir** y **Editar** y pasa **Duplicar** y **Borrar** al menú «Más».

### Changes previos

- **Change 1:** `useViewParam` y `?tab=identidad|seleccion|diseno|publicacion`, que se escribe con `replace` y deja abierta la pestaña pedida. Su proposal deja para este change los enlaces de Revisión a la pestaña y la insignia.
- **Change 2:** `StatusBadge`, con los tonos `muted`, `brand`, `brand-2`, `success` y `danger`.
- **Change 5:** reautenticación; los `GET` no se retienen.
- **Change 7, pregunta abierta 2:** si mostrar en el diálogo de borrado los perfiles que toman el ítem por sus tags. Recomendó evaluarlo al cerrar este change.
- **Change 9:** la sugerencia del perfil frío «no suma a los errores ni a la insignia de Revisión del change 11».
- **Change 10:** TC-64.

### Auditoría y manual

- `check-a11y.mjs` audita `admin-perfiles`, `admin-revision` y `admin-builder` (el primer perfil, con teclado).
- Capturas que toca el change: `tc12a-perfiles-lista` (B8), `tc16-publicacion` (B12) y `bo-revision` (B16).
- Los changes 1 a 10 reservan del TC-55 al TC-64; este reserva **TC-65**.

## Goals / Non-Goals

**Goals:**
- Que el owner vea, en la lista y en la pestaña Publicación, si un perfil guardado está listo para enviarse, y por qué no.
- Que cada hallazgo lleve con un clic a donde se corrige.
- Que **Revisión** diga cuántos pendientes hay sin entrar.
- Todo componiendo lo que ya existe (reglas, composer, visitas y enlaces), con una cantidad fija de consultas, sin escrituras y sin que un módulo lea los repositorios internos de otro por fuera de un puerto.

**Non-Goals:** ver `proposal.md`. En particular, la salud no bloquea nada, no evalúa el borrador sin guardar y no corre en `cv:lint`.

## Decisions

### D1 — La salud vive en `cv-consistency`

`GetCuratedProfileHealthUseCase` y `ListCuratedProfileHealthUseCase` (un `execute()` cada uno) van en `cv-consistency/application/use-cases/`, junto al controller nuevo `AdminCuratedProfileHealthController`.

Hay tres razones:
1. La salud es la revisión de consistencia mirada desde un perfil.
2. Ese módulo ya arma el reporte y, con el change 9, la actividad.
3. Ya depende de `CuratedProfileModule` y de `AnalyticsModule`, así que la dependencia va en un solo sentido.

Alternativas descartadas:
- **En `curated-profile`.** Necesitaría el reporte de `cv-consistency`, que ya importa `CuratedProfileModule`: se forma un ciclo de módulos.
- **Un módulo nuevo `curated-profile-health`.** Obliga a exportar desde `cv-consistency` un puerto para el reporte y a duplicar el cableado, para un caso de uso que comparte casi toda la lectura con Revisión.

### D2 — Puerto de lectura `CURATED_PROFILE_INSPECTOR`, exportado por `curated-profile`

`curated-profile/application/ports/curated-profile-inspector.ts`:

```ts
export const CURATED_PROFILE_INSPECTOR = Symbol('CuratedProfileInspector');

export type InspectedEntityType =
  | 'experience' | 'skillCategory' | 'skill' | 'project'
  | 'repository' | 'education' | 'certification' | 'socialLink';

export interface CuratedProfileInspection {
  readonly profileId: string;
  /** `sectionsOrder` sin las ocultas y solo con ids del catálogo; vacío si `sectionsOrder` está vacío. */
  readonly requestedSections: readonly SectionId[];
  /** Secciones que la ruta pública pinta, en orden (`output.sections`). */
  readonly renderedSections: readonly SectionId[];
  /** Ítems por sección; Skills cuenta skills, no categorías. */
  readonly sectionItems: Readonly<Record<SectionId, number>>;
  /** Ids que la selección resuelve, por tipo. */
  readonly selectedIds: Readonly<Record<InspectedEntityType, readonly string[]>>;
  readonly activeShareLinks: number;
}

export interface CuratedProfileInspector {
  /** Una inspección por perfil recibido, en el mismo orden. Lee los datos una sola vez. */
  inspect(profiles: readonly CuratedProfile[]): Promise<CuratedProfileInspection[]>;
}
```

- **Entrada.** El puerto recibe las entidades que el caso de uso ya leyó con `CURATED_PROFILE_REPOSITORY`, así no se leen dos veces.
- **Adaptador.** `curated-profile/infrastructure/adapters/composer-curated-profile-inspector.ts`:
  - usa `CuratedProfileComposer` (D3);
  - cuenta los enlaces activos con `ShareLinkRepository.countActiveByProfile(ids)`, nuevo: un `groupBy` por `curatedProfileId` con `revokedAt: null`;
  - el locale es `es`, porque los conteos y los ids no dependen del idioma.
- **Cableado.** `CuratedProfileModule` lo provee y lo exporta. `CvConsistencyModule` ya importa `CuratedProfileModule`.

Es el mismo patrón que `SHARE_LINK_ISSUER` y `JOB_POSTING_READER`: el dueño del dato define el puerto, lo implementa y lo exporta. El consumidor importa solo `application/ports/` y las entidades de `domain/`.

Alternativas descartadas:
- **Inyectar `CuratedProfileComposer` en `cv-consistency`.** Acopla el consumidor a una clase concreta de otro módulo y a su DTO público completo, que la salud no necesita. Es el mismo motivo por el que el change 8 descartó inyectar `CreateShareLinkUseCase`.
- **Reimplementar la selección en `cv-consistency` con `selectByTags`.** Duplica `selectSkillCategories`, el orden, el umbral de repositorios y `completeSections`. Si la ruta pública cambia, la salud mentiría.
- **Leer `ShareLink` con Prisma desde `cv-consistency`.** Rompe «sin persistencia propia» y la separación por módulo.

### D3 — El composer separa la lectura de la composición

`CuratedProfileComposer` suma:

```ts
loadSources(): Promise<ComposerSources>; // perfil, experiencias visibles, categorías y loader: las mismas lecturas de hoy, sin el tema
composeFrom(sources: ComposerSources, curated: CuratedProfile, locale: Locale, theme: Theme | null)
  : { output: CuratedProfileOutput; resolution: CuratedProfileResolution };
```

- `composeWithResolution(curated, locale)` pasa a ser `Promise.all([loadSources(), resolveTheme(curated.themeId)])` seguido de `composeFrom(...)`. `compose` no cambia.
- La salida es idéntica para la ruta pública, el preview, el head, el JSON Resume y el sitemap. Los specs vigentes lo cubren, y se suma uno que compara `composeWithResolution` con `composeFrom(await loadSources(), …)` sobre los mismos datos.
- El inspector llama a `loadSources()` **una vez** y a `composeFrom(sources, curated, 'es', null)` por perfil. El tema no influye en la selección ni en las secciones.
- Con eso arma la inspección:
  - `renderedSections` es `output.sections`;
  - `sectionItems` sale de las listas de `output` (Skills suma `skills.length` de cada categoría; `hero`, `stats` y `contact` cuentan 1 si tienen datos);
  - `selectedIds` sale de la `resolution`.
- Lecturas por pedido de salud, fijas e independientes de la cantidad de perfiles:
  - las 9 del reporte;
  - las 2 de visitas (la del perfil frío del change 9 y la de D8);
  - las 3 del composer más las 5 del loader;
  - la de enlaces.

Alternativas descartadas:
- **Llamar a `composeWithResolution` por perfil.** Con 14 perfiles son unas 130 consultas por carga de Perfiles, y otra vez después de cada escritura (D12).
- **Pasarle al composer las entidades que ya leyó `cv-consistency`.** Las lecturas no coinciden: el composer lee los visibles y Revisión lee todos. Además acopla el composer al formato del snapshot.

### D4 — Los hallazgos de la salud son los de Revisión filtrados por lo que el perfil muestra

`cv-consistency/domain/health/filter-issues-for-profile.ts` (puro) conserva un hallazgo del reporte (`buildCvReport` con actividad) si cumple una de estas condiciones:

| `entityType` | Se conserva si… |
|---|---|
| `curatedProfile` | `entityId` es el perfil |
| `profile`, `language` | siempre: el perfil base y sus idiomas salen en todo perfil |
| `experience` | está en `selectedIds.experience` y `experience` está en `renderedSections` |
| `skillCategory`, `skill` | está en `selectedIds.skillCategory` o `selectedIds.skill`, y `skills` se pinta |
| `project` | está en `selectedIds.project` y `projects` se pinta |
| `repository` | está en `selectedIds.repository` y `repositories` se pinta |
| `education`, `certification` | está en su lista y su sección se pinta |
| `socialLink` | está en `selectedIds.socialLink` y `presence` se pinta |

- Así, lo que no ve el reclutador (ítems fuera de la selección o secciones ocultas) no cuenta para el perfil, aunque siga en Revisión.
- Los mensajes, las etiquetas y el orden son los de Revisión: el mismo `CvIssueOutput`.
- Los faltantes ES/EN **son** los `i18n.missing-translation` conservados. `translations: { es, en }` los cuenta por `params.locale`.
  - No se usa `detectMissingTranslations` del preview: tiene el mismo predicado y los mismos campos (lo dice la spec de `cv-consistency`), así que se contarían dos veces.
  - Tampoco se usa en lugar de `translationsRule`: ese detector no tiene mensajes ni etiquetas.
- Un perfil archivado no tiene hallazgos de perfil curado, porque las reglas lo saltean. Por eso va por otro camino (D6).

Alternativa descartada: **solo los hallazgos con `entityType` `curatedProfile`.** Se pierden justamente los que más importan antes de enviar: una experiencia sin traducir que el perfil muestra, o una URL `http` en su proyecto.

### D5 — Dos chequeos de secciones, solo en la salud

`cv-consistency/domain/health/section-checks.ts` (puro, sobre la inspección):

- **`section.single-item`** (`warning`): para Experiencia, Skills o Proyectos que están en `renderedSections` con exactamente 1 ítem.
  - `entityType` `curatedProfile`, `field` `sections` y `params` `{ section, items: 1 }`.
  - Formación, Certificaciones y Presencia quedan afuera: un solo título, una sola credencial o un solo enlace es lo habitual.
  - Repositorios ya exige 2 para mostrarse.
- **`section.empty`** (`info`): para una sección de `requestedSections` que **no** está en `renderedSections`. Son las que el owner pidió y el sitio no pinta por falta de datos.
  - `params` `{ section, items, min }`, con `min` 2 en Repositorios y 1 en las demás.
  - Con `sectionsOrder` vacío, `requestedSections` está vacío y no se emite nada: el owner no pidió secciones, y el relleno de `completeSections` decide.

Mensajes (`cv-issue-messages.ts` suma las dos plantillas y un mapa de nombres de sección ES y EN, los mismos textos que `SECTION_LABELS` del change 1):
- `section.single-item`:
  - ES: «La sección {sectionName} muestra un solo ítem.»
  - EN: «The {sectionName} section shows a single item.»
- `section.empty`:
  - ES, con `min` 1: «La sección {sectionName} no se muestra: no tiene ítems.»
  - ES, con `min` 2: «La sección {sectionName} no se muestra: tiene {items} y necesita {min}.»
  - EN, con `min` 1: «The {sectionName} section is not shown: it has no items.»
  - EN, con `min` 2: «The {sectionName} section is not shown: it has {items} and needs {min}.»

Los dos códigos forman `CURATED_HEALTH_SECTION_CODES`, con su severidad fija. **No** entran en `CV_ISSUE_CODES`: Revisión y `cv:lint` no cambian. El código de un hallazgo de salud es `CvIssueCode | CuratedHealthSectionCode`.

Alternativas descartadas:
- **Sumarlos al catálogo de Revisión.** Revisión tendría que componer los 14 perfiles en cada carga, y `cv:lint` no los puede calcular sin la base.
- **`section.single-item` en todas las secciones de lista.** Ver la pregunta abierta 1.

### D6 — Nivel, resumen y perfiles archivados

- `summary` cuenta los hallazgos por severidad.
- `level` sale del peor hallazgo:
  - `error` si `summary.error > 0`;
  - `warning` si `summary.warning > 0`;
  - si no, `ok`.
  - Los `info` (perfil frío, sección no pintada, referencia en conflicto, certificación vencida) **no** cambian el nivel. Por eso el semáforo no se pone ámbar por cosas que suelen ser legítimas.
- Un perfil archivado da `level: 'archived'`, `checks: []` y `summary` en cero. Igual se informan `humanViews30d` y `activeShareLinks`.
  - Sus reglas no corren y su link responde 404: el semáforo no tiene nada que decir.
  - El listado lo incluye para que el orden y los ids coincidan con `GET /api/admin/curated-profiles`.

### D7 — Rutas bajo `/api/admin/consistency/curated-profiles`

- **`GET /api/admin/consistency/curated-profiles`** → `CuratedProfileHealthSummary[]`: `{ id, slug, level, summary }`, uno por perfil, en el orden de `CuratedProfileRepository.findAll()` (el mismo de la lista del panel).
- **`GET /api/admin/consistency/curated-profiles/{id}`** → `CuratedProfileHealth`:
  ```
  { id, slug, level, asOf, summary, checks: CuratedProfileHealthCheck[],
    translations: { es: number, en: number }, activeShareLinks: number, humanViews30d: number }
  ```
  - `CuratedProfileHealthCheck` tiene la forma de `CvIssueOutput`, con `code` del enum ampliado.
  - Un id inexistente devuelve `NotFoundError` → 404.
- Las dos:
  - exigen sesión (`JwtAuthGuard`);
  - aceptan `?locale=`;
  - responden `Cache-Control: no-store`;
  - no escriben nada.
- Las dos comparten la construcción: `buildCuratedProfileHealth(report, inspection, views, profile)`, pura, en `application/`. El detalle corre la misma lectura completa que el listado y se queda con un perfil: las reglas de perfil curado necesitan todo el contenido (`unmatched-filter-tag` mira todos los ítems visibles), así que no hay un camino barato para uno solo.
- La lectura que hoy hace `RunCvConsistencyCheckUseCase` se extrae a `application/load-cv-content.ts`, una clase inyectable con los mismos nueve puertos. Los tres casos de uso la comparten, y Revisión sigue haciendo una consulta por repositorio. La actividad del change 9 se arma igual en los tres.

Alternativas descartadas:
- **`GET /api/admin/curated-profiles/health` y `/:id/health`.** El listado choca con `GET :id`. Además, el controller viviría en `cv-consistency` con un prefijo que es de `curated-profile`.
- **Agregar `level` a `GET /api/admin/curated-profiles`.** Esa ruta es de `curated-profile` y tendría que depender del reporte, con el mismo ciclo de D1.

### D8 — Visitas de 30 días con la ventana del Dashboard; visitas y enlaces son datos, no chequeos

- **`humanViews30d`** cuenta las visitas `HUMAN` del perfil en **30 días calendario UTC con hoy incluido**: desde la medianoche UTC de hace 29 días. Es el mismo `from` que `rangeOfDays(30)` del Dashboard y que el bloque «Actividad» del change 12.
  - El caso de uso lo calcula con el reloj inyectado: `from = startOfUtcDay(now) − 29 días`.
  - Hace una llamada a `countHumanViewsByProfileSince(from)`, el método del change 9. No hace falta otro método: `viewedAt >= from` con `from` en la medianoche UTC y sin tope es el mismo conteo que el rango cerrado `[from, fin de hoy]`, porque no hay visitas futuras.
  - Así, la cifra del panel «Antes de publicar» coincide con la del bloque «Actividad» del mismo perfil.
- **La regla del perfil frío no cambia:** sigue con su ventana `now − 30 días` (D9 del change 9), en su propia llamada. Son dos preguntas distintas: un tiempo transcurrido para sugerir archivar, frente a una cifra que el owner compara con el Dashboard. Por eso son dos consultas de agregado y no una.
- **`activeShareLinks`** sale de la inspección (D2).
- Ninguno de los dos cambia el nivel. Un perfil `PUBLIC` y listado sin visitas ya lo marca `curated.no-recent-views` (`info`). Un perfil sin enlaces puede estar bien: se comparte por el slug.

Alternativas descartadas:
- **`now − 30 días`, compartiendo la llamada del perfil frío.** Ahorra una consulta, pero la cifra no coincidiría con «Actividad» ni con el Dashboard en el mismo día (difieren en las horas de hace 30 días).
- **Pasar también la regla del perfil frío a días calendario.** Cambia una regla del change 9 sin motivo funcional.

Este change no modifica *Lectura agregada para el administrador* ni *Panel de visitas*, que modifica el change 12.

### D9 — Semáforo en Perfiles

- `useCuratedProfilesHealth()` usa la clave `['admin','consistency','curated-profiles']` (bajo `adminKeys.consistency`, D12) y el `staleTime` global. Hace **una** petición para toda la lista.
- `HealthBadge` (nuevo) usa `StatusBadge` del change 2:

| Nivel | Texto | Ícono | Tono |
|---|---|---|---|
| `ok` | «Listo» | `CheckCircle2` | `success` |
| `warning` | «Con avisos» | `TriangleAlert` | `brand-2` |
| `error` | «Con errores» | `XCircle` | `danger` |

  - Es un `Link` a `/admin/perfiles/<id>?tab=publicacion`, con el nombre accesible «Salud de <slug>: <texto en minúscula>, <conteos>». Los conteos van en singular o plural con `formatCount`, por ejemplo «Salud de ejemplo-dirigido: con avisos, 1 aviso y 2 sugerencias». El mismo texto va en `title`.
  - Se pinta en la línea del título, después de las insignias de visibilidad, «Archivado» y «No enumerado».
- Los archivados no llevan semáforo.
- Mientras carga, o si la consulta falla, la fila no lo pinta: la lista no muestra error ni espera. El semáforo es una ayuda, no una condición para usar Perfiles.
- Un perfil de la lista que todavía no está en la respuesta de salud (por ejemplo, recién duplicado y con la salud en vuelo) tampoco lo pinta.

Alternativa descartada: **una petición por fila al detalle.** Son N lecturas completas (D7).

### D10 — Panel «Antes de publicar» en la pestaña Publicación

`HealthPanel` (nuevo) va en Publicación después del bloque del link (y de `MissingTranslationsNotice`) y antes de `ResumeDownload`. Es una `section` con `aria-labelledby` hacia su título «Antes de publicar».

- **Perfil sin guardar** (alta): la línea «Guardá el perfil para revisar su salud.», sin petición.
- **Perfil archivado:** no se pinta. El bloque del link ya dice que no resuelve.
- **Perfil guardado:** `useCuratedProfileHealth(id)`, con la clave `['admin','consistency','curated-profiles', id]`.
  - Una línea de estado con el `HealthBadge` sin enlace, más el texto «2 avisos · 1 sugerencia» (o «Sin hallazgos») y los datos: «Faltan textos: 0 en español · 3 en inglés», «12 visitas en 30 días» y «2 enlaces activos».
  - Los hallazgos van agrupados en **Errores**, **Avisos** y **Sugerencias**, con la severidad escrita como en Revisión.
  - Cada hallazgo muestra su `entityLabel`, su `message` y un enlace **Abrir** (D11).
  - Los `i18n.missing-translation` de un mismo idioma se agrupan en **una** entrada: «Faltan 3 textos en inglés», con un `<details>` que lista cada uno con su **Abrir**. Así, un perfil con el inglés vacío no llena la pestaña.
- **Con cambios sin guardar** (`dirty`): la nota «Refleja lo último guardado. Guardá para volver a revisar.»
  - Guardar invalida `curatedProfiles` y, con D12, la salud, que se vuelve a pedir.
  - Las acciones de la pestaña que escriben (enlaces de seguimiento, archivar) también la refrescan.
- **Error al cargar:** «No se pudo revisar la salud del perfil.» con **Reintentar**. No bloquea nada.
- **Nunca deshabilita nada:** ni Guardar, ni Copiar el link, ni Registrar postulación (escenario *Publicar con avisos*).

Relación con `MissingTranslationsNotice`: el aviso sigue mostrando el **borrador** en el idioma del preview. El panel muestra lo **guardado** en los dos idiomas. Cada bloque dice a qué se refiere: el aviso ya habla del preview, y el panel lleva la nota de lo guardado cuando hay cambios.

Alternativa descartada: **reemplazar `MissingTranslationsNotice`.** Se pierde el aviso sobre el borrador, que es lo que se ve mientras se edita.

### D11 — Enlaces a la pestaña exacta (`issue-links.ts`)

`issueHref(entityType, entityId, code?, field?)` conserva los destinos actuales y, para `curatedProfile`, agrega `?tab=` según el hallazgo:

| Código (y campo) | Pestaña |
|---|---|
| `curated.orphan-reference`, `curated.conflicting-reference`, `curated.unmatched-filter-tag`, `curated.no-experiences` | `seleccion` |
| `i18n.missing-translation` con `field` `title`, `headline`, `description` o `roleType` | `identidad` |
| `section.single-item`, `section.empty` | `diseno` |
| `curated.no-recent-views` | `publicacion` |
| cualquier otro | sin `tab` (Identidad, como hoy) |

Lo usan Revisión (su **Abrir**) y el panel de salud.
- Desde el panel, un hallazgo del mismo perfil cambia de pestaña en la misma ficha: es la misma ruta con otro `?tab=`, y el borrador no se pierde.
- Un hallazgo de otro ítem navega a su pantalla con `?editar=`. Con cambios sin guardar, aparece el aviso de siempre (*Aviso antes de descartar un borrador sin guardar*).

### D12 — Contador de Revisión: errores más avisos, con caché compartida

- **`useReviewBadge()`** lee la misma clave que Revisión (`adminKeys.consistency`, `?locale=es`) con `staleTime` de 5 minutos.
  - `RevisionPage` sigue con `useCvConsistency` (`staleTime: 0`, `refetchOnMount: 'always'`): al entrar a la pantalla, siempre pide.
  - El shell no se vuelve a montar al navegar, así que la insignia no repite la petición en cada pantalla.
- **Qué muestra:** cuenta `summary.error + summary.warning`. Las sugerencias no suman (lo pide el change 9 para `curated.no-recent-views`).
  - Con 0 no se pinta nada.
  - Si no, `NavLinks` pinta un número junto a **Revisión**, con tono `danger` si hay algún error y `brand-2` si solo hay avisos. Se pinta igual en la barra y en el `Sheet`.
- **Nombre accesible:** el número va con `aria-hidden` y un texto oculto completa el nombre: «Revisión, 2 errores y 3 avisos», «Revisión, 4 avisos» o «Revisión, 1 error».
- **Si la consulta falla,** no hay insignia ni aviso.
- **Invalidación:** `invalidate(client, key)` invalida también `adminKeys.consistency`, que por prefijo alcanza la salud, cuando `key[1]` es una fuente de contenido:
  - `experiences`, `skill-categories`, `curated-profiles`, `profile`, `languages`, `education`, `certifications`, `projects`, `featured-repositories`, `social-links`, `share-links` y `job-postings` (la vacante crea perfiles);
  - las postulaciones, la analítica, las integraciones y la IA no.
  - Es un solo lugar, así que ninguna mutación tiene que acordarse.
  - El `invalidateQueries` por defecto vuelve a pedir solo las consultas activas: la insignia siempre, y la salud si Perfiles o la ficha están montadas.

Alternativas descartadas:
- **Solo errores, como dice el ejemplo de la propuesta.** Los `error` son datos que la API del panel rechazaría, así que solo aparecen con contenido viejo o cargado por el seed. La insignia casi nunca se vería. Ver la pregunta abierta 2.
- **Invalidar a mano en cada mutación.** Son más de 40 sitios, y uno olvidado deja la insignia vieja.
- **Un `MutationCache.onSuccess` global en `app/query-client.ts`.** También invalidaría por escrituras públicas o de sesión, y este change no toca `frontend/src/app/`.

### D13 — El diálogo de borrado del change 7 no muestra los perfiles por tags

La pregunta abierta 2 del change 7 dejaba para este change evaluar si la salud alimenta el diálogo de borrado («Lo toman por sus tags: …»). **No se expone.** Las razones:

1. **El dato no viaja.** El listado de salud lleva nivel y conteos, no la selección de cada perfil. Sumar `selectedIds` de 14 perfiles a una respuesta que se pide en cada carga de Perfiles, solo para otra pantalla, la agranda sin uso en el semáforo.
2. **Reabre lo vetado.** Una consulta inversa propia («qué perfiles toman el ítem X») es la `GET /api/admin/curated-profiles/references` que la § 8 de la propuesta descartó por superficie innecesaria.
3. **Podría mentir.** La salud vive 5 minutos en caché y el borrado es irreversible. Un «no lo usa ningún perfil» viejo es peor que la línea general que hoy muestra el change 7 (D3 de ese change).
4. **Ya hay red de contención.** Después del borrado, la salud de los perfiles afectados cambia: el semáforo y el contador lo muestran, y `curated.no-experiences` y `section.*` señalan el hueco.

Queda como pregunta abierta 4, por si el owner lo quiere en un change propio.

### D14 — Contrato

- **Respuestas nuevas:**
  - `CuratedProfileHealthSummaryResponse`: `id`, `slug`, `level` y `summary`.
  - `CuratedProfileHealthResponse`: `id`, `slug`, `level`, `asOf`, `summary`, `checks`, `translations` (`es` y `en`), `activeShareLinks` y `humanViews30d`, todos obligatorios.
  - `CuratedProfileHealthCheckResponse`: la forma de `CvIssueResponse`, con `code` del enum nuevo.
- **Enums nuevos:**
  - `CuratedProfileHealthLevel`: `ok`, `warning`, `error` y `archived`.
  - `CuratedProfileHealthCheckCode`: los 15 de `CvIssueCode` más `section.single-item` y `section.empty`.
- Lo existente no cambia: `CvIssueCode` y `GET /api/admin/consistency` quedan iguales.
- `openapi.json` se regenera con `openapi:export` y `api.d.ts` con `api:types`, nunca a mano.

### D15 — Test de arquitectura

`test/architecture.spec.ts` suma el bloque «cv-consistency lee curated-profile por dominio y puertos», con autocontrol por regla, como los bloques de `job-posting` y `application-tracking`:

1. Ningún archivo de `modules/cv-consistency` importa `curated-profile/application/` salvo `curated-profile/application/ports/`, ni `curated-profile/infrastructure/`. `cv-consistency.module.ts` puede importar `curated-profile.module`.
2. De `analytics/`, `modules/cv-consistency` importa solo `analytics/domain/` (y el módulo, desde su módulo).
3. Ningún archivo de `modules/cv-consistency` escribe con Prisma: la regla busca `.<modelo>.(create|createMany|update|updateMany|upsert|delete|deleteMany)` y `INSERT`, `UPDATE` o `DELETE` en SQL crudo.

Los imports vigentes pasan: `domain/entities`, `domain/repositories` y `domain/services/select-by-tags`.

### D16 — Auditoría

- **Entrada nueva `admin-builder-salud`.** Recorre `/admin/perfiles/<id>?tab=publicacion` de un perfil con al menos un aviso.
  - El `setup` le pone a `ejemplo-dirigido` (no archivado) el `filterTag` `a11y-sin-coincidencias` con un `PATCH`, si todavía no lo tiene. Es idempotente, igual que las postulaciones de prueba.
  - El `prepare` espera «Antes de publicar» y abre el `<details>` de faltantes si existe.
  - Exige cero escrituras durante la entrada; el `PATCH` del `setup` no cuenta.
- **`admin-perfiles`** ya audita la lista. Con el `setup` anterior, la lista tiene al menos un «Con avisos», y la auditoría espera un semáforo antes de correr axe.
- **La insignia de Revisión** se audita en todas las pantallas del panel cuando hay pendientes, porque vive en el shell. El nombre accesible se prueba en `AdminShell.a11y.test.tsx` (Vitest y axe), con la API simulada.

Suma 2 cargas: una entrada por dos viewports. Como siempre, exige `A11Y_CHECK_DISPOSABLE_DB=1`.

### D17 — TC-65 y capturas

**TC-65 — Revisar un perfil antes de publicarlo** (sección 3, después de TC-64), sobre la base de ejemplo **descartable**:

1. Abrir **Perfiles**: cada perfil no archivado tiene su semáforo. Anotar el de `ejemplo-dirigido`.
2. Abrir `ejemplo-dirigido` → **Selección**, agregar el tag de filtrado `cobol` y **Guardar**. Volver a **Perfiles**: su semáforo dice «Con avisos».
3. Pulsar el semáforo: se abre la ficha con `?tab=publicacion` y el bloque **Antes de publicar** muestra «El tag «cobol» no coincide con ninguna experiencia, skill ni proyecto visible.»
4. **Abrir** en ese hallazgo: la URL pasa a `?tab=seleccion` y se ve la pestaña Selección.
5. Quitar `cobol` sin guardar y volver a Publicación: el bloque dice «Refleja lo último guardado. Guardá para volver a revisar.» **Guardar**: el hallazgo desaparece.
6. Abrir el perfil en una ventana privada y volver a Publicación: «… visitas en 30 días» sube en 1 y coincide con el bloque «Actividad» del change 12 para el mismo perfil.
7. Mirar la barra: **Revisión** muestra el contador si hay errores o avisos. Su nombre accesible, leído con el inspector de accesibilidad de Chrome, es «Revisión, …».
8. En **Revisión**, **Abrir** en un hallazgo de perfil curado: la ficha se abre en la pestaña de la tabla de D11.

Los chequeos de secciones se cubren con los tests (unitarios sobre la inspección y e2e con un perfil armado en la base descartable), no con un paso manual que dependa de los datos del ejemplo.

Capturas con `manual:capture` contra la API de ejemplo:
- **Nueva: `tc65-antes-de-publicar`** (`/admin/perfiles/<id de ejemplo-dirigido>?tab=publicacion`).
  - El script le agrega a `ejemplo-dirigido` el `filterTag` `cobol` con **un** `PATCH`, solo si no lo tiene, para que la imagen sea reproducible.
  - Espera «Antes de publicar».
- **Regeneradas:** `tc12a-perfiles-lista`, con el semáforo, y `bo-revision`, con el contador.
- **B8** suma el semáforo y su significado.
- **B12** suma el bloque **Antes de publicar**, la tabla de chequeos de secciones y la nota de lo guardado.
- **B16** suma el contador y los destinos de **Abrir**.

## Risks

- **Lecturas por escritura.** Cada escritura de contenido vuelve a pedir el reporte completo (unas 11 consultas) y, si la lista o la ficha están abiertas, la salud (unas 20). Para un panel con un solo administrador y unos cientos de filas es razonable. Si se nota en el modo mover del change 6, se puede pasar `refetchType: 'none'` para las claves de reordenamiento (pregunta abierta 5).
- **El composer es el corazón.** Separar la lectura no debe cambiar ninguna salida. Lo controlan los specs vigentes de la ruta pública, el preview, el head y el JSON Resume, los e2e `curated-profile` y `json-resume-export`, y el spec nuevo de equivalencia (D3).
- **Diferencia entre la salud y el preview.** La salud mira lo guardado y el preview, el borrador. El panel lo aclara con la nota (D10), y el aviso de faltantes sigue siendo del borrador.
- **Dos ventanas de 30 días.** La cifra de visitas (días calendario UTC, D8) y la regla del perfil frío (tiempo transcurrido, change 9) pueden diferir por unas horas en el borde. La cifra coincide con la del Dashboard y la de «Actividad», que es lo que el owner compara.
- **Hallazgos que el owner no puede corregir desde el perfil** (un dato del perfil base, por ejemplo). Aparecen en todos los perfiles a la vez. Es correcto: los ve el reclutador. **Abrir** lleva a Portada.
- **Mensajes de sección con nombres en dos lugares.** El backend resuelve los nombres en ES y EN, como el resto de los mensajes de Revisión, y el panel tiene `SECTION_LABELS` (change 1). Un test del backend fija los nombres en español, y uno del frontend los compara con `SECTION_LABELS`.
- **Conflictos al apilar.** `ProfileBuilderPage.tsx` (Publicación) viene de los changes 1, 4, 5, 8 y 10. `ProfilesPage.tsx`, de los changes 2, 3 y 7. `use-admin-api.ts` y `AdminShell.tsx`, de los changes 1 y 2. `cv-consistency`, del change 9. El manual tiene del TC-55 al TC-64 antes. Este change sale de la punta del change 10 y se rebasa sobre `main` antes del PR. El bloque «Actividad» (change 12) entra después: si este se archiva antes, el paso 6 de TC-65 compara solo con el Dashboard filtrado a mano por perfil, y el change 12 completa la referencia.

## Migration Plan

Sin migración de base ni datos nuevos.

1. Se despliega `api` y después `web`. Un `web` nuevo contra un `api` viejo recibe 404 en las rutas de salud: el semáforo y la insignia no se pintan (D9, D12), y el panel muestra su error con **Reintentar**. El orden lo evita.
2. Vuelta atrás: revertir el código alcanza. No queda nada guardado distinto.

## Open Questions

Ninguna bloqueante.

1. **[no bloqueante]** ¿En qué secciones avisa `section.single-item`? Opciones:
   - A) Experiencia, Skills y Proyectos, como aviso;
   - B) además Formación, Certificaciones y Presencia, como sugerencia;
   - C) en todas las de lista, como aviso.

   Recomiendo **A**: un solo título o un solo enlace es lo normal, y C pondría ámbar a casi todos los perfiles.
2. **[no bloqueante]** ¿Qué cuenta el contador de **Revisión**? Opciones:
   - A) errores más avisos, con el tono del peor;
   - B) solo errores, como el ejemplo «Revisión, 3 errores» de la propuesta.

   Recomiendo **A** (D12): los errores casi no aparecen, porque la API del panel los rechaza, y con B la insignia no se vería nunca.
3. **[no bloqueante]** ¿Filtro de salud en la barra de Perfiles (`?salud=avisos|errores`)? Opciones:
   - A) no en este change;
   - B) sí, como un `Select` más en la barra del change 3.

   Recomiendo **A**: con 14 perfiles el semáforo se recorre a simple vista. Si crecen, B es chico y no toca el backend.
4. **[no bloqueante]** ¿El diálogo de borrado muestra los perfiles que toman el ítem por sus tags (pregunta 2 del change 7)? Opciones:
   - A) no (D13);
   - B) sí, con un endpoint inverso propio en un change aparte.

   Recomiendo **A**: B reabre la ruta de referencias que la § 8 vetó, y la salud ya muestra el efecto después de borrar.
5. **[no bloqueante]** ¿Las escrituras del modo mover (change 6) refrescan el contador al instante? Opciones:
   - A) sí, como toda escritura de contenido (D12);
   - B) no: se marcan viejas sin volver a pedir (`refetchType: 'none'`) y se actualizan al entrar a Revisión o a los 5 minutos.

   Recomiendo **A**: el orden no cambia ningún hallazgo, pero el modo mover escribe una sola vez al guardar, así que el costo es bajo. Pasar a B si se mide lentitud.
