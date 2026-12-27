# Design — add-admin-session-reauth

## Context

Ver `proposal.md`. Estado verificado el 2026-12-23 sobre `main` (`fd04b15`) y sobre las specs de los changes 1 a 4 (`openspec/changes/fix-admin-quick-frictions`, `add-admin-ui-kit`, `add-admin-list-toolbar` y `add-builder-action-bar-and-preview-modes`):

- **Backend, sesión.**
  - `JwtStrategy` (passport-jwt, HS256, `ignoreExpiration: false`) toma el token del header `Authorization: Bearer` o de la cookie `portfolio_session` (`adminTokenExtractors`). Después llama a `GetCurrentAdminUseCase.execute({ id: payload.sub, sessionVersion: payload.sv })`, que devuelve `AuthenticatedAdmin` (`{ id, email, name, sessionVersion }`) o `SessionRevokedError`.
  - `JwtAdminSessionVerifier` (reconocimiento de visitas `OWNER`) usa el mismo caso de uso.
  - `JwtPayload` ya declara `iat?` y `exp?`.
  - `JwtModule` firma con `expiresIn: jwt.expiresInSeconds` (`JWT_EXPIRES_IN`, `1d` por defecto). Todo token que emite la app lleva `exp`.
- **`GET /api/auth/me`** (`AuthController.me`): devuelve `{ id: admin.id, email: admin.email, name: admin.name }`, con el comentario «No expone la versión de sesión». El schema es `AdminResponse`, el mismo del `user` de `LoginResponse`.
- **Login y cambio de contraseña.** `POST /api/auth/login` (`LoginRateLimitGuard`) y `POST /api/auth/password` (`JwtAuthGuard` y `PasswordChangeRateLimitGuard`) emiten la cookie con `maxAge = expiresIn`. Un `401` de `/api/auth/password` significa «contraseña actual incorrecta», no «sesión vencida».
- **Frontend, sesión.**
  - `app/query-client.ts`: un 401 en una consulta que no es `['auth','me']`, o en cualquier mutación, invalida `['auth','me']`. Los 401 y 404 no se reintentan.
  - `useSession` (`retry: false`, `staleTime: 60_000`, `gcTime: 0`) oculta el dato si el error es 401, y `RequireSession` redirige con `<Navigate to="/admin/login" state={{ from }} replace>`.
  - `useLogin` siembra `['auth','me']` con `data.user`.
  - `useChangePassword` no toca la caché.
  - `notifyError` (`shared/use-admin-api.ts`) muestra `toast.error` con el mensaje de la API («Unauthorized» ante un 401).
- **Cliente HTTP.** `shared/lib/api-client.ts` crea `api` con `openapi-fetch` 0.17 (`credentials: 'include'`, `fetch` resuelto en cada llamada). El cliente admite middlewares (`api.use`/`api.eject`) con `onRequest` y `onResponse`; `onResponse` puede devolver otra `Response`.
- **Métodos de escritura del panel** (`grep api.(PATCH|PUT|POST|DELETE)` en `features/`):
  - 13 `PATCH`, todos de edición: experiencias, skills, categorías, formación, certificaciones, proyectos, enlaces, idiomas, repositorios, perfiles curados, ShareLinks, postulaciones y la integración.
  - 2 `PUT`: `PUT /api/admin/profile` (Portada) y `PUT /api/admin/integrations/{provider}/credential`.
  - 13 `DELETE`.
  - Los `POST` de alta, más `duplicate`, `archive`/`unarchive`, `share-links`, `share-links/linkedin`, `revoke`, `from-job-posting`, `integrations/{provider}/sync` y `ai/smoke`.
  - Dos `POST` son lecturas: `/api/admin/curated-profiles/preview` y `/api/admin/profile/preview`, que van dentro de un `useQuery`.
- **Constructor.**
  - `ProfileEditor` guarda el borrador en `useState(initialDraft)` y la línea base en `useState(JSON.stringify(toProfileBody(initialDraft)))`; `dirty` las compara.
  - `useUnsavedChangesGuard` deja pasar `/admin/login`.
  - Guardar usa `PATCH /api/admin/curated-profiles/{id}` para un perfil guardado y `POST /api/admin/curated-profiles` para uno nuevo.
  - `AdminCuratedProfileResponse.updatedAt` existe (`string | null`).
- **Pila.**
  - El change 1 agrega el menú **Cuenta** con el nombre y el email (ADDED, sin archivar).
  - El change 2 agrega `StickyActionBar`, y `ConfirmDialog`/`UnsavedChangesPrompt` como `AlertDialog`.
  - El change 4 agrega *Atajo de guardado del panel*: Ctrl/Cmd+S no guarda con el foco en un `role="alertdialog"`. Además pone un candado de guardado en vuelo en el constructor.
  - Ningún change de la pila toca `use-session.ts`, `RequireSession.tsx`, `query-client.ts` ni el backend de auth.
- **Zustand** ya está en el arranque público (`shared/stores/ui.store.ts`). Un store nuevo dentro de `features/backoffice/` queda en el chunk del panel.
- **Auditoría.** `check-a11y.mjs` tiene `ERROR_ENTRIES` con `setup(page)` (interceptación de peticiones, como `admin-login-error`) y `prepare(page)`.
- **Manual.** El último caso es TC-54. Los changes 1 a 4 reservan TC-55 a TC-58; este, **TC-59**.

## Goals / Non-Goals

**Goals:**

- Que el vencimiento de la sesión no le haga perder trabajo al owner: el panel no se desmonta y los `PATCH`/`PUT` que fallaron por el vencimiento se aplican al volver a entrar.
- Que ningún `POST` ni `DELETE` se ejecute dos veces sin que el owner lo decida.
- Que el owner vea venir el vencimiento con cinco minutos de margen.
- Exponer **solo** `expiresAt` como dato nuevo, sin abrir ninguna forma de prolongar una sesión sin la contraseña.

**Non-Goals:** ver `proposal.md` § Non-goals.

## Decisions

### D1 — `expiresAt` sale del `exp` del token, validado en el dominio y armado por un mapper

Cada capa hace una cosa:

```ts
// domain/services/session-expiry.ts (puro, sin Nest ni Prisma)
export function parseSessionExpiry(exp: unknown): Date | null; // entero > 0 en segundos → Date; si no, null

// application/use-cases/get-current-admin.use-case.ts
execute(input: { id: string; sessionVersion: unknown; expiresAt: unknown }):
  Promise<Result<AuthenticatedAdmin, SessionRevokedError>>;
// AuthenticatedAdmin suma `sessionExpiresAt: Date` (sigue sin salir por HTTP)

// application/mappers/admin-user.mapper.ts
export function toCurrentAdminOutput(admin: AuthenticatedAdmin): CurrentAdminOutput;
// → { id, email, name, expiresAt: admin.sessionExpiresAt.toISOString() }
```

- `JwtStrategy.validate` y `JwtAdminSessionVerifier` pasan `payload.exp`.
- `AuthController.me` devuelve `toCurrentAdminOutput(admin)`, así que el controller no arma la respuesta a mano.
- `sessionVersion` no figura en `CurrentAdminOutput` y el test lo comprueba con `toEqual` sobre las cuatro claves.
- El `exp` viene de un token ya verificado (firma y expiración, por passport-jwt o por `verifyAsync`). El caso de uso no relee la cookie ni decodifica nada.

Alternativas descartadas:
- **Calcular `expiresAt` en el controller desde `req.user`.** Lógica en infraestructura, y `req.user` no tiene el `exp`.
- **Volver a decodificar el token en el controller** (leer la cookie o el header). Duplica la extracción de `adminTokenExtractors` y la prioridad header > cookie.
- **Devolver `expiresIn` (segundos restantes) en lugar de `expiresAt`.** Lo descartó el owner al elegir «solo `expiresAt`». Además, la latencia lo deforma.

### D2 — Un token sin `exp` numérico se rechaza

`parseSessionExpiry` devuelve `null` si `exp` falta, no es un entero o es ≤ 0. En ese caso, `GetCurrentAdminUseCase` devuelve `SessionRevokedError` (401 en el guard y en `/me`, `false` en el reconocimiento de visitas).

- La app siempre firma con `expiresIn`, así que ningún token emitido deja de valer.
- Hoy un token sin `exp`, firmado con el secreto, valdría para siempre (`jsonwebtoken` no exige `exp`). Exigirlo cierra ese hueco y permite declarar `expiresAt` como requerido en el contrato.

Alternativa descartada: **`expiresAt: string | null`**. Obliga al cliente a manejar un caso que la app nunca produce y deja abierto el token eterno.

### D3 — Schema propio para `/me`; el login no cambia

- `CurrentAdminResponse extends AdminResponse` suma `expiresAt` (`format: date-time`, requerido, con su ejemplo).
- `LoginResponse.user` sigue siendo `AdminResponse`, sin `expiresAt`: el login ya trae `expiresIn`, y su contrato no cambia.
- `useSession` pasa a tipar con `components['schemas']['CurrentAdminResponse']`.
- `useLogin` deja de sembrar `['auth','me']` con `data.user`, porque le faltaría `expiresAt`, y hace `invalidateQueries(['auth','me'])`: un `GET` más por login.
- `useChangePassword` hace lo mismo al terminar bien, porque la cookie nueva trae otro `exp`.

Alternativas descartadas:
- **Sumar `expiresAt` a `AdminResponse`.** Cambiaría el `user` del login y del cambio de contraseña sin necesidad.
- **Calcular `expiresAt` en el cliente con `Date.now() + expiresIn`.** Depende del reloj del cliente y no sirve después de recargar.

### D4 — Con la sesión establecida, el 401 abre un diálogo; sin ella, se redirige como hoy

- **Store.** `reauth-store.ts` (Zustand, chunk del panel) guarda:
  - `hadSession`: la pestaña ya vio un `/me` con 200.
  - `adminId` y `email` de la sesión.
  - `status`: `'active' | 'expired' | 'renewing'`.
  - `reason`: `'expired' | 'renew'`.
  - Una promesa compartida de reautenticación y el contador de acciones sin completar.
- **`RequireSession`:**
  - Mientras `/me` carga por primera vez, muestra el esqueleto, como hoy.
  - Con un 401 y `hadSession === false`, redirige como hoy, con `from`.
  - Con un 401 y `hadSession === true`, renderiza los `children`, que **no se desmontan**, y pasa el store a `expired`.
  - Mientras el store esté en `expired` o `renewing`, monta `ReauthDialog`.
- **`useSession`** sigue ocultando el dato ante un 401. `RequireSession` decide con `hadSession`.
- **`app/query-client.ts` no cambia.** Su invalidación de `/me` ante un 401 es justamente lo que dispara el diálogo para las lecturas, los `POST` y los `DELETE`. El archivo está en el arranque público y no puede importar el store del panel.
- **`ReauthDialog`** (`AlertDialog`, `role="alertdialog"`):
  - Título «Tu sesión venció» o, con `reason === 'renew'`, «Renovar la sesión».
  - Email de la sesión en un campo de solo lectura, contraseña con el foco inicial, y los botones **Volver a entrar** e **Ir al login**.
  - Escape no lo cierra (`onEscapeKeyDown` con `preventDefault`), porque cerrarlo sin elegir dejaría el panel sin sesión y con escrituras retenidas. En modo `renew`, que llega desde la franja, **Cancelar** sí lo cierra, porque la sesión todavía vale.
  - Envía `POST /api/auth/login` con el email de la sesión: mismo límite de intentos y mismos mensajes que `LoginPage` («Email o contraseña incorrectos» con 401 y el mensaje de la API con 429, en `role="alert"`).
  - La contraseña vive solo en el estado del formulario y se vacía al cerrar.
- **Al volver a entrar:**
  - Si `user.id` coincide con `adminId`: refetch de `/me`, `invalidateQueries()` de todo lo demás (las lecturas y los dos `preview` vuelven a pedirse), se resuelve la promesa y el diálogo se cierra.
  - Si no coincide (otro administrador, imposible hoy con un solo admin, pero barato de cubrir): no se reintenta nada, se rechaza la promesa, se vacían el store de borradores y la caché (`resetQueries`) y se navega a `/admin`.
- **Ir al login.** Rechaza la promesa (las escrituras retenidas fallan con su 401), pide al constructor la copia del borrador (D8) y navega a `/admin/login` con `from` = la ruta actual, con su query.
- **Otra pestaña renovó la sesión.** La cookie es la misma. Con el diálogo abierto, `visibilitychange` a visible o `focus` vuelve a pedir `/me`. Si responde 200 con el mismo `adminId`, se actúa como en un «Volver a entrar» exitoso, sin enviar ningún login.

Alternativas descartadas:
- **Redirigir y restaurar el borrador después.** Desmonta la pantalla, pierde el estado de los diálogos abiertos y obliga a reconstruir cada formulario.
- **Un `Dialog` común** (`role="dialog"`). El atajo del change 4 guardaría por debajo del diálogo y Escape lo cerraría sin decidir.
- **Mover la lógica a `query-client.ts`.** Sumaría el store del panel al arranque público.

### D5 — Compatibilidad con el atajo y la barra del change 4

- Con el diálogo abierto, el foco está atrapado en un `alertdialog`: *Atajo de guardado del panel* cancela el «Guardar como» y no guarda.
- Un `PATCH` retenido deja la mutación en `isPending`: la barra dice «Guardando…», **Guardar** queda deshabilitado y el candado de guardado en vuelo del change 4 impide un segundo envío.
- Al reintentarse con éxito, corre el `onSuccess` de siempre (`markSaved`, `setBaseline`, «Perfil guardado»).

### D6 — Reintento en el transporte: solo `PATCH` y `PUT` a `/api/admin/*`, una vez

`reauth-middleware.ts` se registra una sola vez, al cargar el chunk del panel (`installReauthMiddleware()`, idempotente, con `api.use`):

- **`onRequest`:** si el método es `PATCH` o `PUT` y la ruta empieza con `/api/admin/`, guarda `request.clone()` en un `WeakMap` indexado por la `Request`.
- **`onResponse`** con un 401 de `/api/admin/*` y `hadSession === true`:
  - **`PATCH` o `PUT` con clon:** pasa el store a `expired` (si no lo estaba), espera la promesa compartida y, si se resuelve, reenvía el clon con `globalThis.fetch` una sola vez y devuelve esa respuesta. La cookie nueva viaja sola, por `credentials: 'include'`. Si la promesa se rechaza, devuelve el 401 original. Si el reenvío vuelve a dar 401, lo devuelve tal cual, sin esperar otra vez.
  - **`POST` o `DELETE`:** suma 1 al contador de acciones sin completar, salvo los dos `preview`, que son lecturas, y devuelve el 401.
  - **`GET`:** devuelve el 401. La consulta se vuelve a pedir por el `invalidateQueries()` de D4.
- Las rutas `/api/auth/*` no pasan por el middleware: un 401 de `/api/auth/password` es «contraseña actual incorrecta» y un 401 del login es un error de credenciales.
- Al cerrarse el diálogo con éxito y un contador mayor que 0, aparece un mensaje en `role="status"`: «1 acción no se completó: volvé a hacerla» o «N acciones no se completaron: volvé a hacerlas». Después el contador vuelve a 0.
- `notifyError` no muestra nada ante un 401: el diálogo ya lo explica, y «Unauthorized» no le dice nada al owner.

Retener en el transporte, y no en TanStack Query, hace que la mutación vea una sola respuesta (la del reenvío): sus `onSuccess`/`onError`, las invalidaciones y los avisos no cambian en ninguna pantalla.

Alternativas descartadas:
- **Reintentar desde `MutationCache.onError` con `mutation.execute(variables)`.** Depende de la API interna de TanStack Query, ejecuta dos veces los `onError` de la pantalla (aviso de error y después de éxito) y no cubre los `PATCH` que se llaman sin `useMutation`.
- **Reintentar también `DELETE`, que es idempotente en HTTP.** Un borrado que se aplica minutos después, tras una interrupción, es una sorpresa. La § 4.1 pide reintentar solo `PATCH` y `PUT`.
- **Una lista de rutas a reintentar.** Habría que mantenerla con cada endpoint nuevo. El método alcanza: en el panel, `PATCH` y `PUT` son siempre ediciones de un recurso existente.

### D7 — El backend garantiza que el reintento y el «volver a ofrecer» son seguros

No hace falta código nuevo en el backend, pero el contrato se fija con e2e:

- **Un 401 de `/api/admin/*` no tiene efectos.** `JwtAuthGuard` corre antes que el pipe y el caso de uso, así que un `PATCH` o un `POST` con la cookie vencida no cambia ni crea nada.
- **Repetir un `PATCH`** con el mismo cuerpo, tras el re-login, deja el mismo estado que aplicarlo una vez.
- **Repetir un `POST`** crea dos filas: por eso no se reintenta. Queda escrito en el e2e como el riesgo que motiva D6.

Alternativa descartada: **una clave de idempotencia en los `POST`** (`Idempotency-Key`). Cambia doce controladores y una tabla, para un caso que el owner resuelve con un clic.

### D8 — Copia del borrador del constructor en memoria, solo si se elige «Ir al login»

`draft-recovery-store.ts` (Zustand, chunk del panel) guarda en un `Map` las entradas `{ draft, baseUpdatedAt, savedAt }`, con la clave `perfil:<id>` o `perfil:nuevo`.

- **Escritura:** al elegir **Ir al login**, el diálogo emite `requestDraftSnapshot`. `ProfileEditor`, suscrito, guarda su borrador **solo si `dirty`**.
- **Lectura:** al montar la ficha de la misma clave, si hay una entrada:
  - Un aviso `role="status"`, encima de las pestañas, dice «Hay cambios sin guardar de las HH:MM que se interrumpieron porque venció la sesión», con **Recuperar** y **Descartar**.
  - **Recuperar** reemplaza el borrador y deja la línea base en lo guardado, así que la ficha queda sucia y la barra dice «Cambios sin guardar».
  - Si el `updatedAt` del perfil cambió desde `baseUpdatedAt`, el aviso suma «El perfil cambió después; si recuperás y guardás, esos cambios se reemplazan».
- **Borrado de la entrada:** al recuperar, al descartar, al guardar con éxito, al cerrar sesión (`useLogout`) y cuando otro administrador vuelve a entrar (D4).
- Una recarga o una pestaña nueva pierden el store. Sin `localStorage`, `sessionStorage` ni IndexedDB.
- **Qué no guarda:** el idioma del preview, la pestaña, `?vista=` y `?papel=` (estado de vista, que ya va en la URL) y el archivado (se aplica al instante).

Si el owner vuelve a entrar desde el diálogo, la ficha nunca se desmontó y no hace falta ninguna copia: el store solo cubre el camino «Ir al login».

Alternativas descartadas:
- **Copiar el borrador en cada cambio.** Escribe en cada tecla para cubrir un camino que solo existe al elegir **Ir al login**.
- **Restaurar sin preguntar.** Puede pisar cambios hechos en otra pestaña.
- **`sessionStorage`.** Prohibido por `CLAUDE.md` y por P2.

### D9 — Aviso «vence en 5 min» con un temporizador y sin contador vivo

`use-session-expiry.ts` lee `expiresAt` de `useSession` y programa dos momentos con `setTimeout`. Una demora mayor que 2³¹−1 ms se trocea; con `JWT_EXPIRES_IN=1d` no hace falta, pero cubre valores largos.

- **`expiresAt − 5 min`:** `SessionExpiryNotice`, una franja en `AdminLayout` por encima del contenido, en `role="status"`, dice «Tu sesión vence a las HH:MM. Guardá tus cambios o renovala.» y ofrece **Renovar sesión**, que abre `ReauthDialog` con `reason: 'renew'`. La hora sale de `Intl.DateTimeFormat('es', { hour: '2-digit', minute: '2-digit' })`, en la zona del navegador. No hay cuenta regresiva, para que el lector de pantalla no lo anuncie cada segundo.
- **`expiresAt`:** `invalidateQueries(['auth','me'])`. Un 401 abre el diálogo (D4). Un 200 con el mismo `expiresAt` indica un reloj adelantado: no se reprograma un bucle, se espera al 401 de la próxima petición.
- **Al volver a la pestaña** (`visibilitychange`): si el reloj ya pasó `expiresAt − 5 min`, se muestra la franja; si pasó `expiresAt`, se pide `/me`. Los navegadores frenan los temporizadores de una pestaña oculta.
- **Al cambiar `expiresAt`** (login, reautenticación, cambio de contraseña o `/me` de otra pestaña): se reprograma todo y la franja se oculta.
- El reloj del cliente puede diferir del servidor: el aviso es orientativo y el 401 es la fuente de verdad. Un reloj atrasado muestra el aviso tarde, pero el diálogo cubre el vencimiento igual.
- **Renovar sesión** es un login con la contraseña, no una renovación deslizante: emite una cookie nueva con un `exp` nuevo, igual que entrar desde `/admin/login`.

Alternativas descartadas:
- **Consultar `/me` cada minuto.** Tráfico constante para un dato que no cambia.
- **Una cuenta regresiva en vivo.** Ruido para el lector de pantalla y re-renderizados en todo el layout.
- **Un `Date` del servidor en `/me`.** P2 = B pide exponer solo `expiresAt`.

### D10 — `a11y:check` audita la franja y el diálogo sin enviar ningún login

La entrada `admin-sesion-por-vencer`, en `ERROR_ENTRIES`, se audita en móvil y escritorio:

- **`setup`:** intercepta solo `GET /api/auth/me` y le responde 200 con el cuerpo real de la sesión, pero con `expiresAt` en «ahora + 4 min». La cookie sigue valiendo, así que las demás peticiones van a la API.
- **`prepare`:** espera la franja «Tu sesión vence a las», corre axe sobre la página y pulsa **Renovar sesión**. Después espera el `alertdialog` con el campo de contraseña enfocado y corre axe otra vez. No escribe nada en los campos.
- Cuenta los `POST` a `/api/auth/login` y exige 0.

### D11 — TC-59 y capturas

**TC-59 — Volver a entrar sin perder lo que estaba editando** 🔍. Va en la base de ejemplo descartable, con la API levantada con `JWT_EXPIRES_IN=7m` (la franja sale a los 2 minutos). Alineado con lo implementado: reautenticación en cuadro modal, sin renovación deslizante ni `/api/auth/refresh`, `GET /api/auth/me` expone solo `expiresAt`, y solo los `PATCH` y `PUT` se reenvían:

1. A los 2 min de haber entrado (5 antes del vencimiento) aparece la franja «Tu sesión vence a las HH:MM. Guardá tus cambios o renovala.». **Renovar sesión** abre el cuadro y **Cancelar** lo cierra dejando todo como estaba; no hay renovación sin contraseña ni deslizante.
2. Pasado el vencimiento, el cuadro **Tu sesión venció** aparece solo. Para ver las escrituras retenidas sin esperar, se revoca la sesión (cambiando la contraseña desde **Cuenta** en una ventana privada) y en el cuadro se escribe la contraseña nueva. Se edita el título de un perfil y se pulsa **Guardar**: con el cuadro abierto la barra dice «Guardando…» y Ctrl+S no hace nada.
3. Con la contraseña, **Volver a entrar** cierra el cuadro, sale un solo `PATCH` más y aparece «Perfil guardado».
4. Se repite con la creación de un enlace de seguimiento en **Publicación** (un `POST`): al volver, «1 acción no se completó: volvé a hacerla» y ningún enlace nuevo en la lista hasta crearlo a mano.
5. Se repite con un cambio sin guardar y **Ir al login**. Al entrar, la ficha ofrece **Recuperar**, que devuelve el título editado; si en cambio se recarga antes de elegir, la copia (solo en memoria) se pierde.
6. En otra pestaña se vuelve a entrar. Al volver a la primera, el cuadro se cierra solo.

Sus capturas son `tc59-sesion-por-vencer.jpg` y `tc59-reautenticar.jpg`, con la interceptación de D10 en `capture-manual.mjs`, sin enviar ningún login.

Se actualizan:
- **B1:** el diálogo y la diferencia con el login.
- **B9:** el aviso **Recuperar / Descartar**.
- **B14:** cambiar la contraseña reprograma el aviso.
- **§ 8:** la fila «Venció la sesión mientras editaba».
- **Glosario:** «reautenticación».

## Risks

- **Una escritura retenida mucho tiempo.** Un `PATCH` que espera al diálogo durante una hora se aplica cuando el owner vuelve, con el cuerpo de ese momento. Es lo que el owner pidió al guardar. Si mientras tanto otra pestaña cambió el recurso, el `PATCH` lo pisa, igual que hoy con dos pestañas abiertas. Se anota en B1.
- **El clon guarda el cuerpo en memoria**, incluida la credencial de `PUT …/credential`, hasta que la promesa se resuelve o se rechaza. Es el mismo dato que ya está en el formulario. El `WeakMap` lo libera con la `Request`.
- **Reloj del cliente desfasado.** El aviso puede salir antes o después de tiempo (D9). El 401 sigue siendo la fuente de verdad.
- **Un 401 de `/api/admin/*` que no es por vencimiento** (por ejemplo, una sesión revocada por un cambio de contraseña en otro navegador). El diálogo pide la contraseña, que es lo correcto: la contraseña nueva funciona y la vieja da «Email o contraseña incorrectos».
- **El límite de intentos del login.** Muchos fallos en el diálogo agotan el mismo cupo que `/admin/login` y muestran el 429 en el diálogo. Es aceptable: sin cupo tampoco se podría entrar por la otra vía.
- **Rechazar tokens sin `exp`** (D2). Un token así solo podría venir de alguien con el secreto. Lo cubren el test del caso de uso y un e2e.
- **Conflictos al apilar.** `ProfileBuilderPage.tsx`, `AdminShell.tsx` y el manual los tocan también los changes 1 a 4. La rama sale de la punta de la rama del change 4, y se revisa `main` antes de abrir el PR.

## Migration Plan

- **Sin migración de datos.** El contrato suma un campo a la respuesta de `/me` y un schema.
- **Orden del despliegue:** primero la API, después el frontend. El servicio `web` se publica con la API ya actualizada.
  - Un frontend nuevo contra una API vieja no recibe `expiresAt`: la franja no se programa (con `expiresAt` ausente o inválido, `use-session-expiry` no hace nada) y el diálogo sigue funcionando por el 401.
  - Un frontend viejo contra una API nueva ignora el campo.
- **Las sesiones abiertas al desplegar siguen valiendo**, porque todos los tokens emitidos tienen `exp`.
- **Vuelta atrás:** revertir el commit.

## Open Questions

Ninguna bloqueante. P2 = B ya fija el alcance. Decisiones de diseño de este change que el owner puede pedir cambiar sin tocar el resto:

1. **[no bloqueante]** ¿El mensaje de acciones sin completar las nombra? Opciones: A) un conteo genérico, «N acciones no se completaron: volvé a hacerlas»; B) una lista con una etiqueta por acción («Crear enlace de seguimiento»), que obliga a etiquetar cada `useMutation` del panel con `meta.label`. Recomiendo **A**. La pantalla sigue montada con el control a la vista, y la lista suma una convención a cuarenta mutaciones.
2. **[no bloqueante]** ¿La copia en memoria también para Portada y los diálogos de contenido? Opciones: A) solo el constructor; B) también Portada (formulario largo, con aviso de descarte). Recomiendo **A** ahora y **B** si TC-59 muestra que el owner usa **Ir al login** desde Portada. Con el diálogo en el lugar, Portada no se desmonta.
3. **[no bloqueante]** ¿Mostrar «Sesión hasta las HH:MM» en el menú **Cuenta**? Opciones: A) no, solo la franja de los últimos 5 minutos; B) sí, como un change chico después de archivar el change 1, que es el que agrega ese menú. Recomiendo **A**: la franja alcanza y no hay que tocar un requisito sin archivar.
4. **[no bloqueante]** ¿Cuánto antes avisar? Opciones: A) 5 minutos fijos, como dice P2; B) un `VITE_*` configurable. Recomiendo **A**: P2 dice 5 minutos, y una variable más no aporta para un solo admin.
