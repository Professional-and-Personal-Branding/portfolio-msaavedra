## ADDED Requirements

### Requirement: La auditoría ve la versión enviada
`a11y:check` SHALL auditar `admin-version-enviada`: el diálogo «Versión enviada» abierto desde **Ver qué cambió** en la postulación de prueba `APPLIED` con perfil, en los dos viewports, sin violaciones `serious` ni `critical` y sin ninguna escritura a `/api/admin/` durante la entrada.

#### Scenario: Diálogo auditado
- **WHEN** corre `npm run a11y:check` contra una base descartable con la postulación de prueba
- **THEN** `admin-version-enviada` figura en los dos viewports con 0 violaciones bloqueantes

#### Scenario: Sin escrituras
- **WHEN** la entrada abre el diálogo de edición y la versión enviada
- **THEN** se contaron 0 peticiones `POST`, `PATCH`, `PUT` o `DELETE` a `/api/admin/`
