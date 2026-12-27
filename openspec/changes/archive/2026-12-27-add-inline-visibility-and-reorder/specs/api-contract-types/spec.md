## ADDED Requirements

### Requirement: Reordenamiento en el contrato generado
`backend/openapi.json` y `frontend/src/shared/types/api.d.ts` SHALL incluir las ocho operaciones `PUT …/order` del panel con el schema `ReorderDto` (`ids: string[]`) y sus respuestas 204, 400, 401 y 422 (más 404 en las skills de una categoría). Ambos archivos SHALL regenerarse con los comandos del proyecto, nunca editarse a mano.

#### Scenario: Sin deriva
- **WHEN** se corre `npm run openapi:export` en `backend/` y `npm run api:types` en `frontend/` sobre la rama del change
- **THEN** `git diff --exit-code` sobre los dos archivos no muestra cambios y el test de deriva del frontend pasa

#### Scenario: Operación tipada
- **WHEN** se inspecciona `paths['/api/admin/certifications/order']` en `api.d.ts`
- **THEN** tiene una operación `put` cuyo cuerpo es `ReorderDto` y no tiene `get`, `post` ni `delete`
