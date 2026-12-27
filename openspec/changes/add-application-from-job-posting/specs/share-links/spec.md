## ADDED Requirements

### Requirement: Emisión de un enlace para otro módulo
`curated-profile` SHALL definir y exportar el puerto `SHARE_LINK_ISSUER`, cuyo `issue({ profileId, label, portal })` crea un enlace `MANUAL` con las mismas reglas que `POST …/share-links`: perfil existente, etiqueta de 1 a 80 caracteres, portal normalizado y código nuevo con reintentos. SHALL devolver `{ id, code }` o un error base (`NotFoundError`, `ValidationError` o `ConflictError`), sin exponer entidades ni repositorios del módulo.

#### Scenario: Emitir
- **WHEN** otro módulo llama a `issue` con un perfil existente, la etiqueta «Globex · Backend Senior» y el portal `lever`
- **THEN** recibe `{ id, code }` y `GET /api/admin/curated-profiles/{id}/share-links` lista ese enlace como `MANUAL`, activo y con portal `lever`

#### Scenario: Perfil inexistente
- **WHEN** se llama a `issue` con un `profileId` que no existe
- **THEN** devuelve un `NotFoundError` y no se crea ningún enlace

#### Scenario: Mismas reglas que el panel
- **WHEN** se llama a `issue` con una etiqueta de 81 caracteres
- **THEN** devuelve un `ValidationError`, igual que `POST …/share-links` con esa etiqueta
