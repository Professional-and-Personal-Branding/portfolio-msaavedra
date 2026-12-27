## ADDED Requirements

### Requirement: Caso TC-55 de los arreglos rápidos del panel
El manual SHALL incluir el caso TC-55 «Arreglos rápidos del panel» (pantalla y perfil inexistentes, mover una skill de categoría, error en línea de una categoría vacía, `?tab=` y `?dias=` al recargar, secciones en español y menú Cuenta) y actualizar B1, B2, B5, B9, B11 y B14. B5 SHALL citar literalmente los mensajes de los diálogos de categoría y skill. La captura nueva SHALL generarse con `manual:capture` contra la base de ejemplo.

#### Scenario: Caso TC-55 alineado
- **WHEN** se ejecuta `npm run manual:check` con TC-55 en `MANUAL.md`, en `index.html` y en la tabla de la suite
- **THEN** termina con código 0 y la captura `tc55-pantalla-inexistente.jpg` figura en el inventario de `manual:capture`

#### Scenario: Mensajes literales de Skills
- **WHEN** se lee B5
- **THEN** lista literalmente «El nombre en español es obligatorio», «El nombre es obligatorio», «El orden debe ser un entero» y «El orden no puede ser negativo», y no dice que **Guardar** no hace nada

#### Scenario: Mover de categoría documentado
- **WHEN** se lee B5
- **THEN** describe el campo **Categoría** del diálogo de skill y que guardar con otra categoría mueve la skill
