## ADDED Requirements

### Requirement: Propuestas de traducción en el contrato generado
`backend/openapi.json` y `frontend/src/shared/types/api.d.ts` SHALL describir la estimación y la propuesta de traducción, con `TranslatableEntity`, `TranslationOutcome`, `TranslationSkipReason` y `TranslationTargetLocale` como enums, y `source` y `value` como texto o lista de textos. Ambos archivos SHALL regenerarse con los comandos del proyecto, nunca a mano.

#### Scenario: Sin deriva
- **WHEN** se corre `npm run openapi:export` en `backend/` y `npm run api:types` en `frontend/` sobre la rama del change
- **THEN** `git diff --exit-code` sobre los dos archivos no muestra cambios y el test de deriva del frontend pasa

#### Scenario: Enums
- **WHEN** se inspecciona `openapi.json`
- **THEN** `TranslationOutcome` tiene `none`, `single`, `agree`, `winner` y `tie`, `TranslationTargetLocale` tiene solo `en` y `TranslatableEntity` tiene las diez entidades del aviso de faltantes
