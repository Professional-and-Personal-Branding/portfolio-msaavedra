# curated-profile-builder Specification

## Purpose
El corazón del producto en modo edición: armar la vista que verá una empresa concreta, viendo en vivo qué entra y qué queda fuera antes de compartir el link.

## Requirements

### Requirement: Listado y ficha de perfiles curados
`/admin/perfiles` SHALL listar los perfiles de `GET /api/admin/curated-profiles` con slug, título en español, tipo de rol, visibilidad y visitas, y permitir crear uno nuevo, abrir su ficha en `/admin/perfiles/{id}` y borrarlo con confirmación que advierta que también se borran sus visitas. Por defecto SHALL ocultar los archivados, que se ven eligiendo *Archivados* o *Todos* en **Mostrar**.

#### Scenario: Listado
- **WHEN** la API devuelve 14 perfiles, ninguno archivado
- **THEN** se listan los 14 con su slug, visibilidad y número de visitas

#### Scenario: Crear
- **WHEN** se pulsa "Nuevo perfil"
- **THEN** se abre la ficha en blanco con los valores por defecto (layout `classic`, visibilidad `PUBLIC`, secciones por defecto)

#### Scenario: Archivados ocultos por defecto
- **WHEN** la API devuelve 9 perfiles, uno de ellos archivado, y se abre `/admin/perfiles`
- **THEN** se listan 8, el archivado no aparece y la barra dice «Mostrando 8 de 9 perfiles»

#### Scenario: Ver los archivados
- **WHEN** se elige *Archivados* en **Mostrar**
- **THEN** la URL lleva `?estado=archivados` y se lista solo el archivado, con su marca «Archivado»

### Requirement: Edición de los criterios de selección
La ficha SHALL permitir editar `filterTags`, `includeIds` y `excludeIds`. Los tags SHALL ofrecerse desde el universo real de tags de los datos (experiencias, skills y proyectos). Las inclusiones y exclusiones SHALL elegirse desde las listas de experiencias, skills y proyectos, nunca escribiendo ids a mano. Incluir un ítem MUST quitarlo de `excludeIds` y excluirlo MUST quitarlo de `includeIds`; un id presente en ambos SHALL mostrarse como excluido.

#### Scenario: Elegir tags
- **WHEN** se abre el selector de tags
- **THEN** se ofrecen los tags existentes en los datos y se pueden agregar o quitar del perfil

#### Scenario: Tags de proyectos en el universo
- **WHEN** un proyecto tiene un tag que ninguna experiencia ni skill usa
- **THEN** ese tag aparece entre los tags disponibles de la pestaña Selección

#### Scenario: Excluir una experiencia
- **WHEN** se marca una experiencia como excluida
- **THEN** su id se agrega a `excludeIds` y la experiencia desaparece del preview

#### Scenario: Sin tags
- **WHEN** `filterTags` queda vacío
- **THEN** el preview muestra todas las experiencias visibles (regla de `filterTags` vacío = todo)

#### Scenario: Incluir quita la exclusión
- **WHEN** un ítem está excluido y se pulsa su botón Incluir
- **THEN** su id queda en `includeIds`, sale de `excludeIds` y Excluir deja de estar presionado

#### Scenario: Id en los dos arreglos
- **WHEN** el perfil guardado trae el mismo id en `includeIds` y en `excludeIds`
- **THEN** la fila del ítem muestra Excluir presionado e indica que la exclusión gana

### Requirement: Preview en vivo del resultado
La ficha SHALL mostrar un panel de preview alimentado por `POST /api/admin/curated-profiles/preview` con el borrador actual. Cambiar tags, inclusiones, exclusiones, tema, layout o secciones SHALL actualizar el preview sin guardar y sin recargar la página; las peticiones SHALL agruparse con un retardo corto para no disparar una por pulsación. El preview SHALL indicar cuántas experiencias, categorías de skills y proyectos resultan.

#### Scenario: Cambiar tags actualiza el preview
- **WHEN** se agrega el tag `dotnet` a un perfil sin tags
- **THEN** el preview pasa a mostrar solo las experiencias con ese tag y el contador refleja la nueva cantidad

#### Scenario: Sin guardar
- **WHEN** se cambian los tags y no se guarda
- **THEN** no se llama a `PATCH` ni a `POST /api/admin/curated-profiles`, y al recargar la ficha reaparecen los valores guardados

#### Scenario: Agrupación de peticiones
- **WHEN** se agregan tres tags seguidos en menos de medio segundo
- **THEN** se hace una sola petición de preview con el estado final

#### Scenario: Preview con el aspecto público
- **WHEN** el preview termina de cargar
- **THEN** el resultado se renderiza con los mismos componentes y el mismo layout que la vista pública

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

### Requirement: Visibilidad y token de acceso
La ficha SHALL permitir elegir `visibility` entre `PUBLIC`, `PRIVATE` y `PROTECTED`. Con `PROTECTED` SHALL exigir un `accessToken` no vacío antes de guardar y SHALL ofrecer copiar el link público con el token incluido. Al pasar a otra visibilidad, el token deja de exigirse.

#### Scenario: Protegido sin token
- **WHEN** se elige `PROTECTED` y se guarda sin token
- **THEN** no se llama a la API y el campo de token muestra que es obligatorio

#### Scenario: Link con token
- **WHEN** el perfil es `PROTECTED` y tiene token
- **THEN** el link ofrecido incluye `?token=<token>` y abre la vista pública sin pedirlo

### Requirement: Guardado y link público
Guardar SHALL enviar `POST` para un perfil nuevo o `PATCH` para uno existente, mostrar el resultado y dejar la ficha con los datos persistidos. La ficha de un perfil guardado SHALL mostrar su link público (`/{slug}`, o `/` para el perfil `all`) con acciones de copiar y abrir en una pestaña nueva.

#### Scenario: Guardar uno nuevo
- **WHEN** se guarda un perfil nuevo con slug `acme-backend`
- **THEN** se llama a `POST /api/admin/curated-profiles`, se avisa del éxito y la ficha muestra el link `/acme-backend`

#### Scenario: Slug duplicado
- **WHEN** la API responde 409 porque el slug ya existe
- **THEN** se muestra el error junto al campo slug y no se pierde el resto del formulario

#### Scenario: Copiar el link
- **WHEN** se pulsa copiar
- **THEN** el portapapeles queda con la URL absoluta del perfil y se avisa que se copió

### Requirement: Duplicar desde la lista de perfiles
La lista de `/admin/perfiles` SHALL ofrecer una acción **Duplicar** por perfil que, al confirmarse, crea la copia y abre el constructor sobre ella. La lista SHALL mostrar el estado de cada perfil —visibilidad, si está archivado y si está enumerado— de forma que se distinga un perfil publicado de un duplicado a medio configurar.

#### Scenario: Duplicar y seguir editando
- **WHEN** se usa Duplicar sobre un perfil
- **THEN** se crea la copia y el constructor se abre con su configuración, su slug derivado y su visibilidad `PRIVATE`

#### Scenario: Los duplicados se distinguen en la lista
- **WHEN** la lista contiene un perfil publicado y un duplicado
- **THEN** el duplicado se muestra como privado y no enumerado

### Requirement: Controles de ciclo de vida en la pestaña Publicación
La pestaña Publicación SHALL permitir archivar y desarchivar, y conmutar `listed`, y SHALL explicar en una línea el efecto de cada uno, distinguiéndolos de la visibilidad: la visibilidad decide **quién puede abrir** el perfil, `listed` decide **si se enumera**, y archivar decide **si sigue vivo**. Al archivar SHALL pedirse confirmación, indicando que el link deja de funcionar y que las visitas se conservan.

#### Scenario: Archivar desde el panel
- **WHEN** se archiva un perfil desde la pestaña Publicación y se confirma
- **THEN** el perfil queda archivado y el panel lo refleja sin recargar

#### Scenario: Los tres ejes se explican por separado
- **WHEN** se abre la pestaña Publicación
- **THEN** visibilidad, enumeración y archivado se presentan como controles distintos, cada uno con su explicación

#### Scenario: El link copiado advierte el estado
- **WHEN** el perfil está archivado o es `PRIVATE`
- **THEN** el bloque del link público advierte que ese link no resuelve

### Requirement: Aviso de faltantes antes de copiar el link
La pestaña Publicación SHALL mostrar el informe de faltantes de traducción del preview: el conteo y la lista agrupada por entidad, junto al link que se va a copiar. El aviso SHALL ser informativo y MUST NOT impedir guardar ni publicar: hay perfiles que solo se envían en español.

Cuando no hay faltantes en el idioma del preview, el aviso SHALL indicarlo en una línea en lugar de desaparecer, para que la ausencia de aviso no se confunda con "no se comprobó".

#### Scenario: Perfil con faltantes en inglés
- **WHEN** el preview está en EN y tres experiencias no tienen logros en inglés
- **THEN** la pestaña Publicación muestra el conteo y las tres entradas, y el botón de guardar sigue habilitado

#### Scenario: Perfil completo
- **WHEN** el preview está en EN y no falta nada
- **THEN** la pestaña Publicación lo indica explícitamente

#### Scenario: El aviso sigue al idioma del preview
- **WHEN** se conmuta el preview de EN a ES en un perfil con el español completo
- **THEN** el aviso pasa a indicar que no faltan traducciones

#### Scenario: Publicar con faltantes
- **WHEN** se publica un perfil que tiene faltantes en inglés
- **THEN** la operación se completa con normalidad

### Requirement: Aviso antes de descartar un borrador sin guardar
Mientras el cuerpo que enviaría *Guardar* difiere del último guardado, la ficha SHALL pedir confirmación antes de salir: un diálogo del panel al navegar a otra ruta (enlace, *Volver*, menú lateral, *Atrás*) y el aviso nativo del navegador al recargar o cerrar la pestaña. Un guardado exitoso SHALL dejar la ficha limpia. El idioma del preview y el archivado MUST NOT contar como cambios.

#### Scenario: Volver con cambios
- **WHEN** se edita el título de un perfil y se pulsa *Volver*
- **THEN** aparece el diálogo de cambios sin guardar y la ruta sigue siendo la de la ficha

#### Scenario: Seguir editando
- **WHEN** en ese diálogo se elige *Seguir editando*
- **THEN** el diálogo se cierra, la ruta no cambia y el borrador conserva el título editado

#### Scenario: Salir sin guardar
- **WHEN** en ese diálogo se elige *Salir sin guardar*
- **THEN** se navega a `/admin/perfiles` y el perfil no se modificó

#### Scenario: Cerrar o recargar la pestaña
- **WHEN** hay cambios sin guardar y se dispara `beforeunload`
- **THEN** el evento queda cancelado (`defaultPrevented`), lo que hace que el navegador pida confirmación

#### Scenario: Sin cambios no hay aviso
- **WHEN** se abre un perfil, se cambia un campo y se lo vuelve a su valor original, y se pulsa *Volver*
- **THEN** se navega sin diálogo y `beforeunload` no queda cancelado

#### Scenario: Guardar limpia la ficha
- **WHEN** se guarda con éxito y después se navega a otra sección del panel
- **THEN** no aparece el diálogo

#### Scenario: Crear un perfil no se bloquea a sí mismo
- **WHEN** se guarda con éxito un perfil nuevo
- **THEN** la ficha pasa a `/admin/perfiles/{id}` sin diálogo

#### Scenario: Un guardado fallido sigue sucio
- **WHEN** el guardado responde 409 por slug duplicado y se pulsa *Volver*
- **THEN** aparece el diálogo de cambios sin guardar

#### Scenario: Estado de vista no ensucia
- **WHEN** solo se cambia el idioma del preview o se archiva el perfil, y se pulsa *Volver*
- **THEN** se navega sin diálogo

### Requirement: El fin de la sesión no se bloquea
La navegación a `/admin/login` (cierre de sesión o sesión vencida) MUST NOT pedir confirmación aunque haya cambios sin guardar: sin sesión el borrador ya no puede guardarse.

#### Scenario: Cerrar sesión con cambios
- **WHEN** hay cambios sin guardar y se cierra la sesión
- **THEN** se llega a `/admin/login` sin diálogo

### Requirement: Enlaces de seguimiento en la pestaña Publicación
Para un perfil guardado, Publicación SHALL listar sus enlaces (etiqueta editable, portal, aperturas, última apertura y estado), crear uno con etiqueta y portal opcional, copiar su URL absoluta con `?via=` (después de `token` si es `PROTECTED`) y revocarlo tras una confirmación que diga que el link sigue abriendo y no se deshace. SHALL ofrecer copiar `/{slug}?src=<portal>` sin llamar a la API.

#### Scenario: Crear y copiar
- **WHEN** en un perfil `PUBLIC` guardado se crea el enlace «Acme — RR. HH.» y se pulsa copiar
- **THEN** el enlace aparece con 0 aperturas y el portapapeles queda con la URL absoluta del perfil con `?via=<código>`

#### Scenario: Perfil protegido
- **WHEN** el perfil es `PROTECTED` con token `abc` y se copia un enlace
- **THEN** la URL copiada contiene `token=abc` y `via=<código>`

#### Scenario: Revocar
- **WHEN** se revoca un enlace y se confirma
- **THEN** el enlace queda marcado como revocado, sin acción de copiar, y sus aperturas siguen visibles

#### Scenario: Perfil sin guardar
- **WHEN** se abre Publicación en un perfil nuevo sin guardar
- **THEN** el bloque de enlaces indica que hay que guardar primero y no llama a la API

#### Scenario: Link genérico por portal
- **WHEN** se elige el portal `indeed` y se pulsa copiar
- **THEN** el portapapeles queda con la URL absoluta del perfil con `?src=indeed` y no se crea ningún enlace

### Requirement: Compartir en LinkedIn desde la pestaña Publicación
Publicación SHALL ofrecer **Compartir en LinkedIn** solo para un perfil guardado, `PUBLIC` y no archivado; si no, deshabilitado con el motivo. Al pulsarlo SHALL abrir en una pestaña nueva `https://www.linkedin.com/sharing/share-offsite/?url=` con la URL del perfil y el `via` del enlace `LINKEDIN_POST` que devuelve la API, y si la API falla SHALL cerrarla y mostrar el error.

#### Scenario: Compartir un perfil público
- **WHEN** se pulsa Compartir en LinkedIn en un perfil `PUBLIC` guardado
- **THEN** se abre una pestaña con `share-offsite` cuyo `url` es la URL absoluta del perfil con `?via=<código del enlace LinkedIn>`

#### Scenario: Perfil protegido
- **WHEN** el perfil es `PROTECTED`
- **THEN** el botón está deshabilitado y explica que publicaría el token

#### Scenario: Falla la API
- **WHEN** la API responde con error al pedir el enlace
- **THEN** la pestaña nueva se cierra y se muestra el error

### Requirement: Selección de skills y proyectos en el constructor
La pestaña Selección SHALL ofrecer Incluir y Excluir para cada skill, agrupadas por categoría en su orden y con un buscador por nombre, y para cada proyecto. SHALL escribir solo ids de skills y proyectos en los mismos `includeIds`/`excludeIds`, nunca ids de categoría. El buscador MUST NOT cambiar el borrador ni el preview. Cada categoría SHALL indicar cuántas de sus skills están incluidas o excluidas.

#### Scenario: Excluir una skill
- **WHEN** en un perfil con `filterTags: ["java"]` se excluye la skill Kotlin, que matchea por tag
- **THEN** el id de Kotlin queda en `excludeIds` y el preview muestra su categoría sin Kotlin

#### Scenario: Incluir una skill sin tags comunes
- **WHEN** se incluye React en un perfil cuyos tags no coinciden con ninguna skill de Frontend
- **THEN** el id de React queda en `includeIds` y el preview muestra la categoría Frontend con esa sola skill

#### Scenario: Excluir la última skill de una categoría
- **WHEN** se excluye la única skill que una categoría aporta al perfil
- **THEN** la categoría desaparece del preview

#### Scenario: Buscar una skill
- **WHEN** se escribe `kot` en el buscador de skills
- **THEN** solo se lista Kotlin dentro de su categoría, las demás categorías se ocultan y no se pide un preview nuevo

#### Scenario: Búsqueda sin resultados
- **WHEN** se escribe un texto que no coincide con ninguna skill
- **THEN** se indica que ninguna skill coincide y el borrador no cambia

#### Scenario: La búsqueda no ensucia la ficha
- **WHEN** solo se escribe en el buscador y se pulsa *Volver*
- **THEN** se navega sin el diálogo de cambios sin guardar

#### Scenario: Incluir un proyecto
- **WHEN** se incluye un proyecto visible que no comparte tags con el perfil
- **THEN** su id queda en `includeIds` y el preview lo muestra en la sección de proyectos

#### Scenario: Excluir un proyecto
- **WHEN** se excluye un proyecto que matchea por tag
- **THEN** su id queda en `excludeIds` y desaparece del preview

#### Scenario: Overrides guardados por seed o API
- **WHEN** se abre `ejemplo-overrides`, que trae Kotlin excluida y un proyecto incluido desde el seed
- **THEN** Kotlin muestra Excluir presionado, el proyecto muestra Incluir presionado y su categoría indica una skill excluida

### Requirement: Ítems ocultos y referencias huérfanas en la selección
Las experiencias, los proyectos y los repositorios ocultos SHALL listarse marcados como ocultos, con Incluir deshabilitado salvo para quitar una inclusión existente y Excluir habilitado. Los ids de `includeIds`/`excludeIds` sin ítem en las listas MUST conservarse al guardar; con las cuatro listas cargadas (experiencias, skills, proyectos y repositorios), la pestaña SHALL contarlos y ofrecer quitarlos del borrador.

#### Scenario: Proyecto oculto
- **WHEN** la lista de proyectos contiene uno con `visible: false` que no está incluido
- **THEN** se muestra con la insignia de oculto y su botón Incluir está deshabilitado con el motivo

#### Scenario: Quitar la inclusión de una experiencia oculta
- **WHEN** una experiencia oculta ya figura en `includeIds`
- **THEN** su botón Incluir está habilitado y presionado, y al pulsarlo el id sale de `includeIds`

#### Scenario: Referencias huérfanas
- **WHEN** el perfil guardado tiene en `excludeIds` un id que no corresponde a ninguna experiencia, skill, proyecto ni repositorio
- **THEN** la pestaña indica una referencia a un ítem que ya no existe y abrir la ficha no la marca con cambios sin guardar

#### Scenario: Quitar las referencias huérfanas
- **WHEN** se pulsa Quitar en el aviso de referencias huérfanas y se guarda
- **THEN** el `PATCH` lleva `includeIds` y `excludeIds` sin esos ids y conserva los demás

#### Scenario: Una lista no cargó
- **WHEN** la lista de proyectos responde con error
- **THEN** el bloque de proyectos muestra el error con reintento, no se informan referencias huérfanas y guardar no altera los ids existentes

#### Scenario: Un repositorio incluido no es huérfano
- **WHEN** el perfil guardado tiene en `includeIds` el id de un repositorio existente
- **THEN** la pestaña no lo cuenta como referencia huérfana

### Requirement: Contadores del preview en singular y plural
Los contadores del preview (experiencias, categorías de skills y proyectos) SHALL concordar en número con la cantidad: singular para 1 y plural para cualquier otra cantidad, incluido 0. Los contadores son parte del panel y SHALL seguir en español aunque el preview muestre el contenido en inglés.

#### Scenario: Un elemento de cada tipo
- **WHEN** el preview resuelve 1 experiencia, 1 categoría y 1 proyecto
- **THEN** el contador dice «1 experiencia · 1 categoría · 1 proyecto»

#### Scenario: Cero y varios
- **WHEN** el preview resuelve 2 experiencias, 3 categorías y 0 proyectos
- **THEN** el contador dice «2 experiencias · 3 categorías · 0 proyectos»

#### Scenario: Preview en inglés
- **WHEN** el preview muestra la pestaña EN y resuelve 1 proyecto
- **THEN** el contador sigue en español y dice «1 proyecto»

### Requirement: Descarga del JSON Resume en la pestaña Publicación
La pestaña **Publicación** SHALL ofrecer, junto a «Link público», «Descargar JSON Resume» con un enlace **ES** y otro **EN** a la exportación del panel por id. En un perfil sin guardar los enlaces MUST estar deshabilitados con «Guardá el perfil para exportarlo»; con cambios sin guardar SHALL verse «Se exporta la última versión guardada». La vista pública MUST NOT sumar un enlace de descarga.

#### Scenario: Perfil guardado
- **WHEN** el owner abre **Publicación** de un perfil guardado y pulsa **EN**
- **THEN** el navegador descarga `<slug>.en.resume.json` desde `/api/admin/curated-profiles/<id>/resume.json?locale=en`

#### Scenario: Perfil privado
- **WHEN** el perfil es `PRIVATE` y el owner pulsa **ES**
- **THEN** la descarga funciona igual, sin token en la URL

#### Scenario: Perfil nuevo
- **WHEN** el owner crea un perfil y todavía no lo guardó
- **THEN** los dos enlaces están deshabilitados y se ve «Guardá el perfil para exportarlo»

#### Scenario: Cambios sin guardar
- **WHEN** el owner edita el título sin guardar
- **THEN** se ve «Se exporta la última versión guardada» debajo de los enlaces

#### Scenario: Vista pública sin cambios
- **WHEN** se carga la vista pública de cualquier perfil
- **THEN** no hay enlace a `resume.json` y `npm run perf:budget` no cambia de tamaño por este change

### Requirement: Selección de repositorios en el constructor
La pestaña Selección SHALL ofrecer Incluir y Excluir para cada repositorio, mutuamente excluyentes, en los mismos `includeIds`/`excludeIds`. Si el preview trae exactamente 1 repositorio y `sections` no tiene `repositories`, SHALL avisar que la sección se muestra desde 2. El aviso de faltantes SHALL incluir la `description` de cada repositorio seleccionado.

#### Scenario: Incluir un repositorio
- **WHEN** se incluye un repositorio visible que no comparte tags con el perfil
- **THEN** su id queda en `includeIds` y el preview lo cuenta en `repositories`

#### Scenario: Excluir un repositorio
- **WHEN** se pulsa Excluir en un repositorio que figura en `includeIds`
- **THEN** su id sale de `includeIds`, entra en `excludeIds` y deja de estar en el preview

#### Scenario: Aviso del umbral
- **WHEN** se abre `ejemplo-renombrado`, que resuelve 1 repositorio
- **THEN** el bloque Repositorios muestra «La sección Repositorios se muestra desde 2; este perfil resuelve 1»

#### Scenario: Faltante de traducción en un repositorio
- **WHEN** el preview está en EN y un repositorio seleccionado no tiene `description.en`
- **THEN** la pestaña Publicación lista ese repositorio entre los faltantes

### Requirement: Acceso a la creación desde una vacante
El encabezado de `/admin/perfiles` SHALL ofrecer, junto a **Nuevo perfil**, el botón **Desde una vacante**, que lleva a `/admin/perfiles/desde-vacante`. Esa pantalla SHALL mantener activo el ítem **Perfiles curados** de la navegación, que no suma ítems, y el borrador creado SHALL abrirse en la ficha de siempre.

#### Scenario: Botón en Perfiles curados
- **WHEN** el owner pulsa **Desde una vacante** en la lista de perfiles
- **THEN** llega a `/admin/perfiles/desde-vacante` y la navegación sigue marcando **Perfiles curados**

#### Scenario: El borrador se edita en el constructor
- **WHEN** el owner crea un borrador desde una vacante
- **THEN** se abre su ficha en `/admin/perfiles/{id}` con los `filterTags` elegidos y el preview correspondiente

#### Scenario: La navegación no crece
- **WHEN** se renderiza el panel
- **THEN** la barra de navegación tiene los mismos nueve ítems que antes del change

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

### Requirement: Búsqueda, filtro y agrupación de perfiles
`/admin/perfiles` SHALL buscar por título (ES y EN), slug, tipo de rol y tecnología destacada, con **Mostrar** (`?estado=activos|archivados|todos`, *Activos* por defecto). El Switch «Agrupar por tipo de rol» (`?agrupar=rol`) SHALL agrupar por tipo de rol en orden de primera aparición, con «Sin tipo de rol» primero, un `h2` con nombre y cantidad por grupo y sin grupos vacíos. Sin agrupar, el orden SHALL ser el de la API.

#### Scenario: Buscar por tipo de rol
- **WHEN** se busca «fullstack»
- **THEN** se listan los perfiles con tipo de rol *Fullstack* y ningún otro

#### Scenario: Buscar por slug
- **WHEN** se busca «dirigido»
- **THEN** se lista solo `ejemplo-dirigido`

#### Scenario: Agrupar
- **WHEN** se activa «Agrupar por tipo de rol» con los perfiles activos del ejemplo
- **THEN** la URL lleva `?agrupar=rol`, el primer grupo es «Sin tipo de rol · 1» con `all` y hay un grupo «Backend · 2»

#### Scenario: Agrupar con búsqueda
- **WHEN** con `?agrupar=rol` se busca «backend»
- **THEN** solo se pinta el grupo «Backend» y no hay encabezados de grupos sin filas

#### Scenario: Desactivar la agrupación
- **WHEN** se apaga el Switch
- **THEN** la URL queda sin `agrupar` y la lista vuelve al orden de la API, sin encabezados de grupo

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

### Requirement: Borrador recuperable después del vencimiento de la sesión
Si con cambios sin guardar se elige **Ir al login** en la reautenticación, la ficha SHALL dejar su borrador en un store en memoria del panel. Al volver a abrir el mismo perfil (o un perfil nuevo) en la pestaña, SHALL ofrecer **Recuperar** o **Descartar** en `role="status"` y avisar si el perfil cambió desde entonces. MUST NOT usar `localStorage`, `sessionStorage` ni IndexedDB.

#### Scenario: Recuperar
- **WHEN** con el título editado se elige **Ir al login**, se vuelve a entrar y la app vuelve a `/admin/perfiles/{id}`
- **THEN** aparece «Hay cambios sin guardar de las HH:MM…» y **Recuperar** pone el título editado, con la barra en «Cambios sin guardar»

#### Scenario: Descartar
- **WHEN** en ese aviso se pulsa **Descartar**
- **THEN** la ficha muestra lo guardado, el aviso desaparece y no vuelve a aparecer al reabrir el perfil

#### Scenario: El perfil cambió después
- **WHEN** el `updatedAt` del perfil es distinto del que tenía al guardarse la copia
- **THEN** el aviso suma «El perfil cambió después; si recuperás y guardás, esos cambios se reemplazan»

#### Scenario: Sin cambios no hay copia
- **WHEN** sin cambios sin guardar se elige **Ir al login** y se vuelve a la ficha
- **THEN** no aparece el aviso de recuperación

#### Scenario: Volver a entrar desde el diálogo no necesita copia
- **WHEN** con cambios se vuelve a entrar desde el diálogo sin salir de la ficha
- **THEN** el borrador sigue en pantalla y no aparece el aviso de recuperación

#### Scenario: La copia no sobrevive a una recarga
- **WHEN** después de **Ir al login** se recarga la pestaña, se entra y se abre el perfil
- **THEN** no aparece el aviso de recuperación

#### Scenario: Cerrar sesión borra la copia
- **WHEN** con una copia pendiente se cierra la sesión desde el menú **Cuenta**, se vuelve a entrar y se abre el perfil
- **THEN** no aparece el aviso de recuperación

#### Scenario: Guardar borra la copia
- **WHEN** se recupera el borrador y se guarda con éxito, y después se vuelve a abrir el perfil
- **THEN** no aparece el aviso de recuperación

#### Scenario: Sin almacenamiento del navegador
- **WHEN** se guarda la copia del borrador
- **THEN** `localStorage` y `sessionStorage` no cambian

### Requirement: Borrar un perfil curado muestra lo que se pierde
El borrado de un perfil curado SHALL detallar sus visitas registradas, sus enlaces de seguimiento activos y las postulaciones que quedan sin perfil vinculado, omitiendo las cifras en cero, con datos de `GET …/share-links` y `GET /api/admin/applications` pedidos al abrir. Si el perfil no está archivado SHALL ofrecer **Archivar en su lugar**, que lo archiva sin otra confirmación y nunca llama al `DELETE`.

#### Scenario: Perfil con enlaces y postulaciones
- **WHEN** se abre el borrado de un perfil con 12 visitas, 2 enlaces activos, 1 revocado y 1 postulación vinculada
- **THEN** el diálogo dice «Se pierden 12 visitas registradas y 2 enlaces de seguimiento activos; 1 postulación queda sin perfil vinculado.»

#### Scenario: Archivar en su lugar
- **WHEN** en el borrado de *ejemplo-dirigido* se pulsa **Archivar en su lugar**
- **THEN** se envía `POST /api/admin/curated-profiles/<id>/archive`, ningún `DELETE`, se avisa «<título> quedó archivado.» y con **Mostrar** en *Activos* la fila sale de la lista

#### Scenario: Ya archivado
- **WHEN** se abre el borrado de un perfil archivado
- **THEN** no aparece **Archivar en su lugar**

#### Scenario: Los datos extra fallan
- **WHEN** `GET /api/admin/applications` responde 500 con el diálogo abierto
- **THEN** el diálogo dice «No se pudo comprobar los enlaces y las postulaciones.» y **Borrar** queda habilitado

### Requirement: Registrar la postulación desde Publicación
La pestaña Publicación SHALL ofrecer **Registrar postulación**, un enlace a `/admin/postulaciones?nueva=1&perfil={id}` del perfil guardado. Sin perfil guardado SHALL estar deshabilitado con «Guardá el perfil primero para registrar una postulación.». Con cambios sin guardar, la navegación SHALL pasar por el aviso de borrador sin guardar.

#### Scenario: Perfil guardado
- **WHEN** en `/admin/perfiles/{id}?tab=publicacion` se pulsa **Registrar postulación**
- **THEN** se navega a `/admin/postulaciones?nueva=1&perfil={id}` con el perfil elegido y la casilla «Crear enlace de seguimiento» marcada

#### Scenario: Perfil nuevo
- **WHEN** se abre Publicación de un perfil que todavía no se guardó
- **THEN** **Registrar postulación** está deshabilitado y su descripción es «Guardá el perfil primero para registrar una postulación.»

#### Scenario: Cambios sin guardar
- **WHEN** hay cambios sin guardar y se pulsa **Registrar postulación**
- **THEN** aparece «Tenés cambios sin guardar» y **Seguir editando** conserva el borrador sin navegar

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

### Requirement: Semáforo de salud en Perfiles
Cada fila no archivada de `/admin/perfiles` SHALL mostrar el nivel de `GET /api/admin/consistency/curated-profiles` con ícono y texto («Listo», «Con avisos» o «Con errores»), con los conteos en su nombre accesible y un enlace a `/admin/perfiles/{id}?tab=publicacion`. La lista SHALL pedir la salud una sola vez. Si la salud no carga, la lista SHALL verse igual, sin semáforo ni error.

#### Scenario: Perfil con avisos
- **WHEN** la salud de `ejemplo-dirigido` es `warning` con 1 aviso y 2 sugerencias
- **THEN** su fila muestra «Con avisos» con un ícono y un enlace de nombre «Salud de ejemplo-dirigido: con avisos, 1 aviso y 2 sugerencias», que lleva a `/admin/perfiles/<id>?tab=publicacion`

#### Scenario: Perfil listo
- **WHEN** la salud de un perfil es `ok`
- **THEN** su fila muestra «Listo»

#### Scenario: Archivado sin semáforo
- **WHEN** se eligen los archivados en **Mostrar**
- **THEN** sus filas no muestran semáforo

#### Scenario: La salud falla
- **WHEN** `GET /api/admin/consistency/curated-profiles` responde 500
- **THEN** la lista se ve con todos sus perfiles, sin semáforos y sin mensaje de error

#### Scenario: Una sola petición
- **WHEN** se abre `/admin/perfiles` con 14 perfiles
- **THEN** se hace un solo `GET /api/admin/consistency/curated-profiles` y ningún pedido de salud por fila

### Requirement: Panel Antes de publicar en Publicación
La pestaña Publicación de un perfil guardado y no archivado SHALL mostrar «Antes de publicar» con el nivel, los conteos, los faltantes por idioma, las visitas de 30 días, los enlaces activos y cada hallazgo con su mensaje y **Abrir**. Los faltantes de un idioma SHALL agruparse en una entrada. MUST NOT impedir guardar, publicar ni copiar el link. Con cambios sin guardar SHALL aclarar que refleja lo guardado.

#### Scenario: Hallazgo de la selección
- **WHEN** el panel muestra un `curated.unmatched-filter-tag` y se pulsa su **Abrir**
- **THEN** la URL pasa a `?tab=seleccion`, se ve la pestaña Selección y el borrador conserva sus cambios

#### Scenario: Hallazgo de una experiencia
- **WHEN** se pulsa **Abrir** en un hallazgo de la experiencia `exp1`
- **THEN** se navega a `/admin/experiencias?editar=exp1`

#### Scenario: Faltantes agrupados
- **WHEN** la salud tiene 3 `i18n.missing-translation` en inglés
- **THEN** el panel muestra una entrada «Faltan 3 textos en inglés» que se despliega con los 3 hallazgos, cada uno con su **Abrir**

#### Scenario: Perfil sin guardar
- **WHEN** se abre Publicación de un perfil nuevo que todavía no se guardó
- **THEN** se ve «Guardá el perfil para revisar su salud.» y no se pide la salud

#### Scenario: Cambios sin guardar
- **WHEN** el borrador tiene cambios
- **THEN** el panel muestra «Refleja lo último guardado. Guardá para volver a revisar.»

#### Scenario: Después de guardar
- **WHEN** se quita el tag sin coincidencias y se guarda
- **THEN** la salud se vuelve a pedir sin recargar y el hallazgo desaparece

#### Scenario: Publicar con avisos
- **WHEN** la salud es `warning` y se pulsa Guardar con visibilidad `PUBLIC`
- **THEN** la operación se completa y Copiar el link sigue habilitado

#### Scenario: Error al revisar
- **WHEN** el detalle de salud responde 500
- **THEN** el panel muestra «No se pudo revisar la salud del perfil.» con **Reintentar** y el resto de la pestaña funciona

### Requirement: Bloque Actividad en la pestaña Publicación
Para un perfil guardado, Publicación SHALL mostrar después de **Enlaces de seguimiento** el bloque «Actividad · últimos 30 días»: las visitas de personas con la comparación del Dashboard, las aperturas por enlace del rango con una fila «Sin enlace» y **Ver en el Dashboard** (`/admin?perfil=<id>`). SHALL usar el agregado con `profileId` y el rango de 30 días del Dashboard, mirar lo guardado y no hacer peticiones con el perfil sin guardar.

#### Scenario: Perfil con visitas
- **WHEN** se abre Publicación de un perfil guardado y la API devuelve `total: 7`, `previous.total: 3` y `byShareLink` con «Acme» 4
- **THEN** el bloque muestra 7 visitas, «+4 frente a los 30 días anteriores (3)», «Acme» con 4, «Sin enlace» con 3 y **Ver en el Dashboard** enlaza a `/admin?perfil=<id>`

#### Scenario: Misma consulta que el Dashboard
- **WHEN** se abre `/admin?perfil=<id>` con el rango por defecto y después la pestaña Publicación de ese perfil dentro de los 5 minutos
- **THEN** el bloque se muestra con los datos ya pedidos y no sale una petición nueva a `/api/admin/analytics/views`

#### Scenario: Sin visitas
- **WHEN** la API devuelve `total: 0` para el perfil
- **THEN** el bloque dice «Nadie abrió este perfil en los últimos 30 días.» y mantiene **Ver en el Dashboard**

#### Scenario: Perfil sin guardar
- **WHEN** se abre Publicación en un perfil nuevo sin guardar
- **THEN** el bloque dice «Guardá el perfil para ver su actividad.» y no se llama a `/api/admin/analytics/views`

#### Scenario: Solo al abrir la pestaña
- **WHEN** se abre el constructor en la pestaña Identidad
- **THEN** no se llama a `/api/admin/analytics/views` hasta que se abre Publicación

#### Scenario: Cambios sin guardar
- **WHEN** con el bloque cargado se edita el título del perfil sin guardar
- **THEN** el bloque no cambia ni pide datos de nuevo

#### Scenario: Falla la consulta
- **WHEN** `/api/admin/analytics/views` responde 500
- **THEN** el bloque muestra un error con **Reintentar** y el resto de la pestaña y la barra de acciones siguen operativos

### Requirement: Vacante de origen en Publicación
Si el perfil guardado tiene `sourceJobPostingId`, la pestaña Publicación SHALL mostrar «Creado desde la vacante *título*», un enlace a `/admin/perfiles/desde-vacante?vacante={id}`, y **Registrar postulación** SHALL navegar a `/admin/postulaciones?nueva=1&perfil={id}&vacante={sourceJobPostingId}`. Si la vacante responde 404, la línea MUST NOT mostrarse. Sin vínculo, Publicación SHALL quedar como antes.

#### Scenario: Perfil creado desde una vacante
- **WHEN** se abre `/admin/perfiles/{id}?tab=publicacion` de un perfil creado desde la vacante «Tech Lead Java en Acme Ejemplo»
- **THEN** se ve «Creado desde la vacante Tech Lead Java en Acme Ejemplo», que lleva a `/admin/perfiles/desde-vacante?vacante={vid}`

#### Scenario: Registrar con la vacante
- **WHEN** en ese perfil se pulsa **Registrar postulación**
- **THEN** se navega a `/admin/postulaciones?nueva=1&perfil={id}&vacante={vid}` y el diálogo muestra la empresa, el puesto y el perfil precargados

#### Scenario: Vacante borrada
- **WHEN** la vacante de origen responde 404
- **THEN** Publicación no muestra la línea de la vacante

#### Scenario: Perfil sin vacante
- **WHEN** se abre Publicación de un perfil creado a mano
- **THEN** no hay línea de vacante y **Registrar postulación** navega a `/admin/postulaciones?nueva=1&perfil={id}`

### Requirement: Proponer traducción desde el aviso de faltantes
El aviso de faltantes SHALL mostrar **Proponer traducción** solo si `GET /api/admin/ai/usage` responde `enabled: true`, el preview está en EN, ya cargó y hay faltantes. Con la IA apagada, la consulta cargando o con error, el botón MUST NOT renderizarse y el aviso SHALL quedar igual que antes. Con cambios sin guardar o el tope agotado, SHALL estar deshabilitado con su motivo.

#### Scenario: IA apagada
- **WHEN** el preview está en EN con faltantes y el uso de IA responde `enabled: false`
- **THEN** no existe ningún botón «Proponer traducción» y el texto del aviso es el mismo que sin el change

#### Scenario: IA encendida
- **WHEN** el preview está en EN con faltantes y el uso responde `enabled: true` con `state: "OK"`
- **THEN** aparece **Proponer traducción** habilitado

#### Scenario: Preview en español
- **WHEN** el preview está en ES, aunque la IA esté encendida
- **THEN** no hay botón

#### Scenario: Cambios sin guardar
- **WHEN** el constructor tiene cambios sin guardar
- **THEN** el botón está deshabilitado y su descripción accesible dice «Guardá los cambios para proponer traducciones»

#### Scenario: Tope agotado
- **WHEN** el uso responde `state: "EXHAUSTED"`
- **THEN** el botón está deshabilitado con «Se alcanzó el tope de IA del mes»

### Requirement: Costo estimado antes de proponer
Al abrir, el diálogo de traducción SHALL pedir la estimación y mostrar «Hasta {x} USD por 2 muestras», lo que queda del tope y los ítems omitidos con su motivo, antes de cualquier llamada facturable. **Proponer** SHALL quedar deshabilitado si la estimación no entra en el tope. Con más de 25 faltantes, SHALL proponer los primeros 25 y decirlo.

#### Scenario: Estimación a la vista
- **WHEN** se abre el diálogo con tres faltantes
- **THEN** se ve «Hasta» seguido del monto en USD y «por 2 muestras», y todavía no salió ningún `POST`

#### Scenario: No alcanza el tope
- **WHEN** la estimación responde `fits: false`
- **THEN** **Proponer** está deshabilitado con «No alcanza el tope del mes»

#### Scenario: Ya propuesto
- **WHEN** la estimación responde `cachedSamples: 2`
- **THEN** el diálogo dice «Sin costo: estas propuestas ya están guardadas»

### Requirement: Aplicar una propuesta de traducción campo por campo
El diálogo SHALL mostrar por ítem el original, la propuesta editable (las dos como opciones si hay empate) y los avisos del juez como texto. **Aplicar** SHALL escribir solo ese campo por su `PATCH` existente, o por el `PUT` del perfil base, con `{ es, en }`. Después SHALL refrescar el preview y el aviso. MUST NOT haber «Aplicar todas» ni escrituras sin una acción del owner.

#### Scenario: Aplicar un resumen
- **WHEN** se aplica la propuesta del resumen de una experiencia
- **THEN** sale un solo `PATCH /api/admin/experiences/{id}` con `summary: { es, en }`, el ítem dice «Aplicado» y el aviso cuenta un faltante menos

#### Scenario: Empate
- **WHEN** un ítem llega con `outcome: "tie"`
- **THEN** se ven «Muestra 1» y «Muestra 2» en un grupo de opciones, y elegir una carga su texto en el campo editable

#### Scenario: Aviso del juez
- **WHEN** la candidata no conserva `2019`
- **THEN** junto a ella se lee «Revisá las cifras» con `2019`, y se puede editar y aplicar igual

#### Scenario: Perfil base
- **WHEN** se aplica el `headline` del perfil base
- **THEN** sale un `GET /api/admin/profile` y un `PUT /api/admin/profile` que cambia solo `headline.en`

#### Scenario: Proponer no escribe
- **WHEN** se propone y se cierra el diálogo sin aplicar
- **THEN** no salió ningún `PATCH` ni `PUT`
