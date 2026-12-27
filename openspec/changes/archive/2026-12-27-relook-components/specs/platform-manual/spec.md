## ADDED Requirements

### Requirement: Caso TC-73 de los estados sin color y las tablas apiladas
El manual SHALL incluir el caso TC-73 «Estados que se ven sin color y tablas que se leen en el teléfono» (ítem activo del menú, también con colores forzados; hero sin degradado; «Actual» con ícono; pestañas del constructor; **Por enlace** apilada a 375 px) y actualizar B2, TC-05 y TC-18. La captura `tc73-tabla-apilada` y las regeneradas SHALL salir de `manual:capture` contra la base de ejemplo.

#### Scenario: Caso alineado
- **WHEN** se ejecuta `npm run manual:check` con TC-73 en `MANUAL.md`, en `index.html` y en la tabla de la suite
- **THEN** termina con código 0 y `tc73-tabla-apilada.jpg` figura en el inventario de `manual:capture`, con 150 KB o menos

#### Scenario: Capturas regeneradas
- **WHEN** se regeneran `tc18-dashboard`, la del menú de TC-05 y las de la vista pública
- **THEN** cada imagen pesa 150 KB o menos y el total sigue en 8 MB o menos
