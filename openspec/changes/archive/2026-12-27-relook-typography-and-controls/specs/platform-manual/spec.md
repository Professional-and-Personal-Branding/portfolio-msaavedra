## ADDED Requirements

### Requirement: Caso TC-72 de la tipografía fluida y los controles táctiles
El manual SHALL incluir el caso TC-72 «El texto crece con el sistema y los controles se tocan con el dedo» (zoom al 200 % sin recortes, barra de 44 px a 375 px con emulación táctil, escala `large` desde el customizador y la hoja impresa sin cambios) y actualizar C5 y R8. La captura `tc72-zoom-200` y las capturas regeneradas de la vista pública SHALL salir de `manual:capture` contra la base de ejemplo.

#### Scenario: Caso alineado
- **WHEN** se ejecuta `npm run manual:check` con TC-72 en `MANUAL.md`, en `index.html` y en la tabla de la suite
- **THEN** termina con código 0 y `tc72-zoom-200.jpg` figura en el inventario de `manual:capture`, con 150 KB o menos

#### Scenario: Topes del manual
- **WHEN** se regeneran las capturas de la vista pública
- **THEN** cada imagen pesa 150 KB o menos y el total sigue en 8 MB o menos
