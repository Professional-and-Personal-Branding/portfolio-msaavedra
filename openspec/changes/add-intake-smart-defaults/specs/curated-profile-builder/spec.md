## ADDED Requirements

### Requirement: Vacante de origen en Publicación
Si el perfil guardado tiene `sourceJobPostingId`, la pestaña Publicación SHALL mostrar «Creado desde la vacante *título*», un enlace a `/admin/perfiles/desde-vacante?vacante={id}`, y **Registrar postulación** SHALL navegar a `/admin/postulaciones?nueva=1&perfil={id}&vacante={sourceJobPostingId}`. Si la vacante responde 404, la línea MUST NOT mostrarse. Sin vínculo, Publicación SHALL quedar como antes.

#### Scenario: Perfil creado desde una vacante
- **WHEN** se abre `/admin/perfiles/{id}?tab=publicacion` de un perfil creado desde la vacante «Tech Lead Java en Acme Ejemplo»
- **THEN** se ve «Creado desde la vacante Tech Lead Java en Acme Ejemplo», que lleva a `/admin/perfiles/desde-vacante?vacante={vid}`

#### Scenario: Registrar con la vacante
- **WHEN** en ese perfil se pulsa **Registrar postulación**
- **THEN** se navega a `/admin/postulaciones?nueva=1&perfil={id}&vacante={vid}` y el diálogo muestra la empresa, el puesto y el perfil precargados

#### Scenario: Vacante borrada
- **WHEN** la vacante de origen responde 404
- **THEN** Publicación no muestra la línea de la vacante

#### Scenario: Perfil sin vacante
- **WHEN** se abre Publicación de un perfil creado a mano
- **THEN** no hay línea de vacante y **Registrar postulación** navega a `/admin/postulaciones?nueva=1&perfil={id}`
