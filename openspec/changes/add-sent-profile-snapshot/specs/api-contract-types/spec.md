## ADDED Requirements

### Requirement: Versión enviada en el contrato generado
`backend/openapi.json` y `frontend/src/shared/types/api.d.ts` SHALL incluir `sentSnapshot` (`{ takenAt, purgedAt }` nullable) en la respuesta de una postulación, `sentLocale` opcional (`es` o `en`) en el alta y el `PATCH`, y la ruta `GET /api/admin/applications/{id}/sent-snapshot` con su respuesta y el enum de secciones del diff. Ambos SHALL regenerarse con los comandos del proyecto, nunca a mano.

#### Scenario: Sin deriva
- **WHEN** se corre `npm run openapi:export` en `backend/` y `npm run api:types` en `frontend/` sobre la rama del change
- **THEN** `git diff --exit-code` sobre los dos archivos no muestra cambios y el test de deriva del frontend pasa

#### Scenario: Respuesta tipada
- **WHEN** se inspecciona `api.d.ts`
- **THEN** `ApplicationResponse` tiene `sentSnapshot` obligatorio y nullable, y `SentSnapshotResponse` tiene `diff` nullable y `profileGone: boolean`
