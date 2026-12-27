## ADDED Requirements

### Requirement: Defaults desde una vacante en el contrato generado
`backend/openapi.json` y `frontend/src/shared/types/api.d.ts` SHALL incluir `GET /api/admin/curated-profiles/base-candidates` (query `jobPostingId`; 200, 400, 401 y 404), `baseProfileId` opcional en el cuerpo del borrador y `sourceJobPostingId` (`string` o `null`) en la respuesta administrativa del perfil, y no en la pública. Ambos archivos SHALL regenerarse con los comandos del proyecto, nunca editarse a mano.

#### Scenario: Sin deriva
- **WHEN** se corre `npm run openapi:export` en `backend/` y `npm run api:types` en `frontend/` sobre la rama del change
- **THEN** `git diff --exit-code` sobre los dos archivos no muestra cambios y el test de deriva del frontend pasa

#### Scenario: Solo en el panel
- **WHEN** se inspeccionan los schemas de `api.d.ts`
- **THEN** `sourceJobPostingId` figura en la respuesta administrativa del perfil y no en la respuesta pública ni en los cuerpos de alta y edición manual
