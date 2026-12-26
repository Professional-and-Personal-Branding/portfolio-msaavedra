## ADDED Requirements

### Requirement: Caso TC-71 de los campos visibles
El manual SHALL incluir el caso TC-71 «Los campos se ven con cualquier tema» (formulario de token de un perfil `PROTECTED` del ejemplo con `modern-light` y `modern-dark`, login del panel y un diálogo de alta, con la medición de contorno de `a11y:check`) y actualizar B1 y R5. La captura `tc71-campos-visibles` SHALL salir de `manual:capture` contra la base de ejemplo.

#### Scenario: Caso alineado
- **WHEN** se ejecuta `npm run manual:check` con TC-71 en `MANUAL.md`, en `index.html` y en la tabla de la suite
- **THEN** termina con código 0 y `tc71-campos-visibles.jpg` figura en el inventario de `manual:capture`, con 150 KB o menos

#### Scenario: Evidencia de la medición
- **WHEN** se lee TC-71
- **THEN** el resultado esperado cita la línea de `a11y:check` sin problemas de contorno y no pide medir el borde a mano
