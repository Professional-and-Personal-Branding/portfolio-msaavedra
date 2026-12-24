## ADDED Requirements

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
