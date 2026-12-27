## MODIFIED Requirements

### Requirement: Tema, layout y secciones
La ficha SHALL permitir elegir el tema base del catálogo, el layout entre los disponibles (`classic`, `sidebar`), reordenar las secciones y marcar cuáles se ocultan. El orden y las ocultas SHALL guardarse en `sectionsOrder` y `sectionsHidden`. Cada sección SHALL listarse por su nombre en español, y sus controles Mostrar, Subir y Bajar SHALL nombrarla igual; el id técnico MUST NOT mostrarse en la lista.

#### Scenario: Reordenar
- **WHEN** se mueve `skills` por encima de `experience`
- **THEN** el preview muestra skills antes que experiencia y `sectionsOrder` refleja el nuevo orden al guardar

#### Scenario: Ocultar
- **WHEN** se marca `education` como oculta
- **THEN** el preview deja de mostrar esa sección y `sectionsHidden` la incluye

#### Scenario: Cambiar layout
- **WHEN** se elige el layout `sidebar`
- **THEN** el preview se reorganiza con la columna lateral

#### Scenario: Nombres en español
- **WHEN** se abre la pestaña Diseño
- **THEN** la lista muestra Encabezado, Estadísticas, Experiencia, Skills, Proyectos, Repositorios, Educación, Certificaciones, Presencia y Contacto, y no muestra `presence` ni `stats`

#### Scenario: Controles con el nombre
- **WHEN** un lector de pantalla recorre la fila de `presence`
- **THEN** anuncia «Mostrar Presencia», «Subir Presencia» y «Bajar Presencia»

## ADDED Requirements

### Requirement: Pestaña del constructor en la URL
La pestaña activa del constructor SHALL leerse de `?tab=` (`identidad`, `seleccion`, `diseno` o `publicacion`) y escribirse ahí al cambiarla, con `replace` y conservando los demás parámetros. Un valor ausente o desconocido SHALL abrir Identidad sin reescribir la URL. Cambiar de pestaña MUST NOT cambiar el borrador, pedir un preview ni pedir confirmación de cambios sin guardar.

#### Scenario: Recargar en Diseño
- **WHEN** se abre la pestaña Diseño de un perfil y se recarga la página
- **THEN** la URL tiene `?tab=diseno` y la ficha vuelve a abrir en Diseño

#### Scenario: Valor desconocido
- **WHEN** se abre `/admin/perfiles/{id}?tab=colores`
- **THEN** se ve la pestaña Identidad y la URL no cambia

#### Scenario: Cambiar de pestaña con cambios sin guardar
- **WHEN** el borrador tiene cambios y se pasa de Selección a Publicación
- **THEN** no aparece el aviso de cambios sin guardar, el borrador conserva los cambios y no se pide un preview nuevo

#### Scenario: Crear conserva la pestaña
- **WHEN** se guarda un perfil nuevo estando en `?tab=publicacion`
- **THEN** se navega a `/admin/perfiles/{id}?tab=publicacion` con la pestaña Publicación abierta

### Requirement: Perfil inexistente en el constructor
Si la lista de perfiles cargó y el id de `/admin/perfiles/{id}` no está, la ficha SHALL mostrar el estado vacío «Ese perfil no existe» como encabezado de nivel 1 con la acción **Volver a perfiles** hacia `/admin/perfiles`, y MUST NOT ofrecer **Reintentar**. Si la lista no se pudo cargar, SHALL mostrar el error con **Reintentar**.

#### Scenario: Perfil borrado
- **WHEN** se abre `/admin/perfiles/{id}` de un perfil que ya no existe
- **THEN** se ve «Ese perfil no existe» y **Volver a perfiles**, que lleva a `/admin/perfiles`, y no hay botón **Reintentar**

#### Scenario: Error de la API
- **WHEN** `GET /api/admin/curated-profiles` responde 500
- **THEN** se ve el error con **Reintentar**, que vuelve a pedir la lista
