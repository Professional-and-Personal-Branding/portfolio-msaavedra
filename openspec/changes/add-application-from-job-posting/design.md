# Design — add-application-from-job-posting

## Context

Ver `proposal.md`. Estado verificado el 2026-12-23 sobre `main` (`fd04b15`) y sobre las specs de los changes 1 a 7 (`openspec/changes/fix-admin-quick-frictions/`, `add-admin-ui-kit/`, `add-admin-list-toolbar/`, `add-builder-action-bar-and-preview-modes/`, `add-admin-session-reauth/`, `add-inline-visibility-and-reorder/` y la propuesta de `add-safe-delete-with-impact/`):

- **Esquema** (`backend/prisma/schema.prisma`):
  - `Application`: `company`, `role`, `jobUrl?`, `portal?`, `notes?`, `status` (`DRAFT` por defecto), `appliedAt?`, `statusChangedAt`, `curatedProfileId?` (`SetNull`), `shareLinkId? @unique` (`SetNull`) y las fechas. No tiene ninguna referencia a la vacante.
  - `ShareLink`: `code @unique`, `curatedProfileId` (`Cascade`), `label` (1 a 80), `portal?`, `kind` (`MANUAL` o `LINKEDIN_POST`), `revokedAt?` y la relación inversa `application Application?`.
  - `JobPosting`: `source` (`GREENHOUSE`, `LEVER`, `ASHBY`, `JSON_LD` o `PASTED`), `sourceUrl?`, `applyUrl?`, `title`, `company?` y otros campos. Su comentario dice «Sin relaciones con otras tablas».
  - Hay 15 migraciones. La última es `20261117160536_add_ai_foundation`, y ninguno de los changes 1 a 7 agrega otra.
- **`application-tracking`** (`backend/src/modules/application-tracking/`):
  - `CreateApplicationUseCase`:
    1. arma las props con `buildNewApplication` (dominio, `Result`);
    2. valida perfil y enlace con `validateApplicationLinks` sobre el puerto `ApplicationReferenceReader`;
    3. comprueba `isShareLinkTracked`;
    4. llama a `ApplicationRepository.create`, que traduce el índice único de `shareLinkId` a `ShareLinkAlreadyTrackedError` (409).
  - `PrismaApplicationReferenceReader` lee `CuratedProfile` y `ShareLink` con `select` mínimos, **solo lectura**. Es el patrón D1 de `add-application-tracking`: el módulo lee tablas ajenas con su propio lector y nunca las escribe.
  - Los casos de uso importan `PROFILE_VIEW_REPOSITORY` de `analytics/domain/repositories/`, igual que `curated-profile`. El módulo importa `AnalyticsModule`.
  - El controller `admin/applications` tiene `GET`, `GET summary`, `GET export`, `POST`, `GET :id`, `PATCH :id` y `DELETE :id`. Los DTO usan `class-validator`, y el controller aplica `adminValidationPipe` (`@UsePipes`, con `whitelist` y `forbidNonWhitelisted`), que rechaza los campos desconocidos con 400.
- **Enlaces de seguimiento** (`backend/src/modules/curated-profile/`):
  - `CreateShareLinkUseCase` verifica que el perfil exista, valida etiqueta y portal (`validateNewShareLink`) y genera el código con hasta 3 reintentos ante colisión (`createWithFreshCode`). Devuelve `Result<ShareLinkOutput, CuratedProfileNotFoundError | ValidationError | ConflictError>`.
  - `CuratedProfileModule` exporta solo `ResolveCuratedProfileUseCase`, `ListCuratedProfilesUseCase` y `CURATED_PROFILE_REPOSITORY`.
- **Comunicación entre módulos.**
  - `job-posting` define y exporta un puerto de lectura (`JOB_POSTING_READER` en `application/ports/`) que `curated-profile` consume. `test/architecture.spec.ts` lo controla con cuatro reglas, cada una con autocontrol: `job-posting` no importa `curated-profile`, no lo escribe, y `curated-profile` importa de `job-posting` solo puertos y solo desde su módulo y un caso de uso.
  - Otras reglas: `analytics` no escribe `ShareLink`, y `ai` no importa `share-link`, `analytics` ni credenciales.
  - **No hay ninguna regla sobre `application-tracking`.**
- **Errores y resultados.** `Result<T, E>` (`ok`/`fail`). `ValidationError` da 400, `NotFoundError` 404, `ConflictError` 409 y `RuleViolationError` 422. `toHttpException` los traduce.
- **Frontend:**
  - `JobPostingIntakePage.tsx`:
    - `PostingSummary` muestra el título, la meta y **Ver la vacante** (`applyUrl`);
    - `CoverageAndDraft` crea el borrador y navega a `/admin/perfiles/{id}`;
    - la tabla borra con «Se borra la vacante importada y su análisis. Los perfiles curados creados desde ella no cambian.»;
    - la vacante abierta vive en `?vacante={id}`;
    - `useJobPosting(id)` lee `GET /api/admin/job-postings/:id`.
  - `ApplicationsPage.tsx`:
    - el filtro vive en `?estado=` (y `?q=` desde el change 3);
    - **Nueva postulación** llama a `openDialog({})`;
    - un 422 o un 409 se muestran en el diálogo, que sigue abierto.
  - `ApplicationDialog.tsx` usa React Hook Form y Zod (`application-form.ts`, con mensajes literales que cita el manual). Muestra los selectores de Perfil (por `slug`) y Enlace (solo los `MANUAL` del perfil). Es un `<select>` nativo hasta el change 3, que lo pasa al `Select` compartido.
  - `ProfileBuilderPage.tsx`, en la pestaña Publicación (`?tab=publicacion`, change 1), muestra Visibilidad, el aviso de perfil privado o archivado, **Descargar JSON Resume**, «Compartir en LinkedIn» y `ShareLinksPanel`. Este último copia con `navigator.clipboard?.writeText(shareLinkUrl(context, code))` (`share-link-url.ts`, con `token` antes de `via` en un perfil `PROTECTED`).
  - `GET /api/admin/curated-profiles` devuelve `slug`, `visibility`, `accessToken` y `archivedAt`.
- **Changes previos:**
  - Change 2: `IconButton`, `ConfirmDialog` con tono y `EmptyState` con acción.
  - Change 3: `?q=` en Postulaciones (filtra en el cliente) y el filtro de estado en el `Select` compartido.
  - Change 5: un `POST` que recibe 401 **no se reenvía**. Se cuenta («1 acción no se completó: volvé a hacerla») y el botón vuelve a estar disponible.
  - Change 7: el borrado de un perfil detalla sus postulaciones. El menú «Más» deja afuera a Postulaciones y a vacantes.
- **Datos de ejemplo.** `docs/examples/cv-data.example.json` no trae vacantes ni postulaciones. El seed no siembra `JobPosting`.
- **Manual.** B12 es Publicación, B15 Postulaciones y B17 Crear desde una vacante. Los changes 1 a 7 reservan TC-55 a TC-61; este, **TC-62**.

## Goals / Non-Goals

**Goals:**
- Desde una vacante o un perfil, registrar la postulación con su enlace de seguimiento en un solo paso.
- Que el envío salga atribuido (`?via=`).
- Que la postulación recuerde de qué vacante salió.
- Que un doble clic o un reintento no dupliquen nada.
- Mantener la separación entre módulos verificada por el test de arquitectura.

**Non-Goals:** ver `proposal.md` § Non-goals.

## Decisions

### D1 — Un orquestador en `application-tracking`: `POST /api/admin/applications/register`

`RegisterApplicationUseCase` (un `execute()`) recibe:
- los campos de una postulación: `company`, `role`, `jobUrl?`, `portal?`, `notes?` y `curatedProfileId?`;
- `jobPostingId?`;
- `createShareLink: boolean`;
- `registrationKey` (UUID v4).

La postulación **siempre nace en `DRAFT`** y sin `appliedAt`: el enlace existe antes de postularse, y el owner pasa a *Postulada* cuando envía. El DTO no tiene `status`, `appliedAt` ni `shareLinkId`, así que mandarlos da 400 por campo desconocido.

Respuesta: `{ created: boolean, application: ApplicationOutput }`, con **201** si creó y **200** si devolvió una registración anterior (D4). El código de estado sigue el patrón de `POST …/share-links/linkedin` (D12 de `add-share-links`: `res.status(created ? 201 : 200)`); a diferencia de esa ruta, el cuerpo incluye `created` para que el diálogo elija el título del paso «Listo» (D11).

Errores:
- 400: campos inválidos, `createShareLink` sin perfil, perfil inexistente o vacante inexistente;
- 409: no se pudo generar un código libre;
- 401: sin sesión.

Alternativas descartadas:
- **Extender `POST /api/admin/applications`.** Mezclaría el alta manual, que admite cualquier estado y un enlace existente, con la registración, que crea el enlace y es idempotente. Además cambiaría un contrato que hoy tiene tests y clientes.
- **El orquestador en `job-posting` o en `curated-profile`.** El dueño del resultado es la postulación. `job-posting` tiene prohibido escribir fuera de su módulo (D19 de `add-job-posting-intake`), y `curated-profile` no debe conocer el CRM.
- **Dos `POST` encadenados desde el cliente** (crear el enlace y después la postulación). Un fallo en el medio deja un enlace huérfano. Con el change 5, el segundo `POST` no se reenvía tras un 401, y el doble clic crea dos enlaces.

### D2 — El enlace se emite por un puerto que exporta `curated-profile`

`curated-profile/application/ports/share-link-issuer.ts` define `SHARE_LINK_ISSUER` y `ShareLinkIssuer.issue({ profileId, label, portal }): Promise<Result<IssuedShareLink, NotFoundError | ValidationError | ConflictError>>`. `IssuedShareLink` es `{ id, code }`. Los errores son los base de `shared/domain/errors`, así que el consumidor no importa errores de `curated-profile`.

El adaptador `curated-profile/infrastructure/adapters/use-case-share-link-issuer.ts` delega en `CreateShareLinkUseCase`: mismas reglas de etiqueta y portal, `kind: MANUAL` y reintentos de código. `CuratedProfileModule` exporta `SHARE_LINK_ISSUER`, y `ApplicationTrackingModule` importa `CuratedProfileModule`. No hay ciclo: `curated-profile` no importa `application-tracking`.

Es el espejo de `JOB_POSTING_READER`: el módulo dueño del dato define el puerto, lo implementa y lo exporta, y el consumidor importa solo `application/ports/`.

Alternativas descartadas:
- **Escribir `ShareLink` con Prisma desde `application-tracking`.** Duplica la generación de códigos y las validaciones, y rompe «no importa repositorios ajenos» (§ 4.3 de la propuesta).
- **Inyectar `CreateShareLinkUseCase` directamente.** Acopla el CRM a una clase concreta de otro módulo y a su `ShareLinkOutput`, que trae aperturas y fechas que acá no se usan.
- **Que `application-tracking` defina el puerto y `curated-profile` lo implemente.** Invierte el sentido de la dependencia de módulo e imitaría mal al único precedente (`JOB_POSTING_READER`).

### D3 — La vacante se lee con el lector propio

`ApplicationReferenceReader` suma `findJobPosting(id): Promise<{ id, title } | null>`. `PrismaApplicationReferenceReader` lo implementa con `findUnique` y `select { id, title }`. Es el mismo patrón que ya usa para el perfil y el enlace (D1 de `add-application-tracking`): **solo lectura**, sin importar nada de `job-posting`.

El orquestador solo necesita saber que la vacante existe. Los datos para precargar el diálogo los pide el cliente con `GET /api/admin/job-postings/:id`, que ya existe. El listado lee `jobPosting { id, title }` en la misma consulta que el perfil y el enlace (`ApplicationRepository.list` y `findById`), sin N+1.

Alternativa descartada: **consumir `JOB_POSTING_READER`.** Sumaría una dependencia de módulo (`ApplicationTrackingModule` → `JobPostingModule`) y un método nuevo en un puerto de otro dueño, para leer dos columnas que el lector propio ya puede leer.

### D4 — Idempotencia por `registrationKey`

El diálogo genera `crypto.randomUUID()` al abrirse en modo alta y **conserva la misma clave** en todos los intentos mientras siga abierto: errores, reautenticación (change 5) y doble clic. Al cerrar o al terminar, la clave se descarta.

`Application.registrationKey` es `String? @unique`. El orquestador:
1. busca por `registrationKey`. Si existe, devuelve 200 con `created: false` y esa postulación (con la reanudación de D5), **sin mirar el resto del cuerpo**;
2. si no existe, crea. Si el `INSERT` choca con el índice único porque otra petición con la misma clave ganó la carrera, el repositorio devuelve `RegistrationKeyTakenError`. El caso de uso relee y devuelve 200 con `created: false`.

La clave no sale en `ApplicationOutput`. Las postulaciones creadas por `POST /api/admin/applications` la tienen en `null`, y Postgres admite varios `NULL` en un índice único.

Por qué no alcanza con `shareLinkId @unique`, que cita la propuesta: el índice garantiza que un enlace pertenezca a una sola postulación, pero cada clic emitiría un enlace **nuevo** con otro id. Así, dos clics darían dos postulaciones con dos enlaces y ningún choque. Ese índice sigue cumpliendo su papel: el orquestador nunca asocia un enlace ya tomado.

Alternativas descartadas:
- **`jobPostingId @unique`** (una postulación por vacante). Solo cubre la entrada desde la vacante, no la de Publicación, e impone una regla de producto que el owner no decidió (pregunta abierta 2).
- **Cabecera `Idempotency-Key` con respuestas guardadas.** Exige una tabla y una política de vencimiento para un solo endpoint. La clave en la fila es más simple y se audita en la misma tabla.
- **Solo el botón deshabilitado mientras la petición está en vuelo.** No cubre la respuesta perdida, cuando el servidor creó y la red falló, ni el reintento después de reautenticar.

### D5 — Orden de los pasos, reanudación y compensación

No hay transacción entre módulos. El orden minimiza lo que puede quedar a medias:

1. Validar los campos (`buildNewApplication` con `status: DRAFT`). Validar que `createShareLink` tenga perfil, que el perfil exista (`validateApplicationLinks`) y que la vacante exista (`findJobPosting`). Cualquier falla da 400 **sin escribir nada**.
2. Crear la `Application` con `jobPostingId`, `registrationKey` y `shareLinkId: null`.
3. Si `createShareLink`, emitir el enlace (`SHARE_LINK_ISSUER.issue`), con la etiqueta y el portal de D8.
4. Asociar el enlace con `ApplicationRepository.update`, en una escritura.

Compensación: si el paso 3 falla, el caso de uso **borra la postulación que acaba de crear** (`delete`, una escritura del propio módulo) y devuelve el error del emisor (409 o 400). Si el paso 4 falla porque la postulación desapareció entre medio (alguien la borró), el enlace queda como un `MANUAL` más del perfil, visible y revocable en Publicación, y se devuelve 404.

Reanudación: si la clave ya existe (D4), se pidió `createShareLink`, la postulación no tiene enlace y todavía tiene perfil, el orquestador ejecuta los pasos 3 y 4 antes de responder. Así, un corte entre el 2 y el 4 se completa al repetir.

Alternativas descartadas:
- **Enlace primero, postulación después.** Si la postulación falla, o pierde una carrera por la clave, queda un enlace huérfano, y un `ShareLink` no se borra desde el panel: solo se revoca.
- **Una transacción Prisma que escriba las dos tablas desde `application-tracking`.** Obliga a escribir `ShareLink` fuera de su módulo (ver D2).

### D6 — Esquema y migración aditiva

```prisma
model Application {
  // …campos actuales…
  jobPosting      JobPosting? @relation(fields: [jobPostingId], references: [id], onDelete: SetNull)
  jobPostingId    String?
  registrationKey String?     @unique // UUID del diálogo que la registró (idempotencia)
  @@index([jobPostingId])
}

model JobPosting {
  // …
  applications Application[]
}
```

El comentario de `JobPosting` pasa de «Sin relaciones con otras tablas» a «Las postulaciones pueden referirla (`SetNull` al borrarla)».

La migración `add_application_job_posting` se genera con `prisma migrate dev --create-only` sobre una base descartable y se revisa a mano. Debe contener solo:
- `ALTER TABLE "Application" ADD COLUMN "jobPostingId" TEXT, ADD COLUMN "registrationKey" TEXT`;
- `CREATE UNIQUE INDEX "Application_registrationKey_key"`;
- `CREATE INDEX "Application_jobPostingId_idx"`;
- la clave foránea `ON DELETE SET NULL ON UPDATE CASCADE`.

Las dos columnas son nulas y sin valor por defecto, así que las filas existentes no se reescriben. El índice único sobre una columna toda `NULL` no puede fallar. Es segura para el `preDeployCommand` sobre una base con postulaciones.

Purga de vacantes: `job-postings:purge` solo pone en nulo `description` (`textPurgeAt`) y no borra la fila, así que el vínculo sobrevive a la purga. Borrar la vacante desde el panel deja `jobPostingId` en `NULL`.

Alternativa descartada: **guardar solo el título de la vacante como texto** en `Application`. No permite volver a la vacante y duplica un dato que ya existe.

### D7 — Contrato

- `ApplicationOutput` suma `jobPosting: { id: string; title: string } | null`.
- `RegisterApplicationDto`:
  - `company` y `role` (string, topes de forma como el alta);
  - `jobUrl?`, `portal?`, `notes?` y `curatedProfileId?` (`string | null`);
  - `jobPostingId?` (`string | null`, hasta 64);
  - `createShareLink` (`boolean`, obligatorio);
  - `registrationKey` (`@IsUUID('4')`, obligatorio).
- `RegisterApplicationResponse` es `{ created: boolean; application: ApplicationResponse }`.
- `CreateApplicationDto` y `UpdateApplicationDto` **no cambian**: no aceptan `jobPostingId` ni `registrationKey`.
- `openapi.json` y `api.d.ts` se regeneran con `openapi:export` y `api:types`.

### D8 — Etiqueta y portal del enlace emitido

- La etiqueta es `` `${company} · ${role}` `` con los valores ya recortados. Si pasa de 80 caracteres, se corta en 79 y se agrega «…». Es una función pura, `registrationLabel(company, role)` en `application-tracking/domain/services/`, con tests de borde (exactamente 80, 81, caracteres compuestos).
- El portal es el de la postulación ya normalizado, o `null`.
- Las dos reglas cumplen `validateNewShareLink`: la etiqueta, entre 1 y 80 caracteres después de recortar; el portal, con el mismo normalizador (`normalize-source`).

Así, el enlace se reconoce en Publicación y en la tabla «Por enlace» del Dashboard sin abrir la postulación.

### D9 — Dos entradas que navegan a Postulaciones

- **Vacante.** `PostingSummary`, en `/admin/perfiles/desde-vacante?vacante={id}`, suma el botón **Registrar postulación** (secundario, junto a **Ver la vacante**). Navega a `/admin/postulaciones?nueva=1&vacante={id}`.
- **Publicación.** El constructor suma **Registrar postulación** junto a `ShareLinksPanel`. Navega a `/admin/postulaciones?nueva=1&perfil={id}` y queda deshabilitado con «Guardá el perfil primero para registrar una postulación.» si el perfil todavía no existe. Si hay cambios sin guardar, la navegación pasa por el aviso existente de `polish-builder-and-edge`.

Son enlaces de navegación (`<Link>`), no acciones con escritura: abrir el diálogo no crea nada.

Alternativa descartada: **un diálogo propio dentro de cada pantalla.** Triplica el formulario, y la postulación terminaría creada lejos de la lista donde se la va a seguir.

### D10 — Diálogo de alta precargado desde la URL

`ApplicationsPage` lee `?nueva=1` y abre el diálogo de **alta**. La precarga es una función pura, `registration-prefill.ts`:

- **`vacante={id}`:**
  - espera `useJobPosting(id)` (los campos muestran el estado de carga);
  - `company` = `posting.company ?? ''`, `role` = `posting.title` y `jobUrl` = `applyUrl ?? sourceUrl ?? ''`;
  - `portal` sale de la fuente: `GREENHOUSE` → `greenhouse`, `LEVER` → `lever`, `ASHBY` → `ashby`; `JSON_LD` y `PASTED` → vacío;
  - si la vacante responde 404, el diálogo abre vacío con «No encontramos esa vacante: completá los datos a mano.» y no manda `jobPostingId`.
- **`perfil={id}`:** preselecciona el perfil si figura en `GET /api/admin/curated-profiles`. Si no figura, lo ignora sin aviso.

La casilla **«Crear enlace de seguimiento»** aparece en el modo alta (nunca al editar):
- está habilitada solo con un perfil elegido;
- viene **marcada** cuando el diálogo abrió con `?nueva=1` y hay perfil, y **desmarcada** con **Nueva postulación**, que conserva el comportamiento actual;
- marcada, oculta el selector Enlace.

**Registrar** (orquestador) se usa cuando la casilla está marcada o hay una vacante. En ese caso el Estado queda fijo en *Por postular*, con la nota «Empieza como Por postular: copiá el enlace, postulate y cambiá el estado.» Sin casilla ni vacante, el diálogo guarda con `POST /api/admin/applications`, como hoy.

Al cerrar el diálogo, por cancelar o al terminar, se quitan `nueva`, `vacante` y `perfil` con `replace` y se conservan `estado` y `q`. Recargar con el diálogo abierto lo vuelve a abrir con una clave nueva, sin escrituras.

Alternativa descartada: **precargar en el servidor** (el orquestador completa lo que falta desde la vacante). El owner tiene que poder corregir empresa y puesto antes de crear, y el formulario ya valida con Zod.

### D11 — Paso «Listo» con el enlace para copiar

Con 201 o 200, el diálogo no se cierra: pasa a un paso «Listo», que muestra:
- el título «Postulación registrada»;
- un campo de solo lectura «Enlace de seguimiento» con `shareLinkUrl(urlContextOf(perfil), code)`, con el `token` delante si el perfil es `PROTECTED`;
- los botones **Copiar enlace** y **Listo**.

Al entrar en el paso, el diálogo intenta `navigator.clipboard.writeText` una vez y anuncia en `role="status"` «Copiamos el enlace al portapapeles.» o «No se pudo copiar: usá Copiar enlace.». Algunos navegadores rechazan la copia sin un gesto reciente; el botón siempre funciona.

- Si el perfil es `PRIVATE` o está archivado, se suma «El perfil es privado: el enlace responde 404 hasta que lo publiques.» o su par de archivado, que es el texto que ya usa Publicación.
- Sin enlace (casilla desmarcada), el paso «Listo» no aparece: se cierra con el toast «Postulación creada», como hoy.
- Con `created: false`, el título es «Esta postulación ya estaba registrada» y se muestra el mismo enlace.

Errores: un 400 o un 409 se muestran en el diálogo, que sigue abierto, con los mensajes literales de `application-form.ts`:
- «Ese perfil ya no existe. Elegí otro.»
- «Esa vacante ya no existe. Registrá la postulación sin ella.»
- «No se pudo crear el enlace. Intentá de nuevo.»

Un 401 sigue el flujo del change 5: el `POST` no se reenvía y se avisa que una acción no se completó. Al volver a pulsar **Registrar** sale la **misma** clave, y si la primera petición había llegado, la respuesta es 200 con la misma postulación.

### D12 — La vacante en la edición y al borrarla

- Al editar una postulación con `jobPosting`, el diálogo muestra «Registrada desde la vacante *título*», un enlace a `/admin/perfiles/desde-vacante?vacante={id}`. Si `jobPosting` es `null`, no muestra nada.
- La confirmación de borrar una vacante pasa a «Se borra la vacante importada y su análisis. Los perfiles curados creados desde ella no cambian y sus postulaciones se conservan, sin el vínculo.» Es el `ConfirmDialog` con tono `destructive` del change 2.
- La lista de Postulaciones no suma columnas, para no cargar la fila a 375 px antes del change 16.

### D13 — Test de arquitectura

`test/architecture.spec.ts` suma un bloque «application-tracking orquesta sin escribir lo ajeno», con autocontrol por regla, igual que el bloque de `job-posting`:

1. Nada de `modules/application-tracking` importa una ruta de `job-posting/`.
2. De `curated-profile/`, `application-tracking` importa solo `application/ports/`, salvo `application-tracking.module.ts`, que puede importar `curated-profile.module`.
3. Ningún archivo de `modules/application-tracking` escribe con Prisma otro modelo que `application`. La regla busca `.shareLink.`, `.curatedProfile.`, `.jobPosting.` o `.profileView.` seguidos de `create`, `createMany`, `update`, `updateMany`, `upsert`, `delete` o `deleteMany`.

La regla 2 deja pasar el import vigente de `analytics/domain/repositories/profile-view.repository`, porque solo mira `curated-profile/`.

### D14 — Pruebas

- **Unitarias** (`register-application.use-case.spec.ts`, con repositorio, lector y emisor mockeados):
  - alta sin enlace;
  - alta con enlace (orden: crear → emitir → asociar);
  - `createShareLink` sin perfil (400 sin escrituras);
  - perfil o vacante inexistentes (400 sin escrituras);
  - clave repetida (200 sin crear ni emitir);
  - carrera (`RegistrationKeyTakenError` → relee → 200);
  - reanudación (clave existente sin enlace → emite y asocia);
  - el emisor falla (borra la postulación y devuelve el error).
- **Dominio:** `registration-label.spec.ts`.
- **E2E** (`test/admin-applications-register.e2e-spec.ts`), contra una base descartable:
  - los escenarios de las specs;
  - dos `POST` **en paralelo** con la misma clave (una sola fila y un solo enlace);
  - borrar la vacante (la postulación sigue, con `jobPosting: null`);
  - borrar el perfil (sin perfil ni enlace, por el `Cascade` del enlace y el `SetNull`);
  - `POST /api/admin/applications` con `jobPostingId` (400);
  - la ruta pública idéntica.
- **Frontend:**
  - `registration-prefill.spec.ts`;
  - `ApplicationsPage.test.tsx` y `ApplicationDialog.test.tsx` con MSW: precarga desde vacante y perfil, vacante 404, casilla, estado fijo, misma clave en dos intentos, paso «Listo», copia fallida, limpieza de la URL;
  - `JobPostingIntakePage.test.tsx` (botón y texto de borrado);
  - `ProfileBuilderPage.test.tsx` (botón en Publicación, deshabilitado sin guardar).

### D15 — Una entrada nueva en `a11y:check`

`admin-registrar-postulacion` abre `/admin/postulaciones?nueva=1&perfil={id}`, con el `id` de `ejemplo-backend` resuelto con `GET /api/admin/curated-profiles`. Espera el diálogo con la casilla marcada y lo audita en los dos viewports **sin pulsar Registrar**: el `setup` cuenta `POST`, `PATCH`, `PUT` y `DELETE` a `/api/admin/` y exige 0. El paso «Listo» no se audita en el CI porque exigiría escribir; se recorre en TC-62.

### D16 — TC-62 y capturas

El caso **TC-62 — Registrar la postulación desde la vacante** usa la base de ejemplo descartable:
1. importa una vacante por **texto pegado**;
2. pulsa **Registrar postulación**;
3. ve la precarga y completa la empresa si falta;
4. elige `ejemplo-backend`, deja la casilla marcada y registra;
5. copia el enlace, lo abre en una ventana privada y ve «Abierto el…» en la fila;
6. edita la postulación y ve «Registrada desde la vacante…»;
7. borra la vacante y la postulación sigue;
8. entra desde Publicación con `?nueva=1&perfil=`.

Se actualizan B12 (el botón), B15 (`?nueva=1`, la casilla, el paso «Listo» y la vacante en la edición) y B17 (el botón y el texto de borrado).

Capturas:
- una nueva, `tc62-registrar-postulacion`: el diálogo con `?nueva=1&perfil=`, casilla marcada, sin enviar;
- una regenerada: la de B15.

Las dos con `manual:capture` contra la base de ejemplo y sin escrituras.

## Risks

- **Enlace emitido para un perfil privado.** El owner puede copiar un enlace que da 404. Lo mitigan el aviso de D11 y el estado *Por postular*. El change 13 hará `PRIVATE` el perfil creado desde una vacante, así que el aviso va a ser frecuente y conviene que sea claro.
- **Carrera con la clave.** Dos peticiones simultáneas con la misma clave: la perdedora devuelve la ganadora, que puede no tener todavía el enlace asociado. El cliente solo manda una a la vez (botón deshabilitado en vuelo). Si pasara, repetir completa el enlace (D5). El e2e en paralelo verifica que nunca haya dos filas ni dos enlaces.
- **Compensación incompleta.** Si el proceso muere entre el paso 2 y el 3, queda una postulación sin enlace, con su clave. Es un estado válido (una postulación sin enlace), y repetir con la misma clave lo completa. Al cerrar el diálogo la clave se pierde y el owner puede asociar un enlace a mano.
- **Cruce de tres módulos.** Lo mitigan el puerto exportado (D2), el lector propio (D3) y las tres reglas con autocontrol (D13).
- **Migración en producción.** Es aditiva y sin reescritura (D6). Si la API nueva falla, el código anterior funciona con las columnas nuevas, porque Prisma ignora columnas que no conoce. Se revisa el SQL generado antes de fusionar.
- **Conflictos al apilar.** `ApplicationsPage.tsx` y `ApplicationDialog.tsx` vienen del change 3 (barra y `Select`). `JobPostingIntakePage.tsx` viene del change 2 (`IconButton`). `ProfileBuilderPage.tsx` viene de los changes 1 y 4 (pestaña en la URL y barra fija). El manual tiene a TC-55 a TC-61 antes. Este change sale de la punta del change 7 y se rebasa sobre `main` antes del PR.
- **El change 9 reescribe la fila de Postulaciones.** Este change no toca la fila (D12), para dejarle el lugar.

## Migration Plan

1. La migración `add_application_job_posting` corre en el `preDeployCommand` de `api` (`prisma migrate deploy`). Es aditiva: no hace falta `pg_dump` específico más allá del respaldo habitual antes de un deploy con migraciones (`docs/DEPLOY-RAILWAY.md`, «Deploys siguientes»).
2. Se despliega `api` y después `web`. Un `web` nuevo contra un `api` viejo recibiría 404 en `POST …/register` y mostraría el error genérico; el orden lo evita.
3. Vuelta atrás: revertir el código alcanza. Las columnas quedan sin uso y el código anterior las ignora. Si se quisieran quitar, haría falta una migración destructiva aparte, que no se planea.

## Open Questions

Ninguna bloqueante.

1. **[no bloqueante]** ¿El perfil creado desde una vacante recuerda su vacante (`CuratedProfile.sourceJobPostingId`), para que **Registrar postulación** desde Publicación precargue también la vacante y, desde la vacante, el perfil? Opciones:
   - A) no en este change; la vacante y el perfil se eligen por separado;
   - B) agregarlo acá, con otra migración aditiva y un cambio en `CreateCuratedProfileFromJobPostingUseCase`;
   - C) agregarlo en el change 13 (`add-intake-smart-defaults`), que ya toca la creación desde una vacante.

   Recomiendo **C**: el change 13 depende de este y es donde la creación desde una vacante cambia. Hacerlo acá suma una segunda migración y toca `curated-profile` más allá del puerto.
2. **[no bloqueante]** ¿Una sola postulación por vacante? Opciones:
   - A) no; la idempotencia es por registración (D4) y se pueden registrar dos postulaciones a la misma vacante, por ejemplo con dos perfiles;
   - B) `jobPostingId @unique`, con 409 y «Ya registraste una postulación para esta vacante»;
   - C) A, más un aviso no bloqueante en el diálogo cuando la vacante ya tiene una postulación.

   Recomiendo **A** ahora y **C** en el change 9, que ya reescribe Postulaciones: B convierte una heurística en una regla de datos difícil de revertir.
3. **[no bloqueante]** ¿El estado queda fijo en *Por postular* al registrar con enlace o desde una vacante (D10)? Opciones:
   - A) sí, como dice la propuesta («crea la `Application` en `DRAFT`»);
   - B) permitir elegir *Postulada* con fecha en el mismo paso.

   Recomiendo **A**: el enlace tiene que existir antes de enviarse, y pasar a *Postulada* es un solo cambio en la fila. Con el change 9, ese cambio se hace desde la misma fila.
