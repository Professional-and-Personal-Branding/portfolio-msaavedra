## ADDED Requirements

### Requirement: Caso TC-66 del Dashboard por perfil
El manual SHALL incluir el caso TC-66 «Ver cómo rinde un perfil» (**Solo este**, la franja y la comparación con el período anterior, cambiar el rango conservando el perfil, recargar, un `?perfil=` desconocido, **Quitar filtro** y el bloque **Actividad** en Publicación, también sin guardar) y actualizar B2 y B12. Las capturas nuevas SHALL generarse con `manual:capture` contra la base de ejemplo, sin escrituras.

#### Scenario: Caso TC-66 alineado
- **WHEN** se ejecuta `npm run manual:check` con TC-66 en `MANUAL.md`, en `index.html` y en la tabla de la suite
- **THEN** termina con código 0 y las capturas `tc66-dashboard-perfil.jpg` y `tc66-actividad.jpg` figuran en el inventario de `manual:capture`

#### Scenario: Dos períodos de aperturas explicados
- **WHEN** se lee B12
- **THEN** dice que las aperturas de **Enlaces de seguimiento** son de toda la historia y las del bloque **Actividad**, de los últimos 30 días

#### Scenario: Cifras que no dependen del día
- **WHEN** se lee TC-66
- **THEN** no fija cantidades de visitas que cambien con el día del seed, salvo la comparación de un seed del mismo día
