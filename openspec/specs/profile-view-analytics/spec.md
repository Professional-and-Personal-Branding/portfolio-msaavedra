# profile-view-analytics Specification

## Purpose
Registra cada visita pública a un perfil curado, sin datos personales en claro, y ofrece al administrador una lectura agregada que alimentará el dashboard.

## Requirements

### Requirement: Registro de visita en cada resolución pública exitosa
Cuando `GET /api/curated-profiles/:slug` responde 200, el sistema SHALL crear un `ProfileView` con `curatedProfileId`, `locale` servido, `referrer` y `userAgent` (si vienen), `ipHash` (HMAC-SHA256 de la IP con `ANALYTICS_SALT`, nunca la IP), `kind` y `viewedAt`, y SHALL incrementar `views` del perfil en 1 de forma atómica solo si `kind` es `HUMAN`. Respuestas 401/404 MUST NOT registrar nada. Un fallo al registrar MUST NOT alterar la respuesta pública (se registra en log).

#### Scenario: Visita registrada
- **WHEN** un cliente hace `GET /api/curated-profiles/all?locale=en` con `User-Agent: TestUA`
- **THEN** existe un nuevo `ProfileView` del perfil `all` con `locale: "en"`, `userAgent: "TestUA"`, `kind: "HUMAN"`, `viewedAt` reciente, y `views` del perfil aumentó en 1

#### Scenario: Visita que no suma
- **WHEN** la visita se clasifica como `OWNER` o `BOT`
- **THEN** existe un nuevo `ProfileView` con ese `kind` y `views` del perfil no cambió

#### Scenario: IP nunca en claro
- **WHEN** se registra una visita desde la IP `203.0.113.7`
- **THEN** `ipHash` es un hex de 64 caracteres y ninguna columna contiene `203.0.113.7`

#### Scenario: Acceso denegado no registra
- **WHEN** un cliente pide un perfil `PROTECTED` sin token (401) o un slug inexistente (404)
- **THEN** el número de `ProfileView` no cambia

### Requirement: Lectura agregada para el administrador
`GET /api/admin/analytics/views` SHALL devolver `{ from, to, total, byProfile: [{ profileId, slug, views }], byLocale: [{ locale, views }], byDay: [{ day, views }], byKind: [{ kind, views }], previous }` para el rango `from`/`to` (ISO, default últimos 30 días), con `byProfile` por vistas descendente y `byDay` ascendente. `total` y los desgloses cuentan solo `HUMAN`; `byKind` cuenta todas las filas, con `HUMAN`, `OWNER` y `BOT` en ese orden. Requiere token de administrador.

#### Scenario: Agregado tras visitas
- **WHEN** se registraron 3 visitas `HUMAN` a `all` (2 en `es`, 1 en `en`) dentro del rango y el administrador consulta
- **THEN** `total ≥ 3`, `byProfile` contiene `{ slug: "all", views ≥ 3 }` y `byLocale` contiene `es` y `en`

#### Scenario: Desglose por tipo
- **WHEN** un rango sin otras visitas tiene 2 visitas `HUMAN`, 1 `OWNER` y 1 `BOT` y el administrador consulta
- **THEN** `total` es 2, la suma de `byProfile` es 2 y `byKind` es `[{ kind: "HUMAN", views: 2 }, { kind: "OWNER", views: 1 }, { kind: "BOT", views: 1 }]`

#### Scenario: Tipos sin visitas
- **WHEN** el rango no tiene visitas
- **THEN** `total` es 0 y `byKind` trae los tres tipos con `views: 0`

#### Scenario: Sin token
- **WHEN** un cliente sin token consulta `/api/admin/analytics/views`
- **THEN** recibe 401

#### Scenario: Rango inválido
- **WHEN** envía `from=ayer`
- **THEN** recibe 400

#### Scenario: Id del perfil en el desglose
- **WHEN** el rango tiene visitas `HUMAN` del perfil `all` y el administrador consulta
- **THEN** la fila de `all` en `byProfile` trae `profileId` igual al `id` que `GET /api/admin/curated-profiles` devuelve para `all`

### Requirement: El rango de fechas es cerrado
El rango `from`/`to` SHALL ser cerrado: una fecha sin hora se resuelve al borde de ese día en UTC, inicio para `from` y final para `to`. Un instante completo SHALL respetarse tal cual, para consultar ventanas más finas que un día.

#### Scenario: El día en curso entra en el rango
- **WHEN** se registra una visita hoy y el administrador consulta `?from=<hoy>&to=<hoy>`
- **THEN** esa visita está en `total` y `byDay` contiene el día de hoy

#### Scenario: Ventana de horas
- **WHEN** consulta `?from=2026-10-05T12:00:00Z&to=2026-10-05T13:00:00Z`
- **THEN** solo cuenta las visitas de esa hora

### Requirement: Agregado por origen de la visita
El agregado de visitas SHALL incluir `byReferrer: { referrer, views }[]`, construido **sobre el `referrer` que ya se persiste** desde la Fase 3, con las mismas visitas que `total`. Los únicos datos de origen nuevos que SHALL persistirse son `shareLinkId` y `source` (`share-links`); MUST NOT persistirse la URL completa del origen: solo su host. La cookie de sesión solo SHALL leerse para clasificar la visita y MUST NOT guardarse.

#### Scenario: Solo el host
- **WHEN** el `referrer` trae path y query
- **THEN** el agregado guarda únicamente el host, sin path ni parámetros

#### Scenario: El total no cambia
- **WHEN** se compara la suma de `byReferrer` con `total` en el mismo rango
- **THEN** son iguales

#### Scenario: La cookie no se guarda
- **WHEN** se registra una visita `OWNER` con la cookie `portfolio_session`
- **THEN** ninguna columna del `ProfileView` contiene el token ni parte de él

#### Scenario: La atribución no reemplaza al referrer
- **WHEN** una visita llega con `?via=` de un enlace con portal `linkedin` y sin header `Referer`
- **THEN** cuenta bajo `directo` en `byReferrer` y bajo `linkedin` en `bySource`

### Requirement: Normalización del origen de la visita
La normalización del `referrer` SHALL ser una función pura de dominio con estas reglas:

- `referrer` nulo, vacío o no parseable → `"directo"`.
- Una URL válida → su host en minúsculas, sin el prefijo `www.`.
- Un host que coincide con el de `FRONTEND_URL` → `"interno"`, para no contar la navegación dentro del sitio como tráfico entrante.

#### Scenario: Origen externo
- **WHEN** una visita llega con `referrer: "https://www.linkedin.com/feed/"`
- **THEN** cuenta bajo `linkedin.com`

#### Scenario: Sin referrer
- **WHEN** una visita llega sin `referrer`
- **THEN** cuenta bajo `directo`

#### Scenario: Navegación interna
- **WHEN** el `referrer` es una URL del propio `FRONTEND_URL`
- **THEN** cuenta bajo `interno` y no como tráfico entrante

#### Scenario: Referrer basura
- **WHEN** el `referrer` no es una URL parseable
- **THEN** cuenta bajo `directo` y no rompe el agregado

### Requirement: La respuesta pública no espera al registro de la visita
La resolución pública SHALL devolver su resultado sin esperar a que termine el registro de la visita: el caso de uso lo entrega a un puerto de tareas en segundo plano y responde. La validación de la sesión que clasifica la visita SHALL ocurrir dentro de esa tarea. El registro SHALL seguir siendo atómico (`ProfileView` y, si es `HUMAN`, `views + 1` en una transacción) y un fallo SHALL quedar en el log sin propagarse. El puerto MUST NOT depender de Nest ni de Prisma.

#### Scenario: Responde antes de escribir
- **WHEN** el caso de uso resuelve con contexto de visita y el repositorio de visitas todavía no terminó de escribir
- **THEN** `execute()` ya devolvió el resultado exitoso, idéntico al que devuelve sin contexto

#### Scenario: Responde antes de validar la sesión
- **WHEN** el caso de uso resuelve con un token de sesión y el verificador todavía no respondió
- **THEN** `execute()` ya devolvió el resultado exitoso, idéntico al que devuelve sin token

#### Scenario: La visita se registra igual
- **WHEN** un cliente sin sesión hace `GET /api/curated-profiles/all` con un `User-Agent` de navegador y se esperan las tareas en segundo plano
- **THEN** existe un `ProfileView` nuevo de `all` con `kind: "HUMAN"` y su `views` aumentó exactamente en 1

#### Scenario: Un fallo en segundo plano no se propaga
- **WHEN** el repositorio rechaza el registro de una visita
- **THEN** la respuesta pública ya fue 200, el error queda en el log con el nombre de la tarea y no hay rechazos sin manejar

#### Scenario: Todo o nada
- **WHEN** una de las dos escrituras del registro de una visita `HUMAN` falla (por ejemplo, el perfil se borró entre la resolución y el registro)
- **THEN** no queda ningún `ProfileView` nuevo ni cambio en `views`, y el error queda en el log

### Requirement: Espera determinista de las tareas en segundo plano
El puerto de tareas SHALL ofrecer `whenIdle()`, que resuelve cuando no queda ninguna tarea en vuelo, incluidas las lanzadas mientras se esperaba. Las pruebas que cuentan visitas, o que comprueban que no se registró ninguna, MUST esperarlo antes de leer y MUST NOT usar esperas por tiempo.

#### Scenario: Esperar varias visitas
- **WHEN** se hacen tres `GET` públicos seguidos y se espera `whenIdle()`
- **THEN** las tres visitas ya están en la base

#### Scenario: Un 404 no registra, comprobado después de esperar
- **WHEN** se pide un slug inexistente y se espera `whenIdle()`
- **THEN** el número de `ProfileView` no cambió

### Requirement: El apagado ordenado no pierde visitas en vuelo
Al cerrar la aplicación, las tareas en vuelo SHALL drenarse antes de desconectar la base, con un tope de 5 s. Si el tope vence, SHALL registrarse un aviso con la cantidad de tareas pendientes y el cierre SHALL continuar.

#### Scenario: Cerrar con una visita escribiéndose
- **WHEN** se hace un `GET` público cuyo registro tarda y se cierra la aplicación sin esperar
- **THEN** el cierre termina después de la escritura y la visita está en la base

#### Scenario: Tope vencido
- **WHEN** una tarea en vuelo no termina antes del tope
- **THEN** el cierre continúa y el log tiene un aviso con la cantidad de tareas pendientes

### Requirement: Clasificación de la visita
Cada visita SHALL guardarse con `kind`: `OWNER` si la petición trae una sesión de administrador válida (cookie `portfolio_session` o `Authorization: Bearer`, con la validación del guard del panel); si no, `BOT` si el `User-Agent` falta o coincide con la lista de patrones; si no, `HUMAN`. Una sesión ausente, vencida o inválida MUST NOT producir 401 ni cambiar la respuesta. El token MUST NOT persistirse ni escribirse en el log.

#### Scenario: Visita propia con la cookie del panel
- **WHEN** un cliente con la cookie `portfolio_session` emitida por el login hace `GET /api/curated-profiles/all` y se espera `whenIdle()`
- **THEN** responde 200, el nuevo `ProfileView` tiene `kind: "OWNER"` y `views` del perfil no cambió

#### Scenario: Sesión vencida o forjada
- **WHEN** un cliente con un `User-Agent` de navegador manda una cookie `portfolio_session` vencida o firmada con otro secreto
- **THEN** responde 200 con el mismo cuerpo que sin cookie, el `ProfileView` tiene `kind: "HUMAN"` y `views` aumentó en 1

#### Scenario: Bot que ejecuta JS
- **WHEN** un cliente sin sesión pide el perfil con un `User-Agent` que contiene `Googlebot` o `HeadlessChrome`
- **THEN** el `ProfileView` tiene `kind: "BOT"` y `views` no cambió

#### Scenario: Sin User-Agent
- **WHEN** un cliente sin sesión pide el perfil sin header `User-Agent`
- **THEN** el `ProfileView` tiene `kind: "BOT"`

#### Scenario: La sesión gana al User-Agent
- **WHEN** un cliente con sesión válida pide el perfil con un `User-Agent` que contiene `HeadlessChrome`
- **THEN** el `ProfileView` tiene `kind: "OWNER"`

#### Scenario: El verificador falla
- **WHEN** la validación de la sesión lanza un error (por ejemplo, la base no responde al buscar el administrador)
- **THEN** la respuesta ya fue 200, la visita se clasifica sin sesión y el log no contiene el token

### Requirement: Clasificador de User-Agent puro y versionado
`classifyUserAgent` SHALL ser una función pura de dominio, sin dependencias externas, que compara sin distinguir mayúsculas contra una lista de patrones versionada en el repositorio: buscadores que ejecutan JS, navegadores automatizados y de medición, previsualizadores, monitores y clientes programáticos. Devuelve `BOT` o `HUMAN`. Todo cambio de la lista SHALL subir su versión y sumar un caso de prueba.

#### Scenario: Navegadores reales
- **WHEN** se clasifican los `User-Agent` de Chrome, Firefox y Safari de escritorio y de Chrome y Safari móviles
- **THEN** todos dan `HUMAN`

#### Scenario: Bots conocidos
- **WHEN** se clasifican los `User-Agent` de Googlebot móvil, HeadlessChrome, Lighthouse, bingbot y `curl`
- **THEN** todos dan `BOT`

#### Scenario: Sin falsos positivos por subcadena
- **WHEN** se clasifica el `User-Agent` de un teléfono Android de la marca Cubot, `TestUA` o `example-seed`
- **THEN** dan `HUMAN`

### Requirement: Reclasificación idempotente de las visitas existentes
`npm run views:reclassify` SHALL recalcular con `classifyUserAgent` el `kind` de las filas que no son `OWNER`, y `views` de cada perfil como la cantidad de sus `ProfileView` con `kind` `HUMAN`. Sin `--apply` SHALL informar los cambios sin escribir; con `--apply` SHALL escribirlos en una transacción. MUST NOT tocar filas `OWNER` y correrlo dos veces SHALL dejar la base igual.

#### Scenario: Filas previas a la migración
- **WHEN** se aplica la migración sobre una base con visitas
- **THEN** todas las filas existentes quedan con `kind: "HUMAN"` y la cantidad de filas y los `views` no cambian

#### Scenario: Reclasificar bots viejos
- **WHEN** un perfil tiene 5 visitas `HUMAN`, 2 de ellas con `User-Agent` `HeadlessChrome`, y se corre con `--apply`
- **THEN** esas 2 quedan `BOT` y `views` del perfil queda en 3

#### Scenario: Simulación
- **WHEN** se corre sin `--apply`
- **THEN** informa por perfil los `views` actuales y los nuevos y los cambios de `kind`, y la base no cambia

#### Scenario: Idempotencia
- **WHEN** se corre con `--apply` dos veces seguidas
- **THEN** la segunda corrida no informa cambios

#### Scenario: Las propias se respetan
- **WHEN** existe una fila `OWNER` con un `User-Agent` de navegador común
- **THEN** después de correr con `--apply` sigue siendo `OWNER`

### Requirement: Desglose por enlace y por portal
El agregado de visitas SHALL incluir `byShareLink: [{ shareLinkId, code, label, slug, portal, revoked, views }]` y `bySource: [{ source, views }]`, con las visitas `HUMAN` del rango que tienen `shareLinkId` o `source`, ordenados por `views` descendente. Las visitas sin enlace o sin portal MUST NOT formar una fila, así que cada suma SHALL ser menor o igual que `total`.

#### Scenario: Enlaces y portales en el rango
- **WHEN** en un rango sin otras visitas hay 3 visitas `HUMAN` por el enlace «Acme» (portal `linkedin`), 2 `HUMAN` con `src=indeed`, 1 `HUMAN` directa y 1 `BOT` por «Acme»
- **THEN** `total` es 6, `byShareLink` es `[{ label: "Acme", views: 3, ... }]` y `bySource` es `[{ source: "linkedin", views: 3 }, { source: "indeed", views: 2 }]`

#### Scenario: Enlace revocado o de un perfil archivado
- **WHEN** un enlace con visitas en el rango se revoca o su perfil se archiva
- **THEN** sigue en `byShareLink` con sus visitas, `revoked` refleja su estado y `slug` es el de su perfil

#### Scenario: Sin atribuciones
- **WHEN** el rango tiene visitas pero ninguna con enlace ni portal
- **THEN** `byShareLink` y `bySource` son listas vacías

### Requirement: El contador de visitas no cambia la fecha de modificación del perfil
Incrementar `views` al registrar una visita `HUMAN` y escribir `views` con `npm run views:reclassify -- --apply` MUST NOT modificar `CuratedProfile.updatedAt`: una visita no es una edición. El incremento SHALL seguir siendo atómico y en la misma transacción que el `ProfileView`, de modo que si una de las dos escrituras falla no queda ninguna.

#### Scenario: Una visita humana no mueve updatedAt
- **WHEN** el perfil `tech-lead-dotnet` tiene `updatedAt` en `2026-01-15T12:00:00.000Z` y un navegador hace `GET /api/curated-profiles/tech-lead-dotnet`
- **THEN** después de esperar las tareas en segundo plano, `views` del perfil aumentó en 1 y `updatedAt` sigue exactamente en `2026-01-15T12:00:00.000Z`

#### Scenario: La reclasificación no mueve updatedAt
- **WHEN** se aplica una reclasificación que cambia `views` de un perfil cuyo `updatedAt` es `2026-01-15T12:00:00.000Z`
- **THEN** `views` queda en el valor esperado y `updatedAt` no cambia

#### Scenario: Todo o nada se mantiene
- **WHEN** se intenta registrar una visita `HUMAN` de un perfil que no existe
- **THEN** la operación falla, no queda ningún `ProfileView` nuevo y ningún `views` cambia

#### Scenario: Una edición sí mueve updatedAt
- **WHEN** el administrador guarda un cambio del perfil con `PATCH /api/admin/curated-profiles/:id`
- **THEN** `updatedAt` pasa a la fecha y hora del guardado

### Requirement: Filtro por perfil en el agregado
`GET /api/admin/analytics/views` SHALL aceptar `profileId` opcional (el id de un perfil curado). Con él, `total`, todos los desgloses, `byKind` y `previous` SHALL contar solo las visitas de ese perfil, con las mismas reglas de tipo. Un perfil archivado SHALL responder 200 con sus visitas. Un `profileId` que no corresponde a ningún perfil SHALL responder 404 sin consultar visitas; un rango inválido SHALL responder 400 antes de buscar el perfil.

#### Scenario: Solo ese perfil
- **WHEN** en un rango sin otras visitas hay 3 visitas `HUMAN` de `all` (2 en `es` por el enlace «Acme», sin portal, 1 en `en` con `src=indeed`) y 2 `HUMAN` de `tech-lead-dotnet`, y se consulta con `profileId` de `all`
- **THEN** `total` es 3, `byProfile` es `[{ profileId: <id de all>, slug: "all", views: 3 }]`, `byLocale` suma 3, `byShareLink` solo trae «Acme» con 2 y `bySource` trae `indeed` con 1

#### Scenario: byKind del perfil
- **WHEN** el perfil `all` tiene en el rango 2 visitas `HUMAN`, 1 `OWNER` y 1 `BOT`, y otro perfil tiene 4 `BOT`
- **THEN** con `profileId` de `all`, `byKind` es `[{ kind: "HUMAN", views: 2 }, { kind: "OWNER", views: 1 }, { kind: "BOT", views: 1 }]`

#### Scenario: Perfil sin visitas en el rango
- **WHEN** se consulta con el `profileId` de un perfil existente que no tuvo visitas en el rango
- **THEN** responde 200 con `total` 0, `byProfile` vacío y `byKind` con los tres tipos en 0

#### Scenario: Perfil archivado
- **WHEN** un perfil con 2 visitas `HUMAN` en el rango se archiva y se consulta con su `profileId`
- **THEN** responde 200 con `total` 2

#### Scenario: Perfil inexistente
- **WHEN** se consulta con `profileId=no-existe`
- **THEN** responde 404 con el cuerpo de error estándar y sin detalles de la base

#### Scenario: Rango inválido con perfil
- **WHEN** se consulta con `profileId=no-existe` y `from=ayer`
- **THEN** responde 400

#### Scenario: Sin filtro no cambia
- **WHEN** se consulta el mismo rango sin `profileId`
- **THEN** `total`, `byProfile`, `byLocale`, `byDay`, `byKind`, `byReferrer`, `byShareLink` y `bySource` son los mismos que antes de este change

### Requirement: Período anterior en el agregado
La respuesta SHALL incluir `previous: { from, to, total }`, el período inmediatamente anterior al rango resuelto y de la misma longitud: termina 1 ms antes de `from` y empieza `to − from` ms antes de su propio `to`, sin superposición ni hueco. `previous.total` SHALL contar solo visitas `HUMAN` y respetar `profileId`.

#### Scenario: Siete días con fechas sin hora
- **WHEN** se consulta `from=2026-12-01&to=2026-12-07`
- **THEN** `previous.from` es `2026-11-24T00:00:00.000Z` y `previous.to` es `2026-11-30T23:59:59.999Z`

#### Scenario: Rango por defecto
- **WHEN** se consulta sin `from` ni `to` con el reloj en `2026-12-23T15:00:00.000Z`
- **THEN** `from` es `2026-11-23T15:00:00.000Z`, `previous.to` es `2026-11-23T14:59:59.999Z` y `previous.from` es `2026-10-24T14:59:59.999Z`

#### Scenario: Ventana de horas
- **WHEN** se consulta `from=2026-10-05T12:00:00Z&to=2026-10-05T13:00:00Z`
- **THEN** `previous` va de `2026-10-05T10:59:59.999Z` a `2026-10-05T11:59:59.999Z`

#### Scenario: Solo personas y el mismo perfil
- **WHEN** el período anterior tiene 4 visitas `HUMAN` y 2 `BOT` de `all` y 5 `HUMAN` de otro perfil, y se consulta con `profileId` de `all`
- **THEN** `previous.total` es 4

#### Scenario: Una visita en el borde
- **WHEN** hay una visita `HUMAN` exactamente en `2026-11-30T23:59:59.999Z` y otra en `2026-12-01T00:00:00.000Z`, y se consulta `from=2026-12-01&to=2026-12-07`
- **THEN** la primera cuenta solo en `previous.total` y la segunda solo en `total`

#### Scenario: Período anterior vacío
- **WHEN** no hay visitas antes del rango
- **THEN** `previous.total` es 0
