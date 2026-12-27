## ADDED Requirements

### Requirement: Contador de pendientes en Revisión
El ítem **Revisión** de la navegación SHALL mostrar los errores más los avisos de `GET /api/admin/consistency` cuando suman más de cero, con un nombre accesible como «Revisión, 2 errores y 3 avisos». Las sugerencias MUST NOT sumar. La consulta SHALL compartir la caché de Revisión, con 5 minutos de vigencia, y SHALL refrescarse después de cada escritura de contenido o de un perfil curado.

#### Scenario: Errores y avisos
- **WHEN** el reporte tiene 2 errores, 3 avisos y 4 sugerencias
- **THEN** **Revisión** muestra 5 con el tono de error y su nombre accesible es «Revisión, 2 errores y 3 avisos»

#### Scenario: Solo sugerencias
- **WHEN** el reporte tiene solo hallazgos `info`
- **THEN** **Revisión** no muestra contador

#### Scenario: Una escritura lo refresca
- **WHEN** se guarda una experiencia con el panel abierto
- **THEN** se vuelve a pedir `GET /api/admin/consistency` sin recargar y el contador refleja el resultado

#### Scenario: Navegar no repite la petición
- **WHEN** dentro de los 5 minutos se pasa de Experiencias a Skills y a Perfiles sin escribir nada
- **THEN** no se hace otro `GET /api/admin/consistency`

#### Scenario: La revisión falla
- **WHEN** `GET /api/admin/consistency` responde 500
- **THEN** **Revisión** se ve sin contador y no aparece ningún mensaje de error

#### Scenario: Menú móvil
- **WHEN** a 375 px se abre el menú lateral con 3 avisos pendientes
- **THEN** **Revisión** muestra el mismo contador y el mismo nombre accesible

### Requirement: Hallazgos de Revisión abren la pestaña exacta
**Abrir** en un hallazgo de un perfil curado SHALL llevar a la ficha con la pestaña donde se corrige: `?tab=seleccion` para referencias, tags y experiencias; `?tab=identidad` para la traducción de título, titular, descripción o tipo de rol; `?tab=publicacion` para el perfil sin visitas. Los demás hallazgos SHALL conservar sus destinos.

#### Scenario: Tag sin coincidencias
- **WHEN** se pulsa **Abrir** en un `curated.unmatched-filter-tag`
- **THEN** se llega a `/admin/perfiles/<id>?tab=seleccion` con la pestaña Selección abierta

#### Scenario: Traducción del título
- **WHEN** se pulsa **Abrir** en un `i18n.missing-translation` de un perfil curado con `field` `title`
- **THEN** se llega a `/admin/perfiles/<id>?tab=identidad`

#### Scenario: Perfil sin visitas
- **WHEN** se pulsa **Abrir** en un `curated.no-recent-views`
- **THEN** se llega a `/admin/perfiles/<id>?tab=publicacion`

#### Scenario: Otros destinos sin cambios
- **WHEN** se pulsa **Abrir** en un hallazgo de la experiencia `exp1`
- **THEN** se llega a `/admin/experiencias?editar=exp1`, como antes
