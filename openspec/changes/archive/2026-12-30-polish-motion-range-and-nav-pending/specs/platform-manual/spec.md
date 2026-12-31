## MODIFIED Requirements

### Requirement: Caso TC-76 del cambio de perfil
El manual SHALL incluir el caso TC-76 «Cambiar de perfil sin perder el lugar ni el foco» (fundido con el hero ya pintado, foco en el nombre con mouse y teclado, vuelta por el nombre de la barra, una sola petición y una sola visita, el indicio de carga con el menú cerrado, movimiento reducido, red lenta, Ctrl+clic y atrás). TC-76 MUST NOT sumar capturas. Si la transición se descarta (spec `web-performance`), el caso SHALL describir solo el foco y la petición única.

#### Scenario: Caso alineado
- **WHEN** se ejecuta `npm run manual:check` con TC-76 en `MANUAL.md`, en `index.html`, en el índice lateral y en la tabla de la suite
- **THEN** termina con código 0 y `index.html` sigue en 1 MB o menos
