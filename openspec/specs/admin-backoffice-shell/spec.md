# admin-backoffice-shell Specification

## Purpose
La puerta de entrada del panel: quién entra, qué pasa cuando la sesión caduca y cómo se navega entre las secciones de administración, sin filtrar nada a la vista pública.

## Requirements

### Requirement: Login del backoffice
`/admin/login` SHALL ofrecer un formulario de email y contraseña que llama a `POST /api/auth/login`. Con credenciales válidas SHALL redirigir al destino solicitado (o al dashboard) y mostrar el administrador autenticado; con credenciales inválidas SHALL mostrar un mensaje de error sin vaciar el email. El token MUST NOT guardarse en `localStorage` ni en `sessionStorage`.

#### Scenario: Login correcto
- **WHEN** se envía el formulario con credenciales válidas
- **THEN** la aplicación navega a `/admin` y el menú **Cuenta** del encabezado muestra el nombre y el email del administrador

#### Scenario: Credenciales inválidas
- **WHEN** la API responde 401 al login
- **THEN** se muestra "Email o contraseña incorrectos", el campo de email conserva su valor y no hay navegación

#### Scenario: Sin almacenamiento del token
- **WHEN** se completa un login exitoso
- **THEN** `localStorage` y `sessionStorage` no contienen el JWT

### Requirement: Rutas protegidas y restauración de sesión
Todas las rutas `/admin/*` distintas de `/admin/login` SHALL requerir sesión. Al cargar la aplicación, el estado de sesión SHALL determinarse con `GET /api/auth/me`: mientras se resuelve se muestra un estado de carga, con 200 se permite el acceso y con 401 se redirige a `/admin/login` recordando la ruta pedida. Si la pestaña ya tenía sesión, un 401 posterior MUST NOT redirigir ni desmontar la pantalla: SHALL abrir la reautenticación en el lugar.

#### Scenario: Sesión válida tras recargar
- **WHEN** se recarga `/admin/experiencias` con la cookie de sesión vigente
- **THEN** tras la comprobación se renderiza la página de experiencias, sin pasar por el login

#### Scenario: Sin sesión
- **WHEN** se abre `/admin/perfiles` sin sesión
- **THEN** se redirige a `/admin/login`, y al autenticarse se vuelve a `/admin/perfiles`

#### Scenario: Sesión caducada durante el uso
- **WHEN** con la sesión ya comprobada en la pestaña, una petición del panel responde 401
- **THEN** la URL no cambia, la pantalla sigue montada con lo que tenía escrito y aparece el diálogo «Tu sesión venció»

#### Scenario: Recargar con la sesión vencida
- **WHEN** se recarga `/admin/perfiles/{id}` con la cookie vencida
- **THEN** se redirige a `/admin/login` recordando `/admin/perfiles/{id}`, porque la pestaña nueva todavía no tenía sesión

### Requirement: Cierre de sesión
El panel SHALL ofrecer cerrar sesión; al hacerlo llama a `POST /api/auth/logout`, descarta el estado de sesión y las respuestas cacheadas, y navega a `/admin/login`.

#### Scenario: Logout
- **WHEN** se pulsa "Cerrar sesión"
- **THEN** se llama a `POST /api/auth/logout` y se llega a `/admin/login`; volver atrás en el navegador no muestra datos del panel

### Requirement: Estructura del panel
Las rutas autenticadas SHALL compartir un layout con una barra lateral desde `lg`, agrupada en Dashboard, Contenido, Distribución, Calidad y Sistema, que marca la sección activa con `aria-current`, una barra y peso de texto; un enlace al portafolio público y, por debajo de `lg`, el mismo árbol en un menú lateral usable en 375 px. El panel SHALL usar su propio tema (`admin-light` o `admin-dark`), independiente del tema editado y de los presets públicos.

#### Scenario: Navegación
- **WHEN** se está en `/admin/skills`
- **THEN** el enlace "Skills" aparece marcado como activo y los demás enlaces llevan a sus rutas

#### Scenario: El panel no cambia con el tema editado
- **WHEN** en el customizador se elige un tema claro para el perfil
- **THEN** cambian los colores del preview, no los del panel

#### Scenario: Grupos de la barra lateral
- **WHEN** se abre `/admin` a 1280 px
- **THEN** la navegación «Secciones» muestra los grupos Contenido, Distribución, Calidad y Sistema, con nueve enlaces más Cuenta y sin un enlace a Integraciones

#### Scenario: Activo sin depender del color
- **WHEN** se está en `/admin/postulaciones`
- **THEN** el enlace «Postulaciones» tiene `aria-current="page"` y una barra lateral de 3 px que los demás no tienen

#### Scenario: Menú en el teléfono
- **WHEN** a 375 px se pulsa «Abrir menú»
- **THEN** el menú lateral muestra los mismos grupos y enlaces, y la página no tiene desplazamiento horizontal

### Requirement: Separación de la vista pública
El bundle y el estado del panel MUST NOT alterar la vista pública: las rutas públicas siguen funcionando sin sesión y el código del backoffice SHALL cargarse de forma diferida (`lazy`), de modo que un visitante anónimo no lo descargue.

#### Scenario: Visitante anónimo
- **WHEN** se abre `/` sin sesión
- **THEN** la home renderiza normalmente y el chunk del backoffice no se solicita

### Requirement: Pantalla Cuenta con cambio de contraseña
`/admin/cuenta` SHALL requerir sesión, mostrar el nombre y el email del administrador y un formulario con la contraseña actual, la nueva y su repetición que llama a `POST /api/auth/password`. La barra superior SHALL enlazar a Cuenta. El formulario MUST validar en el cliente las reglas de la API y que la repetición coincida, MUST vaciar los campos tras el éxito y MUST NOT guardar contraseñas ni tokens en `localStorage` ni `sessionStorage`.

#### Scenario: Acceso desde la barra
- **WHEN** se pulsa **Cuenta** en la barra superior del panel
- **THEN** se llega a `/admin/cuenta`, que muestra el nombre y el email del administrador

#### Scenario: Cambio correcto
- **WHEN** se completa el formulario con la actual correcta y una nueva válida repetida igual, y la API responde 200
- **THEN** aparece "Contraseña actualizada. Se cerraron las sesiones de otros dispositivos.", los tres campos quedan vacíos y se sigue en `/admin/cuenta`

#### Scenario: Contraseña actual incorrecta
- **WHEN** la API responde 401 al cambio y `GET /api/auth/me` sigue respondiendo 200
- **THEN** se muestra "La contraseña actual no es correcta" y no hay navegación

#### Scenario: La repetición no coincide
- **WHEN** la nueva y su repetición difieren
- **THEN** se muestra "Las contraseñas no coinciden" y no se llama a la API

#### Scenario: Nueva demasiado corta
- **WHEN** la nueva tiene 11 caracteres
- **THEN** se muestra "Usá al menos 12 caracteres" y no se llama a la API

#### Scenario: Demasiados intentos
- **WHEN** la API responde 429
- **THEN** se muestra "Demasiados intentos. Probá de nuevo en unos minutos."

#### Scenario: Sin almacenamiento
- **WHEN** se completa un cambio exitoso
- **THEN** `localStorage` y `sessionStorage` no contienen ninguna de las contraseñas ni el JWT

### Requirement: Pantalla Revisión del CV
`/admin/revision` SHALL requerir sesión, figurar como **Revisión** en la navegación y mostrar el resultado de `GET /api/admin/consistency`: el resumen por severidad, los años declarados y derivados, y los hallazgos agrupados en Errores, Avisos y Sugerencias y por tipo de entidad, cada uno con su mensaje y un enlace **Abrir** al ítem. La severidad MUST distinguirse por texto, no solo por color.

#### Scenario: Abrir una experiencia
- **WHEN** se pulsa **Abrir** en un hallazgo de la experiencia `exp1`
- **THEN** se llega a `/admin/experiencias`, se abre el diálogo de edición de `exp1` y el parámetro `editar` sale de la URL

#### Scenario: El ítem ya no existe
- **WHEN** se abre `/admin/formacion?editar=<id>` con un id que no está en la lista
- **THEN** aparece "El ítem ya no existe." y no se abre ningún diálogo

#### Scenario: Perfil curado
- **WHEN** se pulsa **Abrir** en un hallazgo de un perfil curado
- **THEN** se llega a su ficha en `/admin/perfiles/<id>`

#### Scenario: Sin hallazgos
- **WHEN** la API devuelve `issues` vacío
- **THEN** se muestra "No hay hallazgos: el CV es consistente." y ningún bloque de severidad

#### Scenario: Volver a revisar
- **WHEN** se corrige un ítem y se pulsa **Volver a revisar**
- **THEN** se vuelve a pedir `GET /api/admin/consistency` y la lista refleja el cambio

### Requirement: Pantalla Integraciones
`/admin/integraciones` SHALL requerir sesión, MUST NOT sumar un ítem a la barra del panel y se SHALL alcanzar desde Cuenta y desde un aviso del Dashboard. Muestra por proveedor su estado (por texto), la última corrida, la cola y el último error; **Sincronizar ahora** encola, **Pausar** y **Reanudar** cambian `enabled`, y la credencial se escribe sin mostrarse nunca.

#### Scenario: Sincronizar ahora
- **WHEN** se pulsa **Sincronizar ahora** en `fake`
- **THEN** aparece «Encolado: corre en el próximo minuto.» y la cola muestra 1 pendiente

#### Scenario: Ya en cola
- **WHEN** se vuelve a pulsar con el trabajo pendiente
- **THEN** aparece «Ya había una sincronización en cola.»

#### Scenario: Atrasado
- **WHEN** la API devuelve `stale: true` para `fake`
- **THEN** la tarjeta muestra «Sin sincronizar hace más de 48 h»

#### Scenario: Credencial
- **WHEN** se guarda una credencial y se recarga la página
- **THEN** el campo está vacío, la tarjeta dice que la credencial está guardada en la base y el valor no figura en el DOM

#### Scenario: Credencial vacía
- **WHEN** se pulsa **Guardar** con el campo vacío
- **THEN** aparece «Ingresá la credencial.» y no se llama a la API

#### Scenario: Sin proveedores
- **WHEN** la API devuelve `providers` vacío
- **THEN** se muestra «No hay integraciones habilitadas. Se activan con la variable `INTEGRATIONS_ENABLED` del servidor.»

#### Scenario: Scheduler apagado
- **WHEN** la API devuelve `schedulerEnabled: false`
- **THEN** se muestra «El scheduler está apagado en este servidor: lo que encoles queda en espera.»

#### Scenario: Acceso desde Cuenta
- **WHEN** se abre la pantalla Cuenta
- **THEN** hay un bloque «Integraciones» con un enlace «Integraciones» que lleva a `/admin/integraciones`, y la barra de navegación del panel no tiene un ítem Integraciones

#### Scenario: Aviso en el Dashboard
- **WHEN** la API devuelve algún proveedor con `stale: true` o con trabajos `dead` mayores que 0
- **THEN** el Dashboard muestra «Hay integraciones que requieren atención» con un enlace a `/admin/integraciones`

#### Scenario: Dashboard sin avisos
- **WHEN** ningún proveedor está atrasado ni tiene trabajos muertos, o no hay proveedores
- **THEN** el Dashboard no muestra el aviso

### Requirement: Bloque Inteligencia artificial en Integraciones
`/admin/integraciones` SHALL mostrar al final un bloque «Inteligencia artificial» de solo lectura, sin sumar un ítem a la barra: estado por texto, gasto del mes contra el tope, reservado, bloqueo del proveedor, fecha de verificación de precios y las 20 corridas recientes. **Probar conexión** SHALL pedir confirmación indicando si la llamada es real o de prueba.

#### Scenario: IA apagada
- **WHEN** la API devuelve `state: "DISABLED"`
- **THEN** el bloque dice «La IA está apagada. Se enciende con la variable `AI_ENABLED` del servidor.» y no muestra **Probar conexión**

#### Scenario: Gasto del mes
- **WHEN** la API devuelve gastado 1,23 USD con tope 10 en noviembre de 2026
- **THEN** el bloque dice «Gastado 1,23 de 10,00 USD en noviembre de 2026 (12 %)»

#### Scenario: Probar conexión con el proveedor de prueba
- **WHEN** con `provider: "fake"` se pulsa **Probar conexión** y se confirma
- **THEN** la confirmación decía «Proveedor de prueba: no llama a Anthropic.» y la tabla suma una corrida `ai.smoke` exitosa

#### Scenario: Tope alcanzado
- **WHEN** la API devuelve `state: "EXHAUSTED"`
- **THEN** el bloque dice «Se alcanzó el tope de IA del mes» y **Probar conexión** está deshabilitado

#### Scenario: Barra sin cambios
- **WHEN** se abre cualquier pantalla del panel
- **THEN** la barra de navegación no tiene un ítem de IA

### Requirement: Aviso de IA en el Dashboard
El Dashboard SHALL mostrar «La IA alcanzó el tope del mes» con un enlace a `/admin/integraciones` cuando el estado de la IA es `EXHAUSTED` o `PROVIDER_BLOCKED`, y MUST NOT mostrarlo en otro caso ni si la consulta falla.

#### Scenario: Bloqueo del proveedor
- **WHEN** la API devuelve `state: "PROVIDER_BLOCKED"`
- **THEN** el Dashboard muestra el aviso con el enlace

#### Scenario: Sin aviso
- **WHEN** la API devuelve `state: "OK"` o `DISABLED`, o la consulta falla
- **THEN** el Dashboard no muestra el aviso

### Requirement: Pantalla inexistente dentro del panel
Con sesión, una ruta bajo `/admin` que no corresponde a ninguna pantalla SHALL mostrar, dentro del layout del panel, un estado vacío con el título «Esta pantalla no existe» como encabezado de nivel 1 y la acción **Ir al Dashboard** hacia `/admin`. La URL MUST NOT reescribirse y MUST NOT mostrarse un aviso emergente.

#### Scenario: Dirección mal escrita
- **WHEN** con sesión se abre `/admin/postulacion`
- **THEN** se ve la barra del panel y el título «Esta pantalla no existe», la dirección sigue siendo `/admin/postulacion` y **Ir al Dashboard** lleva a `/admin`

#### Scenario: Sin sesión
- **WHEN** sin sesión se abre `/admin/no-existe`
- **THEN** se redirige a `/admin/login` y, al autenticarse, se vuelve a `/admin/no-existe` y se ve «Esta pantalla no existe»

#### Scenario: Las pantallas existentes no cambian
- **WHEN** se abre `/admin/perfiles/desde-vacante` o `/admin/integraciones`
- **THEN** se ve la pantalla correspondiente y no el estado de pantalla inexistente

### Requirement: Menú Cuenta del encabezado
El encabezado SHALL ofrecer un disparador **Cuenta** que abre un menú con el nombre y el email del administrador de la sesión, el ítem **Cuenta y contraseña** hacia `/admin/cuenta` y el ítem **Cerrar sesión**, que cierra la sesión como exige *Cierre de sesión*. El menú SHALL manejarse con teclado y devolver el foco al disparador al cerrarse. MUST NOT incluir Integraciones.

#### Scenario: Ver quién está conectado
- **WHEN** se abre el menú **Cuenta**
- **THEN** muestra el nombre y el email que devolvió `GET /api/auth/me`

#### Scenario: Ir a la cuenta
- **WHEN** en el menú se elige **Cuenta y contraseña**
- **THEN** se navega a `/admin/cuenta`

#### Scenario: Cerrar sesión desde el menú
- **WHEN** en el menú se elige **Cerrar sesión**
- **THEN** se llama a `POST /api/auth/logout` y se llega a `/admin/login`

#### Scenario: Teclado
- **WHEN** el foco está en **Cuenta** y se pulsa Enter, se baja con las flechas y se pulsa Escape
- **THEN** el menú se abre, recorre sus ítems, se cierra y el foco vuelve a **Cuenta**

### Requirement: Estados vacíos con su acción
Una lista vacía del panel que tiene un alta SHALL ofrecer en su estado vacío la misma acción, con la misma etiqueta, que el botón de alta de su encabezado. Postulaciones con un filtro de estado sin resultados SHALL ofrecer **Ver todas**, que cambia el filtro a todas. Los estados vacíos sin algo que crear (visitas, hallazgos de Revisión, proveedores de integración) MUST NOT llevar acción.

#### Scenario: Experiencias vacías
- **WHEN** `GET /api/admin/experiences` devuelve una lista vacía
- **THEN** el estado vacío muestra el botón **Nueva experiencia** y al pulsarlo se abre el mismo diálogo que el del encabezado

#### Scenario: Filtro sin resultados
- **WHEN** en Postulaciones el filtro **Rechazada** no tiene resultados y se pulsa **Ver todas**
- **THEN** la URL pasa a `?estado=todas` y se listan todas las postulaciones

#### Scenario: Sin visitas
- **WHEN** el Dashboard no tiene visitas en el rango
- **THEN** el estado vacío no muestra ningún botón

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
- **THEN** los avisos quedan a `calc(var(--admin-action-bar-h) + 24px)` del borde inferior (16 px en lugar de 24 en móvil) y, sin barras montadas, a 24 px (16 en móvil)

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

### Requirement: Atajo de guardado del panel
El panel SHALL ofrecer Ctrl+S y Cmd+S a las pantallas y diálogos que lo registran. Con al menos un registro montado, el atajo SHALL cancelar siempre el «Guardar como» del navegador y SHALL atenderlo solo el último registro montado. MUST NOT guardar si el foco está en una confirmación (`role="alertdialog"`), si la tecla se repite o si va con Alt o Shift. Sin registros, el panel MUST NOT interceptar la tecla.

#### Scenario: El diálogo de encima gana
- **WHEN** en la Portada con cambios se abre el diálogo de un idioma, se lo edita y se pulsa Ctrl+S
- **THEN** se guarda el idioma y no se llama a `PUT /api/admin/profile`

#### Scenario: Confirmación abierta
- **WHEN** con un registro habilitado el foco está en una confirmación abierta y se pulsa Ctrl+S
- **THEN** el evento queda con `defaultPrevented` y no se llama al guardado

#### Scenario: Pantalla sin atajo
- **WHEN** en el Dashboard se pulsa Ctrl+S
- **THEN** el panel no cancela el evento

#### Scenario: Tecla repetida o con Shift
- **WHEN** con un registro habilitado llega un `keydown` de Ctrl+S con `repeat` verdadero, o uno de Ctrl+Shift+S
- **THEN** no se llama al guardado

#### Scenario: Al cerrar un diálogo vuelve la pantalla
- **WHEN** se cierra el diálogo de un idioma sobre la Portada con cambios y se pulsa Ctrl+S
- **THEN** se llama a `PUT /api/admin/profile`

### Requirement: Reautenticación en el lugar
El diálogo de reautenticación SHALL ser un `alertdialog` con el email de la sesión en solo lectura, la contraseña enfocada, **Volver a entrar** e **Ir al login**. SHALL usar `POST /api/auth/login`, con su límite y sus mensajes. Escape MUST NOT cerrarlo. Al entrar el mismo administrador, SHALL cerrarse, refrescar `/me` y las lecturas, y la pantalla MUST conservar su estado. MUST NOT guardar contraseñas ni tokens en `localStorage` ni `sessionStorage`.

#### Scenario: Volver a entrar
- **WHEN** con el diálogo abierto se escribe la contraseña correcta y se pulsa **Volver a entrar**
- **THEN** sale un `POST /api/auth/login` con el email de la sesión, el diálogo se cierra, se vuelve a pedir `GET /api/auth/me` y la ruta y los campos editados siguen iguales

#### Scenario: Contraseña incorrecta
- **WHEN** en el diálogo se envía una contraseña incorrecta
- **THEN** se muestra «Email o contraseña incorrectos» en `role="alert"` y el diálogo sigue abierto

#### Scenario: Demasiados intentos
- **WHEN** el login del diálogo responde 429
- **THEN** el diálogo muestra el mensaje de la API en `role="alert"` y sigue abierto

#### Scenario: Escape no cierra
- **WHEN** con el foco en el diálogo se pulsa Escape
- **THEN** el diálogo sigue abierto y el foco sigue dentro de él

#### Scenario: Ir al login
- **WHEN** en el diálogo se pulsa **Ir al login**
- **THEN** se navega a `/admin/login` sin el aviso de cambios sin guardar y, al entrar, se vuelve a la ruta anterior con su query

#### Scenario: Otra pestaña renovó la sesión
- **WHEN** con el diálogo abierto se entra en otra pestaña y se vuelve a la primera
- **THEN** la primera pide `GET /api/auth/me`, recibe 200 con el mismo administrador y cierra el diálogo sin enviar ningún login

#### Scenario: Otro administrador
- **WHEN** el login del diálogo devuelve un `user.id` distinto del de la sesión anterior
- **THEN** no se reintenta ninguna escritura, se descarta la caché y se navega a `/admin`

#### Scenario: El atajo no guarda con el diálogo abierto
- **WHEN** con el diálogo abierto sobre el constructor con cambios se pulsa Ctrl+S
- **THEN** el evento queda con `defaultPrevented` y no sale ninguna petición a `/api/admin/`

#### Scenario: Sin almacenamiento
- **WHEN** se vuelve a entrar desde el diálogo
- **THEN** `localStorage` y `sessionStorage` no contienen la contraseña ni el JWT

### Requirement: Reintento de PATCH y PUT después de reautenticar
Un `PATCH` o `PUT` a `/api/admin/*` que recibe 401 con la sesión ya establecida SHALL quedar en espera y reenviarse una sola vez después de volver a entrar. Si se elige **Ir al login**, SHALL fallar con su 401. Un `POST` o `DELETE` MUST NOT reenviarse: SHALL contarse, salvo los dos `preview`, y al volver SHALL decirse cuántas acciones no se completaron. Un 401 MUST NOT mostrar un aviso emergente.

#### Scenario: Guardar un perfil con la sesión vencida
- **WHEN** con la sesión vencida se pulsa **Guardar** en un perfil guardado con cambios y después se vuelve a entrar desde el diálogo
- **THEN** salen exactamente dos `PATCH /api/admin/curated-profiles/{id}` (el del 401 y el reenvío), aparece «Perfil guardado» y la barra deja de decir «Cambios sin guardar»

#### Scenario: Guardando mientras espera
- **WHEN** el `PATCH` está en espera con el diálogo abierto
- **THEN** la barra dice «Guardando…» y **Guardar** está deshabilitado

#### Scenario: PUT de la Portada
- **WHEN** con la sesión vencida se guarda la Portada y se vuelve a entrar
- **THEN** se reenvía una vez `PUT /api/admin/profile` y aparece el aviso de guardado de siempre

#### Scenario: Un POST se vuelve a ofrecer
- **WHEN** con la sesión vencida se pulsa **Crear enlace** en Publicación y después se vuelve a entrar
- **THEN** sale un solo `POST …/share-links`, no se crea ningún enlace, aparece «1 acción no se completó: volvé a hacerla» en `role="status"` y el botón **Crear enlace** sigue disponible

#### Scenario: Un DELETE no se reintenta
- **WHEN** con la sesión vencida se confirma el borrado de una experiencia y después se vuelve a entrar
- **THEN** sale un solo `DELETE /api/admin/experiences/{id}`, la experiencia sigue en la lista y se informa «1 acción no se completó: volvé a hacerla»

#### Scenario: El preview no cuenta como acción
- **WHEN** con la sesión vencida falla `POST /api/admin/curated-profiles/preview` y se vuelve a entrar
- **THEN** el preview se vuelve a pedir y no aparece ningún mensaje de acciones sin completar

#### Scenario: Ir al login con un PATCH en espera
- **WHEN** con un `PATCH` en espera se pulsa **Ir al login**
- **THEN** el `PATCH` no se reenvía, la mutación termina con error y no aparece «Unauthorized»

#### Scenario: El reenvío vuelve a fallar
- **WHEN** el reenvío del `PATCH` también responde 401
- **THEN** no se vuelve a reenviar y la mutación termina con error

#### Scenario: Errores de las rutas de autenticación
- **WHEN** `POST /api/auth/password` responde 401 porque la contraseña actual es incorrecta
- **THEN** no se abre el diálogo de reautenticación y Cuenta muestra su error de siempre

### Requirement: Aviso de sesión por vencer
Cinco minutos antes del `expiresAt` de `GET /api/auth/me`, el panel SHALL mostrar en `role="status"` «Tu sesión vence a las HH:MM. Guardá tus cambios o renovala.» con **Renovar sesión**, que abre la reautenticación con **Cancelar**. Al llegar `expiresAt`, o al volver a la pestaña después de esa hora, SHALL volver a pedir `/me`. El aviso SHALL reprogramarse cuando cambia `expiresAt` y MUST NOT mostrar una cuenta regresiva.

#### Scenario: Cinco minutos antes
- **WHEN** `GET /api/auth/me` devuelve un `expiresAt` dentro de 4 minutos
- **THEN** la franja aparece de inmediato con la hora de vencimiento en formato `HH:MM` y el botón **Renovar sesión**

#### Scenario: Con tiempo de sobra
- **WHEN** `expiresAt` está a 6 minutos y pasa 1 minuto
- **THEN** la franja aparece recién entonces, sin ninguna petición extra

#### Scenario: Renovar
- **WHEN** se pulsa **Renovar sesión** y se vuelve a entrar con la contraseña
- **THEN** se vuelve a pedir `/me`, llega un `expiresAt` posterior y la franja desaparece

#### Scenario: Cancelar la renovación
- **WHEN** en el diálogo abierto desde la franja se pulsa **Cancelar**
- **THEN** el diálogo se cierra, la franja sigue visible y no sale ningún login

#### Scenario: Llega el vencimiento
- **WHEN** el reloj llega a `expiresAt` con el panel abierto
- **THEN** se pide `GET /api/auth/me` una vez y, si responde 401, aparece el diálogo «Tu sesión venció»

#### Scenario: Pestaña en segundo plano
- **WHEN** la pestaña vuelve a estar visible después del `expiresAt`
- **THEN** se pide `GET /api/auth/me` y, si responde 401, aparece el diálogo

#### Scenario: Cambio de contraseña
- **WHEN** se cambia la contraseña en Cuenta
- **THEN** se vuelve a pedir `/me` y el aviso se programa con el `expiresAt` nuevo

#### Scenario: API sin expiresAt
- **WHEN** `GET /api/auth/me` responde sin `expiresAt` o con un valor que no es una fecha
- **THEN** no aparece la franja y el panel funciona como antes

### Requirement: Confirmación con detalle y acción alternativa
`ConfirmDialog` SHALL aceptar un detalle debajo de la descripción, que se lee al abrir el diálogo junto con ella, una acción secundaria entre **Cancelar** y el botón de confirmar, y un estado que deshabilita confirmar. La acción secundaria SHALL cerrar el diálogo y MUST NOT llamar al borrado. El foco inicial SHALL seguir en **Cancelar** y las confirmaciones que no usan estas opciones MUST NOT cambiar.

#### Scenario: Detalle leído al abrir
- **WHEN** se abre una confirmación con detalle
- **THEN** el detalle queda dentro de la descripción enlazada por `aria-describedby` y el foco está en **Cancelar**

#### Scenario: Acción secundaria
- **WHEN** se pulsa la acción secundaria de una confirmación de borrado
- **THEN** el diálogo se cierra, se ejecuta esa acción y no se envía ningún `DELETE`

#### Scenario: Confirmar deshabilitado
- **WHEN** la confirmación se abre con confirmar deshabilitado
- **THEN** el botón de confirmar no responde al clic ni a Enter y **Cancelar** sigue disponible

#### Scenario: Sin opciones nuevas
- **WHEN** se abre «Duplicar perfil curado»
- **THEN** el diálogo se ve y se comporta como lo deja el change del kit del panel

### Requirement: Menú «Más» en las filas
Las filas de Perfiles, Experiencias, Skills (categorías y skills), Formación y Proyectos SHALL agrupar **Borrar**, y en Perfiles también **Duplicar**, en un menú abierto por un botón de ícono «Más acciones de <nombre>». **Borrar** SHALL ir último, separado y con color de peligro con contraste AA. Elegir una acción SHALL abrir su confirmación con el foco en **Cancelar**; cerrarla sin confirmar SHALL devolver el foco a «Más».

#### Scenario: Acciones a la vista en Perfiles
- **WHEN** se abre `/admin/perfiles`
- **THEN** cada fila muestra **Abrir**, **Editar** y «Más acciones de <slug>», y no muestra **Duplicar** ni **Borrar** fuera del menú

#### Scenario: Abrir el menú con el teclado
- **WHEN** se da foco a «Más acciones de Herramienta Interna de Métricas» y se pulsa Enter
- **THEN** se abre un `role="menu"` con el foco en su primer ítem, las flechas lo recorren y Escape lo cierra dejando el foco en «Más»

#### Scenario: Borrar desde el menú
- **WHEN** se elige **Borrar** en el menú de una experiencia
- **THEN** se abre la confirmación «Borrar experiencia» con el foco en **Cancelar** y el menú cerrado

#### Scenario: Cancelar vuelve a «Más»
- **WHEN** se cancela la confirmación abierta desde el menú
- **THEN** no se llama a la API y el foco vuelve al botón «Más» de esa fila

#### Scenario: Borrado en curso
- **WHEN** el `DELETE` de una fila está pendiente
- **THEN** el ítem **Borrar** de su menú está deshabilitado

### Requirement: Campo de tags con autocompletado accesible
Los campos de tags del panel SHALL ser un combobox (`role="combobox"`, `aria-expanded`, `aria-controls`, `aria-autocomplete="list"` y `aria-activedescendant`) con un `listbox` de hasta 8 opciones en el mismo árbol, sin dependencias nuevas. Las flechas SHALL mover la opción activa sin sacar el foco del campo; Enter SHALL agregar la opción activa o, sin ella, lo escrito, sin enviar el formulario; Tab SHALL cerrar la lista sin agregar nada.

#### Scenario: Elegir con las flechas
- **WHEN** el foco está en Tags, se escribe «ja» y se pulsa flecha abajo
- **THEN** la lista está abierta (`aria-expanded="true"`), `aria-activedescendant` apunta a la opción `java` y el foco sigue en el campo

#### Scenario: Enter agrega la opción activa
- **WHEN** la opción activa es `java` y se pulsa Enter
- **THEN** `java` aparece como chip, el campo queda vacío, la lista se cierra y no se envía el formulario

#### Scenario: Enter sin opción activa
- **WHEN** se escribe un texto sin mover la opción activa y se pulsa Enter
- **THEN** se agrega lo escrito como hoy, con la regla de reuso del tag existente

#### Scenario: Tab no agrega
- **WHEN** la lista está abierta con una opción activa y se pulsa Tab
- **THEN** la lista se cierra, no se agrega ningún chip y el foco pasa al control siguiente

#### Scenario: Elegir con el mouse
- **WHEN** se hace clic en una opción
- **THEN** se agrega esa opción y el foco sigue en el campo

#### Scenario: Cantidad anunciada
- **WHEN** la lista se abre o cambia el filtro
- **THEN** una región `role="status"` anuncia «N sugerencias» o «Sin sugerencias»

### Requirement: Escape en un combobox abierto dentro de un diálogo
En un diálogo del panel, Escape con un combobox expandido SHALL cerrar solo su lista, sin cerrar el diálogo ni abrir el aviso de cambios sin guardar. Con la lista cerrada, Escape SHALL cerrar el diálogo como hasta ahora. Las teclas con Ctrl o Meta MUST NOT detenerse en el campo, así que Ctrl/Cmd+S SHALL guardar el formulario también con la lista abierta.

#### Scenario: Primer Escape
- **WHEN** la lista de Tags está abierta en «Editar experiencia» con un chip agregado y se pulsa Escape
- **THEN** la lista se cierra, el diálogo sigue abierto y no aparece «Tenés cambios sin guardar»

#### Scenario: Segundo Escape
- **WHEN** a continuación se pulsa Escape otra vez
- **THEN** aparece «Tenés cambios sin guardar», como con cualquier cierre de un formulario con cambios

#### Scenario: Otro diálogo sin combobox
- **WHEN** se pulsa Escape en un diálogo cuyo foco no está en un combobox expandido
- **THEN** el diálogo se cierra o avisa igual que antes de este change

#### Scenario: Guardar con la lista abierta
- **WHEN** la lista de Tags está abierta, el formulario tiene cambios y se pulsa Ctrl/Cmd+S
- **THEN** el formulario se guarda por el mismo camino que **Guardar** y el texto escrito sin agregar no se guarda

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

### Requirement: Tema del panel claro y oscuro con preferencia en cookie
Sin preferencia guardada, el panel (login incluido) SHALL usar `admin-dark` o `admin-light` según `prefers-color-scheme` y seguir sus cambios en vivo. El menú **Cuenta** SHALL ofrecer «Sistema», «Claro» y «Oscuro», que se guardan en la cookie `admin_theme` con `Path=/admin` y `SameSite=Strict` («Sistema» la borra). El panel MUST NOT usar `localStorage` ni `sessionStorage` para la preferencia.

#### Scenario: Sigue al sistema
- **WHEN** sin la cookie el sistema pasa de claro a oscuro con el panel abierto
- **THEN** el shell cambia de `admin-light` a `admin-dark` sin recargar

#### Scenario: Elegir Claro
- **WHEN** en **Cuenta** se elige «Claro» y se recarga la página
- **THEN** el panel abre en `admin-light`, existe la cookie `admin_theme=light` con `Path=/admin` y `localStorage` no tiene ninguna clave nueva

#### Scenario: La cookie no viaja a la API
- **WHEN** con la cookie guardada el panel pide `GET /api/admin/experiences`
- **THEN** la petición no lleva `admin_theme`

### Requirement: Barra lateral colapsable
Desde `lg`, la barra lateral SHALL poder contraerse a íconos con un botón con `aria-expanded`; en ese modo cada enlace SHALL conservar su nombre accesible, el contador de Revisión incluido, y mostrarlo en un tooltip al recibir foco o el puntero. El modo SHALL recordarse en la cookie `admin_nav`, con las mismas reglas que la del tema.

#### Scenario: Contraer y recargar
- **WHEN** se pulsa «Contraer barra» y se recarga
- **THEN** la barra sigue en modo íconos y el botón dice «Expandir barra» con `aria-expanded="false"`

#### Scenario: Nombre en modo íconos
- **WHEN** en modo íconos se enfoca con Tab el enlace de Revisión con 2 errores
- **THEN** su nombre accesible es «Revisión, 2 errores» y aparece un tooltip con «Revisión»

### Requirement: Controles compactos con objetivo táctil
Los botones `sm`, `xs`, `icon-sm` e `icon-xs` y el `Select` `sm` SHALL tener como altura mínima `--t-control-h-sm` (o su par `--t-control-h-xs`): 32 y 24 px con puntero fino y 44 px con `pointer: coarse` en pantalla. MUST NOT fijar su altura con `h-*` ni `size-*`.

#### Scenario: Filas de Perfiles en el teléfono
- **WHEN** a 375 px con emulación táctil se abre `/admin/perfiles`
- **THEN** «Editar» y «Más» de cada fila miden 44 × 44 px o más y la página no tiene desplazamiento horizontal

#### Scenario: Escritorio sin cambios
- **WHEN** en escritorio con el mouse se mide un botón `size="sm"`
- **THEN** su altura es 32 px

### Requirement: Sin degradados como estado en el panel
Ningún estado del panel (tag activo, cifras, barras) SHALL expresarse con un degradado: el tag activo del constructor SHALL llevar tinte, borde fuerte e ícono además de `aria-pressed`, y las cifras y barras del Dashboard, color sólido con cifras tabulares. Fuera del ícono de marca del login y del formulario de token, `src/` MUST NOT usar `text-gradient`, `bg-clip-text` ni `bg-brand-gradient`.

#### Scenario: Tag activo
- **WHEN** en **Selección** del constructor se activa el tag `dotnet`
- **THEN** el botón tiene `aria-pressed="true"`, un ícono de check y no tiene `bg-brand-gradient`

#### Scenario: Regla estática
- **WHEN** `DashboardPage.tsx` vuelve a usar `text-gradient`
- **THEN** el test de degradados falla señalando esa línea

### Requirement: Tabla de Postulaciones apilable
La tabla de Postulaciones SHALL tener un `caption` y, con su contenedor por debajo de 36rem, mostrarse apilada con el rótulo de cada columna y los roles de tabla. Como sus filas tienen controles, su contenedor MUST NOT ser una región con `tabIndex`.

#### Scenario: Postulaciones en el teléfono
- **WHEN** a 375 px se abre `/admin/postulaciones` con cinco postulaciones
- **THEN** cada postulación se ve como un bloque con sus rótulos, sin desplazamiento horizontal, y el menú de cada fila sigue alcanzable con Tab

### Requirement: Avisos del panel accesibles y sin estilos en línea
Los avisos SHALL salir de `shared/components/ui/toast.tsx`, sin `sonner`: éxito en una región `role="status"` y error en una `role="alert"`, presentes desde que se monta el panel. Cada aviso SHALL mostrar texto, descripción opcional y **Cerrar aviso**, y cerrarse solo (éxito a los 5 s, error a los 10 s) salvo mientras el puntero o el foco estén encima. Habrá como mucho 3 a la vez. El componente MUST NOT insertar `<style>`.

#### Scenario: Aviso de éxito anunciado
- **WHEN** se llama a `toast.success('Perfil guardado')`
- **THEN** el texto aparece dentro de la región `role="status"`, que ya existía vacía antes del aviso

#### Scenario: Error con descripción
- **WHEN** se llama a `toast.error('No se pudo cambiar la visibilidad de X', { description: 'Abrí el formulario para revisar sus datos.' })`
- **THEN** el texto y la descripción aparecen dentro de la región `role="alert"` con el botón **Cerrar aviso**

#### Scenario: Pausa con el foco
- **WHEN** el foco está en **Cerrar aviso** de un aviso de éxito y pasan más de 5 s
- **THEN** el aviso sigue visible y se cierra a los 5 s de que el foco sale

#### Scenario: Cerrar todos
- **WHEN** se llama a `toast.dismiss()` con avisos visibles
- **THEN** no queda ninguno y las dos regiones siguen en el documento

#### Scenario: Tope de avisos
- **WHEN** se disparan cuatro avisos seguidos
- **THEN** se ven los tres últimos

#### Scenario: Sin elementos de estilo
- **WHEN** se monta el `Toaster` y se muestra un aviso
- **THEN** el documento no tiene ningún `<style>` nuevo
