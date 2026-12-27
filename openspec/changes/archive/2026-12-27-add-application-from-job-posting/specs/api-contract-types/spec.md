## ADDED Requirements

### Requirement: Registro de postulaciones en el contrato generado
`backend/openapi.json` y `frontend/src/shared/types/api.d.ts` SHALL incluir `POST /api/admin/applications/register`, con el cuerpo `RegisterApplicationDto` y las respuestas 200 y 201 (`{ created, application }`), 400, 401 y 409, y SHALL sumar `jobPosting` (`{ id, title }` o `null`) a la respuesta de una postulación. Ambos archivos SHALL regenerarse con los comandos del proyecto, nunca editarse a mano.

#### Scenario: Sin deriva
- **WHEN** se corre `npm run openapi:export` en `backend/` y `npm run api:types` en `frontend/` sobre la rama del change
- **THEN** `git diff --exit-code` sobre los dos archivos no muestra cambios y el test de deriva del frontend pasa

#### Scenario: Operación tipada
- **WHEN** se inspecciona `paths['/api/admin/applications/register']` en `api.d.ts`
- **THEN** tiene solo `post`, su cuerpo exige `registrationKey` y `createShareLink`, y no admite `status` ni `shareLinkId`
