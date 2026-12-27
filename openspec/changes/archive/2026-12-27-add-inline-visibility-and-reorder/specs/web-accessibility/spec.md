## ADDED Requirements

### Requirement: La auditoría ve el modo mover
Con credenciales de prueba, `a11y:check` SHALL auditar en móvil y escritorio `admin-mover-item`: en `/admin/formacion`, el modo mover de la primera certificación abierto con Enter y desplazado con Flecha abajo, con su anuncio en `role="status"` y sus controles a la vista, sin ninguna escritura a `/api/admin/`. Si el anuncio no aparece en 5 segundos, la entrada SHALL contar como problema.

#### Scenario: Modo mover auditado
- **WHEN** se corre `a11y:check` con panel contra la imagen de producción y una base descartable sembrada con el ejemplo
- **THEN** el reporte incluye `admin-mover-item` en los dos viewports con 0 violaciones `serious` y 0 `critical`

#### Scenario: Sin escrituras
- **WHEN** termina la entrada `admin-mover-item`
- **THEN** no se envió ningún `POST`, `PATCH`, `PUT` ni `DELETE` a `/api/admin/` y el orden de las certificaciones no cambió

#### Scenario: El anuncio no aparece
- **WHEN** después de Flecha abajo no aparece «posición 2 de» en la región de estado en 5 segundos
- **THEN** el script lo informa como problema y sale con código 1
