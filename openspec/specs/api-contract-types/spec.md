# api-contract-types Specification

## Purpose
Mantiene un contrato único entre backend y frontend: el documento OpenAPI del backend es la fuente de los tipos TypeScript del frontend, de modo que un cambio de contrato rompe la compilación en lugar de fallar en runtime.

## Requirements

### Requirement: Exportación del documento OpenAPI sin servidor
`npm run openapi:export` (backend) SHALL escribir `backend/openapi.json` con el mismo documento que sirve `GET /api/docs-json`, sin abrir un puerto y sin requerir conexión a la base de datos, y MUST terminar con código 0.

#### Scenario: Exportación
- **WHEN** se ejecuta `npm run openapi:export` en `backend/`
- **THEN** existe `backend/openapi.json` con `paths` que incluyen `/api/profile`, `/api/curated-profiles/{slug}` y `/api/education`, y el proceso termina con código 0

#### Scenario: Igual al documento servido
- **WHEN** se compara `openapi.json` con la respuesta de `GET /api/docs-json` de la API en ejecución
- **THEN** el conjunto de `paths` y de `components.schemas` es idéntico

### Requirement: Tipos del frontend generados del contrato
`npm run api:types` (frontend) SHALL generar `src/shared/types/api.d.ts` a partir de `../backend/openapi.json` con `openapi-typescript`. El cliente HTTP del frontend SHALL usar esos tipos; una ruta o campo inexistente en el contrato MUST fallar en `tsc`.

#### Scenario: Generación
- **WHEN** se ejecuta `npm run api:types`
- **THEN** `src/shared/types/api.d.ts` exporta `paths` con `/api/curated-profiles/{slug}` y `components.schemas.CuratedProfileResponse`

#### Scenario: Deriva de contrato detectada en compilación
- **WHEN** el código del frontend accede a `data.noExiste` sobre la respuesta tipada de un endpoint
- **THEN** `npm run typecheck` falla

#### Scenario: Artefactos versionados
- **WHEN** se clona el repositorio sin backend en ejecución
- **THEN** `npm run build` del frontend funciona con el `api.d.ts` versionado

### Requirement: Repositorios en el contrato generado
`backend/openapi.json` y `frontend/src/shared/types/api.d.ts` SHALL incluir el id `repositories` en el enum `SectionId`, la clave `repositories` en la respuesta de la vista curada y del preview, y las rutas pública y del panel de repositorios. Ambos archivos SHALL regenerarse con los comandos del proyecto, nunca editarse a mano.

#### Scenario: Sin deriva
- **WHEN** se corre `npm run openapi:export` en `backend/` y `npm run api:types` en `frontend/` sobre la rama del change
- **THEN** `git diff --exit-code` sobre los dos archivos no muestra cambios y el test de deriva del frontend pasa

#### Scenario: Tipo de sección
- **WHEN** se inspecciona `components.schemas.SectionId` en `api.d.ts`
- **THEN** contiene `"repositories"` entre `"projects"` y `"education"`

### Requirement: Vencimiento de la sesión en el contrato generado
`backend/openapi.json` y `frontend/src/shared/types/api.d.ts` SHALL describir la respuesta de `GET /api/auth/me` con el schema `CurrentAdminResponse` (`id`, `email`, `name` y `expiresAt` requerido, `format: date-time`). `AdminResponse`, el `user` del login, MUST NOT cambiar. Ambos archivos SHALL regenerarse con `openapi:export` y `api:types`, nunca a mano.

#### Scenario: Sin deriva
- **WHEN** se corre `npm run openapi:export` en `backend/` y `npm run api:types` en `frontend/` sobre la rama del change
- **THEN** `git diff --exit-code` sobre los dos archivos no muestra cambios y el test de deriva del frontend pasa

#### Scenario: Tipo de la sesión
- **WHEN** se inspecciona `components.schemas.CurrentAdminResponse` en `api.d.ts`
- **THEN** tiene `expiresAt: string` requerido, y `components.schemas.AdminResponse` sigue con `id`, `email` y `name` solamente

#### Scenario: Sin rutas de renovación
- **WHEN** se buscan en `paths` de `openapi.json` rutas bajo `/api/auth/`
- **THEN** solo están `login`, `logout`, `me` y `password`

### Requirement: Reordenamiento en el contrato generado
`backend/openapi.json` y `frontend/src/shared/types/api.d.ts` SHALL incluir las ocho operaciones `PUT …/order` del panel con el schema `ReorderDto` (`ids: string[]`) y sus respuestas 204, 400, 401 y 422 (más 404 en las skills de una categoría). Ambos archivos SHALL regenerarse con los comandos del proyecto, nunca editarse a mano.

#### Scenario: Sin deriva
- **WHEN** se corre `npm run openapi:export` en `backend/` y `npm run api:types` en `frontend/` sobre la rama del change
- **THEN** `git diff --exit-code` sobre los dos archivos no muestra cambios y el test de deriva del frontend pasa

#### Scenario: Operación tipada
- **WHEN** se inspecciona `paths['/api/admin/certifications/order']` en `api.d.ts`
- **THEN** tiene una operación `put` cuyo cuerpo es `ReorderDto` y no tiene `get`, `post` ni `delete`

### Requirement: Registro de postulaciones en el contrato generado
`backend/openapi.json` y `frontend/src/shared/types/api.d.ts` SHALL incluir `POST /api/admin/applications/register`, con el cuerpo `RegisterApplicationDto` y las respuestas 200 y 201 (`{ created, application }`), 400, 401 y 409, y SHALL sumar `jobPosting` (`{ id, title }` o `null`) a la respuesta de una postulación. Ambos archivos SHALL regenerarse con los comandos del proyecto, nunca editarse a mano.

#### Scenario: Sin deriva
- **WHEN** se corre `npm run openapi:export` en `backend/` y `npm run api:types` en `frontend/` sobre la rama del change
- **THEN** `git diff --exit-code` sobre los dos archivos no muestra cambios y el test de deriva del frontend pasa

#### Scenario: Operación tipada
- **WHEN** se inspecciona `paths['/api/admin/applications/register']` en `api.d.ts`
- **THEN** tiene solo `post`, su cuerpo exige `registrationKey` y `createShareLink`, y no admite `status` ni `shareLinkId`

### Requirement: Seguimiento de postulaciones en el contrato generado
`backend/openapi.json` y `frontend/src/shared/types/api.d.ts` SHALL incluir `nextActionAt` (`string` nullable, `AAAA-MM-DD`) y `stale` (`boolean`) en la respuesta de una postulación, `nextActionAt` opcional y nullable en el alta y en el `PATCH`, y `curated.no-recent-views` en `CvIssueCode`. Ambos archivos SHALL regenerarse con los comandos del proyecto, nunca editarse a mano.

#### Scenario: Sin deriva
- **WHEN** se corre `npm run openapi:export` en `backend/` y `npm run api:types` en `frontend/` sobre la rama del change
- **THEN** `git diff --exit-code` sobre los dos archivos no muestra cambios y el test de deriva del frontend pasa

#### Scenario: Respuesta tipada
- **WHEN** se inspecciona el schema `ApplicationResponse` en `api.d.ts`
- **THEN** tiene `nextActionAt: string | null` y `stale: boolean`, ambos obligatorios

### Requirement: Salud de los perfiles en el contrato generado
`backend/openapi.json` y `frontend/src/shared/types/api.d.ts` SHALL describir las dos rutas de salud con `CuratedProfileHealthSummaryResponse` y `CuratedProfileHealthResponse`, con `level` como enum `CuratedProfileHealthLevel` y `code` como enum `CuratedProfileHealthCheckCode`. `CvIssueCode` MUST NOT cambiar. Ambos archivos SHALL regenerarse con los comandos del proyecto, nunca a mano.

#### Scenario: Sin deriva
- **WHEN** se corre `npm run openapi:export` en `backend/` y `npm run api:types` en `frontend/` sobre la rama del change
- **THEN** `git diff --exit-code` sobre los dos archivos no muestra cambios y el test de deriva del frontend pasa

#### Scenario: Enums
- **WHEN** se inspecciona `openapi.json`
- **THEN** `CuratedProfileHealthLevel` tiene `ok`, `warning`, `error` y `archived`, y `CuratedProfileHealthCheckCode` tiene los valores de `CvIssueCode` más `section.single-item` y `section.empty`

#### Scenario: Respuesta tipada
- **WHEN** se inspecciona `CuratedProfileHealthResponse` en `api.d.ts`
- **THEN** tiene `translations: { es: number; en: number }`, `activeShareLinks: number` y `humanViews30d: number`, todos obligatorios

### Requirement: Filtro por perfil y período anterior en el contrato generado
`backend/openapi.json` y `frontend/src/shared/types/api.d.ts` SHALL incluir el query `profileId` (opcional) y la respuesta 404 de `GET /api/admin/analytics/views`, `previous` (`from`, `to` y `total`, obligatorios) en `ProfileViewsResponse` y `profileId` (obligatorio) en cada fila de `byProfile`. Ambos archivos SHALL regenerarse con los comandos del proyecto, nunca editarse a mano.

#### Scenario: Sin deriva
- **WHEN** se corre `npm run openapi:export` en `backend/` y `npm run api:types` en `frontend/` sobre la rama del change
- **THEN** `git diff --exit-code` sobre los dos archivos no muestra cambios y el test de deriva del frontend pasa

#### Scenario: Respuesta tipada
- **WHEN** se inspecciona `ProfileViewsResponse` en `api.d.ts`
- **THEN** tiene `previous: { from: string; to: string; total: number }` obligatorio y cada fila de `byProfile` tiene `profileId: string`

#### Scenario: Cambio aditivo
- **WHEN** se compara `openapi.json` con el de la rama del change 11
- **THEN** no se quitó ni renombró ningún campo, parámetro ni schema

### Requirement: Defaults desde una vacante en el contrato generado
`backend/openapi.json` y `frontend/src/shared/types/api.d.ts` SHALL incluir `GET /api/admin/curated-profiles/base-candidates` (query `jobPostingId`; 200, 400, 401 y 404), `baseProfileId` opcional en el cuerpo del borrador y `sourceJobPostingId` (`string` o `null`) en la respuesta administrativa del perfil, y no en la pública. Ambos archivos SHALL regenerarse con los comandos del proyecto, nunca editarse a mano.

#### Scenario: Sin deriva
- **WHEN** se corre `npm run openapi:export` en `backend/` y `npm run api:types` en `frontend/` sobre la rama del change
- **THEN** `git diff --exit-code` sobre los dos archivos no muestra cambios y el test de deriva del frontend pasa

#### Scenario: Solo en el panel
- **WHEN** se inspeccionan los schemas de `api.d.ts`
- **THEN** `sourceJobPostingId` figura en la respuesta administrativa del perfil y no en la respuesta pública ni en los cuerpos de alta y edición manual

### Requirement: Versión enviada en el contrato generado
`backend/openapi.json` y `frontend/src/shared/types/api.d.ts` SHALL incluir `sentSnapshot` (`{ takenAt, purgedAt }` nullable) en la respuesta de una postulación, `sentLocale` opcional (`es` o `en`) en el alta y el `PATCH`, y la ruta `GET /api/admin/applications/{id}/sent-snapshot` con su respuesta y el enum de secciones del diff. Ambos SHALL regenerarse con los comandos del proyecto, nunca a mano.

#### Scenario: Sin deriva
- **WHEN** se corre `npm run openapi:export` en `backend/` y `npm run api:types` en `frontend/` sobre la rama del change
- **THEN** `git diff --exit-code` sobre los dos archivos no muestra cambios y el test de deriva del frontend pasa

#### Scenario: Respuesta tipada
- **WHEN** se inspecciona `api.d.ts`
- **THEN** `ApplicationResponse` tiene `sentSnapshot` obligatorio y nullable, y `SentSnapshotResponse` tiene `diff` nullable y `profileGone: boolean`

### Requirement: Propuestas de traducción en el contrato generado
`backend/openapi.json` y `frontend/src/shared/types/api.d.ts` SHALL describir la estimación y la propuesta de traducción, con `TranslatableEntity`, `TranslationOutcome`, `TranslationSkipReason` y `TranslationTargetLocale` como enums, y `source` y `value` como texto o lista de textos. Ambos archivos SHALL regenerarse con los comandos del proyecto, nunca a mano.

#### Scenario: Sin deriva
- **WHEN** se corre `npm run openapi:export` en `backend/` y `npm run api:types` en `frontend/` sobre la rama del change
- **THEN** `git diff --exit-code` sobre los dos archivos no muestra cambios y el test de deriva del frontend pasa

#### Scenario: Enums
- **WHEN** se inspecciona `openapi.json`
- **THEN** `TranslationOutcome` tiene `none`, `single`, `agree`, `winner` y `tie`, `TranslationTargetLocale` tiene solo `en` y `TranslatableEntity` tiene las diez entidades del aviso de faltantes
