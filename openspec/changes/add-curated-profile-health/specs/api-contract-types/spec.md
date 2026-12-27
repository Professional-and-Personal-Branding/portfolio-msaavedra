## ADDED Requirements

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
