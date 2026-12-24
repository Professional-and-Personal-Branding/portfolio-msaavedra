## ADDED Requirements

### Requirement: Seguimiento de postulaciones en el contrato generado
`backend/openapi.json` y `frontend/src/shared/types/api.d.ts` SHALL incluir `nextActionAt` (`string` nullable, `AAAA-MM-DD`) y `stale` (`boolean`) en la respuesta de una postulación, `nextActionAt` opcional y nullable en el alta y en el `PATCH`, y `curated.no-recent-views` en `CvIssueCode`. Ambos archivos SHALL regenerarse con los comandos del proyecto, nunca editarse a mano.

#### Scenario: Sin deriva
- **WHEN** se corre `npm run openapi:export` en `backend/` y `npm run api:types` en `frontend/` sobre la rama del change
- **THEN** `git diff --exit-code` sobre los dos archivos no muestra cambios y el test de deriva del frontend pasa

#### Scenario: Respuesta tipada
- **WHEN** se inspecciona el schema `ApplicationResponse` en `api.d.ts`
- **THEN** tiene `nextActionAt: string | null` y `stale: boolean`, ambos obligatorios
