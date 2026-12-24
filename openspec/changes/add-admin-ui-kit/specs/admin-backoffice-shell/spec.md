## ADDED Requirements

### Requirement: Botones de solo ícono con su nombre a la vista
Todo botón o enlace del panel que muestra solo un ícono SHALL usar `IconButton`, que exige un `label`, lo usa como nombre accesible y lo muestra en un Tooltip al recibir foco con el teclado o el puntero encima. El Tooltip SHALL cerrarse con Escape. `IconButton` SHALL servir como disparador de un diálogo o un menú y como enlace. MUST NOT quedar botones con `size="icon…"` fuera de `IconButton`.

#### Scenario: Foco con el teclado
- **WHEN** en `/admin/perfiles` se llega con Tab al botón «Editar ejemplo-backend»
- **THEN** aparece un elemento `role="tooltip"` con el texto «Editar ejemplo-backend» y el nombre accesible del botón es el mismo

#### Scenario: Puntero encima
- **WHEN** el puntero queda sobre el botón «Borrar» de una postulación
- **THEN** el Tooltip muestra «Borrar <empresa>» y desaparece al sacar el puntero o al pulsar Escape

#### Scenario: Disparador de una confirmación
- **WHEN** se pulsa con Enter un `IconButton` que es el disparador de una confirmación
- **THEN** se abre el diálogo de confirmación y el Tooltip no queda visible encima

#### Scenario: Enlace con forma de botón
- **WHEN** se pulsa «Editar <slug>» en la lista de perfiles
- **THEN** se navega a `/admin/perfiles/<id>` como antes del cambio

#### Scenario: Sin botones de ícono sueltos
- **WHEN** corre el test de código fuente sobre `features/backoffice`
- **THEN** ninguna línea de producción fuera de `IconButton.tsx` contiene `size="icon` y el test pasa

### Requirement: Insignias de estado con ícono y texto
Las insignias de estado del panel SHALL usar `StatusBadge`, que pinta un ícono decorativo y el texto del estado con un tono cerrado (`muted`, `brand`, `brand-2`, `success`, `danger`) mapeado a las clases `*-ink` del tema. SHALL usarse en Postulaciones, Integraciones, IA, enlaces de seguimiento y «Actual» de Experiencias. Los textos MUST NOT cambiar.

#### Scenario: Estados de una postulación
- **WHEN** Postulaciones lista una postulación de cada uno de los siete estados
- **THEN** cada insignia muestra su texto («Por postular», «Postulada», «En entrevistas», «Oferta», «Aceptada», «Rechazada», «Retirada») precedido de su ícono, con el ícono oculto para los lectores de pantalla

#### Scenario: Integración atrasada
- **WHEN** la API de integraciones devuelve `stale: true` para un proveedor
- **THEN** la tarjeta muestra «Sin sincronizar hace más de 48 h» con un ícono de advertencia y el tono `danger`

#### Scenario: Enlace revocado
- **WHEN** la pestaña Publicación lista un enlace de seguimiento revocado
- **THEN** su insignia dice «Revocado» con ícono y tono `muted`

### Requirement: Confirmaciones con tono
Cada confirmación del panel SHALL declarar un tono. `destructive` (borrar, revocar o descartar algo que no se recupera desde el panel) SHALL mostrar un ícono de advertencia en el título y el botón de confirmar con la variante destructiva. `neutral` SHALL mostrar el título sin ícono y exigir una etiqueta de confirmación. En ambos el foco inicial SHALL quedar en **Cancelar** y cancelar MUST NOT llamar a la API.

#### Scenario: Borrar una experiencia
- **WHEN** se pulsa «Borrar <empresa>» en Experiencias
- **THEN** el diálogo «Borrar experiencia» muestra el ícono de advertencia, el botón **Borrar** con la variante destructiva y el foco en **Cancelar**

#### Scenario: Duplicar un perfil
- **WHEN** se pulsa «Duplicar <slug>» en Perfiles
- **THEN** el diálogo «Duplicar perfil curado» no muestra el ícono de advertencia y su botón **Duplicar** usa la variante por defecto

#### Scenario: Enter no confirma
- **WHEN** se abre una confirmación destructiva y se pulsa Enter sin mover el foco
- **THEN** el diálogo se cierra como cancelado y no se llama a ningún `DELETE`

#### Scenario: Cambios sin guardar
- **WHEN** aparece «Tenés cambios sin guardar» al salir del constructor
- **THEN** el diálogo usa el tono destructivo y **Seguir editando** conserva el borrador

### Requirement: Barra de acciones fija
`StickyActionBar` SHALL quedar fija al pie del contenido mientras se recorre la página, con el estado en `role="status"` («Cambios sin guardar» si hay cambios, vacío si no) y **Guardar**, deshabilitado sin cambios o mientras guarda. Mientras haya una barra montada, los avisos del panel SHALL ubicarse por encima de ella.

#### Scenario: Sin cambios
- **WHEN** se monta la barra con `dirty` en falso
- **THEN** **Guardar** está deshabilitado y la región de estado está vacía

#### Scenario: Con cambios
- **WHEN** `dirty` pasa a verdadero
- **THEN** la región de estado dice «Cambios sin guardar» y **Guardar** está habilitado

#### Scenario: Guardando
- **WHEN** `saving` es verdadero
- **THEN** el botón dice «Guardando…» y está deshabilitado

#### Scenario: El aviso no tapa la barra
- **WHEN** con una barra montada aparece un aviso de éxito
- **THEN** el Toaster usa un desplazamiento inferior de `calc(var(--admin-action-bar-h) + 24px)` y, sin barras montadas, vuelve al de sonner

### Requirement: Barra de búsqueda de listas
`ListToolbar` SHALL ofrecer un landmark `role="search"` con nombre, un campo de búsqueda con etiqueta, **Limpiar búsqueda** con texto escrito, un hueco para filtros y un conteo opcional en `role="status"`. SHALL ser controlada: informa cada cambio con `onQueryChange` y MUST NOT leer ni escribir la URL. Escape en el campo con texto SHALL vaciarlo y conservar el foco.

#### Scenario: Escribir
- **WHEN** se escribe «back» en el campo «Buscar perfiles»
- **THEN** `onQueryChange` recibe cada valor y la URL no cambia

#### Scenario: Limpiar
- **WHEN** con texto escrito se pulsa **Limpiar búsqueda**
- **THEN** `onQueryChange` recibe una cadena vacía, el botón desaparece y el foco vuelve al campo

#### Scenario: Escape
- **WHEN** el campo tiene texto y se pulsa Escape
- **THEN** el campo se vacía, el foco sigue en él y el evento no cierra un diálogo que la contenga

#### Scenario: Conteo filtrado
- **WHEN** `count` es 3 de 14 con el sustantivo perfil/perfiles
- **THEN** la región de estado dice «Mostrando 3 de 14 perfiles»; con 14 de 14 dice «14 perfiles»
