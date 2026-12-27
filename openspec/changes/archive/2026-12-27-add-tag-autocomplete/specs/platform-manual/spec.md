## ADDED Requirements

### Requirement: Caso TC-64 del autocompletado de tags
El manual SHALL incluir el caso TC-64 «Agregar tags sin inventar variantes» (sugerencias, reuso del tag existente salvo mayúsculas, las marcas de tag nuevo y de perfil o ítem ausente, Escape con la lista abierta y Ctrl/Cmd+S) y actualizar B4, B5, B7 y B10. Sus capturas SHALL generarse con `manual:capture` contra la base de ejemplo, sin guardar ningún formulario.

#### Scenario: Caso TC-64 alineado
- **WHEN** se ejecuta `npm run manual:check` con TC-64 en `MANUAL.md`, en `index.html` y en la tabla de la suite
- **THEN** termina con código 0 y `tc64-tags-sugerencias.jpg` y `tc64-tag-nuevo.jpg` figuran en el inventario de `manual:capture`

#### Scenario: Capturas sin escrituras
- **WHEN** se generan `tc64-tags-sugerencias` y `tc64-tag-nuevo` contra la API de ejemplo
- **THEN** no se envía ningún `POST`, `PATCH`, `PUT` ni `DELETE` a `/api/admin/` y los tags de la base siguen iguales
