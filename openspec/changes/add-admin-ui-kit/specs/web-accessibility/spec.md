## ADDED Requirements

### Requirement: La auditoría ve la confirmación destructiva y el tooltip de un botón de ícono
Con credenciales de prueba, `a11y:check` SHALL auditar en móvil y escritorio `admin-confirm-destructive` (el diálogo «Borrar experiencia» abierto desde `/admin/experiencias`, sin confirmar y sin ningún `DELETE` a `/api/admin/`) y `admin-icon-tooltip` (el tooltip de «Editar …» a la vista en `/admin/perfiles` tras darle foco con el teclado). Si el diálogo o el tooltip no aparece en 5 segundos, la entrada SHALL contar como problema.

#### Scenario: Confirmación destructiva
- **WHEN** se corre `a11y:check` con panel contra la imagen de producción y una base descartable
- **THEN** el reporte incluye `admin-confirm-destructive` en los dos viewports con 0 violaciones `serious` y 0 `critical`, y ninguna petición `DELETE` a `/api/admin/`

#### Scenario: Tooltip de un botón de ícono
- **WHEN** se corre con credenciales de prueba y la base tiene al menos un perfil
- **THEN** el reporte incluye `admin-icon-tooltip` con un `role="tooltip"` visible y 0 violaciones `serious` y 0 `critical`

#### Scenario: El tooltip no aparece
- **WHEN** el foco llega a «Editar …» y no aparece ningún `role="tooltip"` en 5 segundos
- **THEN** el script lo informa como problema y sale con código 1
