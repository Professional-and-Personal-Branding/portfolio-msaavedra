## ADDED Requirements

### Requirement: La auditoría ve el menú «Más» y el borrado con impacto
Con credenciales de prueba, `a11y:check` SHALL auditar en móvil y escritorio `admin-menu-mas` (el menú «Más» de la primera fila de `/admin/perfiles` abierto con el teclado) y `admin-borrar-con-impacto` (el diálogo de borrado del primer proyecto de `/admin/proyectos`, abierto desde su menú, con el impacto ya calculado). Ninguna SHALL enviar escrituras a `/api/admin/`. Si el menú, el diálogo o el impacto no aparecen en 5 segundos, la entrada SHALL contar como problema.

#### Scenario: Menú abierto
- **WHEN** se corre `a11y:check` con credenciales de prueba sobre una base descartable
- **THEN** el reporte incluye `admin-menu-mas` en los dos viewports con 0 violaciones `serious` y 0 `critical`

#### Scenario: Diálogo con impacto
- **WHEN** se corre `a11y:check` con credenciales de prueba sobre una base descartable
- **THEN** el reporte incluye `admin-borrar-con-impacto` en los dos viewports con 0 violaciones `serious` y 0 `critical`, y ninguna petición `POST`, `PATCH`, `PUT` ni `DELETE` a `/api/admin/`

#### Scenario: El impacto no llega
- **WHEN** el diálogo sigue mostrando «Buscando qué perfiles curados lo usan…» a los 5 segundos
- **THEN** la entrada `admin-borrar-con-impacto` cuenta como problema y el comando sale con código distinto de 0
