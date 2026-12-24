# Design — add-intake-smart-defaults

## Context

Ver `proposal.md`. Estado verificado el 2026-12-23 sobre `main` (`fd04b15`) y sobre las specs de los changes 1 a 12 en `openspec/changes/`:

- **Esquema** (`backend/prisma/schema.prisma`):
  - `CuratedProfile` no tiene ninguna referencia a `JobPosting`. Tiene `slug @unique`, `slugAliases`, `filterTags`, `includeIds`, `excludeIds`, `themeId`, `themeOverrides`, `layout`, `sectionsOrder`, `sectionsHidden`, `visibility`, `accessToken`, `archivedAt`, `listed` y las relaciones `profileViews`, `shareLinks` y `applications`.
  - `JobPosting` tiene `title`, `company?` y `detectedTerms String[]`. Su comentario, desde el change 8, dice que las postulaciones pueden referirla.
  - En `main` hay 15 migraciones. El change 8 suma `add_application_job_posting` (16) y el change 9, `add_application_next_action` (17). Los changes 10 a 12 no agregan ninguna.
- **Creación desde una vacante** (`curated-profile/application/use-cases/admin/create-curated-profile-from-job-posting.use-case.ts`):
  1. lee la vacante por el puerto `JOB_POSTING_READER` (`findDraftSource`, que devuelve `{ id, title, company, language }`);
  2. valida los `filterTags` contra el vocabulario (`TAG_VOCABULARY_READER` propio de `curated-profile`);
  3. arma el slug con `slugifyDraft(posting.company, posting.title)` (`shared/domain/slugify-draft.ts`) y un `freeSlug` privado que prueba la base y después `-2` … `-50` (`MAX_DUPLICATE_SUFFIX`) con `repo.existsBySlug`;
  4. delega en `CreateCuratedProfileUseCase` con `layout: 'classic'`, secciones vacías, sin tema, `PRIVATE`, `listed: false` y sin token. El título es el del cuerpo o el de la vacante.

  El comentario dice que el perfil «no guarda ningún vínculo» con la vacante (D21 de `add-job-posting-intake`).
- **Duplicar** (`curated-profile-lifecycle.use-cases.ts`, `DuplicateCuratedProfileUseCase`): copia títulos, textos, taxonomía, filtros, overrides, tema, layout y secciones, fuerza `PRIVATE`, `listed: false` y sin token, y busca el slug con otro `freeSlug` privado, solo con sufijos. Las dos copias de `freeSlug` son iguales salvo por el primer intento.
- **Slug único:** `PrismaCuratedProfileRepository.existsBySlug` mira el slug vigente y los alias (`CuratedProfileSlugAlias`). `CreateCuratedProfileUseCase` vuelve a validar y devuelve 409 si el slug está ocupado.
- **`job-posting`:**
  - `SuggestProfileCriteriaFromPostingUseCase` (`GET /api/admin/job-postings/:id/suggestion`) calcula `computeTagCoverage(posting.detectedTerms, vocabulario)` y devuelve `suggestedFilterTags` (hasta 8), `suggestedTitle` y `suggestedSlugBase = slugifyDraft(company, title)`.
  - `computeTagCoverage` es pura y vive en `job-posting/domain/services/compute-tag-coverage.ts`. Recibe un `TagVocabulary` (`shared/domain/tag-vocabulary.ts`, `{ tags, evidence }`) y devuelve `covered` (por evidencia descendente y tag ascendente), `uncovered`, los conteos y `ratio`.
- **Arquitectura** (`test/architecture.spec.ts`, bloque de `add-job-posting-intake` D19): cuatro reglas con autocontrol. Lo que hoy está permitido es:
  - `curated-profile` importa de `job-posting/` solo `application/ports/`;
  - solo `curated-profile.module.ts` y `create-curated-profile-from-job-posting.use-case.ts` (constante `FROM_POSTING_USE_CASE`) importan `job-posting/`.

  `walk` excluye los `.spec.ts`. El change 8 suma el bloque de `application-tracking`, que no afecta a este.
- **Rutas del controller** `admin/curated-profiles`, en este orden: `POST preview`, `POST from-job-posting`, `GET`, `GET :id/resume.json`, `GET :id`, `POST`, `PATCH :id`, `POST :id/duplicate`, `POST :id/archive`, `POST :id/unarchive` y `DELETE :id`. `adminValidationPipe` rechaza los campos desconocidos con 400.
- **Frontend:**
  - `JobPostingIntakePage.tsx`: `PostingSummary` muestra el título, la meta y **Ver la vacante**, y el change 8 le suma **Registrar postulación** (`/admin/postulaciones?nueva=1&vacante={id}`).
  - `CoverageAndDraft` tiene una casilla por tag cubierto y los campos «Título del perfil» y «Slug (opcional)», con la ayuda «Si lo dejás vacío, se arma con la empresa y el puesto.». **Crear borrador** navega a `/admin/perfiles/{id}` con el toast «Borrador creado. Es privado hasta que lo publiques.».
  - No usa `suggestedSlugBase`.
  - `useCuratedProfilesAdmin()` (`shared/use-admin-api.ts`) lista los perfiles del panel.
- **Change 8:**
  - `ApplicationsPage` lee `?nueva=1` y precarga **de forma independiente** `vacante={id}` (empresa, puesto, URL y portal) y `perfil={id}` (el perfil, con la casilla «Crear enlace de seguimiento» marcada). Una URL con los dos parámetros precarga las dos cosas.
  - En Publicación, **Registrar postulación** navega a `?nueva=1&perfil={id}` y está deshabilitado si el perfil no se guardó.
- **Datos de ejemplo.** `docs/examples/cv-data.example.json` tiene estos perfiles con `filterTags`:
  - `ejemplo-backend` (`java`, `spring-boot`, `microservices`);
  - `ejemplo-overrides` (`java`, `microservices`);
  - `ejemplo-protegido` (`leadership`, `microservices`);
  - `ejemplo-dirigido`, `ejemplo-borrador`, `ejemplo-renombrado` y `ejemplo-archivado` (archivado);
  - `ejemplo-secciones`, con `[]`.

  La vacante ficticia de `admin-desde-vacante-analisis` (`check-a11y.mjs`) y de `bo-desde-vacante` (`capture-manual.mjs`) pide Java, Spring Boot, Kubernetes y liderazgo, con la empresa «Acme Ejemplo».
- **Manual.**
  - B12 es Publicación y B17, Crear desde una vacante. B17 dice: «El slug sale de la empresa y el puesto […] No guarda ningún vínculo con la vacante».
  - El paso 6 de TC-51 dice «un slug armado con la empresa y el puesto».
  - Los changes 1 a 12 reservan hasta TC-66; este, **TC-67**.

## Goals / Non-Goals

**Goals:**
- Que ningún slug generado desde una vacante lleve el nombre de la empresa (P9 = A).
- Que el borrador pueda partir del orden, el tema y los overrides de un perfil parecido, elegido entre sugerencias determinísticas.
- Que el perfil recuerde su vacante y las dos puntas precarguen la otra al registrar la postulación.
- Mantener la separación `job-posting` ↔ `curated-profile` verificada por el test de arquitectura.

**Non-Goals:** ver `proposal.md` § Non-goals.

## Decisions

### D1 — `CuratedProfile.sourceJobPostingId`: se fija al crear y no cambia

Viene de la pregunta abierta 1 del change 8, opción C.

```prisma
model CuratedProfile {
  // …campos actuales…
  // Vacante desde la que se creó (add-intake-smart-defaults). Solo la fija la creación desde
  // una vacante; no se edita ni se copia al duplicar. SetNull al borrar la vacante.
  sourceJobPosting   JobPosting? @relation(fields: [sourceJobPostingId], references: [id], onDelete: SetNull)
  sourceJobPostingId String?
  @@index([sourceJobPostingId])
}

model JobPosting {
  // …
  applications    Application[]
  curatedProfiles CuratedProfile[]
}
```

Reglas:
- `NewCuratedProfileProps` suma `sourceJobPostingId: string | null`. Lo fija solo `CreateCuratedProfileFromJobPostingUseCase`, con `posting.id`. `CreateCuratedProfileUseCase` lo recibe en las props, y el alta manual (`toNewCuratedProfileProps` del DTO) siempre pasa `null`.
- **Inmutable.** `PrismaCuratedProfileRepository.update` no escribe la columna, así que guardar desde el constructor nunca la pisa. `POST /api/admin/curated-profiles`, `PATCH /:id` y el preview no la aceptan: `adminValidationPipe` responde 400 por campo desconocido.
- **Duplicar no la copia.** La copia no salió de la vacante: `DuplicateCuratedProfileUseCase` pasa `null`.
- **Solo en el panel.** `AdminCuratedProfileOutput.sourceJobPostingId: string | null`. El DTO público, el head, el sitemap, el JSON-LD y el JSON Resume no la llevan, porque revelaría a qué vacante apunta un perfil.
- Al borrar la vacante, Postgres pone la columna en `NULL` (`ON DELETE SET NULL`). Esa escritura no pasa por Prisma, así que `CuratedProfile.updatedAt` y el `dateModified` del JSON-LD no se mueven.

El comentario de `JobPosting` pasa a «Las postulaciones y los perfiles curados creados desde ella pueden referirla (`SetNull` al borrarla)». El docstring del caso de uso pierde la frase de D21.

Alternativas descartadas:
- **Guardar el vínculo en `JobPosting`** (`createdProfileIds String[]`). Obligaría a `curated-profile` a escribir la tabla de `job-posting`, prohibido por D19, y no se limpia solo al borrar un perfil.
- **Hacerlo editable desde el `PATCH`.** No hay ningún caso de uso que lo pida, y una referencia editable a mano abre errores sin valor.

### D2 — Migración aditiva `add_curated_profile_source_job_posting`

Se genera con `prisma migrate dev --create-only` sobre una base descartable y se revisa a mano. Debe contener solo:
- `ALTER TABLE "CuratedProfile" ADD COLUMN "sourceJobPostingId" TEXT;`
- `CREATE INDEX "CuratedProfile_sourceJobPostingId_idx"`;
- la clave foránea `ON DELETE SET NULL ON UPDATE CASCADE`.

La columna es nula y sin valor por defecto, así que no reescribe filas. Los perfiles existentes quedan en `NULL`, porque no hay forma confiable de saber de qué vacante salieron: el slug derivado no es una prueba. Es segura en el `preDeployCommand`. Con ella son 18 migraciones (15 en `main`, más las de los changes 8 y 9).

Alternativa descartada: **rellenar el vínculo de los perfiles viejos comparando el slug con `slugifyDraft(company, title)`.** Es heurístico, puede atar un perfil a la vacante equivocada y convierte una migración aditiva en una de datos.

### D3 — `computeTagCoverage` pasa a `shared/domain`

`job-posting/domain/services/compute-tag-coverage.ts` y su spec se mueven a `shared/domain/tag-coverage.ts` sin cambios de comportamiento. `job-posting` actualiza sus imports. Es el mismo precedente que `slugifyDraft` y `tag-vocabulary` (D19 de `add-job-posting-intake`): una función pura que usan los dos módulos vive en `shared/domain`, así que ninguno importa al otro.

Alternativas descartadas:
- **Que `curated-profile` importe `job-posting/domain/services/`.** Viola la regla 3 del test de arquitectura.
- **Una copia de la función en `curated-profile`.** Dos implementaciones de la misma cobertura pueden divergir, y la propuesta pide usar `computeTagCoverage`.
- **Calcular los candidatos en `job-posting`**, leyendo `CuratedProfile` con un lector propio de solo lectura. El dueño de los perfiles es `curated-profile`, y `job-posting` «sugiere tags, no perfiles» (D19). Además, sumaría a `job-posting` una lectura de una tabla ajena que hoy no tiene.

### D4 — Perfiles base sugeridos: `GET /api/admin/curated-profiles/base-candidates?jobPostingId={id}`

**Puerto.** `JobPostingDraftSource` suma `detectedTerms: readonly string[]`. Lo completa `RepositoryJobPostingReader`, en el propio módulo `job-posting`. El texto puede estar purgado, pero los términos se conservan, igual que en la sugerencia.

**Ranking puro.** `curated-profile/domain/services/rank-base-profiles.ts` define `rankBaseProfiles(detectedTerms, profiles)`. Para cada perfil:
1. Descarta los archivados y los que tienen `filterTags` vacío, porque `[]` significa «todo» y no dice nada del puesto.
2. Calcula `computeTagCoverage(detectedTerms, { tags: filterTags únicos y ordenados, evidence: Map vacío })`:
   - `matchedTags` es `covered` (por tag ascendente, porque la evidencia es 0);
   - `matchedCount` es `coveredCount`;
   - `filterTagCount` es la cantidad de `filterTags` distintos.
3. Descarta los que tienen `matchedCount = 0`.
4. Ordena por `matchedCount` descendente, después por `matchedCount / filterTagCount` descendente (el perfil más enfocado en lo que pide la vacante) y después por `slug` ascendente (único, desempate total).
5. Toma los primeros 3.

Los perfiles `PRIVATE`, `PROTECTED` y no listados **cuentan**: un borrador anterior para un puesto parecido es una buena base.

**Caso de uso.** `SuggestBaseProfilesForJobPostingUseCase` (`application/use-cases/admin/suggest-base-profiles.use-case.ts`, un `execute()`):
1. lee la vacante por `JOB_POSTING_READER`. Si no existe, devuelve `NotFoundError` (404);
2. lee los perfiles con `CURATED_PROFILE_REPOSITORY.findAll()`;
3. devuelve `{ candidates: BaseProfileCandidateOutput[] }` con `id`, `slug`, `title` (crudo, como la salida del panel), `visibility`, `matchedTags`, `matchedCount` y `filterTagCount`.

**Ruta.** `@Get('base-candidates')`, con `jobPostingId` obligatorio en la query (1 a 64 caracteres; sin él, 400). Se declara **antes** de `@Get(':id')`, porque Nest resuelve en orden de declaración. Sin sesión, 401.

Ejemplo con la vacante ficticia de la auditoría, que detecta `java`, `spring-boot`, `kubernetes` y `leadership`, sobre los datos de ejemplo:
1. `ejemplo-backend`: 2 de 3;
2. `ejemplo-overrides`: 1 de 2 (0,5);
3. `ejemplo-protegido`: 1 de 2 (0,5). Empata con el anterior y gana `overrides` por slug.

Alternativas descartadas:
- **Sumarlo a `GET /api/admin/job-postings/:id/suggestion`.** Ver D3: obligaría a `job-posting` a leer perfiles.
- **Calcularlo en el cliente** con la lista del panel y los `detectedTerms` de la vacante. Duplica la cobertura en TypeScript del frontend, y la regla queda sin el test de dominio del backend.
- **Ponderar por las visitas o por la fecha.** No es determinístico ante datos que cambian solos, y la propuesta pide solo el solapamiento.

### D5 — Borrador desde un perfil base

`CreateCuratedProfileFromJobPostingDto` suma `baseProfileId?: string` (1 a 64 caracteres). El caso de uso:

1. Valida la vacante (404) y los tags (400), como hoy.
2. Si viene `baseProfileId`, lee el perfil con `repo.findById`. Si no existe, devuelve `ValidationError('El perfil base ya no existe', ['baseProfileId'])`, un 400 sin escrituras. El perfil base puede ser cualquier perfil existente, incluso uno archivado. La UI solo ofrece los candidatos de D4, y copiar la estructura de un archivado no expone nada.
3. Copia del perfil base, con `copyProfileStructure(base)`, estos campos: `includeIds`, `excludeIds`, `themeId`, `themeOverrides`, `layout`, `sectionsOrder` y `sectionsHidden`.
4. Sin perfil base, usa los valores de hoy: sin overrides, `classic`, secciones vacías y sin tema.
5. En los dos casos, el resto es fijo:
   - `filterTags`: los elegidos;
   - título: el del cuerpo o `JobPosting.title`, en ES y EN;
   - `headline` vacío, y `description`, `roleType` y `techFocus` nulos;
   - `PRIVATE`, `listed: false` y sin token, aunque el perfil base sea `PUBLIC` o `PROTECTED`;
   - `sourceJobPostingId: posting.id`;
   - el slug de D6 y D7.
6. Crea con `CreateCuratedProfileUseCase`, el mismo camino que hoy.

`copyProfileStructure` es una función pura en `curated-profile/domain/services/copy-profile-structure.ts`. `DuplicateCuratedProfileUseCase` pasa a usarla y suma por su cuenta los textos, la taxonomía y los `filterTags`. Así, duplicar y partir de un perfil base copian la estructura con **la misma función**, y la regla de qué es estructura no puede divergir. Esto reusa la duplicación de `add-curated-profile-lifecycle` sin cambiar su comportamiento: los escenarios de *Duplicar un perfil curado* siguen iguales.

Los `includeIds` del perfil base pueden apuntar a ítems que no comparten los tags nuevos. Se copian igual, porque la propuesta pide «duplicando orden, tema y overrides». El constructor ya los muestra como incluidos a mano (`add-builder-skill-project-overrides`).

El perfil base no se guarda.

Alternativas descartadas:
- **Llamar a `DuplicateCuratedProfileUseCase` y después aplicar un `PATCH`.** Son dos escrituras sin transacción. La copia nacería con el título, el slug derivado y los textos del perfil base, y un corte en el medio dejaría un duplicado con los datos de otro puesto.
- **Copiar también `headline` y `description`.** Son textos escritos para otra vacante, y un borrador con un titular ajeno es más difícil de detectar que uno vacío, que hereda el del perfil base del sitio (pregunta abierta 2).

### D6 — Slug neutro: `neutralSlugBase({ title, company, tags })`

Es una función pura en `shared/domain/neutral-slug-base.ts`, porque la usan `job-posting` (sugerencia) y `curated-profile` (borrador). Reemplaza a `slugify-draft.ts`, que se borra porque nadie más lo usa. Pasos:

1. **Tokens del puesto.** Pasa `title` por la normalización de hoy: NFKD sin diacríticos, minúsculas, `[^a-z0-9]+` → `-` y sin guiones en los bordes. Después lo parte en tokens.
2. **Tokens de la empresa.** Hace lo mismo con `company`, si viene.
3. **Quita la empresa.** Saca del puesto:
   - cada token que figure entre los de la empresa;
   - cada secuencia de tokens contiguos que, unidos sin guion, formen un token de la empresa. Así, `mercado libre` se quita si la empresa es `MercadoLibre`.
4. **Quita los conectores de los bordes** (no los del medio): `at`, `en`, `in`, `para`, `for`, `de`, `del`, `con`, `with`, `y` y `and`, en los dos idiomas.
5. **Por rol.** Si quedan tokens, la base es el puesto resultante, con el corte de 60 caracteres que ya usa `slugifyDraft`.
6. **Por tecnología.** Si no queda nada, la base es el primer tag de `tags`, normalizado igual: en el borrador, el primero de los `filterTags` elegidos; en la sugerencia, el primero de `suggestedFilterTags`.
7. Si tampoco hay tags, la base es `perfil`. Se descarta `vacante`, el valor de hoy, porque dice para qué es el perfil.

Ejemplos:

| Puesto | Empresa | Tags | Base |
|---|---|---|---|
| `Tech Lead Java en Acme Ejemplo` | `Acme Ejemplo` | `java` | `tech-lead-java` |
| `Senior Backend Engineer @ Globex` | `Globex` | — | `senior-backend-engineer` |
| `Globex` | `Globex` | `java`, `spring-boot` | `java` |
| `Backend Engineer` | `null` | — | `backend-engineer` |

El resultado siempre cumple `SLUG_REGEX` de `curated-profile`. Un test de propiedad lo comprueba con puestos y empresas arbitrarios, y comprueba además que, cuando la base sale del puesto, no contenga ningún token de la empresa de 3 o más caracteres.

`suggestedSlugBase` de la sugerencia usa la misma función, con `suggestedFilterTags`. Es la base que la pantalla muestra (D9).

Límite conocido: si la vacante no trae la empresa (texto pegado sin empresa, o JSON-LD sin `hiringOrganization`), no hay nada que quitar. El aviso del cliente (D9) tampoco puede detectarlo. Lo mitiga que la base es visible antes de crear (D9).

Alternativas descartadas:
- **P9 = B** (empresa más rol, con confirmación al publicar). La descartó el owner.
- **Un slug aleatorio** (`p-7k2m9x`). Es el más neutro, pero no se reconoce en el panel ni en un enlace, y el owner eligió «por rol o tecnología».
- **Quitar la empresa solo si aparece al final del título.** No cubre «Acme — Backend Engineer» ni los títulos en otro orden.

### D7 — Slug libre con el mismo buscador que duplicar

`curated-profile/application/services/find-free-slug.ts` define `findFreeSlug(repo, base, { includeBase })`:
- prueba `base` si `includeBase` y después `-2` … `-50` (`MAX_DUPLICATE_SUFFIX`) con `repo.existsBySlug`, que cuenta los alias;
- devuelve `null` si no hay ninguno libre.

Lo usan el borrador (`includeBase: true`) y `DuplicateCuratedProfileUseCase` (`includeBase: false`), y reemplaza las dos copias privadas de `freeSlug`.

Sin slug libre, el borrador devuelve 409 con «no hay un slug libre para este borrador; indicá uno», como hoy. Si el owner escribe un slug, se usa tal cual: 409 si está ocupado o es un alias de otro perfil, y 400 si no cumple el formato. Si dos altas compiten por el mismo slug libre, `CreateCuratedProfileUseCase` devuelve 409, como hoy.

Alternativa descartada: **sufijos aleatorios en lugar de numéricos.** Rompe la coherencia con duplicar y con el manual.

### D8 — Contrato

- `AdminCuratedProfileResponse` suma `sourceJobPostingId: string | null`.
- `CreateCuratedProfileFromJobPostingDto` suma `baseProfileId?: string`. La descripción de `slug` pasa a «Sin él se arma con el puesto o la tecnología, nunca con la empresa, con el primer sufijo libre.»
- `GET /api/admin/curated-profiles/base-candidates`:
  - la query exige `jobPostingId`;
  - la respuesta es `BaseProfileCandidatesResponse { candidates: BaseProfileCandidateResponse[] }`;
  - responde 200, 400, 401 y 404.
- `JobPostingSuggestionResponse.suggestedSlugBase` cambia solo su descripción: es la base neutra.
- `CreateCuratedProfileDto` y `UpdateCuratedProfileDto` **no cambian**: no aceptan `sourceJobPostingId`.
- La respuesta pública del perfil no cambia.
- `openapi.json` y `api.d.ts` se regeneran con `openapi:export` y `api:types`.

### D9 — Pantalla: «Punto de partida» y slug visible

En `CoverageAndDraft`, sobre el formulario del borrador:

- **Grupo «Punto de partida».** Es un `fieldset` con `legend` y radios nativos. `useBaseProfileCandidates(posting.id)` lo llena.
  - La primera opción es **Empezar de cero** («Orden, tema y secciones por defecto»).
  - Después vienen hasta 3 candidatos. Cada uno muestra el título y el slug, «Comparte *n* de sus *m* tags: java, spring-boot» y la insignia de visibilidad (`StatusBadge` del change 2).
  - Al llegar los candidatos, **se preselecciona el primero**, salvo que el owner ya haya tocado el grupo. Sin candidatos queda **Empezar de cero**, con «Ningún perfil comparte tags con esta vacante.».
  - Si la consulta falla, queda **Empezar de cero**, con «No se pudieron cargar los perfiles sugeridos.». **Crear borrador** nunca espera a esta consulta.
- **Slug.**
  - El campo muestra como `placeholder` el `suggestedSlugBase` de la sugerencia, con la ayuda «Si lo dejás vacío, se usa *base* (o el primer sufijo libre). Nunca lleva el nombre de la empresa.».
  - Si el slug escrito contiene un token de la empresa de la vacante (de 3 o más caracteres), se muestra «Este slug nombra a la empresa: quien lo vea sabrá dónde te postulaste.» El aviso va en el `aria-describedby` del campo, no bloquea y no es un error.
  - La regla es una función pura de `intake-defaults.ts` (`slugMentionsCompany(slug, company)`), con la misma normalización que D6.
- **Envío.** `baseProfileId` va solo si hay un candidato elegido. Un 400 por «El perfil base ya no existe» se muestra en la región `role="alert"` de hoy, y el owner puede elegir **Empezar de cero**.
- El toast y la navegación de hoy no cambian.

Alternativa descartada: **un `Select` con todos los perfiles.** La propuesta pide sugerencias. Con 14 perfiles, la lista completa obliga a recordar cuál se parece, y para partir de cualquier otro ya existe **Duplicar**.

### D10 — En la vacante: los perfiles creados desde ella

`PostingSummary` suma el bloque «Perfiles creados desde esta vacante»:
- se arma con `useCuratedProfilesAdmin()`, filtrando `sourceJobPostingId === posting.id`, sin una ruta nueva y sin que `job-posting` lea perfiles;
- ordena por `createdAt` descendente;
- cada fila enlaza a `/admin/perfiles/{id}` con el título, el slug y la insignia de visibilidad, más «Archivado» si corresponde;
- sin perfiles, el bloque no aparece.

**Registrar postulación** (change 8) pasa a `/admin/postulaciones?nueva=1&vacante={id}&perfil={pid}`, donde `pid` es el perfil **no archivado más reciente** creado desde la vacante. Si no hay ninguno, la URL queda como en el change 8. El diálogo del change 8 ya precarga las dos cosas: no cambia.

La confirmación de borrado del change 8 no cambia. Los perfiles conservan su contenido, y solo pierden el vínculo (pregunta abierta 5).

Alternativa descartada: **una ruta `GET /api/admin/job-postings/:id/profiles`.** Obliga a `job-posting` a leer `CuratedProfile` (ver D3), o a `curated-profile` a exponer una ruta para algo que el cliente ya tiene en caché.

### D11 — En Publicación: la vacante de origen

Si el perfil guardado tiene `sourceJobPostingId`:
- Publicación muestra «Creado desde la vacante *título*», un enlace a `/admin/perfiles/desde-vacante?vacante={id}`. El título sale de `useJobPosting(id)`. Mientras carga, se lee «Creado desde una vacante». Si responde 404 (la vacante se borró y la caché del perfil todavía no lo refleja), la línea no aparece.
- **Registrar postulación** (change 8) pasa a `/admin/postulaciones?nueva=1&perfil={id}&vacante={sourceJobPostingId}`.

Sin `sourceJobPostingId`, Publicación queda igual que en el change 8. Un perfil sin guardar no tiene vínculo, y su botón sigue deshabilitado.

### D12 — Test de arquitectura

En el bloque de `job-posting`, la constante `FROM_POSTING_USE_CASE` pasa a ser una lista, `JOB_POSTING_CONSUMERS`, con:
- `create-curated-profile-from-job-posting.use-case.ts`;
- `suggest-base-profiles.use-case.ts`.

La regla 4 deja pasar solo esos dos archivos y `curated-profile.module.ts`. Su autocontrol suma un caso: un archivo de prueba llamado `suggest-base-profiles.use-case.ts` que importa el puerto pasa, y otro con un nombre distinto falla.

Las reglas 1, 2 y 3 no cambian: `job-posting` no importa `curated-profile` ni lo escribe, y `curated-profile` importa de `job-posting/` solo `application/ports/`.

`shared/domain/tag-coverage.ts` y `neutral-slug-base.ts` no importan ningún módulo. El test vigente de `shared/domain` sin dependencias de infraestructura los cubre.

Alternativa descartada: **permitir que cualquier caso de uso de `curated-profile` importe el puerto.** Afloja la regla para todo el módulo cuando el consumidor nuevo es uno solo.

### D13 — Pruebas

- **Dominio:**
  - `neutral-slug-base.spec.ts`: los ejemplos de D6, los conectores en los bordes y en el medio, la empresa pegada (`MercadoLibre`), el corte de 60, el respaldo por tag y por `perfil`, y una propiedad (cumple `SLUG_REGEX` y, si sale del puesto, no contiene tokens de la empresa de 3 o más caracteres);
  - `rank-base-profiles.spec.ts`: descarte de archivados, de `filterTags` vacío y de 0 coincidencias; los tres criterios de orden; el tope de 3; y el ejemplo de D4;
  - `copy-profile-structure.spec.ts`;
  - `tag-coverage.spec.ts`, movido sin cambios.
- **Unitarias** (repositorio, lectores y `CreateCuratedProfileUseCase` mockeados):
  - `suggest-base-profiles.use-case.spec.ts`: vacante inexistente y lista vacía;
  - `create-curated-profile-from-job-posting.use-case.spec.ts`: sin base (como hoy, más `sourceJobPostingId`), con base (copia la estructura, no los textos, y fuerza `PRIVATE` sobre una base `PROTECTED`), base inexistente (400 sin `create`), slug neutro y su sufijo, y slug con alias ocupado;
  - `curated-profile-lifecycle.use-cases.spec.ts`: duplicar sigue igual y deja `sourceJobPostingId: null`;
  - `job-posting.use-cases.spec.ts`: `suggestedSlugBase` neutro.
- **E2E** (`test/admin-curated-profile-from-job-posting-defaults.e2e-spec.ts`), contra una base descartable y con vacantes por texto pegado:
  - los escenarios de las specs;
  - `PATCH` y `POST` con `sourceJobPostingId` (400);
  - borrar la vacante (`sourceJobPostingId: null` y `updatedAt` igual);
  - la ruta pública y el JSON Resume, sin la vacante;
  - `base-candidates` sin sesión (401) y sin `jobPostingId` (400).
- **Frontend:**
  - `intake-defaults.spec.ts` (`slugMentionsCompany` y el perfil para **Registrar postulación**);
  - `JobPostingIntakePage.test.tsx` con MSW: grupo, preselección, **Empezar de cero**, sin candidatos, error, `baseProfileId` en el cuerpo, aviso de empresa, lista de perfiles creados y la URL de **Registrar postulación**;
  - `ProfileBuilderPage.test.tsx`: la línea de la vacante y la URL con `vacante`.

### D14 — Auditoría

`admin-desde-vacante-analisis` ya abre la vacante ficticia con la cobertura. Con los datos de ejemplo, el grupo «Punto de partida» muestra `ejemplo-backend`, `ejemplo-overrides` y `ejemplo-protegido` (D4).

La entrada suma una espera: el `fieldset` «Punto de partida» con al menos un radio de candidato, hasta 5 segundos. Si no aparece, cuenta como problema. No se suma ninguna entrada nueva y no se pulsa **Crear borrador**.

La línea «Creado desde la vacante» de Publicación no se audita en el CI, porque exigiría crear un perfil. Se recorre en TC-67.

### D15 — TC-67 y manual

**TC-67 — Partir de un perfil existente con slug neutro**, sobre la base de ejemplo descartable:
1. importar por texto pegado una vacante de «Acme Ejemplo», titulada «Tech Lead Java en Acme Ejemplo», que pide Java, Spring Boot y Kubernetes;
2. ver «Punto de partida» con `ejemplo-backend` primero y preseleccionado, y el slug sugerido `tech-lead-java`;
3. escribir `acme-tech-lead` y ver el aviso, después vaciar el campo;
4. pulsar **Crear borrador**: el perfil nace privado, no enumerado, con el slug `tech-lead-java`, y con el layout, las secciones y el tema de `ejemplo-backend`;
5. en Publicación, ver «Creado desde la vacante…» y pulsar **Registrar postulación**: el diálogo muestra la empresa, el puesto y el perfil precargados; cancelar;
6. volver a la vacante, ver el perfil en «Perfiles creados desde esta vacante» y comprobar que **Registrar postulación** lleva `perfil`;
7. crear un segundo borrador desde la misma vacante con **Empezar de cero**, que sale como `tech-lead-java-2`;
8. borrar la vacante: los perfiles siguen, y Publicación ya no muestra la línea;
9. `GET /api/curated-profiles/tech-lead-java` responde 404 (privado).

Se actualizan:
- B17: «Punto de partida», el slug neutro, el aviso y «Perfiles creados desde esta vacante». La frase «No guarda ningún vínculo con la vacante» se reemplaza.
- B12: «Creado desde la vacante» y la `vacante` en **Registrar postulación**.
- El paso 6 de TC-51: «un slug neutro, armado con el puesto».

Se regenera `bo-desde-vacante` con `manual:capture`, que ya importa la vacante ficticia y ahora muestra el grupo. No hay capturas nuevas.

## Risks

- **La empresa en un título sin empresa declarada.** Con texto pegado sin el campo Empresa, D6 no puede quitarla. Lo mitigan la base visible en el `placeholder` y que el perfil nace `PRIVATE`. El título del perfil conserva la empresa (Non-goals; pregunta abierta 3).
- **Tokens compartidos entre la empresa y el puesto.** Con la empresa «Java Corp», el token `java` sale del puesto: `Java Developer` da `developer`. Es aceptable, porque sigue siendo neutro, y el owner puede escribir otro slug.
- **Sufijos acumulados.** Muchas vacantes del mismo puesto dan `backend-engineer`, `-2`, `-3`… Más allá de `-50`, la respuesta es 409 y hay que escribir un slug. Es el mismo límite que duplicar.
- **`includeIds` ajenos al puesto.** Copiar los overrides del perfil base puede forzar un ítem que no comparte los tags nuevos. El constructor lo muestra (D5).
- **Cambio en un puerto de otro dueño.** `JobPostingDraftSource.detectedTerms` es un campo más en un puerto que `job-posting` define y exporta. No cambia el sentido de la dependencia.
- **Migración en producción.** Es aditiva y sin reescritura (D2). Un código anterior ignora la columna nueva.
- **Conflictos al apilar.**
  - `JobPostingIntakePage.tsx` viene de los changes 2, 8 y 10, si el autocompletado toca el formulario del borrador.
  - `ProfileBuilderPage.tsx` viene de los changes 1, 4, 8, 11 y 12.
  - En `schema.prisma` y en la lista de migraciones, este change va detrás de las de los changes 8 y 9.
  - El manual tiene a TC-55 a TC-66 antes.

  Este change sale de la punta del change 12 y se rebasa sobre `main` antes del PR.
- **Línea fantasma en Publicación.** Si la vacante se borra en otra pestaña, el perfil en caché sigue con `sourceJobPostingId` hasta refrescarse. D11 lo cubre: con un 404 no muestra la línea, y **Registrar postulación** cae en el aviso del change 8, «No encontramos esa vacante: completá los datos a mano.».

## Migration Plan

1. La migración `add_curated_profile_source_job_posting` corre en el `preDeployCommand` de `api` (`prisma migrate deploy`). Es aditiva. No hace falta un `pg_dump` específico, más allá del respaldo habitual antes de un deploy con migraciones (`docs/DEPLOY-RAILWAY.md`, «Deploys siguientes»).
2. Se despliega `api` y después `web`. Un `web` nuevo contra un `api` viejo recibiría 404 en `base-candidates` y mostraría **Empezar de cero** con el aviso de error (D9). El orden lo evita, y aun así el borrador se puede crear.
3. Vuelta atrás: revertir el código alcanza. La columna queda sin uso y el código anterior la ignora. Quitarla exigiría una migración destructiva aparte, que no se planea.

## Open Questions

Ninguna bloqueante.

1. **[no bloqueante]** ¿El grupo «Punto de partida» preselecciona el primer candidato (D9)? Opciones:
   - A) sí, salvo que el owner ya haya tocado el grupo;
   - B) no: arranca en **Empezar de cero** y el owner elige.

   Recomiendo **A**: el objetivo de la propuesta es heredar una estructura probada, y la elección queda a la vista antes de crear.
2. **[no bloqueante]** ¿El borrador copia también los textos del perfil base (`headline`, `description`, `roleType` y `techFocus`)? Opciones:
   - A) no: solo la estructura y el diseño (D5);
   - B) sí, todo lo que copia duplicar salvo el título y los `filterTags`.

   Recomiendo **A**: son textos de otro puesto, y un titular vacío hereda el del perfil base del sitio, que es neutro.
3. **[no bloqueante]** ¿El título sugerido también quita la empresa, con la misma regla del slug? Opciones:
   - A) no: el título sale de `JobPosting.title`, como dice la propuesta, y solo es público si el owner publica;
   - B) sí: `suggestedTitle` sin los tokens de la empresa.

   Recomiendo **A** en este change. Si el owner publica perfiles por vacante sin retocar el título, B es un change chico aparte.
4. **[no bloqueante]** ¿Entra acá el aviso de una segunda postulación para la misma vacante (pregunta 2 del change 9)? Opciones:
   - A) no: este change no toca el diálogo de Postulaciones;
   - B) sí: un aviso no bloqueante en el diálogo cuando la vacante ya tiene una postulación.

   Recomiendo **A**: sumaría `application-tracking` al alcance de un change S. Puede ir con el change 14, que vuelve a tocar las postulaciones.
5. **[no bloqueante]** La confirmación de borrar una vacante (change 8) dice que los perfiles «no cambian». Con este change pierden el vínculo, pero no el contenido. ¿Se ajusta el texto? Opciones:
   - A) no: el contenido no cambia, y el texto es literal de la spec del change 8;
   - B) sí: «Los perfiles curados creados desde ella y sus postulaciones se conservan, sin el vínculo.», con el manual y el test de ese texto.

   Recomiendo **B** si el change 8 todavía no se fusionó, ajustándolo en su propia rama. Si ya se fusionó, recomiendo **A**.
