## ADDED Requirements

### Requirement: La auditoría ve los listados agrupados y sin resultados
Con credenciales de prueba, `a11y:check` SHALL auditar en móvil y escritorio `admin-perfiles-agrupados` (`/admin/perfiles?agrupar=rol&estado=todos`, con al menos un `h2` de grupo a la vista) y `admin-skills-sin-resultados` (`/admin/skills` con una búsqueda sin coincidencias, con «Ningún resultado» y **Limpiar filtros** a la vista). Si lo esperado no aparece en 5 segundos, la entrada SHALL contar como problema.

#### Scenario: Perfiles agrupados
- **WHEN** se corre `a11y:check` con panel contra la imagen de producción y una base descartable sembrada con el ejemplo
- **THEN** el reporte incluye `admin-perfiles-agrupados` en los dos viewports con 0 violaciones `serious` y 0 `critical`

#### Scenario: Skills sin resultados
- **WHEN** se corre con credenciales de prueba
- **THEN** el reporte incluye `admin-skills-sin-resultados` con 0 violaciones `serious` y 0 `critical`, y ninguna petición de escritura a `/api/admin/`

#### Scenario: El grupo no aparece
- **WHEN** la lista agrupada no muestra ningún `h2` de grupo en 5 segundos
- **THEN** el script lo informa como problema y sale con código 1
