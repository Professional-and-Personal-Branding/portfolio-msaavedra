## ADDED Requirements

### Requirement: Registrar la postulación desde la vacante
La vacante abierta en `/admin/perfiles/desde-vacante?vacante={id}` SHALL ofrecer **Registrar postulación**, un enlace a `/admin/postulaciones?nueva=1&vacante={id}` que no escribe nada. Borrar una vacante SHALL confirmar con «Se borra la vacante importada y su análisis. Los perfiles curados creados desde ella no cambian y sus postulaciones se conservan, sin el vínculo.» `job-posting` MUST NOT importar ni escribir `application-tracking`.

#### Scenario: Ir a registrar
- **WHEN** el owner abre una vacante importada y pulsa **Registrar postulación**
- **THEN** llega a `/admin/postulaciones?nueva=1&vacante={id}` con el diálogo de alta precargado y no se envió ningún `POST`

#### Scenario: Borrar con postulaciones
- **WHEN** el owner pulsa borrar en una vacante que tiene una postulación registrada
- **THEN** la confirmación dice que sus postulaciones se conservan sin el vínculo, y después de confirmar la postulación sigue en `/admin/postulaciones`
