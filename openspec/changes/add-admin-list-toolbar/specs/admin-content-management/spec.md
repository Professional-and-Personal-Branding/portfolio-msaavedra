## ADDED Requirements

### Requirement: Búsqueda de skills
`/admin/skills` SHALL filtrar con `?q=` las skills por nombre, con el mismo criterio que la pestaña Selección del constructor. Mientras haya búsqueda, las categorías sin coincidencias MUST NOT pintarse y las que quedan SHALL mostrar solo sus skills coincidentes, conservando las acciones de la categoría y el conteo de todas sus skills. Sin búsqueda, la pantalla SHALL ser la de siempre.

#### Scenario: Buscar una skill
- **WHEN** se busca «spring»
- **THEN** solo se ve la categoría de *Spring Boot*, con esa skill, y la barra dice «Mostrando 1 de 16 skills»

#### Scenario: Acciones de la categoría filtrada
- **WHEN** con una búsqueda activa se pulsa **Skill** en la categoría que quedó
- **THEN** se abre el diálogo de alta en esa categoría, como sin búsqueda

#### Scenario: Conteo de la categoría completo
- **WHEN** se busca una skill de una categoría con 4 skills
- **THEN** el encabezado de la categoría sigue diciendo «4 skills» y **Borrar categoría** advierte que se borrarán las 4

#### Scenario: Categorías vacías sin búsqueda
- **WHEN** no hay búsqueda y una categoría no tiene skills
- **THEN** la categoría se ve con «Sin skills todavía.»

### Requirement: Búsqueda y filtro de experiencias
`/admin/experiencias` SHALL buscar con `?q=` por empresa, rol (ES y EN), tags y tecnologías, y filtrar con **Mostrar** (`?estado=todas|visibles|ocultas`, *Todas* por defecto) sin cambiar el orden canónico. `?editar=<id>` SHALL abrir el diálogo aunque la experiencia quede fuera del filtro.

#### Scenario: Buscar por tecnología
- **WHEN** se busca una tecnología que figura en dos experiencias
- **THEN** se listan esas dos, en el mismo orden relativo que sin búsqueda

#### Scenario: Solo las ocultas
- **WHEN** se elige *Ocultas* en **Mostrar** con el ejemplo cargado
- **THEN** la URL lleva `?estado=ocultas` y se lista solo *Terracota Demo*, marcada como oculta

#### Scenario: Editar fuera del filtro
- **WHEN** se abre `/admin/experiencias?estado=ocultas&editar=<id de Cobalto Ejemplo>`
- **THEN** se abre el diálogo «Editar Cobalto Ejemplo», `editar` sale de la URL y `estado=ocultas` queda
