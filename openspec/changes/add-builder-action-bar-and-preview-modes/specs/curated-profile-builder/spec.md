## ADDED Requirements

### Requirement: Barra de acciones fija en el constructor
El constructor SHALL guardar desde una `StickyActionBar` al pie del contenido, con **Volver** y **Guardar**, que dejan el encabezado. **Guardar** SHALL estar deshabilitado sin cambios o mientras guarda, y la barra SHALL decir «Cambios sin guardar» mientras el borrador difiera de lo guardado. La barra SHALL seguir visible en las cuatro pestañas, con el editor o con la vista previa a la vista.

#### Scenario: Abrir sin cambios
- **WHEN** se abre `/admin/perfiles/{id}` de un perfil guardado
- **THEN** **Guardar** está deshabilitado, la región de estado de la barra está vacía y el encabezado no tiene botones

#### Scenario: Con cambios
- **WHEN** se edita el título
- **THEN** la barra dice «Cambios sin guardar» y **Guardar** está habilitado

#### Scenario: Guardar desde la barra
- **WHEN** con cambios y en la pestaña Selección desplazada hasta el último bloque, se pulsa **Guardar** en la barra
- **THEN** se llama a `PATCH /api/admin/curated-profiles/{id}`, aparece «Perfil guardado» por encima de la barra y **Guardar** vuelve a deshabilitarse

#### Scenario: Un solo Guardar
- **WHEN** se buscan los botones por nombre accesible en la ficha
- **THEN** hay un solo botón **Guardar** y un solo enlace **Volver**, ambos en la barra

#### Scenario: Volver con cambios
- **WHEN** con cambios se pulsa **Volver** en la barra
- **THEN** aparece el diálogo de cambios sin guardar y la ruta sigue siendo la de la ficha

### Requirement: Guardar con Ctrl/Cmd+S en el constructor
En el constructor, Ctrl+S o Cmd+S SHALL hacer lo mismo que **Guardar** si hay cambios y no se está guardando, aunque el foco esté en un campo, y SHALL cancelar siempre el «Guardar como» del navegador. Sin cambios MUST NOT llamar a la API. Dos pulsaciones seguidas SHALL producir una sola petición. Con el aviso de cambios sin guardar abierto, el atajo MUST NOT guardar.

#### Scenario: Con cambios y el foco en un campo
- **WHEN** con el foco en el campo Título editado se pulsa Ctrl+S
- **THEN** se llama a `PATCH /api/admin/curated-profiles/{id}` una vez, el evento queda con `defaultPrevented` y la barra deja de decir «Cambios sin guardar»

#### Scenario: Sin cambios
- **WHEN** se pulsa Cmd+S en una ficha sin cambios
- **THEN** el evento queda con `defaultPrevented` y no sale ninguna petición a `/api/admin/`

#### Scenario: Guardar por atajo limpia la ficha
- **WHEN** se guarda con Ctrl+S con éxito y después se pulsa **Volver**
- **THEN** se navega a `/admin/perfiles` sin diálogo

#### Scenario: Perfil nuevo con dos pulsaciones
- **WHEN** en un perfil nuevo válido se pulsa Ctrl+S dos veces seguidas
- **THEN** sale un solo `POST /api/admin/curated-profiles` y la ficha pasa a `/admin/perfiles/{id}` sin diálogo

#### Scenario: Guardado fallido sigue sucio
- **WHEN** Ctrl+S recibe un 409 por slug duplicado y después se pulsa **Volver**
- **THEN** el campo slug muestra «Ya existe un perfil con ese slug» y aparece el diálogo de cambios sin guardar

#### Scenario: Validación como el botón
- **WHEN** con Visibilidad Protegido y sin token se pulsa Ctrl+S
- **THEN** no se llama a la API y el campo de token muestra que es obligatorio

#### Scenario: Con el aviso de cambios sin guardar abierto
- **WHEN** con cambios se pulsa **Volver**, aparece «Tenés cambios sin guardar» y se pulsa Ctrl+S
- **THEN** no sale ninguna petición, el diálogo sigue abierto y **Seguir editando** conserva el borrador

### Requirement: Vista previa a la vista mientras se edita
Desde 1280 px de ancho, la vista previa SHALL quedar fija junto al editor mientras se recorre una pestaña. Por debajo, un conmutador «Mostrar: Editar / Vista previa» SHALL mostrar una de las dos columnas sin desmontar la otra, empezando en Editar. El conmutador es estado de vista: MUST NOT cambiar el borrador, pedir un preview ni ir a la URL.

#### Scenario: Escritorio
- **WHEN** en 1440 × 900 se desplaza la pestaña Selección hasta el bloque Repositorios
- **THEN** la vista previa sigue visible a la derecha, debajo del encabezado del panel y por encima de la barra

#### Scenario: Teléfono
- **WHEN** en 375 × 812 se elige **Vista previa** en el conmutador
- **THEN** se ve la vista previa, el editor queda oculto y la barra con **Guardar** sigue al pie

#### Scenario: Conmutar conserva el borrador
- **WHEN** en 375 × 812 se edita el título, se pasa a **Vista previa** y se vuelve a **Editar**
- **THEN** el título conserva lo escrito, la barra sigue diciendo «Cambios sin guardar» y no salió otro `POST /api/admin/curated-profiles/preview` por conmutar

#### Scenario: Sin conmutador en escritorio
- **WHEN** se abre la ficha en 1440 × 900
- **THEN** el conmutador no se muestra y el editor y la vista previa están a la vista

### Requirement: Modos de la vista previa
La vista previa SHALL ofrecer los modos Escritorio, Móvil e Impresión en `?vista=` (`escritorio`, `movil`, `impresion`) y, en Impresión, el papel en `?papel=` (`a4`, `carta`), escritos con `replace`. Un valor ausente o desconocido SHALL usar Escritorio y A4 sin reescribir la URL. Cambiar de modo o de papel MUST NOT cambiar el borrador, pedir un preview ni pedir confirmación. El idioma del preview SHALL valer en los tres modos.

#### Scenario: Recargar en Móvil
- **WHEN** se elige Móvil y se recarga la página
- **THEN** la URL tiene `?vista=movil` y la vista previa vuelve a abrir en Móvil

#### Scenario: Valor desconocido
- **WHEN** se abre `/admin/perfiles/{id}?vista=tablet&papel=a3`
- **THEN** la vista previa está en Escritorio y la URL no cambia

#### Scenario: Cambiar de modo sin peticiones
- **WHEN** con cambios sin guardar se pasa de Escritorio a Impresión y de A4 a Carta
- **THEN** no sale ningún `POST /api/admin/curated-profiles/preview` ni `PATCH`, la barra sigue diciendo «Cambios sin guardar» y no aparece el diálogo de cambios sin guardar

#### Scenario: Idioma en Impresión
- **WHEN** con el conmutador en EN se elige Impresión
- **THEN** la hoja está en inglés, con los títulos de bloque de la hoja pública en inglés

#### Scenario: Crear conserva el modo
- **WHEN** se guarda un perfil nuevo estando en `?tab=publicacion&vista=impresion&papel=carta`
- **THEN** se navega a `/admin/perfiles/{id}?tab=publicacion&vista=impresion&papel=carta`

### Requirement: Modo Móvil de la vista previa
El modo Móvil SHALL renderizar el mismo preview, con los componentes públicos, dentro de un `iframe` del mismo origen sin `src`, de 375 px de ancho y titulado «Vista previa en móvil», para que los puntos de quiebre se evalúen a 375 px. Si el panel es más angosto, el marco SHALL escalarse sin cambiar ese ancho. El modo MUST NOT cargar la ruta pública ni registrar visitas.

#### Scenario: Layout de teléfono
- **WHEN** en 1440 × 900 se abre el modo Móvil de `ejemplo-backend`
- **THEN** dentro del marco las secciones se apilan en una columna, como en `/ejemplo-backend` abierto en 375 × 812

#### Scenario: Título e idioma del marco
- **WHEN** se abre el modo Móvil con el conmutador en EN
- **THEN** el `iframe` tiene `title="Vista previa en móvil"` y su documento tiene `lang="en"` y un `<title>` no vacío

#### Scenario: Sin visitas
- **WHEN** se abre el modo Móvil de un perfil público
- **THEN** no sale ningún `GET /api/curated-profiles/{slug}` y el contador de visitas del perfil no cambia

#### Scenario: Panel angosto
- **WHEN** el área de la vista previa mide 343 px de ancho
- **THEN** el marco se escala a 343/375 y su documento sigue midiendo 375 px de ancho

### Requirement: Modo Impresión de la vista previa
El modo Impresión SHALL mostrar la hoja de `PrintableSheet` del preview sobre una página A4 (210 × 297 mm) o Carta (215,9 × 279,4 mm) con márgenes de 12 mm y la marca «Fin de la página 1». SHALL avisar en `role="status"` «Puede ocupar más de una hoja» si `estimatePrintLines` supera `PRINT_CAPACITY_LINES`, y «Entra en una hoja» si no, ambos como cálculo aproximado. El modo MUST NOT imprimir, hacer peticiones ni impedir guardar.

#### Scenario: Misma hoja que la pública
- **WHEN** se abre Impresión de `ejemplo-backend` sin cambios
- **THEN** los bloques de la hoja, su orden y sus líneas de omitidos son los de la hoja de `/ejemplo-backend`

#### Scenario: Puede exceder
- **WHEN** el preview trae una experiencia en detalle con logros que llevan el estimado por encima de `PRINT_CAPACITY_LINES`
- **THEN** el aviso dice «Puede ocupar más de una hoja. Es un cálculo aproximado: el PDF real puede variar.» y **Guardar** sigue habilitado

#### Scenario: Entra
- **WHEN** el estimado no supera `PRINT_CAPACITY_LINES`
- **THEN** el aviso dice «Entra en una hoja según un cálculo aproximado.»

#### Scenario: Papel Carta
- **WHEN** se pasa de A4 a Carta
- **THEN** la página mide 215,9 × 279,4 mm, la marca «Fin de la página 1» queda a 255,4 mm del inicio del área útil y el aviso no cambia

#### Scenario: Nada se imprime
- **WHEN** se abre el modo Impresión
- **THEN** no se llama a `window.print()` y no sale ninguna petición nueva a `/api/`
