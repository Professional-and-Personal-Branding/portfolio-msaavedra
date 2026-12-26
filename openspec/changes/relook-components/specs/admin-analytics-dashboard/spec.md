## ADDED Requirements

### Requirement: Tablas por enlace y por portal legibles en el teléfono
Las tablas **Por enlace** y **Por portal** SHALL tener un `caption`, encabezado fijo dentro de un contenedor de alto máximo y, cuando su contenedor mide menos de 36rem, una versión apilada en la que cada celda muestra el rótulo de su columna y conserva los roles de tabla. El orden de las filas, la fila final y el estado vacío no cambian.

#### Scenario: Apilada en el teléfono
- **WHEN** a 375 px el Dashboard muestra **Por enlace** con «Acme» 4 y «Sin enlace» 6
- **THEN** cada fila se ve como un bloque con «Enlace», «Perfil», «Portal» y «Visitas» como rótulos, sin desplazamiento horizontal

#### Scenario: Roles conservados
- **WHEN** se lee la tabla apilada con un lector de pantalla
- **THEN** expone `table`, `row`, `columnheader` y `cell`, y su nombre es el `caption`

#### Scenario: Encabezado fijo
- **WHEN** en escritorio **Por enlace** tiene más filas de las que entran en su contenedor y se desplaza
- **THEN** la fila de encabezados queda visible
