# admin-authentication Specification

## Purpose
Permite que el administrador del portafolio se autentique y que solo él pueda usar los endpoints de escritura, guardando las contraseñas de forma irrecuperable y emitiendo tokens con caducidad.

## Requirements

### Requirement: Login con credenciales
`POST /api/auth/login` con `{ email, password }` SHALL responder 200 con `{ accessToken, tokenType: "Bearer", expiresIn, user: { id, email, name } }` cuando las credenciales son válidas, y MUST responder 401 con el formato de error de `api-platform` cuando el email no existe o la contraseña no coincide, sin distinguir ambos casos en el mensaje. El cuerpo MUST validarse (email con formato, password no vacía) respondiendo 400 si es inválido.

#### Scenario: Credenciales válidas
- **WHEN** el administrador envía su email y contraseña correctos
- **THEN** recibe 200 con un `accessToken` JWT, `tokenType: "Bearer"`, `expiresIn` en segundos y sus datos sin `passwordHash`

#### Scenario: Contraseña incorrecta
- **WHEN** envía un email existente con contraseña incorrecta
- **THEN** recibe 401 con `error: "Unauthorized"`

#### Scenario: Email inexistente
- **WHEN** envía un email que no corresponde a ningún administrador
- **THEN** recibe 401 con el mismo mensaje que el caso de contraseña incorrecta

#### Scenario: Cuerpo inválido
- **WHEN** envía `{ email: "no-es-email" }` sin password
- **THEN** recibe 400

#### Scenario: Registro del último acceso
- **WHEN** el login es exitoso
- **THEN** `lastLoginAt` del administrador se actualiza a la fecha actual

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

### Requirement: Rutas de administración protegidas
Toda ruta bajo `/api/admin/` SHALL exigir un `Authorization: Bearer <JWT>` válido y MUST responder 401 en su ausencia o invalidez, para cualquier método (GET, POST, PATCH, DELETE). Las rutas públicas SHALL seguir respondiendo sin token.

#### Scenario: Escritura sin token
- **WHEN** un cliente hace `POST /api/admin/experiences` sin `Authorization`
- **THEN** recibe 401 y no se crea nada

#### Scenario: Lectura admin sin token
- **WHEN** un cliente hace `GET /api/admin/experiences` sin token
- **THEN** recibe 401

#### Scenario: Con token válido
- **WHEN** hace `GET /api/admin/experiences` con un Bearer válido
- **THEN** recibe 200

#### Scenario: Públicas siguen abiertas
- **WHEN** hace `GET /api/profile`, `GET /api/experiences` o `GET /api/curated-profiles/all` sin token
- **THEN** recibe 200

### Requirement: Contraseñas almacenadas con hash argon2id
Las contraseñas MUST guardarse únicamente como hash argon2id (con sal); nunca en texto plano ni con hash reversible. La verificación MUST hacerse comparando contra el hash.

#### Scenario: Hash en la base
- **WHEN** se crea o actualiza el administrador
- **THEN** la columna `passwordHash` comienza con `$argon2id$` y no contiene la contraseña

#### Scenario: Verificación
- **WHEN** se verifica una contraseña contra su hash
- **THEN** la correcta devuelve verdadero y una distinta devuelve falso

### Requirement: Bootstrap del administrador
`npm run admin:bootstrap` SHALL crear el administrador a partir de `ADMIN_EMAIL`, `ADMIN_PASSWORD` y `ADMIN_NAME` (o actualizarlo, incrementando `sessionVersion`) y MUST fallar con mensaje claro si falta email o contraseña. Con `NODE_ENV=production` MUST rechazar, sin tocar la base, la contraseña de `.env.example` y una de menos de 12 caracteres. El seed MUST NOT borrar administradores. Es la vía de recuperación de la contraseña.

#### Scenario: Primer arranque
- **WHEN** no existe administrador y se ejecuta el bootstrap con las variables definidas
- **THEN** existe un `AdminUser` con ese email, nombre y hash argon2id, y el login funciona

#### Scenario: Re-ejecución actualiza
- **WHEN** ya existe el administrador y se ejecuta con otra `ADMIN_PASSWORD`
- **THEN** el login funciona con la nueva contraseña y no se duplica el usuario

#### Scenario: La re-ejecución cierra las sesiones
- **WHEN** hay una sesión abierta en el panel y se vuelve a ejecutar el bootstrap
- **THEN** `sessionVersion` aumenta en 1 y esa sesión recibe 401 en su próxima petición

#### Scenario: Faltan variables
- **WHEN** se ejecuta sin `ADMIN_PASSWORD`
- **THEN** el proceso termina con código distinto de 0 y menciona la variable

#### Scenario: Seed preserva administradores
- **WHEN** se ejecuta `npm run seed` con un administrador existente
- **THEN** el administrador sigue existiendo

#### Scenario: Contraseña de ejemplo en producción
- **WHEN** se ejecuta con `NODE_ENV=production` y `ADMIN_PASSWORD=cambiar-en-primer-arranque`
- **THEN** el proceso termina con código 1, nombra `ADMIN_PASSWORD` y no crea ni modifica ningún `AdminUser`

#### Scenario: Contraseña de ejemplo fuera de producción
- **WHEN** se ejecuta con `NODE_ENV=development` y la contraseña de `.env.example`
- **THEN** avisa que es el valor de ejemplo y crea o actualiza el administrador

#### Scenario: Contraseña corta en producción
- **WHEN** se ejecuta con `NODE_ENV=production` y una `ADMIN_PASSWORD` de 10 caracteres
- **THEN** el proceso termina con código 1 indicando el mínimo de 12 y no toca la base

### Requirement: Sesión del backoffice por cookie httpOnly
`POST /api/auth/login`, además de devolver el JWT en el cuerpo, SHALL emitir una cookie `portfolio_session` con `httpOnly`, `sameSite=lax`, `path=/`, `secure` cuando `NODE_ENV=production` y `maxAge` igual a `JWT_EXPIRES_IN`. La cookie MUST NOT ser legible desde JavaScript.

#### Scenario: Login emite la cookie
- **WHEN** se hace `POST /api/auth/login` con credenciales válidas
- **THEN** la respuesta incluye `Set-Cookie: portfolio_session=<jwt>` con los atributos `HttpOnly`, `SameSite=Lax` y `Path=/`, y el cuerpo sigue trayendo `accessToken`

#### Scenario: Credenciales inválidas no emiten cookie
- **WHEN** se hace `POST /api/auth/login` con contraseña incorrecta
- **THEN** la respuesta es 401 y no incluye `Set-Cookie`

### Requirement: Autenticación por cookie o por header
El guard de `/api/admin/*` y `GET /api/auth/me` SHALL aceptar el JWT tomado de la cookie `portfolio_session` **o** del header `Authorization: Bearer`. Si ambos vienen, el header tiene prioridad. Sin ninguno de los dos, la respuesta SHALL ser 401.

#### Scenario: Petición autenticada por cookie
- **WHEN** se pide `GET /api/auth/me` enviando solo la cookie `portfolio_session` válida
- **THEN** responde 200 con el administrador autenticado

#### Scenario: Petición autenticada por header
- **WHEN** se pide `GET /api/admin/experiences` con `Authorization: Bearer <jwt>` y sin cookie
- **THEN** responde 200

#### Scenario: Cookie inválida
- **WHEN** se pide `GET /api/admin/experiences` con una cookie `portfolio_session` con firma inválida
- **THEN** responde 401

### Requirement: Cierre de sesión
`POST /api/auth/logout` SHALL borrar la cookie `portfolio_session` y responder 204. No requiere que la sesión sea válida (cerrar sesión dos veces no falla).

#### Scenario: Logout borra la cookie
- **WHEN** se hace `POST /api/auth/logout` con una sesión activa
- **THEN** responde 204 con `Set-Cookie` que expira `portfolio_session`, y una petición posterior a `GET /api/auth/me` con esa cookie responde 401

### Requirement: CORS con credenciales
La configuración de CORS SHALL permitir el envío de credenciales (`credentials: true`) para el origen del frontend, de modo que el navegador acepte y reenvíe la cookie de sesión.

#### Scenario: Preflight con credenciales
- **WHEN** llega un `OPTIONS` desde el origen permitido
- **THEN** la respuesta incluye `Access-Control-Allow-Credentials: true` y `Access-Control-Allow-Origin` con ese origen exacto (nunca `*`)

### Requirement: Cambio de la contraseña del administrador
`POST /api/auth/password` con `{ currentPassword, newPassword }` y una sesión válida (cookie o Bearer) SHALL verificar la actual, guardar el hash argon2id de la nueva, incrementar `sessionVersion` y responder 200 con el cuerpo del login y una cookie `portfolio_session` nueva. La nueva MUST tener de 12 a 256 caracteres y ser distinta de la actual (400). Una actual incorrecta MUST responder 401 con un mensaje genérico, sin cambiar nada.

#### Scenario: Cambio correcto
- **WHEN** el administrador autenticado envía su contraseña actual y una nueva de 20 caracteres
- **THEN** recibe 200 con `accessToken`, `tokenType: "Bearer"`, `expiresIn` y `user`, y un `Set-Cookie: portfolio_session=<jwt>` con `HttpOnly` y `Path=/`

#### Scenario: El login usa la nueva contraseña
- **WHEN** después del cambio se hace `POST /api/auth/login` con la contraseña anterior y luego con la nueva
- **THEN** el primero responde 401 y el segundo 200

#### Scenario: Contraseña actual incorrecta
- **WHEN** se envía una `currentPassword` que no coincide
- **THEN** recibe 401 con `error: "Unauthorized"`, sin `Set-Cookie`, y `passwordHash` y `sessionVersion` no cambian

#### Scenario: Nueva demasiado corta
- **WHEN** se envía una `newPassword` de 11 caracteres
- **THEN** recibe 400 y la contraseña no cambia

#### Scenario: Nueva igual a la actual
- **WHEN** se envía como `newPassword` la misma contraseña actual, que es correcta
- **THEN** recibe 400 y `sessionVersion` no cambia

#### Scenario: Sin sesión
- **WHEN** se hace `POST /api/auth/password` sin cookie ni `Authorization`
- **THEN** recibe 401 y no se verifica ninguna contraseña

#### Scenario: Campo desconocido
- **WHEN** el cuerpo incluye además `{ "email": "otro@example.com" }`
- **THEN** recibe 400 y nada cambia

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
