# Design — add-sent-profile-snapshot

## Context

Ver `proposal.md`. Estado verificado el 2026-12-23 sobre `main` (`fd04b15`) y sobre las specs de los changes 1 a 13 (`openspec/changes/`), con atención a los changes 2 (kit), 8 (`add-application-from-job-posting`), 9 (`add-application-follow-up`) y 13 (`add-intake-smart-defaults`):

- **Esquema** (`backend/prisma/schema.prisma`):
  - `Application`: `company`, `role`, `jobUrl?`, `portal?`, `notes?`, `status`, `appliedAt?` (`@db.Date`), `statusChangedAt`, `curatedProfileId?` (`SetNull`), `shareLinkId? @unique` (`SetNull`), `createdAt` y `updatedAt` (`@updatedAt`). El change 8 suma `jobPostingId?` (`SetNull`) y `registrationKey? @unique`; el change 9, `nextActionAt?` (`@db.Date`).
  - `JobPosting.language` es `String?`. `extract-from-pasted-text.ts` lo detecta como `'es' | 'en' | null`.
  - Hay 15 migraciones en `main`. Los changes 8, 9 y 13 suman una cada uno (`add_application_job_posting`, `add_application_next_action` y `add_curated_profile_source_job_posting`): este change es la **19**.
- **Estados** (`application-tracking/domain/application-status.ts`):
  - `APPLICATION_TRANSITIONS`: `DRAFT → APPLIED | WITHDRAWN`, `APPLIED → INTERVIEWING | OFFER | REJECTED | WITHDRAWN`, `INTERVIEWING → OFFER | REJECTED | WITHDRAWN`, `OFFER → ACCEPTED | REJECTED | WITHDRAWN`, `ACCEPTED` final, `REJECTED → APPLIED` y `WITHDRAWN → APPLIED` (reabrir).
  - Se entra en `APPLIED` por tres caminos: el alta con `status: APPLIED` (`POST /api/admin/applications` admite cualquier estado), `DRAFT → APPLIED` y la reapertura. Pasar al mismo estado es un no-op de la entidad.
  - El change 9 agrega `CLOSED_APPLICATION_STATUSES` (`ACCEPTED`, `REJECTED`, `WITHDRAWN`).
- **Casos de uso** (`application.use-cases.ts`):
  - `UpdateApplicationUseCase`: campos → `transitionTo` → `withAppliedAt` → próxima acción (change 9) → vínculos (`validateApplicationLinks`) → `applications.update` (una escritura) → `buildApplicationOutputs`.
  - `CreateApplicationUseCase`: `buildNewApplication` → vínculos → `create`.
  - El orquestador `RegisterApplicationUseCase` del change 8 siempre crea en `DRAFT`.
  - El change 9 suma a la fila un menú que hace `PATCH { status }` con un solo campo.
- **Exportador JSON Resume** (`curated-profile/application/use-cases/export-curated-profile-resume.use-case.ts`):
  - `ExportCuratedProfileResumeForAdminUseCase.execute({ id, locale, baseUrl })` lee el perfil por id (`CURATED_PROFILE_REPOSITORY.findById`), lo compone con `CuratedProfileComposer` (el mismo servicio que la ruta pública) y lo mapea con `toJsonResume`. No registra visitas ni evalúa visibilidad ni archivado. Devuelve `Result<{ document, slug, visibility }, CuratedProfileNotFoundError>`, y `CuratedProfileNotFoundError` extiende el `NotFoundError` base.
  - El controller del panel obtiene `baseUrl` con `config.getOrThrow<AppConfig>(APP_CONFIG).frontendUrl`.
  - `JsonResumeOutput` (`application/dto/json-resume.output.ts`) tiene `$schema`, `basics`, `work?`, `education?`, `certificates?`, `skills?`, `languages?`, `projects?` y `meta`. `basics.url` y `meta.canonical` nunca llevan el token (spec `json-resume-export`).
  - El e2e valida los documentos con `test/support/json-resume-validator.ts` (`validateJsonResume`, Ajv sobre el schema vendorizado).
- **Comunicación entre módulos.**
  - El change 8 define el patrón: `curated-profile` define, implementa y exporta `SHARE_LINK_ISSUER` en `application/ports/`, y `ApplicationTrackingModule` importa `CuratedProfileModule`.
  - `test/architecture.spec.ts` suma tres reglas en el change 8. La regla 2 dice que `application-tracking` importa de `curated-profile/` solo `application/ports/`, salvo su módulo.
  - El lector propio `ApplicationReferenceReader.findJobPosting(id)` del change 8 devuelve `{ id, title }`.
- **Purgas existentes.**
  - `ai-runs:purge` (`scripts/ai-runs-purge.ts`): `PurgeAiRunOutputsUseCase` con `AI_OUTPUT_RETENTION_DAYS = 180`, `cutoff = now − 180 días`, `purgeOutputs(cutoff, apply)` y salida «Salidas de IA que se purgarían (simulación; usá --apply): N (corridas anteriores al …)». Sale con 0 si anduvo y 1 si falló la base.
  - `job-postings:purge` (`scripts/purge-job-posting-text.ts` y `scripts/lib/`) sigue la misma forma.
  - Las dos están en `CLAUDE.md` («Comandos esperados») y en `docs/DEPLOY-RAILWAY.md` (tabla mensual y bloque de comandos).
- **Frontend:**
  - `ApplicationDialog.tsx` (React Hook Form y Zod en `application-form.ts`). Los changes 8 y 9 le suman el modo registrar, el paso «Listo» y **Próxima acción**.
  - El change 9 crea `ApplicationRowMenu.tsx`, que no aparece en filas `ACCEPTED`.
  - Los diálogos del kit (change 2) y `StatusBadge`.
- **Manual.** B15 es Postulaciones. Los changes 1 a 13 reservan TC-55 a TC-67; este, **TC-68**.

## Goals / Non-Goals

**Goals:**
- Guardar lo que vio la empresa al postularse, sin acción extra del owner.
- Mostrar qué cambió desde entonces, sección por sección.
- Reusar el exportador sin acoplar `application-tracking` a clases de `curated-profile`.
- Acotar el crecimiento de `Application` con una retención de 180 días que simula por defecto.
- No sumar datos de terceros, superficie pública ni dependencias.

**Non-Goals:** ver `proposal.md` § Non-goals.

## Decisions

### D1 — Cuándo se captura: al **entrar** en `APPLIED`

`shouldTakeSentSnapshot(before, after)` es una función pura en `application-tracking/domain/services/sent-snapshot.ts`. Devuelve verdadero si se cumplen las tres condiciones:
- `after.status === 'APPLIED'` y `before` es `null` (alta) o tiene otro estado;
- `after.curatedProfileId !== null`, el perfil **después** de aplicar todo el `PATCH`;
- no hay una versión vigente: `before` es `null`, o `before.sentSnapshotAt === null`, o `before.sentSnapshotPurgedAt !== null`.

Cubre los tres caminos de entrada (alta, `DRAFT → APPLIED` y reapertura) y el menú de la fila del change 9, que manda solo `{ status: "APPLIED" }`.

No se captura en estos casos:
- el alta directa en `INTERVIEWING`, `OFFER` o un estado cerrado: el envío fue anterior al registro, y capturar hoy mostraría como enviado algo que la empresa no vio;
- el `PATCH` que deja `APPLIED` en `APPLIED`, que es un no-op;
- el `PATCH` que cambia otros campos de una postulación que ya está en `APPLIED`.

Alternativas descartadas:
- **Capturar en cualquier estado no `DRAFT`.** Mostraría como enviada la versión del día en que se registró un proceso viejo.
- **Capturar en `DRAFT`, al crear el enlace (change 8).** El owner puede seguir editando entre el borrador y el envío. Lo enviado es lo que había al postularse.

### D2 — Sin perfil vinculado no hay captura

Si al entrar en `APPLIED` la postulación no tiene `curatedProfileId`, no se guarda nada y la transición sigue igual. Es una postulación sin perfil curado, y no hay nada que capturar.

Si después se vincula un perfil con la postulación ya en `APPLIED`, **no** se captura: sería el perfil de ese día, no el enviado. La UI lo explica (D11), y la captura a mano queda como pregunta abierta 3.

El perfil que vale es el que queda después de todo el `PATCH`, así que `{ status: "APPLIED", curatedProfileId: "<id>" }` captura ese perfil.

Si el exportador responde `NotFoundError` porque el perfil se borró entre la validación de vínculos y la exportación, la transición se guarda **sin** versión enviada y se registra un `warn` con el id de la postulación. No se falla el `PATCH`: el estado es el dato principal y la carrera es rarísima. Cualquier otro error del exportador se propaga como 500 **sin escribir nada**, porque la captura se arma antes de la única escritura.

Alternativa descartada: **400 «Vinculá un perfil para postularte».** Haría obligatorio el perfil curado, que hoy es opcional (`add-application-tracking`).

### D3 — Una versión por postulación; reabrir conserva la primera

La versión enviada es inmutable mientras esté vigente. Si una postulación `REJECTED` o `WITHDRAWN` vuelve a `APPLIED` y ya tiene una versión vigente, se conserva. Lo que vio la empresa en el primer envío sigue siendo la referencia del proceso, y el diff muestra todo lo que cambió desde entonces.

Se captura de nuevo solo si la anterior se purgó (D8) o nunca existió (sin perfil en el primer envío). En ese caso `sentSnapshotPurgedAt` vuelve a `null`.

Alternativas descartadas:
- **Reemplazarla en cada reapertura.** Pierde lo que vio la empresa en el primer contacto. Si se reabre porque el owner se volvió a postular con otro perfil, conviene registrarlo como otra postulación.
- **Guardar una lista de versiones.** Multiplica el tamaño de la fila y se acerca al historial de contenido que la propuesta difiere (§ 8). Queda como pregunta abierta 2.

### D4 — Idioma de lo enviado

`sentLocale` (`'es' | 'en'`) es opcional en `CreateApplicationDto` y en `UpdateApplicationDto`. `resolveSentLocale(sentLocale, jobPostingLanguage)` es una función pura y elige en este orden:
1. `sentLocale`, si vino;
2. el idioma de la vacante vinculada (change 8), si es `es` o `en`;
3. `DEFAULT_LOCALE` (`es`).

`ApplicationReferenceReader.findJobPosting` pasa a leer también `language` (`select { id, title, language }`). El lector solo se llama cuando hay que capturar y falta `sentLocale`.

Si la petición no hace entrar en `APPLIED`, `sentLocale` se **ignora**. El diálogo manda el formulario completo en cada guardado, y fallar por un campo que no aplica obligaría a limpiarlo en el cliente. Un valor distinto de `es` o `en` da 400, como cualquier campo inválido.

Se guarda un solo idioma, el del envío.

Alternativa descartada: **guardar los dos idiomas.** Duplica el tamaño, y la empresa vio uno.

### D5 — El exportador se consume por un puerto que exporta `curated-profile`

`curated-profile/application/ports/curated-profile-resume-exporter.ts` define:

```ts
export const CURATED_PROFILE_RESUME_EXPORTER = Symbol('CURATED_PROFILE_RESUME_EXPORTER');
export type ExportedResumeDocument = JsonResumeOutput; // re-export de tipo
export interface ExportedProfileResume { readonly slug: string; readonly document: ExportedResumeDocument }
export interface CuratedProfileResumeExporter {
  exportById(input: { profileId: string; locale: Locale }): Promise<Result<ExportedProfileResume, NotFoundError>>;
}
```

- El adaptador `curated-profile/infrastructure/adapters/use-case-resume-exporter.ts` delega en `ExportCuratedProfileResumeForAdminUseCase`. Toma `baseUrl` de `APP_CONFIG.frontendUrl`, como el controller del panel, y devuelve el error como el `NotFoundError` base.
- `CuratedProfileModule` exporta el token, y `ApplicationTrackingModule` ya importa `CuratedProfileModule` desde el change 8.
- Es la misma resolución que la ruta pública, con el composer, el mapper, los filtros, los overrides y las secciones, y **no registra visita**: `add-json-resume-export` garantiza las dos cosas, y su escenario *Paridad con la ruta pública* lo prueba.
- Se usa la variante del panel porque el perfil puede ser `PRIVATE`. El change 13 crea los perfiles desde una vacante en `PRIVATE`, y la ruta pública daría 404 en ese caso.
- La regla 2 de `test/architecture.spec.ts` (change 8) ya cubre el consumo: `application-tracking` importa solo el archivo del puerto. No hacen falta reglas nuevas, y el test se corre para confirmarlo.

Alternativas descartadas:
- **Inyectar `ExportCuratedProfileResumeForAdminUseCase`.** Acopla el CRM a una clase concreta de otro módulo. Es lo que el change 8 descartó para el enlace.
- **Llamar por HTTP a `GET /api/admin/curated-profiles/:id/resume.json`.** Agrega red, cookies y un segundo proceso de autenticación dentro del mismo monolito.
- **Componer el documento en `application-tracking`.** Duplica la resolución, que tiene que ser una sola (`unify-section-catalog`, `add-json-resume-export`).

### D6 — La comparación se arma en el servidor

`GET /api/admin/applications/:id/sent-snapshot` devuelve lo enviado y la comparación con lo de hoy. `diffSentResume(sent, current)` es una función pura en `application-tracking/application/services/diff-sent-resume.ts`. Vive en `application` porque usa el tipo del puerto, y es una función de unos cien renglones sin dependencias.

- **Lo que se compara.**
  - `basics` campo por campo.
  - Las listas por identidad:
    - `work`: `name` + `position` + `startDate`;
    - `education`: `institution` + `area` + `startDate`;
    - `certificates`: `name` + `issuer`;
    - `skills`: `name`;
    - `languages`: `language`;
    - `projects`: `name` + `type`.
  - Un ítem con la misma identidad y otro contenido aparece como cambiado, con los nombres de los campos distintos. La comparación de valores usa JSON canónico, con las claves ordenadas.
- **Lo que no se compara.** `$schema` y `meta` no son contenido, y `meta.lastModified` cambia siempre. Mover un ítem sin cambiarlo no cuenta.
- **Lo que se devuelve.** Para cada sección con diferencias: `{ section, added: string[], removed: string[], changed: { item, fields }[] }`, y `unchanged: true` si no hay ninguna. Las etiquetas de los ítems salen del propio documento («empresa — puesto», el nombre del proyecto, etc.).
- **Contra qué se compara.** «Lo de hoy» se exporta con el mismo puerto, para el `curatedProfileId` **guardado en el sobre** y en el **idioma del sobre**. Si la postulación cambió de perfil después, se compara con el perfil enviado, no con el nuevo.
- **Si el perfil ya no existe.** Responde `diff: null` y `profileGone: true`, y lo enviado se sigue viendo y descargando.

Por qué en el servidor:
- `JsonResumeOutput` está tipado en el backend, y el cliente solo lo recibe como un objeto suelto en `api.d.ts`. La forma del diff queda en el contrato OpenAPI, tipada.
- Jest prueba la función pura con documentos reales del exportador.
- El cliente solo pinta: no carga el documento de hoy ni suma código de comparación al chunk del panel.
- No se agrega ninguna librería de diff.

Alternativas descartadas:
- **Diff en el cliente.** El cliente tendría que pedir dos documentos y reimplementar la identidad de cada ítem sobre tipos sueltos, y el resultado no quedaría en el contrato.
- **Una librería de diff de JSON** (`jsondiffpatch`, `deep-diff`). Agrega una dependencia, y su salida, por índice o por ruta, no sirve para «agregaste la experiencia X» sin traducirla igual.
- **Diff de texto del JSON serializado.** Ilegible para el owner.

### D7 — Contrato

- `ApplicationOutput` suma `sentSnapshot: { takenAt: string; purgedAt: string | null } | null`, desde las columnas escalares `sentSnapshotAt` y `sentSnapshotPurgedAt`. La lista, `GET :id` y el `PATCH` **nunca** leen ni devuelven el documento: el repositorio no selecciona `sentSnapshot` fuera de `findSentSnapshot`.
- `CreateApplicationDto` y `UpdateApplicationDto` suman `sentLocale?: 'es' | 'en'` (`@IsIn`). `RegisterApplicationDto` (change 8) no lo suma, porque crea en `DRAFT`.
- `GET /api/admin/applications/:id/sent-snapshot`:
  - **200** con `SentSnapshotResponse`: `takenAt`, `locale`, `profile: { id, slug } | null` (el actual, si existe), `sentSlug`, `document` (el JSON Resume enviado, con el mismo schema OpenAPI que `resume.json`), `diff: SentResumeDiff | null` y `profileGone: boolean`;
  - **404** si la postulación no existe, si no tiene versión enviada o si se purgó; el mensaje distingue los tres casos;
  - **401** sin sesión;
  - siempre `Cache-Control: private, no-store`.
- `SentResumeDiff` es `{ comparedAt, unchanged, sections: SentResumeSectionDiff[] }`. `section` es un enum: `basics`, `work`, `education`, `certificates`, `skills`, `languages` o `projects`.
- El CSV no cambia.
- `openapi.json` y `api.d.ts` se regeneran con `openapi:export` y `api:types`.

### D8 — Retención: 180 días desde el cierre

`PurgeSentSnapshotsUseCase` (`application-tracking/application/use-cases/`) define `SENT_SNAPSHOT_RETENTION_DAYS = 180` y `cutoff = now − 180 días`. Purga el documento de las postulaciones que cumplen todo esto:
- `status` en `CLOSED_APPLICATION_STATUSES` (`ACCEPTED`, `REJECTED` o `WITHDRAWN`, del change 9);
- `statusChangedAt < cutoff`, es decir, cerradas hace más de 180 días;
- `sentSnapshotAt` no nulo y `sentSnapshotPurgedAt` nulo.

La purga pone `sentSnapshot = NULL` y `sentSnapshotPurgedAt = now`. **Conserva la fila** y `sentSnapshotAt`: el CRM, el CSV y «Versión enviada el … (purgada el …)» siguen intactos. Es lo que pide la propuesta («retención» del snapshot, con el patrón de `ai-runs:purge`, que vacía la salida y conserva la corrida).

Algunos efectos:
- Una postulación activa nunca se purga, aunque tenga años.
- Reabrir una cerrada pone `statusChangedAt` en el momento de la reapertura, así que el plazo vuelve a empezar.
- La purga es idempotente.

`ApplicationRepository.purgeSentSnapshots(cutoff, now, apply)`:
- sin `apply`, hace un `count` y no escribe;
- con `apply`, corre un `UPDATE` **crudo** (`$executeRaw`) que no toca `updatedAt`. `updateMany` de Prisma movería `@updatedAt`, y la lista ordena por `updatedAt`: una purga no es una edición del owner. Es el mismo criterio que `polish-views-updated-at-and-builder`.

Alternativas descartadas:
- **Borrar las postulaciones cerradas.** El owner perdería el historial y el CSV de sus procesos. Queda como pregunta abierta 1.
- **Contar los 180 días desde `sentSnapshotAt`.** Purgaría la versión de un proceso que sigue en entrevistas, que es cuando más se usa.
- **Purga perezosa al leer**, como las vacantes. Escribiría desde un `GET` y no reduce la tabla si nadie abre la postulación.

### D9 — Comando `sent-snapshots:purge`

`backend/scripts/sent-snapshots-purge.ts` copia la forma de `ai-runs-purge.ts`: `PrismaService` sin tareas en segundo plano, el caso de uso con el repositorio Prisma y `--apply` como único argumento.

Mensajes:
- simulación: «Versiones enviadas que se purgarían (simulación; usá --apply): N (postulaciones cerradas antes del <ISO>)»;
- con `--apply`: «Versiones enviadas purgadas: N (postulaciones cerradas antes del <ISO>)».

Sale con 0 si anduvo y con 1 si falló la base.

`backend/package.json` suma `"sent-snapshots:purge": "tsx scripts/sent-snapshots-purge.ts"`.

En producción se corre a mano, una vez por mes, desde la PC con la `DATABASE_PUBLIC_URL` temporal, como las otras purgas (`docs/DEPLOY-RAILWAY.md`). Recién tiene efecto 180 días después del primer cierre posterior al deploy de este change.

Alternativa descartada: **un cron con `@nestjs/schedule`.** El scheduler está apagado por defecto (`INTEGRATIONS_SCHEDULER_ENABLED`), y las otras retenciones son comandos a mano.

### D10 — Esquema y migración aditiva

```prisma
model Application {
  // …campos actuales y de los changes 8 y 9…
  sentSnapshot         Json?     // sobre de la versión enviada (D12); null si no hay o se purgó
  sentSnapshotAt       DateTime? // cuándo se capturó
  sentSnapshotPurgedAt DateTime? // cuándo se purgó el documento (D8)
}
```

La migración `add_application_sent_snapshot` se genera con `prisma migrate dev --create-only` sobre una base descartable y se revisa a mano. Debe contener solo un `ALTER TABLE "Application"` con tres `ADD COLUMN` nulos (`JSONB` y dos `TIMESTAMP(3)`), sin valor por defecto, sin índices y sin `UPDATE`. Las filas existentes no se reescriben y quedan sin versión enviada. Es segura en el `preDeployCommand`.

No hace falta índice: la purga filtra por `status`, que ya tiene `@@index([status])`, sobre una tabla de decenas o cientos de filas.

Alternativa descartada: **una tabla `ApplicationSnapshot` 1:1.** Suma una relación, un borrado en cascada y un `JOIN` para una sola versión por postulación. Las columnas escalares ya evitan cargar el documento en la lista (D7).

### D11 — Pantalla Postulaciones

- **Diálogo de edición:**
  - con `sentSnapshot` vigente, muestra «Versión enviada el *dd/mm/aaaa*» y el botón **Ver qué cambió**, que abre el diálogo **Versión enviada**;
  - si se purgó, muestra «La versión enviada se purgó el *dd/mm/aaaa*, 180 días después de cerrar la postulación.»;
  - en `APPLIED` o más allá sin versión, muestra «Sin versión enviada: la postulación no tenía un perfil vinculado al pasar a Postulada.».
- **Al elegir *Postulada*** en el selector de estado, en un alta o desde otro estado:
  - con perfil, aparece **Idioma de lo enviado** (*Automático*, *Español*, *English*) con la nota «Guardamos una copia del perfil tal como está ahora, para comparar después.»; *Automático* no manda `sentLocale`;
  - sin perfil, solo la nota «Sin perfil vinculado no se guarda la versión enviada.»;
  - en una reapertura con versión vigente, la nota dice «Se conserva la versión enviada el *dd/mm/aaaa*.» y no aparece el selector.
- **Menú de la fila** (change 9): suma **Ver versión enviada** al final, solo con una versión vigente. Las filas `ACCEPTED` no tienen menú y llegan por el diálogo de edición.
- **Diálogo «Versión enviada — *empresa*»** (`SentSnapshotDialog`, sobre el `Dialog` del kit):
  - encabezado: «Enviada el *dd/mm/aaaa* · *Español* · perfil */slug-enviado*»;
  - con cambios: un bloque por sección (Encabezado, Experiencia, Educación, Certificaciones, Skills, Idiomas, Proyectos) con las listas «Agregado», «Quitado» y «Cambió», esta última con los campos en lenguaje del panel («resumen», «logros», «tecnologías»…);
  - sin cambios: «No cambió nada desde que lo enviaste.»;
  - con el perfil borrado: «El perfil ya no existe: solo se puede ver lo enviado.»;
  - **Descargar lo enviado** baja el documento como `<slug-enviado>.<locale>.enviado-<AAAA-MM-DD>.resume.json` (`Blob`, sin otra petición);
  - si la petición falla, muestra «No se pudo cargar la versión enviada. Intentá de nuevo.» con **Reintentar**.
- Los textos y nombres viven en `sent-snapshot-labels.ts` (puro). La lista no suma columnas, para no cargar la fila a 375 px antes del change 16.

### D12 — Privacidad: sobre con lista blanca

El sobre guardado tiene exactamente las claves `{ v: 1, locale, curatedProfileId, slug, document }`. `buildSentSnapshotEnvelope` lo arma y `parseSentSnapshotEnvelope` lo lee con narrowing; un sobre que no cumpla la forma se trata como ausente (404) y se registra un `warn`.

El documento es el JSON Resume del perfil del owner: su nombre, su contacto (solo si la sección `contact` está visible en ese perfil), sus empleos, estudios, certificaciones, skills, idiomas, proyectos y repositorios. **No contiene datos de terceros:**
- ni el token de acceso: `basics.url` y `meta.canonical` lo excluyen (spec `json-resume-export`);
- ni el `?via=` ni los códigos de enlace;
- ni visitas ni datos de `ProfileView`;
- ni la empresa, el puesto, la URL o las notas de la postulación, que siguen solo en sus columnas.

El e2e lo verifica sobre un perfil `PROTECTED` con un enlace asociado: el sobre serializado no contiene el `accessToken`, el `code`, la empresa ni las notas.

El sobre no sale en ninguna respuesta pública ni en el CSV. Purgarlo (D8) reduce lo que queda guardado.

### D13 — Tamaño medido en el e2e

El e2e lleva a `APPLIED` una postulación vinculada al perfil `all`, el más grande de los sembrados con `docs/cv-data.json`, en `es` y en `en`. En cada caso mide `octet_length("sentSnapshot"::text)` con `$queryRaw` y lo escribe en la salida. **Falla por encima de 64 KB.** La estimación es de 20 a 35 KB: el `cv-data.json` completo, bilingüe y con las 14 plantillas, pesa 61 KB.

Si el límite se supera, la tarea se detiene y se consulta, en lugar de subir el umbral. También verifica que `GET /api/admin/applications` no incluya `document` en ninguna fila.

### D14 — Una entrada nueva en `a11y:check`

- `seedApplications` (`frontend/scripts/check-a11y.mjs`) garantiza que la postulación de prueba en `APPLIED` tenga perfil (`ejemplo-backend`). Como se crea con ese estado, la API captura la versión. Es idempotente: si ya existe sin versión, no la recrea.
- La entrada `admin-version-enviada` abre `/admin/postulaciones?estado=todas`, entra en **Editar** de esa postulación, pulsa **Ver qué cambió**, espera «Enviada el» y audita en los dos viewports. El `setup` cuenta `POST`, `PATCH`, `PUT` y `DELETE` a `/api/admin/` durante la entrada y exige 0.

### D15 — TC-68 y capturas

El caso **TC-68 — Ver la versión enviada de una postulación** usa la base de ejemplo descartable:
1. crea una postulación vinculada a `ejemplo-backend` y la pasa a *Postulada* con *English*;
2. ve «Versión enviada el …» en el diálogo;
3. cambia el `headline` del perfil en el constructor y quita una experiencia por `excludeIds`;
4. abre **Ver qué cambió** y ve el encabezado cambiado y la experiencia quitada;
5. descarga lo enviado y confirma que el archivo tiene el `headline` viejo en inglés;
6. la pasa a *Rechazada* y la reabre a *Postulada*, y ve que se conserva la misma fecha;
7. crea otra postulación sin perfil, la pasa a *Postulada* y ve el aviso de que no hay versión;
8. corre `npm run sent-snapshots:purge` (simulación, «0») contra la base descartable.

B15 suma la versión enviada, el idioma, la purga de 180 días y los mensajes nuevos en su tabla.

La captura nueva, `tc68-version-enviada`, muestra el diálogo «Versión enviada» de *Atlas Demo* sin cambios («No cambió nada desde que lo enviaste.»). `capture-manual.mjs` crea *Atlas Demo* en `APPLIED` con perfil. El estado sin cambios hace reproducible la captura y no obliga a editar el perfil de ejemplo, que comparten las demás capturas.

## Risks

- **El `PATCH` a *Postulada* se vuelve más lento.** Compone el perfil, con varias consultas, antes de escribir. Pasa una vez por postulación y desde el panel. El e2e anota la latencia del `PATCH` con captura frente a uno sin captura.
- **Crecimiento de `Application`.** Lo acotan D8, D13 y el hecho de que la lista no carga el documento (D7).
- **El diff marca como cambio algo que el owner no ve como tal**, por ejemplo una normalización del mapper después de un deploy. Es aceptable: el diff compara documentos y la explicación está en el campo. Si un cambio del mapper JSON Resume altera la forma, se versiona `v` del sobre.
- **Un cambio de identidad parece quitar y agregar.** Si el owner cambia la fecha de inicio de una experiencia, el diff la muestra como quitada y agregada. Queda documentado en B15.
- **Un perfil cambiado en la postulación.** El diff compara contra el perfil enviado (D6). La UI muestra el slug enviado para que no se confunda con el actual.
- **Conflictos al apilar.** `ApplicationDialog.tsx`, `ApplicationRowMenu.tsx` y `ApplicationsPage.test.tsx` vienen de los changes 8 y 9, y `application.use-cases.ts` de los mismos. El manual tiene TC-55 a TC-67 antes. La migración es la 19 y depende del orden de las de 8, 9 y 13. Este change sale de la punta del change 13 y se rebasa sobre `main` antes del PR.

## Migration Plan

1. La migración `add_application_sent_snapshot` corre en el `preDeployCommand` de `api` (`prisma migrate deploy`). Es aditiva: alcanza con el respaldo habitual antes de un deploy con migraciones (`docs/DEPLOY-RAILWAY.md`, «Deploys siguientes»).
2. Se despliega `api` y después `web`. Un `web` nuevo contra un `api` viejo no recibiría `sentSnapshot`: el diálogo no muestra la línea y el menú no ofrece la opción, sin errores.
3. Las postulaciones anteriores al deploy no tienen versión enviada, y no se reconstruyen.
4. Vuelta atrás: revertir el código alcanza. Las columnas quedan sin uso y el código anterior las ignora.
5. Operación: `npm run sent-snapshots:purge` se suma a la tabla mensual de `docs/DEPLOY-RAILWAY.md`. Recién tiene efecto 180 días después del primer cierre.

## Open Questions

Ninguna bloqueante.

1. **[no bloqueante]** ¿La retención vacía solo la versión enviada o borra la postulación cerrada? La frase de la propuesta («purga de las postulaciones cerradas») admite las dos lecturas. Opciones:
   - A) vaciar solo el documento y conservar la fila (D8);
   - B) borrar la fila completa;
   - C) A ahora, y decidir B con datos de uso.

   Recomiendo **A**: el riesgo que se mitiga es el tamaño del snapshot (§ 6), y borrar postulaciones pierde el historial y el CSV sin reducir un riesgo real. Es el mismo criterio que `ai-runs:purge`, que vacía la salida y conserva la corrida.
2. **[no bloqueante]** ¿Qué pasa al reabrir y volver a *Postulada*? Opciones:
   - A) se conserva la primera versión vigente (D3);
   - B) se reemplaza por la de la reapertura;
   - C) se guarda una lista de versiones.

   Recomiendo **A**: lo que vio la empresa en el primer envío es la referencia, y el diff ya muestra todo lo cambiado. C acerca el change al historial de contenido diferido.
3. **[no bloqueante]** ¿Captura a mano («Guardar la versión de hoy como enviada») para las postulaciones sin versión, por ejemplo las que tuvieron perfil después o las creadas en *En entrevistas*? Opciones:
   - A) no (D1, D2);
   - B) sí, con un botón en el diálogo y una marca «capturada a mano el …».

   Recomiendo **A**: una captura tardía muestra como enviado algo que la empresa no vio, y es justo el error que la función quiere evitar. Si hace falta, se agrega después sin migración.
4. **[no bloqueante]** ¿El idioma automático usa la vacante vinculada (D4) o siempre `es`? Opciones:
   - A) la vacante si es `es` o `en`, y si no `es`;
   - B) siempre `es` si falta `sentLocale`.

   Recomiendo **A**: el menú de la fila (change 9) manda solo `status`, y una vacante en inglés casi siempre se responde con el perfil en inglés.
