## ADDED Requirements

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
