## ADDED Requirements

### Requirement: Caso TC-60 de la visibilidad y el orden desde la fila
El manual SHALL incluir el caso TC-60 «Ocultar y reordenar desde la fila» (Switch de un proyecto reflejado en la home, una certificación movida con el teclado y cancelada con Escape, el mouse con **Bajar una posición**, skills y categorías, y la leyenda de Experiencias sin **Mover** con el ejemplo) y actualizar B4, B5, B6 y B7. La captura nueva SHALL generarse con `manual:capture` contra la base de ejemplo, sin guardar ningún orden.

#### Scenario: Caso TC-60 alineado
- **WHEN** se ejecuta `npm run manual:check` con TC-60 en `MANUAL.md`, en `index.html` y en la tabla de la suite
- **THEN** termina con código 0 y la captura `tc60-mover-item.jpg` figura en el inventario de `manual:capture`

#### Scenario: Captura sin escrituras
- **WHEN** se genera `tc60-mover-item` contra la API de ejemplo
- **THEN** la imagen muestra una certificación en modo mover con **Listo** y **Cancelar**, y el orden de las certificaciones en la base no cambió

#### Scenario: Leyenda documentada
- **WHEN** se lee B4
- **THEN** explica que el portafolio ordena las experiencias por fecha de inicio y que **Mover** solo aparece entre las que empiezan el mismo mes
