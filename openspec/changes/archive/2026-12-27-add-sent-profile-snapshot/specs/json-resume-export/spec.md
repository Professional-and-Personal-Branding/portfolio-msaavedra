## ADDED Requirements

### Requirement: Exportación para otro módulo
`curated-profile` SHALL definir y exportar el puerto `CURATED_PROFILE_RESUME_EXPORTER`, cuyo `exportById({ profileId, locale })` devuelve `{ slug, document }` con el mismo composer, el mismo mapper y el mismo `baseUrl` que la exportación del panel, para cualquier visibilidad y sin registrar visita, o un `NotFoundError` base, sin exponer entidades ni repositorios del módulo.

#### Scenario: Paridad con la ruta del panel
- **WHEN** el e2e exporta un perfil por el puerto y por `GET /api/admin/curated-profiles/:id/resume.json` en el mismo locale
- **THEN** los dos documentos son iguales

#### Scenario: Perfil inexistente
- **WHEN** se llama a `exportById` con un id que no existe
- **THEN** devuelve un `NotFoundError` y no escribe nada

#### Scenario: Solo el puerto
- **WHEN** corre `test/architecture.spec.ts`
- **THEN** ningún archivo de `modules/application-tracking` importa de `curated-profile/` algo distinto de `application/ports/`, salvo su módulo
