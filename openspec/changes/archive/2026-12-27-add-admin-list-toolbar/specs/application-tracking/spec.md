## MODIFIED Requirements

### Requirement: Pantalla Postulaciones
`/admin/postulaciones` SHALL requerir sesión, figurar en la navegación del panel y listar las postulaciones con empresa, puesto, estado, portal, perfil, «Abierto el…» o «Sin abrir» y fecha de postulación. El filtro de estado (`Activas` por defecto, `Todas` o uno) SHALL vivir en la URL, sin `localStorage`, y pedirse a la API. La búsqueda (`?q=`) SHALL filtrar por empresa o puesto en el cliente. Borrar SHALL pedir confirmación.

#### Scenario: Filtro en la URL
- **WHEN** se elige el filtro *En entrevistas* y se recarga la página
- **THEN** la URL lleva `?estado=interviewing`, se pide `status=INTERVIEWING` y el filtro sigue elegido

#### Scenario: Abierto el
- **WHEN** una postulación tiene un enlace con `firstOpenedAt` del 12 de noviembre de 2026
- **THEN** su fila muestra «Abierto el 12/11/2026»

#### Scenario: Vacío
- **WHEN** no hay postulaciones y el filtro es `Todas`
- **THEN** se muestra «Todavía no registraste postulaciones»

#### Scenario: Buscar por empresa o puesto
- **WHEN** con el filtro *Todas* hay postulaciones en *Atlas Demo* y *Nimbus Ejemplo* y se busca «atlas»
- **THEN** se lista solo la de *Atlas Demo*, sin una petición nueva a la API, y la barra dice «Mostrando 1 de 2 postulaciones»

#### Scenario: Búsqueda y estado juntos
- **WHEN** en `/admin/postulaciones?q=atlas` se elige *En entrevistas*
- **THEN** la URL lleva `q=atlas` y `estado=interviewing`, se pide `status=INTERVIEWING` y la búsqueda se aplica sobre esa respuesta

#### Scenario: Filtro en el Select compartido
- **WHEN** se abre la pantalla
- **THEN** el filtro es un `combobox` con la etiqueta «Estado» dentro de la barra «Buscar postulaciones», y no hay ningún `<select>` nativo

#### Scenario: El CSV sigue saliendo por estado
- **WHEN** con `?estado=todas&q=atlas` se pulsa **Exportar CSV**
- **THEN** se pide `GET /api/admin/applications/export` sin `status` ni `q`, igual que sin búsqueda
