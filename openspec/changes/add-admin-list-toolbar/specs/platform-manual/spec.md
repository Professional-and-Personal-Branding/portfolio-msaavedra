## ADDED Requirements

### Requirement: Caso TC-57 de la búsqueda en los listados
El manual SHALL incluir el caso TC-57 «Buscar y filtrar en los listados» (búsqueda sin tildes, archivados ocultos por defecto, agrupación por tipo de rol, filtro de experiencias ocultas, búsqueda con estado en Postulaciones, **Limpiar filtros** y la URL al recargar y con Atrás) y actualizar B4, B5, B8 y B15. La captura nueva SHALL generarse con `manual:capture` contra la base de ejemplo.

#### Scenario: Caso TC-57 alineado
- **WHEN** se ejecuta `npm run manual:check` con TC-57 en `MANUAL.md`, en `index.html` y en la tabla de la suite
- **THEN** termina con código 0 y la captura `tc57-perfiles-agrupados.jpg` figura en el inventario de `manual:capture`

#### Scenario: Lista de perfiles regenerada
- **WHEN** se regenera `tc12a-perfiles-lista` contra la API de ejemplo
- **THEN** la imagen muestra la barra de búsqueda y no muestra `ejemplo-archivado`

#### Scenario: CSV documentado
- **WHEN** se lee B15
- **THEN** dice que **Exportar CSV** exporta por estado y no tiene en cuenta la búsqueda
