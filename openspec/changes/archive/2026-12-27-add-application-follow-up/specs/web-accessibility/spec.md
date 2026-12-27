## ADDED Requirements

### Requirement: La auditoría ve el seguimiento de una postulación
Con credenciales de prueba, `a11y:check` SHALL auditar en móvil y escritorio `admin-postulaciones-seguimiento`: en `/admin/postulaciones?estado=todas`, el menú «Seguimiento de …» de la primera fila abierto con Enter, con el grupo «Pasar a» a la vista, sin ninguna escritura a `/api/admin/`. Las postulaciones de prueba SHALL incluir una con la próxima acción en el día de la corrida, para que `admin-postulaciones` audite el bloque «Para hacer hoy» y la columna Seguimiento.

#### Scenario: Menú auditado
- **WHEN** se corre `a11y:check` con panel contra la imagen de producción y una base descartable sembrada con el ejemplo
- **THEN** el reporte incluye `admin-postulaciones-seguimiento` en los dos viewports con 0 violaciones `serious` y 0 `critical`

#### Scenario: Sin escrituras
- **WHEN** termina la entrada `admin-postulaciones-seguimiento`
- **THEN** no se envió ningún `POST`, `PATCH`, `PUT` ni `DELETE` a `/api/admin/`

#### Scenario: Bloque con datos
- **WHEN** se audita `admin-postulaciones`
- **THEN** la página auditada muestra la región «Para hacer hoy» y una celda «Hoy»
