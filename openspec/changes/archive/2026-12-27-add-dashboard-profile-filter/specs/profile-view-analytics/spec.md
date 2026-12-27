## MODIFIED Requirements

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

## ADDED Requirements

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
