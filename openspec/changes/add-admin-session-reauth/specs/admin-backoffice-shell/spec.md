## MODIFIED Requirements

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

## ADDED Requirements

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
