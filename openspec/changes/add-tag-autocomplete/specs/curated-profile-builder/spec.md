## ADDED Requirements

### Requirement: Sugerencias de los tags de filtrado con su evidencia
**Tags de filtrado** del constructor SHALL ser el combobox de tags del panel. Lo escrito que ningún ítem lleva SHALL ofrecerse como «Agregar "<texto>" — tag nuevo: ningún ítem lo usa». Una sugerencia o un chip elegido SHALL mostrar «ningún ítem lo usa» o «solo en ítems ocultos» si no lo lleva ningún ítem visible, con el criterio de `curated.unmatched-filter-tag`. La fila «Tags disponibles en los datos» SHALL seguir.

#### Scenario: Filtro sin ítems
- **WHEN** en Tags de filtrado se escribe «kafka» y ningún ítem lo lleva
- **THEN** la última opción dice «Agregar "kafka" — tag nuevo: ningún ítem lo usa»

#### Scenario: Solo en ítems ocultos
- **WHEN** un tag lo llevan únicamente experiencias o proyectos ocultos y se elige como tag de filtrado
- **THEN** la opción y el chip muestran «solo en ítems ocultos» como texto visible

#### Scenario: Tag de otro perfil sin ítems
- **WHEN** otro perfil no archivado filtra por un tag que ningún ítem lleva y se escribe ese tag en Tags de filtrado
- **THEN** la sugerencia aparece con la marca «ningún ítem lo usa»

#### Scenario: Skills siempre cuentan
- **WHEN** un tag lo llevan una experiencia oculta y una skill
- **THEN** no se marca «solo en ítems ocultos»

#### Scenario: Chip sin ítems antes de guardar
- **WHEN** se agrega «kafka» como tag de filtrado y todavía no se guardó
- **THEN** su chip muestra «ningún ítem lo usa», sin esperar a **Revisión**

#### Scenario: Sin cambios en el preview
- **WHEN** se agrega un tag desde el combobox
- **THEN** `filterTags` del borrador cambia igual que con la fila de chips y el preview se recalcula como hoy
