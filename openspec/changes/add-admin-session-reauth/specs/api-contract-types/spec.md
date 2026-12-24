## ADDED Requirements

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
