## ADDED Requirements

### Requirement: Caso TC-75 de la entrada de las secciones
El manual SHALL incluir el caso TC-75 «La entrada de las secciones acompaña el desplazamiento y nunca deja contenido oculto» (Chrome con `data-motion="scroll"` y sin el chunk de la entrada, movimiento reducido, tema sin animaciones, impresión, un navegador sin `animation-timeline` y el lienzo del constructor). TC-75 MUST NOT sumar capturas.

#### Scenario: Caso alineado
- **WHEN** se ejecuta `npm run manual:check` con TC-75 en `MANUAL.md`, en `index.html`, en el índice lateral y en la tabla de la suite
- **THEN** termina con código 0 y `index.html` sigue en 1 MB o menos
