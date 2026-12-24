## ADDED Requirements

### Requirement: La auditoría ve el registro de una postulación
Con credenciales de prueba, `a11y:check` SHALL auditar en móvil y escritorio `admin-registrar-postulacion`: `/admin/postulaciones?nueva=1&perfil={id}` con el perfil base de la matriz, el diálogo abierto, el perfil elegido y la casilla «Crear enlace de seguimiento» marcada, sin pulsar **Registrar** ni enviar ninguna escritura a `/api/admin/`. Si el diálogo no aparece en 5 segundos, la entrada SHALL contar como problema.

#### Scenario: Diálogo auditado
- **WHEN** se corre `a11y:check` con panel contra la imagen de producción y una base descartable sembrada con el ejemplo
- **THEN** el reporte incluye `admin-registrar-postulacion` en los dos viewports con 0 violaciones `serious` y 0 `critical`

#### Scenario: Sin escrituras
- **WHEN** termina la entrada `admin-registrar-postulacion`
- **THEN** no se envió ningún `POST`, `PATCH`, `PUT` ni `DELETE` a `/api/admin/` y no hay postulaciones nuevas

#### Scenario: El diálogo no aparece
- **WHEN** después de 5 segundos no hay un `dialog` con la casilla «Crear enlace de seguimiento»
- **THEN** el script lo informa como problema y sale con código 1
