## ADDED Requirements

### Requirement: La auditoría ve la salud del perfil
Con credenciales de prueba, `a11y:check` SHALL auditar en móvil y escritorio `admin-builder-salud`: la pestaña Publicación de `ejemplo-dirigido` con el bloque «Antes de publicar» y al menos un aviso, sin escrituras durante la entrada. `admin-perfiles` SHALL esperar al menos un semáforo antes de auditar.

#### Scenario: Panel auditado
- **WHEN** se corre `a11y:check` con panel contra la imagen de producción y una base descartable sembrada con el ejemplo
- **THEN** el reporte incluye `admin-builder-salud` en los dos viewports con 0 violaciones `serious` y 0 `critical`

#### Scenario: Sin escrituras
- **WHEN** termina la entrada `admin-builder-salud`
- **THEN** no se envió ningún `POST`, `PATCH`, `PUT` ni `DELETE` a `/api/admin/` durante la entrada

#### Scenario: Semáforo en la lista
- **WHEN** se audita `admin-perfiles`
- **THEN** la página auditada muestra al menos un semáforo «Con avisos»

#### Scenario: Contador con nombre
- **WHEN** corre `AdminShell.a11y.test.tsx` con la API simulada con 2 errores y 3 avisos
- **THEN** axe no informa violaciones y el enlace **Revisión** se llama «Revisión, 2 errores y 3 avisos»
