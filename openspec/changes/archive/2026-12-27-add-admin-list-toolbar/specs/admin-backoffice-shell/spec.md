## ADDED Requirements

### Requirement: Estado de los listados en la URL
Perfiles, Skills, Experiencias y Postulaciones SHALL guardar la búsqueda en `?q=` y sus filtros en parámetros propios, escritos con `replace` y conservando los demás parámetros. Un valor vacío o igual al de por defecto SHALL quitarse de la URL; uno desconocido SHALL usar el de por defecto sin reescribirla. El campo MUST NOT perder teclas al escribir, y la vista MUST NOT usar `localStorage` ni `sessionStorage`.

#### Scenario: Recargar con la búsqueda
- **WHEN** se escribe «back» en «Buscar perfiles» y se recarga la página
- **THEN** la URL lleva `?q=back`, el campo muestra «back» y la lista sigue filtrada

#### Scenario: Escribir rápido
- **WHEN** se escribe «spring boot» de corrido en «Buscar skills»
- **THEN** el campo muestra «spring boot» completo, con el espacio, y la URL lleva `?q=spring+boot`

#### Scenario: Sin entradas nuevas en el historial
- **WHEN** se abre `/admin/experiencias` desde el Dashboard, se escribe «cobalto» y se pulsa Atrás
- **THEN** el navegador vuelve al Dashboard

#### Scenario: Atrás cambia la búsqueda
- **WHEN** se navega de `/admin/perfiles?q=back` a otra pantalla y se vuelve con Atrás
- **THEN** el campo muestra «back» y la lista está filtrada

#### Scenario: Valor por defecto fuera de la URL
- **WHEN** en Perfiles se elige *Archivados* en **Mostrar** y después *Activos*
- **THEN** la URL pasa por `?estado=archivados` y termina sin `estado`

#### Scenario: Valor desconocido
- **WHEN** se abre `/admin/experiencias?estado=borradas`
- **THEN** se listan todas las experiencias, **Mostrar** dice *Todas* y la URL no se reescribe

#### Scenario: Otros parámetros intactos
- **WHEN** en `/admin/postulaciones?estado=interviewing` se escribe «atlas»
- **THEN** la URL lleva `estado=interviewing` y `q=atlas`

### Requirement: Coincidencia de la búsqueda de los listados
La búsqueda de los listados SHALL ignorar mayúsculas y marcas diacríticas, recortar los espacios de los extremos y coincidir por subcadena con alguno de los campos de cada lista. Una búsqueda vacía o de solo espacios SHALL coincidir con todo. La pestaña Selección del constructor SHALL conservar su criterio.

#### Scenario: Sin tildes ni mayúsculas
- **WHEN** se busca «brujula» en Experiencias
- **THEN** aparece la experiencia de *Brújula Demo*

#### Scenario: Solo espacios
- **WHEN** se busca «   » en Perfiles
- **THEN** se listan los mismos perfiles que sin búsqueda

#### Scenario: Selección del constructor sin cambios
- **WHEN** se busca «ÑANDÚ» en la pestaña Selección con una skill «Ñandú»
- **THEN** la skill aparece, como antes de este change

### Requirement: Listado sin resultados
Cuando la API devuelve ítems pero la búsqueda y los filtros no dejan ninguno, el listado SHALL mostrar «Ningún resultado» con la acción **Limpiar filtros**, distinto del estado de una lista vacía. **Limpiar filtros** SHALL quitar `q` y el filtro de esa lista en una sola escritura, conservando los demás parámetros. La barra SHALL anunciar el conteo en `role="status"`.

#### Scenario: Ningún resultado
- **WHEN** se busca «zzzz» en Skills
- **THEN** se ve «Ningún resultado» con **Limpiar filtros** y la barra dice «Mostrando 0 de 16 skills»

#### Scenario: Limpiar filtros
- **WHEN** en `/admin/perfiles?q=zzzz&estado=archivados&agrupar=rol` se pulsa **Limpiar filtros**
- **THEN** la URL queda `?agrupar=rol`, el campo se vacía y se listan los perfiles activos agrupados

#### Scenario: Lista vacía de datos
- **WHEN** la API no devuelve experiencias
- **THEN** se ve «Todavía no hay experiencias» y no la barra de búsqueda

#### Scenario: Conteo
- **WHEN** se busca «cobalto» en Experiencias con 6 experiencias cargadas
- **THEN** la región de estado dice «Mostrando 1 de 6 experiencias»
