# admin-content-management Specification

## Purpose
Editar el contenido del portafolio sin tocar la base ni `curl`: experiencias y skills, con sus textos en los dos idiomas y feedback claro de cada operación.

## Requirements

### Requirement: Listado de experiencias
`/admin/experiencias` SHALL listar todas las experiencias de `GET /api/admin/experiences` (incluidas las ocultas) mostrando empresa, rol en español, período, orden, visibilidad y tags, en el orden canónico (`startDate` desc, `order` asc). Las ocultas SHALL distinguirse visualmente.

#### Scenario: Listado
- **WHEN** la API devuelve 15 experiencias, una de ellas con `visible: false`
- **THEN** se listan las 15 y la oculta aparece marcada como no visible

#### Scenario: Error de carga
- **WHEN** la API falla
- **THEN** se muestra un mensaje de error con acción de reintentar

### Requirement: Alta y edición de experiencias
El formulario SHALL permitir editar `company`, `role` (ES/EN), `startDate`, `endDate`, `current`, `location`, `summary` (ES/EN), `highlights` (lista, ES/EN), `technologies`, `tags`, `sector`, `order` y `visible`; SHALL validar en cliente los campos obligatorios (`company`, `role.es`, `startDate`, `location`, `summary.es`) antes de enviar, y guardar con `POST` o `PATCH` según corresponda. Marcar `current` SHALL vaciar y deshabilitar `endDate`.

#### Scenario: Crear
- **WHEN** se completa el formulario y se guarda
- **THEN** se envía `POST /api/admin/experiences` con el cuerpo bilingüe, se muestra un aviso de éxito y la nueva experiencia aparece en el listado

#### Scenario: Editar
- **WHEN** se abre una experiencia existente, se cambia el rol en inglés y se guarda
- **THEN** se envía `PATCH /api/admin/experiences/{id}` con el campo modificado y el listado refleja el cambio

#### Scenario: Validación
- **WHEN** se intenta guardar sin empresa y sin el rol en español
- **THEN** no se llama a la API y ambos campos muestran su mensaje de error

#### Scenario: Actual
- **WHEN** se marca `current`
- **THEN** `endDate` queda vacío y deshabilitado, y el cuerpo enviado lleva `endDate: null`

### Requirement: Borrado con confirmación
Borrar una experiencia, una categoría o una skill SHALL pedir confirmación explícita indicando qué se va a borrar, y solo entonces llamar al `DELETE`. Cancelar MUST NOT llamar a la API.

#### Scenario: Confirmar
- **WHEN** se pulsa borrar y se confirma
- **THEN** se llama a `DELETE /api/admin/experiences/{id}` y la fila desaparece del listado

#### Scenario: Cancelar
- **WHEN** se pulsa borrar y se cancela
- **THEN** no se llama a la API y la fila sigue en el listado

### Requirement: Gestión de skills por categoría
`/admin/skills` SHALL listar las categorías de `GET /api/admin/skill-categories` con sus skills, y permitir: crear y editar categorías (nombre ES/EN, orden), crear y editar skills (nombre, tags, orden y categoría, elegida de la lista) y borrar ambas. Mover una skill SHALL enviar `categoryId` en el `PATCH` solo si la categoría cambió; un alta MUST NOT enviarlo en el cuerpo. Borrar una categoría SHALL advertir que también borra sus skills.

#### Scenario: Crear skill
- **WHEN** se agrega una skill a una categoría
- **THEN** se llama a `POST /api/admin/skill-categories/{categoryId}/skills` y la skill aparece bajo esa categoría

#### Scenario: Editar skill
- **WHEN** se cambian los tags de una skill
- **THEN** se llama a `PATCH /api/admin/skills/{id}` y los nuevos tags se muestran

#### Scenario: Aviso al borrar una categoría
- **WHEN** se pide borrar una categoría con 4 skills
- **THEN** la confirmación advierte que se borrarán también sus 4 skills

#### Scenario: Mover una skill de categoría
- **WHEN** se edita la skill Docker de *Backend*, se elige la categoría *DevOps* y se guarda
- **THEN** se llama a `PATCH /api/admin/skills/{id}` con `categoryId` de *DevOps* y la skill aparece bajo *DevOps* y no bajo *Backend*

#### Scenario: Editar sin cambiar la categoría
- **WHEN** se cambian solo los tags de una skill y se guarda
- **THEN** el cuerpo del `PATCH` no incluye `categoryId`

#### Scenario: Alta en otra categoría
- **WHEN** se pulsa **Skill** en la tarjeta *Backend*, se elige *DevOps* en **Categoría** y se guarda
- **THEN** se llama a `POST /api/admin/skill-categories/{id de DevOps}/skills` con un cuerpo sin `categoryId`

#### Scenario: Cambiar la categoría cuenta como cambio
- **WHEN** solo se cambia la categoría en el diálogo y se pulsa *Escape*
- **THEN** aparece el aviso de cambios sin guardar

### Requirement: Campos bilingües y listas
Los campos traducibles SHALL editarse con pestañas ES/EN sobre el mismo campo, siendo `es` obligatorio y `en` opcional; los campos de lista (`technologies`, `tags`, `sector`, `highlights`) SHALL editarse como elementos individuales que se agregan y se quitan, sin pedirle al usuario que escriba JSON ni separadores.

#### Scenario: Traducción opcional
- **WHEN** se guarda una experiencia con `summary.es` y sin `summary.en`
- **THEN** la petición se envía sin `en` y la vista pública en inglés cae al español

#### Scenario: Editar una lista
- **WHEN** se agrega la tecnología "Kafka" y se quita "jQuery"
- **THEN** el cuerpo enviado incluye "Kafka" y no incluye "jQuery"

### Requirement: Feedback de cada operación
Toda operación de escritura SHALL mostrar un aviso de éxito o de error y, al terminar con éxito, refrescar los datos afectados. Mientras la operación está en curso, el control que la disparó SHALL quedar deshabilitado.

#### Scenario: Error del servidor
- **WHEN** un `PATCH` responde 400 con un mensaje de validación
- **THEN** se muestra ese mensaje, el formulario conserva lo escrito y no se cierra

### Requirement: Administración del perfil base
`GET /api/admin/profile` SHALL devolver el perfil base con sus campos bilingües **crudos** (sin resolver locale), y `PUT /api/admin/profile` SHALL reemplazarlo por completo. Ninguna de las dos rutas SHALL recibir un id: `Profile` es un singleton.

#### Scenario: Editar el titular y verlo en el sitio
- **WHEN** se hace `PUT /api/admin/profile` cambiando `headline` y se abre la home
- **THEN** el hero muestra el titular nuevo sin haber corrido `seed`

#### Scenario: Campos bilingües crudos
- **WHEN** se hace `GET /api/admin/profile`
- **THEN** `headline` y `summary` llegan como objetos `{ es, en }`, no como string resuelto

#### Scenario: La disponibilidad llega al hero
- **WHEN** se cambia la fecha de inicio de disponibilidad y se abre un perfil curado
- **THEN** el badge del hero refleja el valor nuevo en el idioma activo

### Requirement: Validación del reemplazo del perfil base
El DTO del `PUT` SHALL exigir `fullName`, `headline`, `summary`, `email` y `location`, y SHALL aceptar `phone`, `timezone`, `yearsOfExperience` y los tres campos de disponibilidad (modalidad, tipo de contrato, fecha de inicio) como opcionales. Un payload con campos desconocidos MUST responder 400, nunca ignorarlos en silencio ni borrar lo que no se mandó por omisión no declarada.

#### Scenario: Payload con campo desconocido
- **WHEN** se hace `PUT` con una propiedad que no está en el DTO
- **THEN** responde 400 y el perfil queda sin cambios

#### Scenario: Obligatorio vacío
- **WHEN** se hace `PUT` con `email` vacío
- **THEN** responde 400 y el perfil conserva su email anterior

### Requirement: Administración de idiomas, enlaces sociales, formación y proyectos
El backoffice SHALL exponer el juego completo de administración para `Language`, `SocialLink`, `Education`, `Certification` y `Project`, siguiendo el mismo contrato que experiencias: listado crudo que **incluye los no visibles**, creación, detalle, edición parcial y borrado, todos autenticados y con validación de whitelist.

El listado crudo MUST devolver los campos bilingües sin resolver y MUST incluir `visible` y `order`, para que el panel pueda administrarlos.

#### Scenario: Crear un proyecto con su enlace
- **WHEN** se crea un `Project` con `url` y se abre un perfil curado cuyos `filterTags` intersectan sus tags
- **THEN** el proyecto aparece en la sección de proyectos con su enlace

#### Scenario: Ocultar sin borrar
- **WHEN** una certificación se marca `visible: false`
- **THEN** desaparece de la vista pública y sigue apareciendo en el listado del panel

#### Scenario: Listado crudo incluye ocultos
- **WHEN** se pide `GET /api/admin/education` con una formación oculta
- **THEN** figura en la respuesta con `visible: false`

#### Scenario: Borrado con confirmación
- **WHEN** se borra un enlace social desde el panel
- **THEN** se pide confirmación y, al aceptar, desaparece de la vista pública

#### Scenario: Campos desconocidos rechazados
- **WHEN** se hace `POST` de cualquiera de las cinco entidades con un campo fuera del DTO
- **THEN** responde 400

### Requirement: El panel agrupa el contenido por frecuencia de cambio
El backoffice SHALL ofrecer `/admin/portada` (perfil base, contacto, disponibilidad e idiomas), `/admin/formacion` (educación y certificaciones) y `/admin/proyectos` (proyectos, repositorios destacados y enlaces sociales). La página de portada SHALL mostrar una vista previa del hero resuelta por el backend antes de guardar.

#### Scenario: Previsualizar antes de guardar
- **WHEN** se edita el titular en `/admin/portada` sin guardar
- **THEN** la vista previa del hero muestra el texto nuevo y el perfil publicado sigue con el anterior

#### Scenario: Navegación completa
- **WHEN** se abre el panel
- **THEN** la navegación ofrece Dashboard, Portada, Experiencias, Skills, Formación, Proyectos y Perfiles curados

#### Scenario: Repositorios dentro de Proyectos
- **WHEN** se abre `/admin/proyectos`
- **THEN** la página muestra los bloques Proyectos, Repositorios y Enlaces, en ese orden

### Requirement: La Portada avisa antes de descartar cambios sin guardar
Mientras el formulario de la Portada muestra "Cambios sin guardar", la página SHALL pedir confirmación antes de salir, con el mismo diálogo y el mismo aviso nativo que el constructor de perfiles curados. Cambiar solo la query de la URL (el `?lang=` de la vista previa) MUST NOT contar como salir. Un guardado exitoso SHALL dejar la página limpia.

#### Scenario: Ir a otra sección con cambios
- **WHEN** se edita el titular de la Portada y se elige *Experiencias* en el menú lateral
- **THEN** aparece el diálogo de cambios sin guardar y la ruta sigue siendo `/admin/portada`

#### Scenario: Cambiar el idioma de la vista previa
- **WHEN** hay cambios sin guardar y se cambia el idioma de la vista previa
- **THEN** no aparece el diálogo, la URL cambia su `?lang=` y el borrador se conserva

#### Scenario: Recargar con cambios
- **WHEN** hay cambios sin guardar y se dispara `beforeunload`
- **THEN** el evento queda cancelado (`defaultPrevented`)

#### Scenario: Guardar limpia la página
- **WHEN** se guarda con éxito y se navega a otra sección
- **THEN** no aparece el diálogo

### Requirement: Los formularios en diálogo avisan antes de descartar cambios
Los formularios en diálogo del panel (experiencia, categoría, skill, formación, certificación, proyecto, enlace social e idioma) SHALL pedir confirmación, con *Seguir editando* y *Descartar*, al intentar cerrarlos con cambios sin guardar por *Cancelar*, *Escape*, un clic fuera o la X. Sin cambios MUST cerrarse directo. El cierre que sigue a un guardado exitoso MUST NOT pedir confirmación. Con el diálogo abierto y con cambios, recargar SHALL disparar el aviso nativo.

#### Scenario: Escape con cambios
- **WHEN** se edita la empresa de una experiencia y se pulsa *Escape*
- **THEN** aparece el aviso de cambios sin guardar y el formulario sigue abierto con la empresa editada

#### Scenario: Clic fuera o la X con cambios
- **WHEN** se edita el nombre de una skill y se hace clic fuera del diálogo, o en la X
- **THEN** aparece el aviso y el formulario sigue abierto

#### Scenario: Cancelar con cambios
- **WHEN** se edita el nivel de un idioma y se pulsa *Cancelar*
- **THEN** aparece el aviso y el formulario sigue abierto

#### Scenario: Seguir editando
- **WHEN** en el aviso se elige *Seguir editando*
- **THEN** el aviso se cierra y el formulario sigue abierto con los valores editados

#### Scenario: Descartar
- **WHEN** en el aviso se elige *Descartar*
- **THEN** el formulario se cierra, no se envió ninguna petición de guardado y al reabrir la ficha muestra los valores guardados

#### Scenario: Sin cambios cierra directo
- **WHEN** se abre la edición de una certificación y se pulsa *Cancelar*, *Escape* o la X sin tocar nada
- **THEN** el formulario se cierra sin aviso

#### Scenario: Guardar cierra sin aviso
- **WHEN** se guarda con éxito un proyecto editado
- **THEN** el formulario se cierra sin aviso

#### Scenario: Un guardado fallido sigue con cambios
- **WHEN** guardar un enlace social responde 400 y se pulsa *Escape*
- **THEN** aparece el aviso de cambios sin guardar

#### Scenario: Recargar con un formulario abierto
- **WHEN** un formulario en diálogo tiene cambios y se dispara `beforeunload`
- **THEN** el evento queda cancelado (`defaultPrevented`); con el formulario cerrado o sin cambios, no

### Requirement: Qué cuenta como cambio en un formulario en diálogo
Un formulario en diálogo SHALL tener cambios cuando el cuerpo que enviaría *Guardar* difiere del que resulta de sus valores al abrirse (los de la ficha, o los vacíos en un alta). Lo que el guardado recorta (espacios al borde) MUST NOT contar. En un enlace social, el texto de `stats` SHALL compararse recortado, porque un JSON inválido no llega al cuerpo. Lo escrito en un campo de chips sin agregarlo MUST NOT contar.

#### Scenario: Volver al valor original
- **WHEN** se cambia el título de una formación y se lo vuelve a escribir igual que estaba, y se pulsa *Escape*
- **THEN** el formulario se cierra sin aviso

#### Scenario: Espacios al borde
- **WHEN** solo se agrega un espacio al final del nombre de un proyecto y se pulsa *Cancelar*
- **THEN** el formulario se cierra sin aviso

#### Scenario: Alta sin tocar nada
- **WHEN** se abre *Nueva categoría* y se cierra sin escribir
- **THEN** el formulario se cierra sin aviso

#### Scenario: Estadísticas inválidas
- **WHEN** en un enlace social sin estadísticas se escribe un JSON inválido en `stats` y se pulsa *Escape*
- **THEN** aparece el aviso de cambios sin guardar

### Requirement: Nivel del idioma bilingüe en la administración
`POST` y `PATCH /api/admin/languages` SHALL recibir `level` como texto bilingüe `{ es, en? }`, con `es` no vacío; un `level` string, nulo o sin `es` MUST responder 400 sin escribir. El listado y el detalle crudos SHALL devolver `level` sin resolver: `{ es, en }`, o el string de un dato legado. Un `PATCH` con `level` SHALL reemplazar el objeto completo.

#### Scenario: Crear un idioma con su nivel en los dos idiomas
- **WHEN** se hace `POST /api/admin/languages` con `level: { es: "Avanzado", en: "Advanced" }`
- **THEN** responde 201, `GET /api/admin/languages` lo devuelve con ese `level` y `GET /api/profile?lang=en` lo muestra como `"Advanced"`

#### Scenario: Nivel como string
- **WHEN** se hace `POST /api/admin/languages` con `level: "B2"`
- **THEN** responde 400 nombrando `level` y no se crea ningún idioma

#### Scenario: Español vacío
- **WHEN** se hace `PATCH /api/admin/languages/{id}` con `level: { es: " ", en: "Advanced" }`
- **THEN** responde 400 y el idioma conserva su nivel anterior

#### Scenario: Reemplazo completo
- **WHEN** un idioma tiene `level: { es: "Nativo", en: "Native" }` y se hace `PATCH` con `level: { es: "Bilingüe" }`
- **THEN** su `level` queda `{ es: "Bilingüe" }`, sin `en`

#### Scenario: Legado en el listado crudo
- **WHEN** un idioma tiene `level` guardado como el string `"C1"` y se pide `GET /api/admin/languages`
- **THEN** su `level` llega como `"C1"`

### Requirement: Edición del nivel en ES y EN desde la Portada
El formulario de idiomas de `/admin/portada` SHALL editar el nivel con pestañas ES/EN sobre el mismo campo, con `es` obligatorio y `en` opcional, como `detail`. Un nivel legado SHALL cargarse en ES con EN vacío. El listado SHALL mostrar el nivel en español. Abrir y cerrar sin tocar nada MUST NOT contar como cambio.

#### Scenario: Guardar y releer los dos idiomas
- **WHEN** se edita el inglés del nivel de un idioma a "Native", se guarda y se reabre la ficha
- **THEN** la petición lleva `level: { es: "Nativo", en: "Native" }` y la ficha muestra "Nativo" en ES y "Native" en EN

#### Scenario: Español obligatorio
- **WHEN** se intenta guardar un idioma con el nivel en inglés y sin el español
- **THEN** no se llama a la API y aparece "El nombre y el nivel son obligatorios"

#### Scenario: Inglés opcional
- **WHEN** se guarda un idioma con el nivel solo en español
- **THEN** la petición lleva `level` sin la clave `en`

#### Scenario: Nivel legado
- **WHEN** se abre un idioma cuyo `level` es el string `"C1"`
- **THEN** la pestaña ES muestra "C1", la EN está vacía y cerrar sin tocar nada no muestra el aviso de cambios sin guardar

### Requirement: Credencial de una certificación en la API del panel
La creación y la edición de una certificación SHALL aceptar `verificationUrl` (URL absoluta https, hasta 2048 caracteres), `credentialId` (hasta 100 caracteres) y `expiresAt` (`AAAA-MM` o `AAAA`, con año no anterior a `year`), todos opcionales. `null` o vacío MUST quitar el valor y la clave ausente en `PATCH` no lo toca. Un valor inválido MUST responder 400 sin guardar. El listado del panel SHALL devolverlos.

#### Scenario: Guardar una credencial
- **WHEN** se hace `PATCH /api/admin/certifications/:id` con `verificationUrl: "https://example.org/c/1"`, `credentialId: "EJ-1"` y `expiresAt: "2029-06"`
- **THEN** responde 200 y `GET /api/admin/certifications` devuelve esos tres valores

#### Scenario: URL que no es https
- **WHEN** se hace `POST /api/admin/certifications` con `verificationUrl` igual a `http://example.org/c/1`, `javascript:alert(1)` o `/c/1`
- **THEN** responde 400 y no se crea ninguna certificación

#### Scenario: Vencimiento anterior al año
- **WHEN** se hace `PATCH` de una certificación con `year: "2023"` y `expiresAt: "2022-12"`
- **THEN** responde 400 y la certificación conserva su `expiresAt` anterior

#### Scenario: Quitar el enlace
- **WHEN** se hace `PATCH` con `verificationUrl: null` sobre una certificación que lo tenía
- **THEN** responde 200, el enlace queda en `null` y `credentialId` y `expiresAt` no cambian

#### Scenario: ID demasiado largo
- **WHEN** se hace `POST` con un `credentialId` de 101 caracteres
- **THEN** responde 400

### Requirement: Campos de credencial en el formulario de certificación
El diálogo de certificación de `/admin/formacion` SHALL ofrecer **Enlace de verificación**, **ID de credencial** y **Vence**, opcionales, con las reglas de la API validadas antes de enviar y sus mensajes en español. Un campo vacío SHALL enviarse como `null`. Cambiar cualquiera de ellos SHALL contar como cambio sin guardar.

#### Scenario: Enlace con http
- **WHEN** se escribe `http://example.org/c/1` en **Enlace de verificación** y se pulsa **Guardar**
- **THEN** el campo muestra «Usá una URL completa que empiece con https://» y no sale ninguna petición

#### Scenario: Vencimiento con formato inválido
- **WHEN** se escribe `06/2029` en **Vence**
- **THEN** el campo muestra «Usá el formato AAAA-MM o AAAA»

#### Scenario: Vaciar el enlace
- **WHEN** se borra el texto de **Enlace de verificación** de una certificación que lo tenía y se guarda
- **THEN** el cuerpo del `PATCH` lleva `verificationUrl: null`

#### Scenario: Cerrar con un cambio en la credencial
- **WHEN** se edita solo **ID de credencial** y se pulsa *Cancelar*
- **THEN** el diálogo pide confirmación con *Seguir editando* y *Descartar*

### Requirement: Repositorios en la página Proyectos
El bloque Repositorios SHALL listar todos los repositorios (ocultos marcados) y ofrecer alta, edición y borrado con confirmación en un diálogo con Nombre, URL de GitHub, Lenguaje, Descripción ES/EN, Tecnologías, Tags, Orden y Visible en el sitio. SHALL validar la URL con la regla del dominio antes de enviar y mostrar los errores 400 y 409 de la API junto al campo.

#### Scenario: URL fuera de forma
- **WHEN** se escribe `https://gitlab.com/a/b` en URL y se intenta guardar
- **THEN** el diálogo muestra «La URL tiene que ser https://github.com/<usuario>/<repositorio>» y no envía nada

#### Scenario: Repositorio repetido
- **WHEN** se guarda un repositorio con la URL de otro ya cargado y la API responde 409
- **THEN** el campo URL muestra «Ese repositorio ya está cargado» y el diálogo sigue abierto con los datos

#### Scenario: Nombre propuesto desde la URL
- **WHEN** con Nombre vacío se escribe `https://github.com/octo-org/api-reservas` y se sale del campo
- **THEN** Nombre pasa a `api-reservas` y se puede editar

#### Scenario: Alta visible en el sitio
- **WHEN** se crean dos repositorios visibles sin tags en una base sin repositorios y se abre `/`
- **THEN** la home muestra la sección de repositorios con los dos

### Requirement: Validación en línea de los diálogos de categoría y skill
Los diálogos de categoría y de skill SHALL validar al pulsar *Guardar* sin llamar a la API si hay errores, y mostrar cada error junto a su campo con `role="alert"`, con el control marcado `aria-invalid` y enlazado al mensaje por `aria-describedby`. El foco SHALL ir al primer campo con error. Los mensajes SHALL ser literales: «El nombre en español es obligatorio», «El nombre es obligatorio», «El orden debe ser un entero» y «El orden no puede ser negativo».

#### Scenario: Categoría sin nombre
- **WHEN** se abre **Nueva categoría** y se pulsa *Guardar* sin escribir
- **THEN** no se llama a `POST /api/admin/skill-categories`, el campo Nombre (ES) muestra «El nombre en español es obligatorio» y recibe el foco

#### Scenario: Skill sin nombre
- **WHEN** en una skill se borra el nombre y se pulsa *Guardar*
- **THEN** no se llama a `PATCH`, se muestra «El nombre es obligatorio» con el campo marcado `aria-invalid="true"` y su `aria-describedby` apunta al mensaje

#### Scenario: Orden negativo
- **WHEN** se escribe `-1` en el orden de una categoría y se pulsa *Guardar*
- **THEN** se muestra «El orden no puede ser negativo» y no sale ninguna petición

#### Scenario: Corregir el error
- **WHEN** después del error se escribe un nombre válido
- **THEN** el mensaje desaparece y *Guardar* envía la petición

#### Scenario: Espacios al borde siguen sin contar
- **WHEN** solo se agrega un espacio al final del nombre de una skill y se pulsa *Cancelar*
- **THEN** el formulario se cierra sin aviso

### Requirement: La Portada guarda desde la barra fija
La Portada SHALL guardar desde una `StickyActionBar` dentro de su formulario, con el botón «Guardar portada», que sigue enviando el formulario. El aviso «Cambios sin guardar», el guardián de salida y la validación MUST NOT cambiar de comportamiento.

#### Scenario: Guardar sin bajar
- **WHEN** se edita el titular y, sin desplazarse hasta el final del formulario, se pulsa **Guardar portada** en la barra
- **THEN** se llama a `PUT /api/admin/profile` con el borrador y aparece el aviso de éxito por encima de la barra

#### Scenario: Barra a la vista
- **WHEN** en un viewport de 375 × 812 se desplaza el formulario hasta la mitad
- **THEN** la barra con **Guardar portada** sigue visible al pie del contenido

#### Scenario: Sin cambios
- **WHEN** se abre la Portada sin editar nada
- **THEN** **Guardar portada** está deshabilitado y la barra no dice «Cambios sin guardar»

### Requirement: Búsqueda de skills
`/admin/skills` SHALL filtrar con `?q=` las skills por nombre, con el mismo criterio que la pestaña Selección del constructor. Mientras haya búsqueda, las categorías sin coincidencias MUST NOT pintarse y las que quedan SHALL mostrar solo sus skills coincidentes, conservando las acciones de la categoría y el conteo de todas sus skills. Sin búsqueda, la pantalla SHALL ser la de siempre.

#### Scenario: Buscar una skill
- **WHEN** se busca «spring»
- **THEN** solo se ve la categoría de *Spring Boot*, con esa skill, y la barra dice «Mostrando 1 de 16 skills»

#### Scenario: Acciones de la categoría filtrada
- **WHEN** con una búsqueda activa se pulsa **Skill** en la categoría que quedó
- **THEN** se abre el diálogo de alta en esa categoría, como sin búsqueda

#### Scenario: Conteo de la categoría completo
- **WHEN** se busca una skill de una categoría con 4 skills
- **THEN** el encabezado de la categoría sigue diciendo «4 skills» y **Borrar categoría** advierte que se borrarán las 4

#### Scenario: Categorías vacías sin búsqueda
- **WHEN** no hay búsqueda y una categoría no tiene skills
- **THEN** la categoría se ve con «Sin skills todavía.»

### Requirement: Búsqueda y filtro de experiencias
`/admin/experiencias` SHALL buscar con `?q=` por empresa, rol (ES y EN), tags y tecnologías, y filtrar con **Mostrar** (`?estado=todas|visibles|ocultas`, *Todas* por defecto) sin cambiar el orden canónico. `?editar=<id>` SHALL abrir el diálogo aunque la experiencia quede fuera del filtro.

#### Scenario: Buscar por tecnología
- **WHEN** se busca una tecnología que figura en dos experiencias
- **THEN** se listan esas dos, en el mismo orden relativo que sin búsqueda

#### Scenario: Solo las ocultas
- **WHEN** se elige *Ocultas* en **Mostrar** con el ejemplo cargado
- **THEN** la URL lleva `?estado=ocultas` y se lista solo *Terracota Demo*, marcada como oculta

#### Scenario: Editar fuera del filtro
- **WHEN** se abre `/admin/experiencias?estado=ocultas&editar=<id de Cobalto Ejemplo>`
- **THEN** se abre el diálogo «Editar Cobalto Ejemplo», `editar` sale de la URL y `estado=ocultas` queda

### Requirement: Guardar con Ctrl/Cmd+S en la Portada y en los formularios en diálogo
La Portada y los diez formularios en diálogo con aviso de descarte (experiencia, formación, certificación, proyecto, repositorio, enlace social, categoría, skill, idioma y postulación) SHALL enviar su formulario con Ctrl+S o Cmd+S si tienen cambios y no están guardando, por el mismo camino y con la misma validación que su botón. Sin cambios MUST NOT llamar a la API.

#### Scenario: Portada con cambios
- **WHEN** en la Portada se edita el titular y, con el foco en ese campo, se pulsa Ctrl+S
- **THEN** se llama una vez a `PUT /api/admin/profile` con el borrador y aparece el aviso de éxito por encima de la barra

#### Scenario: Portada sin cambios
- **WHEN** se abre la Portada y se pulsa Cmd+S
- **THEN** no sale ninguna petición y el evento queda con `defaultPrevented`

#### Scenario: Nueva experiencia
- **WHEN** en el diálogo **Nueva experiencia** completo y válido se pulsa Ctrl+S
- **THEN** sale un solo `POST /api/admin/experiences` y el diálogo se cierra como al pulsar **Guardar**

#### Scenario: Diálogo inválido
- **WHEN** en el diálogo **Nueva categoría** con el nombre en inglés escrito y el español vacío se pulsa Ctrl+S
- **THEN** no sale ningún `POST` y se ve el error en línea del nombre en español

#### Scenario: Diálogo sin cambios
- **WHEN** se abre **Editar** de una experiencia y se pulsa Ctrl+S sin tocar nada
- **THEN** no sale ninguna petición y el diálogo sigue abierto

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

### Requirement: Impacto del borrado en los perfiles curados
Al confirmar el borrado de una experiencia, una skill, un proyecto o un repositorio, el diálogo SHALL listar los perfiles curados vivos que lo tienen en `includeIds` y los que lo tienen en `excludeIds`, contar aparte los archivados y advertir que las referencias quedan huérfanas. Lo SHALL calcular en el cliente con `GET /api/admin/curated-profiles`, pedido al abrir, sin endpoints nuevos.

#### Scenario: Proyecto incluido a mano
- **WHEN** se abre el borrado de *Herramienta Interna de Métricas* con la base de ejemplo
- **THEN** el diálogo dice «1 perfil curado incluye este proyecto a mano: Backend con ajustes manuales. Dejará de verse ahí.» y la línea de referencias huérfanas

#### Scenario: Skill excluida
- **WHEN** se abre el borrado de la skill *Kotlin* con la base de ejemplo
- **THEN** el diálogo dice «1 perfil curado excluye esta skill: Backend con ajustes manuales. No cambia lo que muestra.»

#### Scenario: Sin referencias
- **WHEN** se abre el borrado de una experiencia que ningún perfil incluye ni excluye
- **THEN** el diálogo dice «Ningún perfil curado elige esta experiencia a mano.» y «También deja de verse donde entraba por sus tags.»

#### Scenario: Perfil archivado
- **WHEN** el único perfil que referencia el ítem está archivado
- **THEN** no se nombra y el diálogo dice «Además lo referencia 1 perfil archivado.»

#### Scenario: Muchos perfiles
- **WHEN** 7 perfiles vivos incluyen el ítem
- **THEN** se nombran 5 y se agrega «y 2 más»

#### Scenario: Lista fresca al abrir
- **WHEN** se abre el diálogo con la lista de perfiles en caché
- **THEN** el impacto se muestra al instante y se envía un `GET /api/admin/curated-profiles`

#### Scenario: Sin caché
- **WHEN** se abre el diálogo sin la lista de perfiles en caché
- **THEN** se lee «Buscando qué perfiles curados lo usan…» y **Borrar** está deshabilitado hasta la respuesta

#### Scenario: La lista falla
- **WHEN** `GET /api/admin/curated-profiles` responde 500 con el diálogo abierto
- **THEN** se lee «No se pudo comprobar qué perfiles curados lo usan.» con **Reintentar** y **Borrar** queda habilitado

#### Scenario: Nada se reescribe
- **WHEN** se confirma el borrado de un ítem incluido en un perfil
- **THEN** se envía solo su `DELETE` y ningún `PATCH` a `/api/admin/curated-profiles`

### Requirement: Borrar una categoría muestra su cascada
El borrado de una categoría SHALL nombrar en el botón de confirmar cuántas skills se borran con ella («Borrar categoría y sus N skills», «y su skill» con una, «Borrar categoría» sin ninguna) y SHALL calcular el impacto en los perfiles curados con los ids de todas sus skills.

#### Scenario: Categoría con skills referenciadas
- **WHEN** se abre el borrado de *Lenguajes* con la base de ejemplo
- **THEN** el botón dice «Borrar categoría y sus 5 skills» y el diálogo dice «1 perfil curado excluye alguna de sus skills: Backend con ajustes manuales. No cambia lo que muestra.»

#### Scenario: Categoría vacía
- **WHEN** se abre el borrado de una categoría sin skills
- **THEN** el botón dice «Borrar categoría» y el diálogo dice «Ningún perfil curado elige alguna de sus skills a mano.»

### Requirement: Ocultar en lugar de borrar
El borrado de una experiencia, formación, certificación, proyecto, repositorio o enlace social visible SHALL ofrecer **Ocultar en su lugar**, que envía `PATCH` con solo `{ visible: false }` con la misma actualización optimista y vuelta atrás del Switch de la fila, y nunca el `DELETE`. Si el ítem ya está oculto, no SHALL ofrecerse. Skills y categorías MUST NOT ofrecerlo.

#### Scenario: Ocultar un proyecto incluido
- **WHEN** en el borrado de *Herramienta Interna de Métricas* se pulsa **Ocultar en su lugar**
- **THEN** se envía `PATCH /api/admin/projects/<id>` con `{ "visible": false }`, la fila muestra «Oculto», se avisa «Herramienta Interna de Métricas quedó oculto. No se borró nada; volvé a mostrarlo con su interruptor.» y no se envía ningún `DELETE`

#### Scenario: Falla al ocultar
- **WHEN** se pulsa **Ocultar en su lugar** y la API responde 500
- **THEN** la fila vuelve a visible y se muestra «No se pudo cambiar la visibilidad de <nombre>»

#### Scenario: Ya oculto
- **WHEN** se abre el borrado de una certificación oculta
- **THEN** no aparece **Ocultar en su lugar** y la descripción dice «Ya está oculto en el portafolio.»

#### Scenario: Skill
- **WHEN** se abre el borrado de una skill
- **THEN** no aparece **Ocultar en su lugar**

### Requirement: Foco después de borrar u ocultar
Cuando un borrado confirmado o un ocultado desde el diálogo saca una fila de la lista, el foco SHALL pasar al «Más» de la fila siguiente, o al de la anterior si era la última, o a la acción del estado vacío si la lista quedó sin filas, y el borrado SHALL anunciarse. Si la fila sigue en la lista, el foco SHALL volver a su «Más».

#### Scenario: Borrar una fila del medio
- **WHEN** se borra la segunda de tres experiencias
- **THEN** el foco queda en «Más acciones de» la que era tercera y se anuncia «<nombre> se borró.»

#### Scenario: Borrar la última
- **WHEN** se borra el único proyecto
- **THEN** el foco queda en la acción del estado vacío de Proyectos

#### Scenario: Ocultar sin filtro
- **WHEN** se oculta desde el diálogo una experiencia con **Mostrar** en *Todas*
- **THEN** la fila sigue en la lista marcada «Oculta» y el foco vuelve a su «Más»

### Requirement: Vocabulario de tags en los formularios de contenido
El campo Tags de experiencias, skills, proyectos y repositorios SHALL sugerir los tags de las cuatro listas y de los `filterTags` de los perfiles no archivados, sin distinguir mayúsculas ni acentos, primero los que empiezan con lo escrito, sin los ya elegidos. Lo escrito que coincide con un tag existente salvo mayúsculas SHALL agregarse con la forma existente. Sin alguna de las cinco listas, el campo SHALL funcionar sin sugerencias ni marcas.

#### Scenario: Sugerencias del vocabulario
- **WHEN** en una skill se escribe «spr» y existe `spring-boot` en una experiencia
- **THEN** `spring-boot` aparece entre las sugerencias aunque ninguna skill lo use

#### Scenario: Reusar el existente
- **WHEN** existe el tag `java` y en una experiencia sin él se escribe «JAVA» y se pulsa Enter
- **THEN** se agrega `java` y no se ofrece la opción de crear «JAVA»

#### Scenario: Ya elegido
- **WHEN** el ítem ya tiene `java` y se escribe «ja»
- **THEN** `java` no aparece entre las sugerencias

#### Scenario: Una lista falla
- **WHEN** `GET /api/admin/curated-profiles` responde con error
- **THEN** el campo agrega lo escrito con Enter, sin lista ni marcas, y el formulario se guarda normalmente

#### Scenario: Otros campos de lista sin cambios
- **WHEN** se edita Tecnologías, Sector o Logros
- **THEN** el campo no ofrece sugerencias y se comporta como antes de este change

### Requirement: Marca de tag que ningún perfil filtra
En el campo Tags de un ítem, lo escrito que no está en el vocabulario SHALL ofrecerse como última opción con el texto «Agregar "<texto>" — tag nuevo: no lo usa ningún perfil». Una sugerencia existente que ningún perfil curado no archivado tiene en `filterTags` SHALL mostrar «ningún perfil lo filtra» como texto visible dentro del nombre accesible de la opción.

#### Scenario: Tag nuevo
- **WHEN** en una experiencia se escribe «kafka-streams» y ningún ítem ni perfil lo usa
- **THEN** la última opción dice «Agregar "kafka-streams" — tag nuevo: no lo usa ningún perfil»

#### Scenario: Solo lo filtra un perfil archivado
- **WHEN** `python` está en `filterTags` solo de un perfil archivado y se abre la lista en una skill
- **THEN** la opción `python` muestra «ningún perfil lo filtra»

#### Scenario: Lo filtra un perfil activo
- **WHEN** `microservices` está en `filterTags` de un perfil no archivado
- **THEN** la opción `microservices` no muestra ninguna marca
