## ADDED Requirements

### Requirement: Reordenamiento de formación, certificaciones, proyectos, enlaces y repositorios
`PUT /api/admin/{education|certifications|projects|social-links|featured-repositories}/order` con `{ ids }` SHALL asignar `order` igual a la posición a todos los ítems de esa lista, ocultos incluidos, en una sola transacción y responder 204. Si `ids` no es una permutación exacta de lo actual SHALL responder 422 sin cambios; un cuerpo mal formado, 400; sin sesión, 401. La ruta pública, los perfiles curados, el PDF y el JSON Resume SHALL seguir ese orden.

#### Scenario: Certificación primera
- **WHEN** se reordenan las certificaciones con *Liderazgo técnico para equipos de ingeniería* primera
- **THEN** responde 204 y `GET /api/certifications` y la sección de certificaciones de la home la muestran primera

#### Scenario: Ocultos incluidos
- **WHEN** se envían solo los ids de los proyectos visibles y hay uno oculto
- **THEN** responde 422 y ningún `order` cambia

#### Scenario: Ítem borrado entre la lectura y la escritura
- **WHEN** un ítem de la lista se borra mientras se aplica el orden
- **THEN** la transacción se revierte, responde 422 y ningún `order` cambia

#### Scenario: Campo de más
- **WHEN** se envía `{ ids: [...], order: 3 }`
- **THEN** responde 400

### Requirement: Visibilidad desde la fila
Cada fila de Experiencias, Formación (formación y certificaciones) y Proyectos (proyectos, repositorios y enlaces) SHALL tener un Switch «Visible en el portafolio: <nombre>» que envía `PATCH` con solo `{ visible }`. El cambio SHALL verse en la fila y en su marca «Oculto» antes de la respuesta; si la petición falla SHALL volver al estado anterior y avisar. Mientras su petición está en vuelo el Switch SHALL quedar deshabilitado. Skills MUST NOT tener Switch.

#### Scenario: Ocultar un proyecto
- **WHEN** se apaga el Switch de *Herramienta Interna de Métricas*
- **THEN** se envía `PATCH /api/admin/projects/<id>` con `{ "visible": false }`, la fila muestra «Oculto» sin recargar y la home deja de mostrar el proyecto

#### Scenario: Falla y vuelve atrás
- **WHEN** se apaga el Switch de una certificación y la API responde 500
- **THEN** el Switch vuelve a encendido, la marca «Oculto» desaparece y se muestra «No se pudo cambiar la visibilidad de <nombre>»

#### Scenario: Sale del filtro
- **WHEN** en `/admin/experiencias?estado=visibles` se apaga el Switch de *Atlas Demo*
- **THEN** la fila sale de la lista, el foco pasa al Switch de la fila siguiente y la barra anuncia «Atlas Demo quedó oculta y salió del filtro»

### Requirement: Modo mover de los listados
Las filas reordenables SHALL tener un botón **Mover <nombre>** con `aria-pressed` que pone la fila en modo mover: las flechas la mueven una posición, Inicio y Fin la llevan a los extremos, Enter o **Listo** guardan y Escape, **Cancelar** o sacar el foco de la fila restauran el orden sin peticiones. Cada paso SHALL anunciarse en `role="status"`. En modo mover la fila SHALL mostrar **Subir una posición** y **Bajar una posición**.

#### Scenario: Mover con el teclado
- **WHEN** en Formación se activa **Mover** de la segunda certificación con Enter y se pulsa Flecha arriba
- **THEN** la certificación pasa a la primera posición, el foco sigue en su botón **Mover** y la región de estado dice «<nombre>: posición 1 de 3»

#### Scenario: Cancelar con Escape
- **WHEN** en modo mover se baja una posición y se pulsa Escape
- **THEN** la lista vuelve al orden de antes, se anuncia «Movimiento cancelado» y no se envía ninguna petición

#### Scenario: Con el mouse
- **WHEN** se pulsa **Mover**, después **Bajar una posición** y después **Listo**
- **THEN** el ítem baja una posición y se envía un solo `PUT …/order`

#### Scenario: Extremos
- **WHEN** la fila en modo mover es la primera
- **THEN** **Subir una posición** está deshabilitado y Flecha arriba no la mueve

#### Scenario: Una sola fila a la vez
- **WHEN** con una fila en modo mover se activa **Mover** de otra
- **THEN** la primera vuelve a su posición y la segunda entra en modo mover

#### Scenario: Lista de un ítem
- **WHEN** una lista tiene un solo ítem
- **THEN** su fila no muestra **Mover**

#### Scenario: Skills
- **WHEN** en Skills se activa **Mover** de una skill y se pulsa Flecha derecha
- **THEN** la skill pasa después de la siguiente de su misma categoría y no sale de ella

### Requirement: Guardado del orden
Confirmar el modo mover SHALL enviar un solo `PUT …/order` con todos los ids de la lista en el orden nuevo, mostrando ese orden antes de la respuesta, o ninguna petición si el orden no cambió. Si falla SHALL restaurar el orden anterior y avisar «No se pudo guardar el orden». Mientras el `PUT` está pendiente, incluso retenido por una reautenticación, ningún **Mover** de esa pantalla SHALL poder activarse.

#### Scenario: Guardar
- **WHEN** se confirma un movimiento de una posición en Proyectos
- **THEN** se envía `PUT /api/admin/projects/order` con los tres ids, la lista ya muestra el orden nuevo y se anuncia «Orden guardado»

#### Scenario: Sin cambios
- **WHEN** se activa **Mover**, se sube y se baja una posición y se pulsa Enter
- **THEN** no se envía ninguna petición y se anuncia «Sin cambios»

#### Scenario: La lista cambió
- **WHEN** la API responde 422 al `PUT`
- **THEN** la lista vuelve al orden anterior, se vuelve a pedir y el aviso agrega «La lista cambió: se volvió a cargar»

#### Scenario: Sesión vencida
- **WHEN** el `PUT` recibe 401 y el owner vuelve a entrar desde el diálogo de reautenticación
- **THEN** el `PUT` se reenvía una sola vez, la lista conserva el orden nuevo y los **Mover** vuelven a habilitarse

### Requirement: Reordenar con una búsqueda o un filtro activos
Con `?q=` no vacío en Skills, o con `?q=` no vacío o **Mostrar** distinto de *Todas* en Experiencias, la pantalla MUST NOT mostrar ningún **Mover** y SHALL decir «Limpiá la búsqueda y los filtros para reordenar». El Switch de visibilidad SHALL seguir disponible.

#### Scenario: Búsqueda en Skills
- **WHEN** se abre `/admin/skills?q=spring`
- **THEN** no hay ningún botón **Mover** y se lee «Limpiá la búsqueda y los filtros para reordenar»

#### Scenario: Filtro en Experiencias
- **WHEN** se abre `/admin/experiencias?estado=ocultas`
- **THEN** no hay ningún botón **Mover** y el Switch de *Terracota Demo* sigue disponible

#### Scenario: Limpiar filtros
- **WHEN** se pulsa **Limpiar filtros** o se vacía la búsqueda
- **THEN** los botones **Mover** vuelven y el texto desaparece

### Requirement: Orden de las experiencias en el panel
`/admin/experiencias` SHALL mostrar la leyenda «El portafolio ordena las experiencias por fecha de inicio, de la más reciente a la más antigua. Mover solo cambia el orden entre las que empiezan el mismo mes.» **Mover** SHALL aparecer solo en las experiencias que comparten `startDate` con otra, y el modo mover MUST NOT sacarlas de ese grupo.

#### Scenario: Sin meses repetidos
- **WHEN** se abre Experiencias con los datos de ejemplo, todos con meses distintos
- **THEN** se lee la leyenda y ninguna fila muestra **Mover**

#### Scenario: Dos experiencias del mismo mes
- **WHEN** dos experiencias empiezan en `2023-01`
- **THEN** solo esas dos muestran **Mover** y la región de estado dice «<nombre>: posición 1 de 2 en 2023-01» al moverlas

#### Scenario: Límite del grupo
- **WHEN** la primera del grupo está en modo mover y se pulsa Flecha arriba
- **THEN** no se mueve, aunque haya experiencias más recientes encima
