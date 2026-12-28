# admin-analytics-dashboard Specification

## Purpose
Responder de un vistazo qué perfiles curados se están viendo, en qué idioma y cuándo, con los datos de `ProfileView` que ya registra la ruta pública.

## Requirements

### Requirement: Panel de visitas
`/admin` SHALL mostrar, desde `GET /api/admin/analytics/views`, el total de visitas de personas (`HUMAN`) del rango y los desgloses por idioma (`byLocale`) y por día (`byDay`); sin un perfil elegido, también el desglose por perfil (`byProfile`), de mayor a menor. Sin visitas de personas, el estado vacío SHALL convivir con la tabla **Por tipo** cuando hay visitas propias o de bots.

#### Scenario: Dashboard con datos
- **WHEN** la API devuelve `total: 12`, dos perfiles y dos idiomas
- **THEN** se muestra 12 como total, los dos perfiles ordenados de mayor a menor y los dos idiomas con su cantidad

#### Scenario: Sin visitas
- **WHEN** la API devuelve `total: 0`, listas vacías y `byKind` en cero
- **THEN** se muestra un estado vacío explicando que todavía no hay visitas, sin errores

#### Scenario: Solo visitas propias o de bots
- **WHEN** la API devuelve `total: 0` y `byKind` con 3 `OWNER` y 2 `BOT`
- **THEN** se muestra el estado vacío de las visitas de personas y, debajo, la tabla **Por tipo** con esos conteos

#### Scenario: Con un perfil elegido
- **WHEN** se abre `/admin?perfil=<id de all>` y la API devuelve `total: 5` para ese perfil
- **THEN** se muestra 5 como total, la sección **Por perfil** y la tarjeta «Perfiles vistos» no aparecen y las demás secciones muestran los datos de `all`

### Requirement: Rango de fechas
El dashboard SHALL permitir elegir el rango (por defecto los últimos 30 días) y propagarlo como `from` y `to` a la API; cambiar el rango SHALL recargar los datos. El rango elegido SHALL reflejarse en `?dias=` (7, 30, 90 o 365) con `replace`, y abrir `/admin` con ese parámetro SHALL usar ese rango. Un valor ausente o desconocido SHALL usar 30 días sin reescribir la URL.

#### Scenario: Cambio de rango
- **WHEN** se elige "últimos 7 días"
- **THEN** se pide `GET /api/admin/analytics/views?from=<hace 7 días>&to=<hoy>` y las cifras se actualizan

#### Scenario: Rango en la URL
- **WHEN** se elige "últimos 90 días" y se recarga la página
- **THEN** la URL es `/admin?dias=90`, el selector muestra «Últimos 90 días» y la API recibe ese rango

#### Scenario: Valor desconocido
- **WHEN** se abre `/admin?dias=15`
- **THEN** el selector muestra «Últimos 30 días», se pide ese rango y la URL no cambia

#### Scenario: Sin entrada nueva en el historial
- **WHEN** se cambia el rango dos veces y se pulsa *Atrás* en el navegador
- **THEN** se sale del Dashboard a la pantalla anterior, sin pasar por los rangos intermedios

### Requirement: Serie diaria legible
La serie `byDay` SHALL representarse como un gráfico de barras con color sólido del tema del panel, en el que cada barra expone su fecha y su cantidad como texto alternativo o `title`. Con un rango de más de 45 días SHALL agrupar por semana (lunes a domingo, con la primera y la última parciales), titularse «Visitas por semana» y exponer en cada barra la semana y su suma.

#### Scenario: Serie
- **WHEN** `byDay` trae tres días con 1, 5 y 2 visitas
- **THEN** hay tres barras, la del día con 5 es la más alta y cada una expone su fecha y su cantidad como texto

#### Scenario: Rango de 90 días
- **WHEN** se elige «Últimos 90 días» y `byDay` trae visitas el lunes 2 y el miércoles 4 de noviembre de 2026
- **THEN** el gráfico se titula «Visitas por semana» y una sola barra, «Semana del 2 nov», expone la suma de las dos

### Requirement: Enlace al perfil
Cada perfil del desglose SHALL enlazar a su ficha de edición y a su vista pública.

#### Scenario: Navegación desde el dashboard
- **WHEN** se pulsa el nombre de un perfil del desglose
- **THEN** se abre su ficha en `/admin/perfiles/{id}`

### Requirement: Tabla de orígenes en el dashboard
El dashboard SHALL mostrar una tabla **Por origen** con el resultado de `byReferrer`, ordenada por visitas descendente, dentro del mismo rango de fechas que el resto del panel. Cuando el rango no tiene visitas, SHALL mostrar el mismo estado vacío que las demás tablas.

#### Scenario: Orígenes en el rango
- **WHEN** hay visitas desde LinkedIn y visitas directas en los últimos 30 días
- **THEN** la tabla lista `linkedin.com` y `directo` con sus conteos, de mayor a menor

#### Scenario: El rango se aplica
- **WHEN** se cambia el rango a 7 días
- **THEN** la tabla de orígenes se recalcula junto con las demás

#### Scenario: Sin visitas
- **WHEN** el rango elegido no tiene visitas
- **THEN** la tabla de orígenes muestra el estado vacío y no una tabla con ceros

### Requirement: Tabla por tipo de visita en el dashboard
El dashboard SHALL mostrar una tabla **Por tipo** con `byKind` en el mismo rango, con las filas *Personas* (`HUMAN`), *Tus visitas* (`OWNER`) y *Bots* (`BOT`) en ese orden y con ceros incluidos, y una línea que explique que solo las de personas suman en el total y en las visitas de cada perfil. Si los tres tipos están en cero, SHALL mostrar el estado vacío de las demás tablas.

#### Scenario: Los tres tipos
- **WHEN** la API devuelve `byKind` con 12 `HUMAN`, 3 `OWNER` y 5 `BOT`
- **THEN** la tabla lista Personas 12, Tus visitas 3 y Bots 5, en ese orden, junto a la línea explicativa

#### Scenario: El rango se aplica
- **WHEN** se cambia el rango a 7 días
- **THEN** la tabla por tipo se recalcula junto con las demás

#### Scenario: Sin ninguna visita
- **WHEN** los tres tipos están en cero
- **THEN** la tabla por tipo muestra el estado vacío y no una tabla con ceros

### Requirement: Tabla por enlace en el dashboard
El dashboard SHALL mostrar una tabla **Por enlace** con `byShareLink` del mismo rango: etiqueta, perfil, portal, si está revocado y visitas, de mayor a menor, y una fila final «Sin enlace» con `total` menos la suma. Sin visitas atribuidas a enlaces SHALL mostrar un estado vacío que explique cómo crear un enlace desde la pestaña Publicación.

#### Scenario: Enlaces en el rango
- **WHEN** la API devuelve `total: 10` y `byShareLink` con «Acme» 4 y «Globex» 2 (revocado)
- **THEN** la tabla lista Acme 4, Globex 2 marcado como revocado y «Sin enlace» 4, en ese orden

#### Scenario: El rango se aplica
- **WHEN** se cambia el rango a 7 días
- **THEN** la tabla por enlace se recalcula junto con las demás

#### Scenario: Sin enlaces
- **WHEN** `byShareLink` es una lista vacía
- **THEN** la tabla muestra el estado vacío con la indicación de la pestaña Publicación

### Requirement: Tabla por portal en el dashboard
El dashboard SHALL mostrar una tabla **Por portal** con `bySource` del mismo rango, de mayor a menor, y una fila final «Sin portal» con `total` menos la suma, junto a una línea que aclare que **Por origen** depende del referrer, que en producción casi nunca llega. Sin portales SHALL mostrar el estado vacío.

#### Scenario: Portales en el rango
- **WHEN** la API devuelve `total: 10` y `bySource` con `linkedin` 5 e `indeed` 3
- **THEN** la tabla lista linkedin 5, indeed 3 y «Sin portal» 2

#### Scenario: Sin portales
- **WHEN** `bySource` es una lista vacía
- **THEN** la tabla por portal muestra el estado vacío y no una tabla con ceros

### Requirement: Resumen de postulaciones en el dashboard
El dashboard SHALL mostrar, sobre los totales, una franja de una línea con las postulaciones activas (`GET /api/admin/applications/summary`): el total y cada estado activo con más de cero, más el enlace **Ver postulaciones**. No SHALL depender del rango de fechas ni sumar tarjetas. Con cero activas SHALL decir «Sin postulaciones activas»; si la consulta falla, la franja MUST NOT mostrarse y el resto sigue.

#### Scenario: Con activas
- **WHEN** el resumen trae `active: 3` con 2 `APPLIED` y 1 `OFFER`
- **THEN** la franja dice «Postulaciones activas: 3 · 2 postuladas · 1 con oferta» y enlaza a `/admin/postulaciones`

#### Scenario: El rango no la cambia
- **WHEN** se cambia el rango a 7 días
- **THEN** no se vuelve a pedir el resumen y la franja sigue igual

#### Scenario: Falla el resumen
- **WHEN** el resumen responde 500 y las visitas 200
- **THEN** el dashboard muestra las visitas y no muestra la franja

### Requirement: Filtro por perfil en el Dashboard
El Dashboard SHALL ofrecer un selector **Perfil** («Todos los perfiles» y cada perfil, los archivados al final y marcados) reflejado en `?perfil=<id>` con `replace`, conservando `?dias=`, y SHALL pedir la API con ese `profileId`. Con un perfil, SHALL mostrar «Mostrando solo <slug>» con **Editar**, **Ver** (si no está archivado) y **Quitar filtro**. Un id desconocido SHALL mostrar «Todos los perfiles» sin reescribir la URL. Cada fila de **Por perfil** SHALL enlazar a **Solo este**.

#### Scenario: Elegir un perfil
- **WHEN** en `/admin?dias=90` se elige `tech-lead-dotnet` en **Perfil**
- **THEN** la URL pasa a `/admin?dias=90&perfil=<id>` sin sumar una entrada al historial, la API recibe `profileId=<id>` con el rango de 90 días y aparece «Mostrando solo tech-lead-dotnet»

#### Scenario: Solo este
- **WHEN** en **Por perfil** se pulsa **Solo este** en la fila de `all`
- **THEN** la URL suma `?perfil=<id de all>`, conserva `?dias=` y el selector muestra `all`

#### Scenario: Quitar filtro
- **WHEN** con un perfil elegido se pulsa **Quitar filtro**
- **THEN** la URL queda sin `?perfil=`, el selector muestra «Todos los perfiles» y vuelve la sección **Por perfil**

#### Scenario: Recargar
- **WHEN** se recarga `/admin?perfil=<id>&dias=7`
- **THEN** se pide la API una sola vez, con ese `profileId` y el rango de 7 días, y no antes sin el filtro

#### Scenario: Id desconocido
- **WHEN** se abre `/admin?perfil=no-existe`
- **THEN** el selector muestra «Todos los perfiles», la API se pide sin `profileId` y la URL no cambia

#### Scenario: Perfil borrado mientras se mira
- **WHEN** la API responde 404 a la consulta con `profileId`
- **THEN** se muestra «Ese perfil ya no existe.» con **Ver todos los perfiles**, que quita `?perfil=`

#### Scenario: Perfil archivado
- **WHEN** se elige un perfil archivado
- **THEN** la franja lo marca `archivado`, ofrece **Editar** y no ofrece **Ver**

#### Scenario: Perfil sin visitas en el rango
- **WHEN** el perfil elegido tiene `total: 0` y `byKind` en cero
- **THEN** se muestra «Este perfil no tuvo visitas de personas en el rango.»

### Requirement: Comparación con el período anterior en el Dashboard
Bajo la cifra «Visitas en el rango», el Dashboard SHALL mostrar la diferencia con `previous.total` como texto, con signo y el total anterior, nombrando el período por su largo (los N días anteriores o el año anterior), sin porcentajes y sin depender del color. Con `previous.total` en 0 SHALL decir que no hubo visitas de personas en ese período.

#### Scenario: Sube
- **WHEN** con 30 días la API devuelve `total: 12` y `previous.total: 8`
- **THEN** se lee «+4 frente a los 30 días anteriores (8)»

#### Scenario: Baja
- **WHEN** con 7 días la API devuelve `total: 3` y `previous.total: 5`
- **THEN** se lee «−2 frente a los 7 días anteriores (5)»

#### Scenario: Igual
- **WHEN** la API devuelve `total: 6` y `previous.total: 6` con 90 días
- **THEN** se lee «Igual que los 90 días anteriores (6)»

#### Scenario: Sin período anterior
- **WHEN** la API devuelve `previous.total: 0` con 30 días
- **THEN** se lee «Sin visitas de personas en los 30 días anteriores»

#### Scenario: Último año
- **WHEN** con «Último año» la API devuelve `total: 40` y `previous.total: 25`
- **THEN** se lee «+15 frente al año anterior (25)»

#### Scenario: Con un perfil elegido
- **WHEN** con `?perfil=<id>` la API devuelve `total: 2` y `previous.total: 0`
- **THEN** la comparación usa esas cifras del perfil

### Requirement: Tablas por enlace y por portal legibles en el teléfono
Las tablas **Por enlace** y **Por portal** SHALL tener un `caption`, encabezado fijo dentro de un contenedor de alto máximo y, cuando su contenedor mide menos de 36rem, una versión apilada en la que cada celda muestra el rótulo de su columna y conserva los roles de tabla. El orden de las filas, la fila final y el estado vacío no cambian.

#### Scenario: Apilada en el teléfono
- **WHEN** a 375 px el Dashboard muestra **Por enlace** con «Acme» 4 y «Sin enlace» 6
- **THEN** cada fila se ve como un bloque con «Enlace», «Perfil», «Portal» y «Visitas» como rótulos, sin desplazamiento horizontal

#### Scenario: Roles conservados
- **WHEN** se lee la tabla apilada con un lector de pantalla
- **THEN** expone `table`, `row`, `columnheader` y `cell`, y su nombre es el `caption`

#### Scenario: Encabezado fijo
- **WHEN** en escritorio **Por enlace** tiene más filas de las que entran en su contenedor y se desplaza
- **THEN** la fila de encabezados queda visible

### Requirement: Jerarquía del Dashboard
El Dashboard SHALL mostrar, en este orden: una sola región «Avisos» con los avisos de postulaciones, integraciones e IA que apliquen; «Para hacer hoy» con los conteos de seguimiento y enlaces a Postulaciones; indicadores sólidos (visitas, perfiles vistos y «Visitas atribuidas» en lugar de «Idiomas»); **Por enlace** y **Por portal**; la serie y **Por perfil**; y un bloque «Detalle» con origen, idioma y tipo, visibles.

#### Scenario: Orden de las secciones
- **WHEN** se abre `/admin` con visitas atribuidas y una postulación para hoy
- **THEN** los encabezados aparecen en el orden «Avisos», «Para hacer hoy», los indicadores, «Por enlace», «Por portal», la serie, «Por perfil» y «Detalle»

#### Scenario: Visitas atribuidas
- **WHEN** la API devuelve `total: 10` y `byShareLink` con 4 y 2
- **THEN** el indicador «Visitas atribuidas» muestra 6 y no hay un indicador «Idiomas»

#### Scenario: Sin avisos ni pendientes
- **WHEN** no hay avisos que mostrar ni postulaciones activas
- **THEN** no se renderizan la región «Avisos» ni «Para hacer hoy»

#### Scenario: Cómo se cuenta
- **WHEN** se abre «¿Cómo se cuenta?»
- **THEN** se ve la explicación de personas, visitas propias, bots, referrer y portales, y las líneas explicativas de cada tabla siguen visibles sin abrirlo

### Requirement: Un pedido del agregado por combinación de filtros
En una carga de `/admin`, en cualquier ancho de pantalla, el Dashboard SHALL pedir `GET /api/admin/analytics/views` una sola vez por combinación de `from`, `to` y `profileId`. Volver a una combinación vista en los últimos 5 minutos MUST NOT pedirla de nuevo. No cuentan el reintento tras un error distinto de 401 y 404, el reenvío después de reautenticarse ni **Reintentar**.

#### Scenario: Carga en un teléfono
- **WHEN** se abre `/admin` en un viewport de 375 × 812 táctil
- **THEN** sale un solo pedido al agregado, con el rango de 30 días y sin `profileId`

#### Scenario: Carga en escritorio con filtros
- **WHEN** se abre `/admin?perfil=<id>&dias=7` en un viewport de escritorio
- **THEN** sale un solo pedido al agregado, con ese `profileId` y el rango de 7 días, y ninguno sin `profileId`

#### Scenario: Volver a un rango ya visto
- **WHEN** en `/admin` se pasa de 30 días a 7 y enseguida de vuelta a 30
- **THEN** hay un pedido para 30 días y uno para 7, y el regreso a 30 no pide de nuevo
