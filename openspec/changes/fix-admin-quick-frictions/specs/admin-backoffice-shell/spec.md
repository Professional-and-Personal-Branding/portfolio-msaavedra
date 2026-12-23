## MODIFIED Requirements

### Requirement: Login del backoffice
`/admin/login` SHALL ofrecer un formulario de email y contraseña que llama a `POST /api/auth/login`. Con credenciales válidas SHALL redirigir al destino solicitado (o al dashboard) y mostrar el administrador autenticado; con credenciales inválidas SHALL mostrar un mensaje de error sin vaciar el email. El token MUST NOT guardarse en `localStorage` ni en `sessionStorage`.

#### Scenario: Login correcto
- **WHEN** se envía el formulario con credenciales válidas
- **THEN** la aplicación navega a `/admin` y el menú **Cuenta** del encabezado muestra el nombre y el email del administrador

#### Scenario: Credenciales inválidas
- **WHEN** la API responde 401 al login
- **THEN** se muestra "Email o contraseña incorrectos", el campo de email conserva su valor y no hay navegación

#### Scenario: Sin almacenamiento del token
- **WHEN** se completa un login exitoso
- **THEN** `localStorage` y `sessionStorage` no contienen el JWT

## ADDED Requirements

### Requirement: Pantalla inexistente dentro del panel
Con sesión, una ruta bajo `/admin` que no corresponde a ninguna pantalla SHALL mostrar, dentro del layout del panel, un estado vacío con el título «Esta pantalla no existe» como encabezado de nivel 1 y la acción **Ir al Dashboard** hacia `/admin`. La URL MUST NOT reescribirse y MUST NOT mostrarse un aviso emergente.

#### Scenario: Dirección mal escrita
- **WHEN** con sesión se abre `/admin/postulacion`
- **THEN** se ve la barra del panel y el título «Esta pantalla no existe», la dirección sigue siendo `/admin/postulacion` y **Ir al Dashboard** lleva a `/admin`

#### Scenario: Sin sesión
- **WHEN** sin sesión se abre `/admin/no-existe`
- **THEN** se redirige a `/admin/login` y, al autenticarse, se vuelve a `/admin/no-existe` y se ve «Esta pantalla no existe»

#### Scenario: Las pantallas existentes no cambian
- **WHEN** se abre `/admin/perfiles/desde-vacante` o `/admin/integraciones`
- **THEN** se ve la pantalla correspondiente y no el estado de pantalla inexistente

### Requirement: Menú Cuenta del encabezado
El encabezado SHALL ofrecer un disparador **Cuenta** que abre un menú con el nombre y el email del administrador de la sesión, el ítem **Cuenta y contraseña** hacia `/admin/cuenta` y el ítem **Cerrar sesión**, que cierra la sesión como exige *Cierre de sesión*. El menú SHALL manejarse con teclado y devolver el foco al disparador al cerrarse. MUST NOT incluir Integraciones.

#### Scenario: Ver quién está conectado
- **WHEN** se abre el menú **Cuenta**
- **THEN** muestra el nombre y el email que devolvió `GET /api/auth/me`

#### Scenario: Ir a la cuenta
- **WHEN** en el menú se elige **Cuenta y contraseña**
- **THEN** se navega a `/admin/cuenta`

#### Scenario: Cerrar sesión desde el menú
- **WHEN** en el menú se elige **Cerrar sesión**
- **THEN** se llama a `POST /api/auth/logout` y se llega a `/admin/login`

#### Scenario: Teclado
- **WHEN** el foco está en **Cuenta** y se pulsa Enter, se baja con las flechas y se pulsa Escape
- **THEN** el menú se abre, recorre sus ítems, se cierra y el foco vuelve a **Cuenta**

### Requirement: Estados vacíos con su acción
Una lista vacía del panel que tiene un alta SHALL ofrecer en su estado vacío la misma acción, con la misma etiqueta, que el botón de alta de su encabezado. Postulaciones con un filtro de estado sin resultados SHALL ofrecer **Ver todas**, que cambia el filtro a todas. Los estados vacíos sin algo que crear (visitas, hallazgos de Revisión, proveedores de integración) MUST NOT llevar acción.

#### Scenario: Experiencias vacías
- **WHEN** `GET /api/admin/experiences` devuelve una lista vacía
- **THEN** el estado vacío muestra el botón **Nueva experiencia** y al pulsarlo se abre el mismo diálogo que el del encabezado

#### Scenario: Filtro sin resultados
- **WHEN** en Postulaciones el filtro **Rechazada** no tiene resultados y se pulsa **Ver todas**
- **THEN** la URL pasa a `?estado=todas` y se listan todas las postulaciones

#### Scenario: Sin visitas
- **WHEN** el Dashboard no tiene visitas en el rango
- **THEN** el estado vacío no muestra ningún botón
