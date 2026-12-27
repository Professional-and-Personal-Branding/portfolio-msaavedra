## MODIFIED Requirements

### Requirement: Token JWT con caducidad
El `accessToken` SHALL ser un JWT firmado con `JWT_SECRET` (HS256) con claims `sub` (id), `email`, `sv` (versión de sesión) y `exp` según `JWT_EXPIRES_IN`. Un token expirado, mal firmado o malformado MUST rechazarse. Un token sin un `exp` entero y positivo MUST rechazarse también, aunque la firma sea válida.

#### Scenario: Token válido identifica al administrador
- **WHEN** un cliente hace `GET /api/auth/me` con `Authorization: Bearer <accessToken>` válido
- **THEN** recibe 200 con `{ id, email, name, expiresAt }`

#### Scenario: Token con firma inválida
- **WHEN** presenta un token firmado con otro secreto
- **THEN** recibe 401

#### Scenario: Token expirado
- **WHEN** presenta un token cuyo `exp` ya pasó
- **THEN** recibe 401

#### Scenario: Token sin caducidad
- **WHEN** presenta a `GET /api/auth/me` o a `GET /api/admin/experiences` un token firmado con `JWT_SECRET`, con `sub` y `sv` vigentes pero sin claim `exp`
- **THEN** recibe 401

#### Scenario: Claim de versión
- **WHEN** se decodifica el `accessToken` de un login exitoso
- **THEN** su claim `sv` es igual a la `sessionVersion` del administrador

### Requirement: Revocación de sesiones por versión
Cada JWT del panel SHALL llevar el claim `sv` con la `sessionVersion` del administrador al emitirse. El guard de `/api/admin/*`, `GET /api/auth/me`, `POST /api/auth/password` y el reconocimiento de visitas propias MUST rechazar un token cuyo `sv` difiera de la versión vigente. Un token sin `sv` SHALL valer como versión 0. `GET /api/auth/me` MUST NOT exponer la versión.

#### Scenario: Una sesión anterior queda afuera
- **WHEN** la sesión A cambia la contraseña y la sesión B, abierta antes en otro navegador, pide `GET /api/auth/me` con su cookie
- **THEN** B recibe 401

#### Scenario: Un Bearer anterior queda afuera
- **WHEN** después del cambio se pide `GET /api/admin/experiences` con el `accessToken` emitido antes del cambio
- **THEN** responde 401

#### Scenario: La sesión que cambió sigue
- **WHEN** después del cambio se pide `GET /api/auth/me` con la cookie o el `accessToken` de la respuesta del cambio
- **THEN** responde 200 con `{ id, email, name, expiresAt }`, con el `expiresAt` del token nuevo y sin `sessionVersion`

#### Scenario: Token anterior al deploy
- **WHEN** un administrador con `sessionVersion` 0 presenta un JWT válido sin claim `sv`
- **THEN** la petición se acepta

#### Scenario: Visita con un token revocado
- **WHEN** se abre un perfil público con una cookie `portfolio_session` revocada por un cambio de contraseña
- **THEN** la visita no se registra como `OWNER`

## ADDED Requirements

### Requirement: Vencimiento de la sesión en GET /api/auth/me
`GET /api/auth/me` SHALL responder `{ id, email, name, expiresAt }`, con `expiresAt` en ISO 8601 UTC igual al `exp` del token presentado (cookie o header, con la prioridad de siempre). MUST NOT exponer `sv`, `iat`, el token ni el tiempo restante. `/me` MUST NOT emitir `Set-Cookie` ni prolongar la sesión, y la API MUST NOT ofrecer `/api/auth/refresh` ni otra forma de renovar sin la contraseña.

#### Scenario: Vencimiento desde la cookie
- **WHEN** después de un login se pide `GET /api/auth/me` solo con la cookie `portfolio_session`
- **THEN** responde 200 y `expiresAt` es igual a `new Date(exp * 1000).toISOString()`, con el `exp` del token de la cookie

#### Scenario: Header con prioridad
- **WHEN** se pide `GET /api/auth/me` con la cookie de un login y el `Authorization: Bearer` de otro login posterior
- **THEN** `expiresAt` corresponde al `exp` del token del header

#### Scenario: Solo esas cuatro claves
- **WHEN** se inspecciona el cuerpo de `GET /api/auth/me`
- **THEN** sus claves son exactamente `id`, `email`, `name` y `expiresAt`, y ningún valor contiene el JWT

#### Scenario: Consultar no prolonga
- **WHEN** se pide `GET /api/auth/me` dos veces con la misma cookie, con un segundo de diferencia
- **THEN** las dos respuestas traen el mismo `expiresAt` y ninguna incluye `Set-Cookie`

#### Scenario: Cambiar la contraseña trae un vencimiento nuevo
- **WHEN** se cambia la contraseña con `POST /api/auth/password` y después se pide `/me` con la cookie de esa respuesta
- **THEN** `expiresAt` es el `exp` del token nuevo, mayor o igual que el anterior

#### Scenario: Sin ruta de renovación
- **WHEN** se hace `POST /api/auth/refresh` con una sesión válida
- **THEN** responde 404 y no incluye `Set-Cookie`

### Requirement: Una escritura rechazada por sesión vencida no tiene efecto
Una petición a `/api/admin/*` que responde 401 por falta de sesión o por una sesión vencida o revocada MUST NOT crear, cambiar ni borrar nada. Un `PATCH` repetido con el mismo cuerpo después de volver a entrar SHALL dejar el mismo estado que aplicarlo una vez. Por eso el panel puede reintentar `PATCH` y `PUT` y vuelve a ofrecer `POST` y `DELETE`.

#### Scenario: PATCH con la cookie vencida
- **WHEN** se hace `PATCH /api/admin/curated-profiles/{id}` con un título nuevo y una cookie cuyo `exp` ya pasó
- **THEN** responde 401 y el perfil conserva su título y su `updatedAt`

#### Scenario: POST con la cookie vencida
- **WHEN** se hace `POST /api/admin/curated-profiles/{id}/share-links` o `POST /api/admin/applications` con una cookie vencida
- **THEN** responde 401 y la cantidad de enlaces y de postulaciones no cambia

#### Scenario: Reintento del PATCH después de volver a entrar
- **WHEN** después de ese 401 se hace login y se envía el mismo `PATCH` con la cookie nueva, y después otra vez
- **THEN** las dos respuestas son 200 con el mismo título, y el perfil queda igual que con un solo `PATCH`

#### Scenario: Un POST repetido duplica
- **WHEN** con una sesión válida se envía dos veces el mismo `POST /api/admin/curated-profiles/{id}/share-links`
- **THEN** quedan dos enlaces distintos, el motivo por el que el panel no reintenta los `POST`
