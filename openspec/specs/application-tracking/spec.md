# application-tracking Specification

## Purpose
El owner se postula a vacantes en varios portales y necesita saber en qué estado está cada proceso y si la empresa abrió el perfil que mandó. Un registro de postulaciones solo del panel, con una máquina de estados, el vínculo opcional con un perfil curado y un enlace de seguimiento, y un export a CSV, lo resuelve sin guardar datos de contacto de personas.

## Requirements

### Requirement: Datos de una postulación
Una `Application` SHALL tener empresa (1 a 120 caracteres tras recortar), puesto (1 a 160), URL de la vacante opcional (http o https, hasta 2048), portal opcional normalizado como el de los enlaces de seguimiento, notas opcionales (hasta 5000), estado, fecha de postulación y fecha del último cambio de estado. Un valor fuera de esas reglas SHALL dar 400. MUST NOT tener campos de contacto de personas.

#### Scenario: Alta válida
- **WHEN** el administrador crea una postulación con `company: "Globex"`, `role: "Backend Senior"`, `portal: "LinkedIn"` y `jobUrl: "https://globex.example/jobs/1"`
- **THEN** recibe 201 con esos datos, `portal: "linkedin"` y un `id`

#### Scenario: Campos inválidos
- **WHEN** crea una postulación con empresa vacía, con `jobUrl: "ftp://x"` o con `portal: "mi portal!"`
- **THEN** recibe 400 y no se crea nada

#### Scenario: Sin contacto
- **WHEN** crea una postulación con un campo `contactEmail`
- **THEN** recibe 400 por campo desconocido

### Requirement: Estados y transiciones de una postulación
El estado SHALL ser `DRAFT`, `APPLIED`, `INTERVIEWING`, `OFFER`, `ACCEPTED`, `REJECTED` o `WITHDRAWN`. Las transiciones válidas SHALL ser: `DRAFT`→`APPLIED`/`WITHDRAWN`; `APPLIED`→`INTERVIEWING`/`OFFER`/`REJECTED`/`WITHDRAWN`; `INTERVIEWING`→`OFFER`/`REJECTED`/`WITHDRAWN`; `OFFER`→`ACCEPTED`/`REJECTED`/`WITHDRAWN`; `REJECTED` y `WITHDRAWN`→`APPLIED`. `ACCEPTED` SHALL ser final. Al crear se admite cualquier estado.

#### Scenario: Transición válida
- **WHEN** una postulación `APPLIED` pasa a `INTERVIEWING`
- **THEN** la respuesta es 200 con `status: "INTERVIEWING"` y `statusChangedAt` nuevo

#### Scenario: Transición inválida
- **WHEN** una postulación `DRAFT` se pide pasar a `OFFER`, o una `ACCEPTED` a cualquier otro estado
- **THEN** la respuesta es 422 con `error: "Unprocessable Entity"` y la postulación no cambia

#### Scenario: Reabrir
- **WHEN** una postulación `REJECTED` pasa a `APPLIED`
- **THEN** la respuesta es 200 y su `appliedAt` no cambia

#### Scenario: Mismo estado
- **WHEN** se edita una postulación enviando el mismo `status` que ya tiene
- **THEN** la respuesta es 200 y `statusChangedAt` no cambia

#### Scenario: Estado desconocido
- **WHEN** se envía `status: "HIRED"`
- **THEN** la respuesta es 400

### Requirement: Transiciones posibles en la respuesta
Cada postulación de la API SHALL traer `nextStatuses`, la lista de estados a los que puede pasar según la tabla de transiciones del dominio.

#### Scenario: Desde postulada
- **WHEN** se lee una postulación `APPLIED`
- **THEN** `nextStatuses` es `["INTERVIEWING", "OFFER", "REJECTED", "WITHDRAWN"]`

#### Scenario: Final
- **WHEN** se lee una postulación `ACCEPTED`
- **THEN** `nextStatuses` es una lista vacía

### Requirement: Fechas de la postulación
`appliedAt` SHALL ser una fecha `AAAA-MM-DD`, nula en `DRAFT`. Fuera de `DRAFT`, si falta, SHALL tomar la fecha UTC del reloj al crear o al salir de `DRAFT`, y MUST NOT ser posterior al día UTC del reloj más uno. `statusChangedAt` SHALL fijarse al crear y en cada cambio efectivo de estado.

#### Scenario: Fecha automática
- **WHEN** con el reloj en 2026-11-20 una postulación `DRAFT` pasa a `APPLIED` sin `appliedAt`
- **THEN** queda con `appliedAt: "2026-11-20"`

#### Scenario: Borrador con fecha
- **WHEN** se crea una postulación `DRAFT` con `appliedAt`
- **THEN** la respuesta es 400

#### Scenario: Fecha futura
- **WHEN** con el reloj en 2026-11-20 se envía `appliedAt: "2026-11-25"`
- **THEN** la respuesta es 400

### Requirement: Vínculo con un perfil y un enlace de seguimiento
Una postulación SHALL poder referir un perfil curado existente y, solo con perfil, un enlace `MANUAL` de ese perfil, activo o revocado. Un perfil inexistente o un enlace ajeno, de otro tipo o sin perfil SHALL dar 400; un enlace ya asociado a otra postulación, 409. Si el perfil o el enlace se borran, la referencia SHALL quedar nula.

#### Scenario: Enlace del perfil
- **WHEN** se crea una postulación con un perfil y un enlace `MANUAL` de ese perfil
- **THEN** la respuesta es 201 con el `slug` del perfil y la etiqueta del enlace

#### Scenario: Enlace de otro perfil o de LinkedIn
- **WHEN** el enlace pertenece a otro perfil o es `LINKEDIN_POST`
- **THEN** la respuesta es 400 y no se crea nada

#### Scenario: Enlace repetido
- **WHEN** se crea una segunda postulación con el enlace de la primera
- **THEN** la respuesta es 409

#### Scenario: Perfil borrado
- **WHEN** se borra el perfil curado de una postulación
- **THEN** la postulación sigue, sin perfil ni enlace

### Requirement: Apertura del enlace en la postulación
Una postulación con enlace SHALL traer `opens`, `firstOpenedAt` y `lastOpenedAt` del enlace, contando solo visitas `HUMAN` de toda su historia. El listado SHALL resolver las aperturas de todas sus filas con una sola consulta de agregado, sin una consulta por fila.

#### Scenario: Primera apertura humana
- **WHEN** el enlace tiene una visita `OWNER` el día 1 y visitas `HUMAN` los días 3 y 5
- **THEN** la postulación trae `opens: 2`, `firstOpenedAt` del día 3 y `lastOpenedAt` del día 5

#### Scenario: Sin abrir
- **WHEN** el enlace no tiene visitas `HUMAN`
- **THEN** trae `opens: 0`, `firstOpenedAt: null` y `lastOpenedAt: null`

#### Scenario: Sin N+1
- **WHEN** el caso de uso lista diez postulaciones con enlace
- **THEN** pide las aperturas una sola vez, con los diez ids

### Requirement: API de postulaciones del panel
Con sesión de administrador, `/api/admin/applications` SHALL listar (`updatedAt` descendente, filtro `status` con uno o varios estados separados por coma) y crear (201); `/:id` SHALL leer, aceptar `PATCH` parcial (incluido el estado, en una sola escritura) y `DELETE` (204). Un id inexistente SHALL dar 404; sin sesión, 401.

#### Scenario: Filtro por estado
- **WHEN** se pide `GET /api/admin/applications?status=APPLIED,INTERVIEWING`
- **THEN** solo vienen postulaciones en esos dos estados, la editada más recientemente primero

#### Scenario: Edición atómica
- **WHEN** un `PATCH` cambia las notas y pide una transición inválida
- **THEN** la respuesta es 422 y las notas no cambian

#### Scenario: Sin sesión
- **WHEN** un cliente sin sesión pide cualquier ruta de `/api/admin/applications`
- **THEN** recibe 401

#### Scenario: Borrado
- **WHEN** se borra una postulación y se la vuelve a pedir
- **THEN** el borrado da 204 y la lectura 404

### Requirement: Resumen de postulaciones por estado
`GET /api/admin/applications/summary` SHALL devolver `byStatus` con los siete estados (ceros incluidos) y `active`, la suma de `DRAFT`, `APPLIED`, `INTERVIEWING` y `OFFER`.

#### Scenario: Conteos
- **WHEN** hay 2 `APPLIED`, 1 `OFFER` y 3 `REJECTED`
- **THEN** `active` es 3, `byStatus.REJECTED` es 3 y `byStatus.DRAFT` es 0

### Requirement: Exportación a CSV
`GET /api/admin/applications/export` SHALL responder `text/csv; charset=utf-8` con `Content-Disposition: attachment; filename="postulaciones-AAAA-MM-DD.csv"` y `Cache-Control: no-store`, con el mismo filtro y orden que la lista. El cuerpo SHALL empezar con BOM, usar coma, CRLF y todas las celdas entre comillas, con la fila de cabecera de las columnas del diseño.

#### Scenario: Cabeceras y columnas
- **WHEN** con el reloj en 2026-11-20 se exporta con dos postulaciones
- **THEN** el nombre es `postulaciones-2026-11-20.csv`, la primera fila empieza con `"Empresa","Puesto","Estado"` y hay tres filas separadas por CRLF

#### Scenario: Comillas y saltos de línea
- **WHEN** las notas son `dijo "ok"` seguido de un salto de línea y `fin`
- **THEN** la celda es `"dijo ""ok""` + salto + `fin"` y el archivo sigue teniendo una fila por postulación al leerlo con un parser RFC 4180

#### Scenario: Sin sesión
- **WHEN** se pide el export sin sesión
- **THEN** la respuesta es 401 y no es un CSV

### Requirement: CSV sin fórmulas ejecutables
Toda celda del CSV que empiece con `=`, `+`, `-`, `@`, tabulación o retorno de carro SHALL llevar un apóstrofo delante, de modo que una planilla la muestre como texto. El resto del contenido MUST NOT alterarse.

#### Scenario: Fórmula en la empresa
- **WHEN** la empresa es `=HYPERLINK("http://x","clic")`
- **THEN** la celda es `"'=HYPERLINK(""http://x"",""clic"")"`

#### Scenario: Texto normal
- **WHEN** el puesto es `Backend Senior`
- **THEN** la celda es `"Backend Senior"`, sin apóstrofo

### Requirement: Postulaciones solo en el panel
El módulo MUST NOT exponer rutas fuera de `/api/admin/`, y ningún dato de una postulación SHALL aparecer en la respuesta pública de un perfil, en el head, en el sitemap ni en el CSV de otra ruta.

#### Scenario: Ruta pública inexistente
- **WHEN** se pide `GET /api/applications`
- **THEN** la respuesta es 404

#### Scenario: El perfil público no cambia
- **WHEN** se pide `GET /api/curated-profiles/:slug` de un perfil con postulaciones
- **THEN** el cuerpo es idéntico al de antes de crearlas

### Requirement: Pantalla Postulaciones
`/admin/postulaciones` SHALL requerir sesión, figurar en la navegación del panel y listar las postulaciones con empresa, puesto, estado, portal, perfil, «Abierto el…» o «Sin abrir» y fecha de postulación. El filtro de estado (`Activas` por defecto, `Todas` o uno) SHALL vivir en la URL, sin `localStorage`, y pedirse a la API. La búsqueda (`?q=`) SHALL filtrar por empresa o puesto en el cliente. Borrar SHALL pedir confirmación.

#### Scenario: Filtro en la URL
- **WHEN** se elige el filtro *En entrevistas* y se recarga la página
- **THEN** la URL lleva `?estado=interviewing`, se pide `status=INTERVIEWING` y el filtro sigue elegido

#### Scenario: Abierto el
- **WHEN** una postulación tiene un enlace con `firstOpenedAt` del 12 de noviembre de 2026
- **THEN** su fila muestra «Abierto el 12/11/2026»

#### Scenario: Vacío
- **WHEN** no hay postulaciones y el filtro es `Todas`
- **THEN** se muestra «Todavía no registraste postulaciones»

#### Scenario: Buscar por empresa o puesto
- **WHEN** con el filtro *Todas* hay postulaciones en *Atlas Demo* y *Nimbus Ejemplo* y se busca «atlas»
- **THEN** se lista solo la de *Atlas Demo*, sin una petición nueva a la API, y la barra dice «Mostrando 1 de 2 postulaciones»

#### Scenario: Búsqueda y estado juntos
- **WHEN** en `/admin/postulaciones?q=atlas` se elige *En entrevistas*
- **THEN** la URL lleva `q=atlas` y `estado=interviewing`, se pide `status=INTERVIEWING` y la búsqueda se aplica sobre esa respuesta

#### Scenario: Filtro en el Select compartido
- **WHEN** se abre la pantalla
- **THEN** el filtro es un `combobox` con la etiqueta «Estado» dentro de la barra «Buscar postulaciones», y no hay ningún `<select>` nativo

#### Scenario: El CSV sigue saliendo por estado
- **WHEN** con `?estado=todas&q=atlas` se pulsa **Exportar CSV**
- **THEN** se pide `GET /api/admin/applications/export` sin `status` ni `q`, igual que sin búsqueda

### Requirement: Diálogo de una postulación
El diálogo SHALL usar React Hook Form y Zod con las reglas de la API y mensajes literales, ofrecer al editar solo el estado actual y sus `nextStatuses`, ocultar la fecha con *Por postular* y listar en Enlace solo los enlaces `MANUAL` del perfil elegido. Un 422 o un 409 SHALL mostrar su mensaje sin cerrar el diálogo.

#### Scenario: Validación en el cliente
- **WHEN** se guarda sin empresa y con `jobUrl: "globex.example"`
- **THEN** se ven «Escribí la empresa» y «Usá una URL que empiece con http:// o https://» y no se llama a la API

#### Scenario: Estados ofrecidos
- **WHEN** se edita una postulación `INTERVIEWING`
- **THEN** el selector ofrece En entrevistas, Oferta, Rechazada y Retirada

#### Scenario: Conflicto de estado
- **WHEN** la API responde 422 al guardar
- **THEN** se ve «Ese cambio de estado no está permitido. Elegí uno de la lista.» y el diálogo sigue abierto

### Requirement: Descarga del CSV desde el panel
El botón **Exportar CSV** SHALL descargar el export con el filtro vigente usando la sesión, con el nombre de `Content-Disposition`. Un error SHALL mostrar «No se pudo exportar. Intentá de nuevo.» y MUST NOT guardar un archivo.

#### Scenario: Descarga con filtro
- **WHEN** con el filtro `Activas` se pulsa **Exportar CSV**
- **THEN** se pide `/api/admin/applications/export?status=DRAFT,APPLIED,INTERVIEWING,OFFER` y se descarga `postulaciones-<fecha>.csv`

#### Scenario: Error
- **WHEN** el export responde 500
- **THEN** se ve «No se pudo exportar. Intentá de nuevo.» y no se descarga nada

### Requirement: Registro de una postulación en un paso
Con sesión, `POST /api/admin/applications/register` SHALL crear una postulación `DRAFT` sin fecha con los campos del alta, `jobPostingId` opcional, `createShareLink` y `registrationKey` (UUID v4). Con `createShareLink: true` SHALL emitir un enlace `MANUAL` del perfil y asociarlo. Responde 201 con `{ created: true, application }`. `createShareLink` sin perfil, un perfil o una vacante inexistentes, o `status`, `appliedAt` o `shareLinkId` en el cuerpo SHALL dar 400 sin escribir.

#### Scenario: Registrar con enlace
- **WHEN** se registra `company: "Globex"`, `role: "Backend Senior"`, un perfil existente, una vacante existente y `createShareLink: true`
- **THEN** la respuesta es 201 con `created: true`, `status: "DRAFT"`, `appliedAt: null`, el `jobPosting` con su título y un `shareLink` con `code` cuya etiqueta es «Globex · Backend Senior»

#### Scenario: Registrar sin enlace
- **WHEN** se registra con una vacante, sin perfil y con `createShareLink: false`
- **THEN** la respuesta es 201 con `shareLink: null`, `curatedProfileId: null` y el `jobPosting` de la vacante

#### Scenario: Enlace sin perfil
- **WHEN** se registra con `createShareLink: true` y sin `curatedProfileId`
- **THEN** la respuesta es 400 y no se crea ninguna postulación ni ningún enlace

#### Scenario: Vacante inexistente
- **WHEN** se registra con un `jobPostingId` que no existe
- **THEN** la respuesta es 400 y no se crea nada

#### Scenario: Estado en el cuerpo
- **WHEN** se registra con `status: "APPLIED"`
- **THEN** la respuesta es 400 por campo desconocido

#### Scenario: Sin sesión
- **WHEN** un cliente sin sesión llama a `POST /api/admin/applications/register`
- **THEN** la respuesta es 401 y no se crea nada

### Requirement: Registro idempotente
La `registrationKey` SHALL ser única. Si ya existe, el registro SHALL responder 200 con `{ created: false, application }` de esa postulación, sin crear otra ni emitir otro enlace, aunque el resto del cuerpo difiera. Si esa postulación pidió enlace y no lo tiene, SHALL emitirlo y asociarlo antes de responder. Si emitir el enlace falla al crear, SHALL borrar la postulación recién creada y devolver el error.

#### Scenario: Doble clic
- **WHEN** se envían dos registros seguidos con la misma `registrationKey` y `createShareLink: true`
- **THEN** el primero responde 201, el segundo 200 con `created: false` y el mismo `id` y `shareLink.code`, y el perfil tiene un solo enlace nuevo

#### Scenario: Carrera
- **WHEN** se envían dos registros en paralelo con la misma `registrationKey`
- **THEN** existe una sola postulación con esa clave y un solo enlace emitido, y ninguna respuesta es 500

#### Scenario: Reanudar un registro a medias
- **WHEN** existe una postulación con la clave, sin enlace y con perfil, y se repite el registro con `createShareLink: true`
- **THEN** la respuesta es 200 con un `shareLink` nuevo asociado a esa postulación

#### Scenario: El enlace no se puede emitir
- **WHEN** la emisión del enlace devuelve un conflicto por falta de código libre
- **THEN** la respuesta es 409 y no queda ninguna postulación con esa clave

### Requirement: Vínculo de la postulación con su vacante
Una postulación SHALL poder referir la `JobPosting` de la que salió, solo mediante el registro. Cada postulación de la API SHALL traer `jobPosting` (`{ id, title }` o `null`), leído en la misma consulta que el perfil y el enlace. Si la vacante se borra, la referencia SHALL quedar nula. `POST /api/admin/applications` y el `PATCH` MUST NOT aceptar `jobPostingId` ni `registrationKey`, y la clave MUST NOT salir en la respuesta.

#### Scenario: Vacante borrada
- **WHEN** se borra la vacante de una postulación registrada desde ella
- **THEN** la postulación sigue, con `jobPosting: null`, y conserva empresa, puesto, perfil y enlace

#### Scenario: Alta manual con vacante
- **WHEN** se llama a `POST /api/admin/applications` con `jobPostingId`
- **THEN** la respuesta es 400 por campo desconocido

#### Scenario: Purga del texto
- **WHEN** `npm run job-postings:purge -- --apply` borra el texto de una vacante vencida que tiene una postulación
- **THEN** la postulación sigue trayendo `jobPosting` con su `id` y su `title`

#### Scenario: Lista sin consultas por fila
- **WHEN** el caso de uso lista diez postulaciones registradas desde vacantes
- **THEN** el título de cada vacante viene de la misma consulta que lista las postulaciones

### Requirement: Separación entre application-tracking y los módulos que orquesta
`application-tracking` MUST NOT importar nada de `job-posting/`. De `curated-profile/` SHALL importar solo `application/ports/`, salvo su módulo, que puede importar `curated-profile.module`. Ningún archivo suyo SHALL escribir con Prisma otro modelo que `application`. `test/architecture.spec.ts` SHALL verificar las tres reglas, cada una con un autocontrol.

#### Scenario: Import de un caso de uso ajeno
- **WHEN** un archivo de `modules/application-tracking` importa `curated-profile/application/use-cases/admin/share-links.use-cases`
- **THEN** el test de arquitectura falla nombrando el archivo y el import

#### Scenario: Escritura ajena
- **WHEN** un archivo de `modules/application-tracking` contiene `.shareLink.create`
- **THEN** el test de arquitectura falla

#### Scenario: El puerto está permitido
- **WHEN** el caso de uso del registro importa `curated-profile/application/ports/share-link-issuer`
- **THEN** el test de arquitectura pasa

### Requirement: Diálogo de alta precargado desde la URL
`/admin/postulaciones?nueva=1` SHALL abrir el diálogo de alta. Con `vacante={id}` SHALL precargar empresa, puesto, URL (`applyUrl` o `sourceUrl`) y portal según la fuente; con `perfil={id}`, el perfil. La casilla «Crear enlace de seguimiento» SHALL estar marcada si hay perfil. Con casilla o vacante, el estado SHALL quedar en *Por postular* y guardar SHALL usar el registro, con una clave por apertura. Al cerrar, SHALL quitar esos parámetros y conservar `estado` y `q`.

#### Scenario: Desde una vacante de Lever
- **WHEN** se abre `/admin/postulaciones?nueva=1&vacante={id}` de una vacante de Lever de «Globex» con título «Backend Senior» y `applyUrl`
- **THEN** el diálogo muestra Empresa «Globex», Puesto «Backend Senior», la `applyUrl` en URL de la vacante, Portal «lever» y el Estado fijo en *Por postular*

#### Scenario: Vacante inexistente
- **WHEN** la vacante de `?vacante=` responde 404
- **THEN** el diálogo abre vacío con «No encontramos esa vacante: completá los datos a mano.» y al guardar no envía `jobPostingId`

#### Scenario: Casilla según el perfil
- **WHEN** se abre con `?nueva=1&perfil={id}` de un perfil existente
- **THEN** el perfil está elegido, la casilla está marcada y el selector Enlace no se muestra; al vaciar el perfil, la casilla se deshabilita

#### Scenario: Nueva postulación como antes
- **WHEN** se pulsa **Nueva postulación** sin parámetros y se guarda sin marcar la casilla
- **THEN** se llama a `POST /api/admin/applications` como hasta ahora

#### Scenario: Misma clave en el reintento
- **WHEN** el primer **Registrar** falla y se vuelve a pulsar sin cerrar el diálogo
- **THEN** las dos peticiones llevan la misma `registrationKey`

#### Scenario: Limpieza de la URL
- **WHEN** se cancela el diálogo abierto desde `/admin/postulaciones?q=globex&nueva=1&vacante={id}`
- **THEN** la URL queda `/admin/postulaciones?q=globex` y no se llamó a la API de escritura

### Requirement: Enlace listo para copiar al registrar
Si el registro devuelve un enlace, el diálogo SHALL mostrar «Postulación registrada» (o «Esta postulación ya estaba registrada» con `created: false`), un campo de solo lectura con la URL de seguimiento (`token` antes de `via` si el perfil es `PROTECTED`) y **Copiar enlace**. SHALL intentar copiarla una vez y anunciar el resultado en `role="status"`. Con un perfil privado o archivado, SHALL avisar que el enlace responde 404.

#### Scenario: Copia automática
- **WHEN** el registro responde 201 con el enlace `abcdefghjk` de un perfil `PUBLIC` con slug `ejemplo-backend`
- **THEN** el campo muestra `<origen>/ejemplo-backend?via=abcdefghjk` y se anuncia «Copiamos el enlace al portapapeles.»

#### Scenario: El portapapeles falla
- **WHEN** `navigator.clipboard.writeText` rechaza la copia
- **THEN** se anuncia «No se pudo copiar: usá Copiar enlace.» y el campo sigue a la vista

#### Scenario: Perfil privado
- **WHEN** el perfil elegido es `PRIVATE`
- **THEN** el paso muestra «El perfil es privado: el enlace responde 404 hasta que lo publiques.»

#### Scenario: Error de negocio
- **WHEN** el registro responde 400 porque el perfil ya no existe
- **THEN** el diálogo sigue abierto con «Ese perfil ya no existe. Elegí otro.»

#### Scenario: Vacante en la edición
- **WHEN** se edita una postulación con `jobPosting` de título «Backend Senior»
- **THEN** el diálogo muestra «Registrada desde la vacante Backend Senior», que lleva a `/admin/perfiles/desde-vacante?vacante={id}`

### Requirement: Próxima acción de una postulación
Una postulación SHALL poder tener `nextActionAt`, una fecha `AAAA-MM-DD` real o nula, que puede estar en el pasado y MUST NOT superar en más de 365 días el día UTC del reloj. Solo SHALL admitirse en estados activos: con `ACCEPTED`, `REJECTED` o `WITHDRAWN` y una fecha, la respuesta SHALL ser 400. Un cambio efectivo a uno de esos estados SHALL dejarla nula en la misma escritura. El alta y el `PATCH` la aceptan.

#### Scenario: Fecha válida
- **WHEN** con el reloj en 2026-12-23 se hace `PATCH` de una postulación `APPLIED` con `nextActionAt: "2026-12-26"`
- **THEN** la respuesta es 200 con `nextActionAt: "2026-12-26"` y su `statusChangedAt` no cambia

#### Scenario: Fecha vencida
- **WHEN** se hace `PATCH` con `nextActionAt: "2026-12-01"` y el reloj en 2026-12-23
- **THEN** la respuesta es 200 y la fecha queda guardada

#### Scenario: Fecha inválida o lejana
- **WHEN** con el reloj en 2026-12-23 se envía `nextActionAt: "2026-02-30"` o `"2028-01-10"`
- **THEN** la respuesta es 400 y la postulación no cambia

#### Scenario: Cerrar la vacía
- **WHEN** una postulación `INTERVIEWING` con `nextActionAt: "2026-12-26"` pasa a `REJECTED`
- **THEN** la respuesta es 200 con `status: "REJECTED"` y `nextActionAt: null`

#### Scenario: Cerrada con fecha
- **WHEN** un `PATCH` pide `status: "WITHDRAWN"` y `nextActionAt: "2026-12-30"`, o se crea una postulación `ACCEPTED` con fecha
- **THEN** la respuesta es 400 y no se escribe nada

#### Scenario: Otro cambio de estado la conserva
- **WHEN** una postulación `APPLIED` con `nextActionAt: "2026-12-26"` pasa a `INTERVIEWING`
- **THEN** sigue con `nextActionAt: "2026-12-26"`

#### Scenario: Sin campo
- **WHEN** se crea una postulación sin `nextActionAt`
- **THEN** la respuesta es 201 con `nextActionAt: null`

### Requirement: Postulación estancada
`isStale(status, statusChangedAt, now)` SHALL ser una función pura del dominio, verdadera si el estado es activo y pasaron al menos 7 días (`DRAFT`), 14 (`APPLIED`), 10 (`INTERVIEWING`) o 5 (`OFFER`) desde `statusChangedAt`, y siempre falsa en `ACCEPTED`, `REJECTED` y `WITHDRAWN`. Cada postulación de la API SHALL traer `stale` calculado con el reloj inyectado.

#### Scenario: Justo en el umbral
- **WHEN** una postulación `APPLIED` tiene `statusChangedAt` 2026-12-01T10:00:00Z y el reloj está en 2026-12-15T10:00:00Z
- **THEN** `stale` es verdadero

#### Scenario: Un minuto antes
- **WHEN** el reloj está en 2026-12-15T09:59:00Z con la misma postulación
- **THEN** `stale` es falso

#### Scenario: Cerrada
- **WHEN** una postulación `REJECTED` no cambia de estado hace 90 días
- **THEN** `stale` es falso

#### Scenario: Cambiar de estado la reinicia
- **WHEN** una postulación `APPLIED` estancada pasa a `INTERVIEWING`
- **THEN** la respuesta trae `stale: false`

### Requirement: Columna Seguimiento en Postulaciones
La lista SHALL sumar la columna **Seguimiento** después de **Estado**, con, según aplique: la próxima acción («Hoy», «Vencida el DD/MM/AAAA» o la fecha, contra el día local), la insignia **Estancada** si `stale` y no hay una próxima acción futura, y «La abrieron hoy», «ayer» o «hace N días» si `lastOpenedAt` es igual o posterior a `appliedAt` a las 00:00 UTC. Sin nada, «—». Las demás columnas MUST NOT cambiar.

#### Scenario: Vencida
- **WHEN** con el día local 2026-12-23 una postulación activa tiene `nextActionAt: "2026-12-20"`
- **THEN** su celda dice «Vencida el 20/12/2026»

#### Scenario: Agendada pospone la estancada
- **WHEN** una postulación tiene `stale: true` y `nextActionAt` dos días después del día local
- **THEN** su celda muestra la fecha y no muestra **Estancada**

#### Scenario: La abrieron después de postular
- **WHEN** con el día local 2026-12-23 una postulación tiene `appliedAt: "2026-12-10"` y su enlace `lastOpenedAt` del 2026-12-21
- **THEN** su celda dice «La abrieron hace 2 días» y la columna Enlace sigue diciendo «Abierto el…» con la primera apertura

#### Scenario: Apertura anterior a la postulación
- **WHEN** el enlace tiene `lastOpenedAt` del 2026-12-05 y `appliedAt` es `"2026-12-10"`
- **THEN** la celda no dice «La abrieron…»

### Requirement: Filtro de seguimiento en la URL
Postulaciones SHALL ofrecer en la barra el filtro «Seguimiento» (*Todas*, *Para hoy*, *Estancadas*) en `?seguimiento=hoy|estancadas`, aplicado en el cliente junto con `?q=` sobre la respuesta de `?estado=`. *Para hoy* deja las activas con `nextActionAt` hasta el día local y ordena por esa fecha ascendente; *Estancadas*, las que muestran la insignia, por `statusChangedAt` ascendente. **Limpiar filtros** SHALL quitar también `seguimiento`, y el CSV MUST NOT cambiar.

#### Scenario: Para hoy en la URL
- **WHEN** se elige *Para hoy* y se recarga la página
- **THEN** la URL lleva `?seguimiento=hoy`, la lista muestra solo las que vencen hoy o antes, la más vencida primero, y el filtro sigue elegido

#### Scenario: Valor desconocido
- **WHEN** se abre `/admin/postulaciones?seguimiento=mañana`
- **THEN** el filtro muestra *Todas* y la URL no se reescribe

#### Scenario: Limpiar filtros
- **WHEN** en `/admin/postulaciones?q=zzz&estado=todas&seguimiento=hoy` se pulsa **Limpiar filtros**
- **THEN** la URL queda sin `q`, `estado` ni `seguimiento`

#### Scenario: CSV por estado
- **WHEN** con `?seguimiento=estancadas` se pulsa **Exportar CSV**
- **THEN** se pide el export por el estado elegido, sin `seguimiento`, igual que sin el filtro

### Requirement: Bloque Para hacer hoy
Postulaciones SHALL mostrar, sobre la barra, una región «Para hacer hoy» con los conteos de las activas para hoy y estancadas («2 para hoy · 1 estancada»), calculados sobre las activas sea cual sea el filtro, y los botones **Ver para hoy** y **Ver estancadas**, que escriben `seguimiento` y quitan `estado` en una escritura. Con los dos conteos en cero o si la consulta falla, la región MUST NOT mostrarse.

#### Scenario: Conteos
- **WHEN** hay dos postulaciones activas con la próxima acción para hoy o vencida y una estancada sin próxima acción
- **THEN** la región «Para hacer hoy» dice «2 para hoy · 1 estancada»

#### Scenario: Independiente del filtro
- **WHEN** con `?estado=rejected` hay una activa vencida
- **THEN** la región sigue diciendo «1 para hoy» y **Ver para hoy** lleva a `?seguimiento=hoy` sin `estado`

#### Scenario: Nada pendiente
- **WHEN** ninguna activa vence hoy ni está estancada
- **THEN** la región no aparece

### Requirement: Seguimiento desde la fila
Cada fila no `ACCEPTED` SHALL tener, entre **Editar** y **Borrar**, el botón «Seguimiento de <empresa>» con un menú: **Pasar a** con cada estado de `nextStatuses` (`PATCH { status }`) y, en activas, **En 3 días**, **En 1 semana** y **Quitar próxima acción** (`PATCH { nextActionAt }`, contra el día local). **Pasar a Aceptada** SHALL pedir confirmación. Un 422 SHALL avisar «Ese cambio de estado no está permitido. Elegí uno de la lista.» y refrescar la lista.

#### Scenario: Pasar de estado
- **WHEN** en *Cobalto Ejemplo* (`INTERVIEWING`) se elige **Pasar a** → *Oferta*
- **THEN** se envía `PATCH` con solo `{ "status": "OFFER" }`, se ve «Cobalto Ejemplo: Oferta» y la fila muestra la insignia *Oferta*

#### Scenario: Posponer
- **WHEN** con el día local 2026-12-23 se elige **En 1 semana**
- **THEN** se envía `PATCH` con solo `{ "nextActionAt": "2026-12-30" }` y se ve «Próxima acción: 30/12/2026»

#### Scenario: Confirmar Aceptada
- **WHEN** en una postulación `OFFER` se elige **Pasar a** → *Aceptada* y después **Cancelar**
- **THEN** se vio «Es un estado final: después no se puede cambiar.» y no se envió ningún `PATCH`

#### Scenario: Cerradas y final
- **WHEN** se abre el menú de una postulación `REJECTED` y se mira la fila de una `ACCEPTED`
- **THEN** el primero ofrece solo **Pasar a** → *Postulada*, sin **Próxima acción**, y la segunda no tiene el botón

#### Scenario: Otra pestaña cambió el estado
- **WHEN** el `PATCH` de la fila responde 422
- **THEN** se ve «Ese cambio de estado no está permitido. Elegí uno de la lista.» y la lista se vuelve a pedir

#### Scenario: La fila sale del filtro
- **WHEN** con *Para hoy* se elige **En 3 días** en la única fila
- **THEN** el foco pasa al campo «Buscar postulaciones» y la barra anuncia «Mostrando 0 de …»

### Requirement: Próxima acción en el diálogo
El diálogo SHALL tener el campo **Próxima acción** (fecha) con **En 3 días**, **En 1 semana** y **Quitar**, oculto con *Aceptada*, *Rechazada* o *Retirada*, en cuyo caso SHALL enviar `nextActionAt: null`. Zod SHALL rechazar una fecha inválida con «Usá una fecha válida» y una a más de un año del día local con «Elegí una fecha dentro del próximo año», sin llamar a la API.

#### Scenario: Atajo
- **WHEN** con el día local 2026-12-23 se pulsa **En 3 días** y se guarda
- **THEN** el cuerpo lleva `nextActionAt: "2026-12-26"`

#### Scenario: Estado cerrado
- **WHEN** al editar una postulación con próxima acción se elige *Retirada*
- **THEN** el campo desaparece y el cuerpo lleva `nextActionAt: null`

#### Scenario: Demasiado lejos
- **WHEN** con el día local 2026-12-23 se elige 2028-01-10 y se guarda
- **THEN** se ve «Elegí una fecha dentro del próximo año» y no se llama a la API

### Requirement: Versión enviada al pasar a Postulada
Cuando una postulación entra en `APPLIED` (alta con ese estado, desde `DRAFT` o al reabrir) con un perfil vinculado después de aplicar todo el pedido, SHALL guardarse en la misma escritura el JSON Resume de ese perfil con `sentSnapshotAt`. Sin perfil, con un alta en otro estado o con un `PATCH` que no cambia a `APPLIED` MUST NOT capturarse nada. El documento MUST NOT registrar visitas.

#### Scenario: De Por postular a Postulada
- **WHEN** una postulación `DRAFT` vinculada a `ejemplo-backend` recibe `PATCH { "status": "APPLIED" }`
- **THEN** la respuesta es 200 con `sentSnapshot.takenAt` igual a `statusChangedAt` y `sentSnapshot.purgedAt: null`, y la cantidad de filas de `ProfileView` y `views` del perfil no cambian

#### Scenario: Alta directa en Postulada
- **WHEN** se crea una postulación con `status: "APPLIED"` y `curatedProfileId` de `ejemplo-backend`
- **THEN** la respuesta es 201 con `sentSnapshot` no nulo

#### Scenario: Sin perfil
- **WHEN** una postulación `DRAFT` sin perfil pasa a `APPLIED`
- **THEN** la respuesta es 200 con `status: "APPLIED"` y `sentSnapshot: null`

#### Scenario: Perfil vinculado en el mismo pedido
- **WHEN** una postulación `DRAFT` sin perfil recibe `PATCH { "status": "APPLIED", "curatedProfileId": "<id de ejemplo-backend>" }`
- **THEN** `sentSnapshot` no es nulo y el documento es el de `ejemplo-backend`

#### Scenario: Perfil vinculado después
- **WHEN** una postulación `APPLIED` sin versión enviada recibe `PATCH { "curatedProfileId": "<id>" }`
- **THEN** la respuesta es 200 con `sentSnapshot: null`

#### Scenario: Alta en entrevistas
- **WHEN** se crea una postulación con `status: "INTERVIEWING"` y perfil
- **THEN** la respuesta es 201 con `sentSnapshot: null`

#### Scenario: Mismo estado
- **WHEN** una postulación `APPLIED` con versión enviada recibe `PATCH { "status": "APPLIED", "notes": "x" }`
- **THEN** `sentSnapshot.takenAt` no cambia

#### Scenario: Perfil privado
- **WHEN** una postulación vinculada a un perfil `PRIVATE` pasa a `APPLIED`
- **THEN** la versión enviada se guarda con el documento de lo guardado del perfil

### Requirement: Idioma de la versión enviada
El alta y el `PATCH` SHALL aceptar `sentLocale` opcional (`es` o `en`; otro valor da 400). El idioma de la captura SHALL ser `sentLocale`, o si falta el `language` de la vacante vinculada cuando es `es` o `en`, o si no `es`. Si el pedido no hace entrar en `APPLIED`, `sentLocale` SHALL ignorarse sin error.

#### Scenario: Idioma elegido
- **WHEN** una postulación `DRAFT` con perfil recibe `PATCH { "status": "APPLIED", "sentLocale": "en" }`
- **THEN** la versión enviada está en inglés (`locale: "en"`)

#### Scenario: Idioma de la vacante
- **WHEN** una postulación registrada desde una vacante con `language: "en"` recibe `PATCH { "status": "APPLIED" }` sin `sentLocale`
- **THEN** la versión enviada está en inglés

#### Scenario: Sin idioma ni vacante
- **WHEN** una postulación con perfil y sin vacante pasa a `APPLIED` sin `sentLocale`
- **THEN** la versión enviada está en español

#### Scenario: Idioma inválido
- **WHEN** un `PATCH` lleva `sentLocale: "pt"`
- **THEN** la respuesta es 400 y la postulación no cambia

#### Scenario: Sin efecto fuera de la transición
- **WHEN** una postulación `INTERVIEWING` recibe `PATCH { "notes": "x", "sentLocale": "en" }`
- **THEN** la respuesta es 200 y su versión enviada no cambia

### Requirement: Una sola versión enviada por postulación
Una versión enviada vigente MUST NOT reemplazarse: volver a `APPLIED` desde `REJECTED` o `WITHDRAWN` la conserva. Solo SHALL capturarse otra si la anterior se purgó o nunca existió, y en ese caso `purgedAt` vuelve a nulo.

#### Scenario: Reabrir conserva la primera
- **WHEN** una postulación con versión enviada pasa a `REJECTED`, el owner cambia el `headline` del perfil y la postulación vuelve a `APPLIED`
- **THEN** `sentSnapshot.takenAt` es el de la primera captura y el documento tiene el `headline` anterior

#### Scenario: Reabrir después de la purga
- **WHEN** una postulación `REJECTED` con la versión purgada vuelve a `APPLIED`
- **THEN** `sentSnapshot.takenAt` es el momento de la reapertura y `sentSnapshot.purgedAt` es `null`

### Requirement: Consulta de la versión enviada y su comparación
`GET /api/admin/applications/:id/sent-snapshot` SHALL exigir sesión y devolver `takenAt`, `locale`, `sentSlug`, `profile` (actual o nulo), `document` (lo enviado) y `diff` contra lo de hoy del perfil enviado en el mismo idioma, con `Cache-Control: private, no-store` y sin registrar visitas. Si el perfil no existe, `diff` SHALL ser nulo con `profileGone: true`. Sin postulación, sin versión o purgada SHALL dar 404; sin sesión, 401.

#### Scenario: Con versión enviada
- **WHEN** el administrador pide la versión enviada de una postulación capturada en inglés
- **THEN** recibe 200 con `locale: "en"`, un `document` válido contra el schema JSON Resume v1.0.0 y `diff.unchanged: true` si el perfil no cambió

#### Scenario: Compara con el perfil enviado
- **WHEN** después de la captura la postulación se vincula a otro perfil
- **THEN** `diff` compara con el perfil enviado, `sentSlug` es el de ese perfil y `profile` es el nuevo

#### Scenario: Perfil borrado
- **WHEN** el perfil enviado se borra
- **THEN** la respuesta es 200 con el mismo `document`, `diff: null`, `profileGone: true` y `profile: null`

#### Scenario: Sin versión o purgada
- **WHEN** se pide la versión enviada de una postulación sin versión, de una purgada o de un id inexistente
- **THEN** la respuesta es 404

#### Scenario: Sin sesión
- **WHEN** un cliente sin sesión pide `GET /api/admin/applications/<id>/sent-snapshot`
- **THEN** recibe 401

#### Scenario: Consultar no registra visita
- **WHEN** el administrador pide dos veces la versión enviada
- **THEN** la cantidad de filas de `ProfileView`, `views` y `updatedAt` del perfil no cambian

### Requirement: Comparación por sección e ítem
`diffSentResume` SHALL ser pura y comparar `basics` por campo y las listas por identidad (`work`: empresa, puesto e inicio; `education`: institución, área e inicio; `certificates`: nombre y emisor; `skills`, `projects` y `languages` por nombre). Por sección con diferencias SHALL devolver `added`, `removed` y `changed` con los campos distintos. MUST ignorar `$schema`, `meta` y el orden.

#### Scenario: Encabezado cambiado
- **WHEN** después del envío cambió el `headline` del perfil
- **THEN** `sections` tiene `basics` con `changed: [{ item: "basics", fields: ["label"] }]`

#### Scenario: Experiencia quitada
- **WHEN** después del envío el perfil excluye una experiencia por `excludeIds`
- **THEN** `work.removed` tiene «empresa — puesto» de esa experiencia y `work.added` está vacío

#### Scenario: Logro editado
- **WHEN** cambió un logro de una experiencia enviada
- **THEN** `work.changed` tiene esa experiencia con `fields: ["highlights"]`

#### Scenario: Solo el orden o la fecha de modificación
- **WHEN** los dos documentos difieren solo en `meta.lastModified` y en el orden de dos proyectos
- **THEN** `unchanged` es verdadero y `sections` está vacía

### Requirement: Versión enviada en la respuesta de una postulación
Cada postulación de la API SHALL traer `sentSnapshot` (`{ takenAt, purgedAt }` o nulo). La lista, el detalle, el alta, el `PATCH` y el CSV MUST NOT incluir el documento.

#### Scenario: Lista liviana
- **WHEN** el administrador pide `GET /api/admin/applications` con una postulación con versión enviada
- **THEN** esa fila tiene `sentSnapshot.takenAt` y ninguna fila tiene `document`

#### Scenario: CSV sin cambios
- **WHEN** se exporta el CSV con postulaciones con versión enviada
- **THEN** las cabeceras y columnas son las mismas que antes del change

### Requirement: Purga de las versiones enviadas de postulaciones cerradas
`npm run sent-snapshots:purge` SHALL vaciar el documento de las postulaciones `ACCEPTED`, `REJECTED` o `WITHDRAWN` con `statusChangedAt` anterior a 180 días, sellar `purgedAt` y conservar la fila y `takenAt`, sin mover `updatedAt`. Sin `--apply` SHALL simular (cuenta y no escribe); con `--apply`, escribir. Idempotente; 0 si anduvo y 1 si falló la base.

#### Scenario: Simulación
- **WHEN** hay dos postulaciones `REJECTED` con versión, cerradas hace 181 y 179 días, y se corre el comando sin `--apply`
- **THEN** imprime «Versiones enviadas que se purgarían (simulación; usá --apply): 1 …», sale con 0 y la base no cambia

#### Scenario: Con --apply
- **WHEN** se corre con `--apply` sobre la misma base
- **THEN** imprime «Versiones enviadas purgadas: 1 …», la de 181 días queda con documento nulo, `purgedAt` sellado, el mismo `takenAt` y el mismo `updatedAt`, y la de 179 días no cambia

#### Scenario: Activas nunca
- **WHEN** una postulación `INTERVIEWING` con versión enviada no cambia de estado hace 400 días
- **THEN** el comando con `--apply` no la purga

#### Scenario: Idempotente
- **WHEN** se corre dos veces con `--apply`
- **THEN** la segunda corrida informa 0

### Requirement: Sobre de la versión enviada sin datos de terceros
Lo guardado SHALL tener solo las claves `v`, `locale`, `curatedProfileId`, `slug` y `document`, y el documento solo datos del perfil del owner. MUST NOT contener el token de acceso, códigos de enlace, visitas ni la empresa, el puesto, la URL o las notas de la postulación, ni salir en rutas públicas.

#### Scenario: Perfil protegido con enlace
- **WHEN** se captura la versión de una postulación vinculada a un perfil `PROTECTED` con un enlace de seguimiento y notas
- **THEN** el sobre guardado tiene solo esas cinco claves y su texto no contiene el `accessToken`, el `code` del enlace, la empresa ni las notas

#### Scenario: Ruta pública intacta
- **WHEN** un cliente anónimo pide el perfil y su `resume.json` después de la captura
- **THEN** las respuestas son iguales a las de antes de la captura

### Requirement: Versión enviada en el diálogo de una postulación
El diálogo de edición SHALL mostrar «Versión enviada el <fecha>» con **Ver qué cambió**, el aviso de purga o el de una postulación sin versión. Al elegir *Postulada*, con perfil SHALL ofrecer **Idioma de lo enviado** (*Automático* no manda `sentLocale`), sin perfil SHALL avisar que no se guarda y en una reapertura con versión SHALL avisar que se conserva. El menú de la fila SHALL sumar **Ver versión enviada** si hay una vigente.

#### Scenario: Elegir el idioma
- **WHEN** en una postulación `DRAFT` con perfil se elige *Postulada*, *English* y se guarda
- **THEN** el cuerpo del `PATCH` lleva `status: "APPLIED"` y `sentLocale: "en"`

#### Scenario: Automático
- **WHEN** se elige *Postulada* con *Automático* y se guarda
- **THEN** el cuerpo no lleva `sentLocale`

#### Scenario: Sin perfil
- **WHEN** en una postulación sin perfil se elige *Postulada*
- **THEN** se ve «Sin perfil vinculado no se guarda la versión enviada.» y no aparece el selector de idioma

#### Scenario: Purgada
- **WHEN** se edita una postulación con `sentSnapshot.purgedAt`
- **THEN** se ve «La versión enviada se purgó el <fecha>, 180 días después de cerrar la postulación.» y no hay **Ver qué cambió**

#### Scenario: Menú de la fila
- **WHEN** se abre el menú «Seguimiento de <empresa>» de una postulación con versión vigente
- **THEN** ofrece **Ver versión enviada**, y en una sin versión no

### Requirement: Diálogo Versión enviada
El diálogo «Versión enviada — <empresa>» SHALL mostrar la fecha, el idioma y el slug enviado, los cambios por sección en el lenguaje del panel o «No cambió nada desde que lo enviaste.», el aviso de perfil borrado y **Descargar lo enviado**, que baja el documento sin otra petición. Un error SHALL mostrar «No se pudo cargar la versión enviada. Intentá de nuevo.» con **Reintentar**.

#### Scenario: Cambios listados
- **WHEN** la respuesta trae `basics` con `label` cambiado y una experiencia quitada
- **THEN** el diálogo muestra «Encabezado» con «Cambió: titular» y «Experiencia» con «Quitado: <empresa — puesto>»

#### Scenario: Sin cambios
- **WHEN** la respuesta trae `diff.unchanged: true`
- **THEN** se ve «No cambió nada desde que lo enviaste.»

#### Scenario: Perfil borrado
- **WHEN** la respuesta trae `profileGone: true`
- **THEN** se ve «El perfil ya no existe: solo se puede ver lo enviado.» y **Descargar lo enviado** sigue disponible

#### Scenario: Descarga
- **WHEN** se pulsa **Descargar lo enviado** en una versión de `ejemplo-backend` en inglés del 2027-01-12
- **THEN** se descarga `ejemplo-backend.en.enviado-2027-01-12.resume.json` con el `document` recibido y no se hace otra petición

#### Scenario: Error
- **WHEN** la petición responde 500
- **THEN** se ve «No se pudo cargar la versión enviada. Intentá de nuevo.» y **Reintentar** la repite
