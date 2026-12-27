## ADDED Requirements

### Requirement: La auditoría ve los modos Móvil e Impresión del constructor
Con credenciales de prueba, `a11y:check` SHALL auditar en móvil y escritorio `admin-builder-movil` (`/admin/perfiles/{id}?vista=movil`, con axe también dentro del `iframe` «Vista previa en móvil») y `admin-builder-impresion` (`?vista=impresion&papel=carta`, con la hoja y su aviso a la vista). En el viewport móvil, la entrada SHALL elegir **Vista previa** antes de auditar. Si el contenido esperado no aparece en 5 segundos, SHALL contar como problema.

#### Scenario: Modo Móvil auditado por dentro
- **WHEN** se corre `a11y:check` con panel contra la imagen de producción y una base descartable
- **THEN** el reporte incluye `admin-builder-movil` en los dos viewports, con los nodos del documento del marco analizados y 0 violaciones `serious` y 0 `critical`

#### Scenario: Modo Impresión
- **WHEN** se corre con credenciales de prueba y la base tiene al menos un perfil
- **THEN** el reporte incluye `admin-builder-impresion` con `[data-print-preview]` y el aviso en `role="status"`, y 0 violaciones `serious` y 0 `critical`

#### Scenario: El marco queda vacío
- **WHEN** el documento del `iframe` no tiene un `h1` a los 5 segundos
- **THEN** el script lo informa como problema y sale con código 1
