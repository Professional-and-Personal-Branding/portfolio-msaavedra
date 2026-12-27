## ADDED Requirements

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
