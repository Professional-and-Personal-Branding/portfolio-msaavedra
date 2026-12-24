## ADDED Requirements

### Requirement: La auditoría ve la pantalla inexistente, el diálogo de categoría con errores y la pestaña Diseño
Con credenciales de prueba, `a11y:check` SHALL auditar en móvil y escritorio `admin-404` (`/admin/no-existe`), `admin-skills-error` (el diálogo **Nueva categoría** guardado vacío, con su error a la vista y sin ningún `POST` a `/api/admin/`) y `admin-builder-diseno` (el constructor con `?tab=diseno`, con recorrido de teclado). Si el título o el error esperado no aparece en 5 segundos, la entrada SHALL contar como problema.

#### Scenario: Pantalla inexistente
- **WHEN** se corre `a11y:check` con panel contra la imagen de producción y una base descartable
- **THEN** el reporte incluye `admin-404` en los dos viewports con el título «Esta pantalla no existe» y 0 violaciones `serious` y 0 `critical`

#### Scenario: Diálogo de categoría con errores
- **WHEN** se corre con credenciales de prueba
- **THEN** el reporte incluye `admin-skills-error` con «El nombre en español es obligatorio» a la vista, 0 violaciones `serious` y 0 `critical`, y ninguna petición `POST` a `/api/admin/`

#### Scenario: Pestaña Diseño
- **WHEN** se corre con credenciales de prueba y la base tiene al menos un perfil
- **THEN** el reporte incluye `admin-builder-diseno` con la lista de secciones en español, sin violaciones bloqueantes y con el recorrido de teclado sin problemas

#### Scenario: El error no aparece
- **WHEN** el diálogo de categoría se guarda vacío y no aparece ningún mensaje en 5 segundos
- **THEN** el script lo informa como problema y sale con código 1
