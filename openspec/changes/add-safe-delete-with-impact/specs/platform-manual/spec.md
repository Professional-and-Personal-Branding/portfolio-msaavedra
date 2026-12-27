## ADDED Requirements

### Requirement: Caso TC-61 del borrado con impacto
El manual SHALL incluir el caso TC-61 «Borrar sabiendo qué se pierde» (impacto de un proyecto incluido a mano, cascada de una categoría, **Ocultar en su lugar**, **Archivar en su lugar**, foco después de borrar y el menú «Más» con el teclado), actualizar B4 a B8 y el paso de TC-56 que abre «Borrar experiencia». Sus capturas SHALL generarse con `manual:capture` contra la base de ejemplo, sin confirmar ningún borrado.

#### Scenario: Caso TC-61 alineado
- **WHEN** se ejecuta `npm run manual:check` con TC-61 en `MANUAL.md`, en `index.html` y en la tabla de la suite
- **THEN** termina con código 0 y `tc61-menu-mas.jpg` y `tc61-borrar-con-impacto.jpg` figuran en el inventario de `manual:capture`

#### Scenario: Capturas sin escrituras
- **WHEN** se generan `tc61-menu-mas` y `tc61-borrar-con-impacto` contra la API de ejemplo
- **THEN** no se envía ningún `DELETE`, `PATCH` ni `POST` a `/api/admin/` y los proyectos de la base siguen iguales

#### Scenario: TC-56 con el menú
- **WHEN** se sigue el paso de TC-56 que abre «Borrar experiencia»
- **THEN** el manual indica abrir primero «Más acciones de <empresa>» y la captura `tc56-confirmar-borrado` muestra el diálogo con su bloque de impacto
