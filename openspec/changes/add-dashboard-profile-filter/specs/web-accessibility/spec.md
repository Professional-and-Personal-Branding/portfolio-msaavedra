## ADDED Requirements

### Requirement: La auditoría ve el Dashboard filtrado y el bloque Actividad
Con credenciales de prueba, `a11y:check` SHALL auditar en móvil y escritorio `admin-dashboard-perfil` (`/admin?perfil=<id de all>`, con la franja «Mostrando solo all» y la tabla **Por enlace** con filas) y `admin-builder-actividad` (`/admin/perfiles/<id de all>?tab=publicacion`, con el bloque «Actividad · últimos 30 días» y al menos una apertura por enlace), sin ninguna escritura a `/api/admin/`.

#### Scenario: Entradas auditadas
- **WHEN** se corre `a11y:check` con panel contra la imagen de producción y una base descartable sembrada con el ejemplo
- **THEN** el reporte incluye `admin-dashboard-perfil` y `admin-builder-actividad` en los dos viewports con 0 violaciones `serious` y 0 `critical`

#### Scenario: Datos a la vista
- **WHEN** se prepara `admin-builder-actividad`
- **THEN** la región «Actividad · últimos 30 días» tiene al menos una fila de enlace; si no, la entrada falla con un mensaje que lo dice

#### Scenario: Sin escrituras
- **WHEN** terminan las dos entradas
- **THEN** no se envió ningún `POST`, `PATCH`, `PUT` ni `DELETE` a `/api/admin/`
