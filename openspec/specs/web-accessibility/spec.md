# web-accessibility Specification

## Purpose
Que la vista pública y el panel cumplan WCAG 2.2 AA con cualquier tema, preset, override o idioma: texto legible aunque el owner elija un acento oscuro, foco que siempre se ve, navegación por teclado sin rodeos y estructura que los lectores de pantalla entienden, verificado con un comando que no ensucia la analítica.

## Requirements

### Requirement: Acento legible como texto
El motor de theming SHALL derivar de cada tema efectivo un color de acento para texto (`--t-accent-ink`) con el tono del acento y contraste ≥ 4,5:1 contra `bg`, `bgSoft` y `card`; si el acento ya cumple, SHALL ser el acento. Todo texto pintado con el acento SHALL usar ese derivado; rellenos, bordes e íconos decorativos MAY seguir usando el acento. Los tokens guardados MUST NOT cambiar.

#### Scenario: Acento oscuro sobre tema oscuro
- **WHEN** se abre `/tech-lead-dotnet`, cuyo tema efectivo es `modern-dark` con `accent = #5B2C87`
- **THEN** el titular del hero y los *eyebrow* de las secciones tienen contraste ≥ 4,5:1 contra su fondo y conservan el tono del acento

#### Scenario: Acento que ya cumple
- **WHEN** el tema efectivo es `modern-dark` sin overrides (`accent = #38bdf8`)
- **THEN** `--t-accent-ink` es `#38bdf8`

#### Scenario: Los datos no cambian
- **WHEN** se guarda un perfil con `themeOverrides.colors.accent = #1E293B`
- **THEN** la API devuelve ese mismo acento y solo el derivado del cliente se ajusta

### Requirement: Texto atenuado y texto sobre el acento con contraste AA
El texto atenuado (`text-dim`) SHALL tener contraste ≥ 4,5:1 contra `bg`, `bgSoft` y `card` en cualquier tema, sin dejar de ser más tenue que `textMuted` cuando el tema lo permita. El texto sobre un relleno de acento SHALL ser, entre blanco y `#0a0e1a`, el de mayor contraste WCAG con el acento.

#### Scenario: Atenuado en los cinco presets
- **WHEN** se recorren los cinco presets
- **THEN** cada texto `text-dim` de la vista pública mide ≥ 4,5:1 contra su fondo

#### Scenario: Botón primario de modern-light
- **WHEN** el tema efectivo es `modern-light` (`accent = #0284c7`)
- **THEN** el texto del botón primario es `#0a0e1a` (4,70:1) y no blanco (4,09:1)

### Requirement: Indicador de foco visible
Todo elemento enfocado con teclado, en la vista pública y en el panel, SHALL mostrar un único indicador sólido de al menos 2 px, separado del borde del elemento y con contraste ≥ 3:1 contra el fondo adyacente, derivado del tema efectivo.

#### Scenario: Foco con un acento oscuro
- **WHEN** en `/tech-lead-dotnet` se recorre con Tab la barra superior y el hero
- **THEN** cada control enfocado muestra un contorno sólido de 2 px con contraste ≥ 3:1 contra el fondo

#### Scenario: Componentes de librería
- **WHEN** se enfoca con Tab un botón o un campo de shadcn/ui en el panel
- **THEN** se ve el mismo indicador y no un anillo semitransparente

### Requirement: Salto al contenido y landmarks
La vista pública y el panel SHALL ofrecer como primer elemento enfocable un enlace *Saltar al contenido* (traducido según el idioma activo en la vista pública), oculto hasta recibir foco, que lleve el foco al `<main>` de la pantalla. Cada pantalla, `/admin/login` incluida, SHALL tener exactamente un `<main>`.

#### Scenario: Primer Tab en un perfil
- **WHEN** se abre `/tech-lead-dotnet?lang=en` y se pulsa Tab una vez
- **THEN** el foco está en un enlace visible "Skip to content"

#### Scenario: Activar el salto en el panel
- **WHEN** en `/admin/experiencias` se activa *Saltar al contenido*
- **THEN** el siguiente Tab enfoca un control del contenido y no del menú lateral

#### Scenario: Login con landmark
- **WHEN** se audita `/admin/login` con axe
- **THEN** no hay violaciones `landmark-one-main` ni `region`

### Requirement: Estructura semántica válida
Las listas de definición SHALL contener solo grupos `div` con `dt` y `dd` como hijos directos. Las pestañas SHALL controlar paneles que existen en el DOM: cada `aria-controls` MUST apuntar a un id presente.

#### Scenario: Contacto
- **WHEN** se audita la sección de contacto en layout `classic` y `sidebar`
- **THEN** axe no reporta `definition-list` ni `dlitem`

#### Scenario: Campo bilingüe del panel
- **WHEN** se audita `/admin/portada` y la ficha de un perfil en el constructor
- **THEN** axe no reporta `aria-valid-attr-value` y las pestañas ES/EN siguen editando el mismo campo

### Requirement: Movimiento reducido completo
Con `prefers-reduced-motion: reduce`, además de apagar las animaciones de entrada, el desplazamiento a un ancla MUST NOT ser animado.

#### Scenario: Ancla con movimiento reducido
- **WHEN** con `prefers-reduced-motion: reduce` se activa *Saltar al contenido*
- **THEN** `scroll-behavior` del documento es `auto`

### Requirement: Auditoría de accesibilidad reproducible
`npm run a11y:check -- <base>` SHALL correr axe-core (versión exacta) y un recorrido de teclado sobre la home, cada preset × layout de un perfil base (`A11Y_CHECK_PROFILE`), `?lang=en`, los perfiles con acento propio, el 404, `/admin/login` y, con credenciales de prueba, el panel; SHALL salir con 1 ante una violación `serious` o `critical`, y con 2 si falta `A11Y_CHECK_DISPOSABLE_DB=1` o el perfil base no resuelve. El CI SHALL correrlo sobre `cv-data.json` y sobre los datos de ejemplo.

#### Scenario: Sin la variable de base descartable
- **WHEN** se corre `npm run a11y:check -- http://localhost:8080` sin `A11Y_CHECK_DISPOSABLE_DB=1`
- **THEN** el script no abre ninguna página y sale con código 2

#### Scenario: Línea base cumplida
- **WHEN** se corre contra el build de producción servido por Caddy y una base descartable sembrada
- **THEN** sale con código 0 y el reporte lista 0 violaciones `serious` y 0 `critical`

#### Scenario: Perfil base inexistente
- **WHEN** con los datos de ejemplo se corre `a11y:check` sin definir `A11Y_CHECK_PROFILE` (el valor por defecto `tech-lead-dotnet` no existe ahí)
- **THEN** el script avisa que el perfil base no existe, no abre ninguna página y sale con código 2

#### Scenario: Datos de ejemplo con panel
- **WHEN** se corre con panel y `A11Y_CHECK_PROFILE=ejemplo-backend` contra una base descartable sembrada con `seed:example`
- **THEN** sale con código 0, con 0 violaciones `serious` y 0 `critical`, incluidas las listas con ítems ocultos y los presets claros

#### Scenario: Los dos juegos de datos en el CI
- **WHEN** corre el job `web-quality` en un PR
- **THEN** hay una auditoría con panel sobre `cv-data.json` y otra sobre los datos de ejemplo, y cualquiera de las dos con una violación `serious` o `critical` hace fallar el job

### Requirement: Ítems ocultos sin pérdida de contraste
Un ítem oculto en una lista del panel (experiencias, formación, certificaciones, proyectos, enlaces) SHALL distinguirse de uno visible con una insignia textual y un estilo de borde o fondo propio. Su texto MUST NOT bajar de 4,5:1 contra su fondo: el estado no se expresa con opacidad ni filtros sobre el texto.

#### Scenario: Experiencia oculta legible
- **WHEN** con los datos de ejemplo se audita `/admin/experiencias` con axe, en móvil y en escritorio
- **THEN** la fila de la experiencia oculta muestra la insignia «Oculta» y axe no reporta `color-contrast`

#### Scenario: Formación y proyectos ocultos
- **WHEN** con los datos de ejemplo se auditan `/admin/formacion` y `/admin/proyectos`
- **THEN** cada fila oculta muestra la insignia «Oculto», un borde distinto del de las filas visibles, y axe no reporta `color-contrast`

#### Scenario: Ninguna fila usa opacidad para el estado
- **WHEN** se renderiza una lista del panel con un ítem `visible: false`
- **THEN** la fila no lleva clases `opacity-*` y conserva las clases de color de texto de una fila visible

### Requirement: Insignias de estado legibles
El texto de una insignia de estado (como «Actual» en una experiencia en curso) SHALL usar un color derivado del tema efectivo con el tono del estado y contraste ≥ 4,5:1 contra `bg`, `bgSoft`, `card` y el tinte de la insignia; si el color base ya cumple, SHALL ser el color base. El derivado MUST NOT guardarse.

#### Scenario: Experiencia actual con un preset claro
- **WHEN** se abre `/ejemplo-backend?theme=modern-light` y la línea de tiempo muestra la insignia «Actual»
- **THEN** su texto mide ≥ 4,5:1 contra el fondo de la insignia y conserva el tono verde

#### Scenario: Preset oscuro sin cambio
- **WHEN** el tema efectivo es `modern-dark` sin overrides
- **THEN** el derivado del estado es el verde base `#00bc7d`

#### Scenario: Cinco presets
- **WHEN** se calculan las variables de los cinco presets
- **THEN** el derivado del estado mide ≥ 4,5:1 contra cada superficie y contra el tinte de la insignia

### Requirement: Regiones desplazables alcanzables con teclado
Toda región del sitio o del panel cuyo contenido se desplace y no contenga elementos enfocables SHALL ser enfocable con Tab, tener un nombre accesible y mostrar el indicador de foco del tema, de modo que su contenido se pueda recorrer con las flechas. Incluye las tablas **Por enlace** y **Por portal** del Dashboard, que además SHALL apilarse cuando su contenedor mide menos de 36rem.

#### Scenario: Barras por día en móvil
- **WHEN** a 375 px de ancho se abre `/admin` con los datos de ejemplo y se audita con axe
- **THEN** axe no reporta `scrollable-region-focusable` y la región de las barras tiene nombre «Visitas por día»

#### Scenario: Desplazar con teclado
- **WHEN** a 375 px se enfoca con Tab la región de las barras y se pulsa la flecha derecha
- **THEN** la región se desplaza en horizontal y muestra un contorno sólido de 2 px con contraste ≥ 3:1

#### Scenario: Tabla por enlace en móvil
- **WHEN** a 375 px se abre `/admin` con visitas atribuidas a un enlace de etiqueta larga y se audita con axe
- **THEN** axe no reporta `scrollable-region-focusable`, la tabla se muestra apilada sin desplazamiento horizontal y su contenedor sigue siendo una región «Visitas por enlace» enfocable con Tab

#### Scenario: Tabla por portal
- **WHEN** se renderiza el Dashboard con `bySource` no vacío
- **THEN** el contenedor de la tabla **Por portal** es una región «Visitas por portal» con `tabIndex` 0

#### Scenario: Tablas con controles sin cambios
- **WHEN** se renderiza una tabla del panel sin `regionLabel`, como la de Postulaciones
- **THEN** su contenedor no tiene `role`, `aria-label` ni `tabIndex`

### Requirement: Mensajes de error legibles
El texto de un mensaje de error o de aviso del panel y de la vista pública SHALL usar un rojo derivado del tema efectivo con contraste ≥ 4,5:1 contra `bg`, `bgSoft` y `card`, con el tono de la base; si la base ya cumple, SHALL ser la base. El derivado MUST NOT guardarse, y ningún mensaje MUST usar `text-destructive` ni una mezcla de color ad hoc.

#### Scenario: Error en el panel oscuro
- **WHEN** el login del panel muestra «Email o contraseña incorrectos» con el preset `modern-dark`
- **THEN** el texto del mensaje mide ≥ 4,5:1 contra la tarjeta del formulario y conserva el tono rojo

#### Scenario: Cinco presets
- **WHEN** se calculan las variables de los cinco presets
- **THEN** el rojo de error mide ≥ 4,5:1 contra `bg`, `bgSoft` y `card` de cada uno, y en `minimal` es la base `#dc2626`

#### Scenario: Regla estática
- **WHEN** una línea de la vista pública o del panel usa `text-destructive`, `hover:text-destructive` o `text-[color-mix(in_srgb,var(--color-destructive)_60%,var(--t-text))]`
- **THEN** el test de uso de colores de estado falla señalando esa línea, y no falla por `bg-destructive text-white`

### Requirement: La auditoría ve los formularios con errores
`a11y:check` SHALL auditar, en móvil y escritorio, el login con un mensaje de error a la vista (con la respuesta 401 simulada en el navegador, sin llegar a la API) y, con credenciales de prueba, un diálogo del panel con errores de validación, sin enviar escrituras. Si el mensaje esperado no aparece, la entrada SHALL contar como problema.

#### Scenario: Login con error
- **WHEN** se corre `a11y:check` contra el build de producción y una base descartable
- **THEN** el reporte incluye `admin-login-error` en móvil y escritorio con 0 violaciones `serious` y 0 `critical`, y la API no registra ningún intento de login de esa entrada

#### Scenario: Diálogo con errores
- **WHEN** se corre con credenciales de prueba
- **THEN** el reporte incluye `admin-experiencias-error` con el diálogo «Nueva experiencia» mostrando errores, 0 violaciones `serious` y 0 `critical`, y ninguna petición `POST` a `/api/admin/`

#### Scenario: El error no aparece
- **WHEN** el mensaje de error esperado no aparece en 5 segundos
- **THEN** el script lo informa como problema y sale con código 1

### Requirement: La auditoría ve las tablas del Dashboard con filas
Con panel, `a11y:check` SHALL registrar antes de auditar, una sola vez y solo en la base descartable, visitas de persona del perfil `all` con un enlace de seguimiento de etiqueta larga y con un portal. Una entrada propia SHALL auditar `/admin` en los dos viewports y MUST fallar con código 1 si **Por enlace** o **Por portal** no tienen filas o si, en móvil, **Por enlace** desborda en horizontal o no se muestra apilada.

#### Scenario: Datos que producen scroll
- **WHEN** se corre `a11y:check` con panel contra la imagen de producción y una base descartable sembrada
- **THEN** la entrada `admin-dashboard-tablas` en móvil encuentra las dos tablas con filas, la de **Por enlace** apilada con `scrollWidth` igual a `clientWidth` y el rótulo de cada celda visible, y axe no reporta `scrollable-region-focusable`

#### Scenario: Visitas que no llegan como personas
- **WHEN** las visitas de preparación se clasifican como bots y las tablas quedan en su estado vacío
- **THEN** la entrada informa el problema de preparación y el script sale con código 1

#### Scenario: Idempotente
- **WHEN** se corre `a11y:check` dos veces sobre la misma base
- **THEN** existe un solo enlace «Auditoría a11y — enlace de seguimiento con etiqueta larga para el móvil» en el perfil `all`

### Requirement: La auditoría ve la pantalla inexistente, el diálogo de categoría con errores y la pestaña Diseño
Con credenciales de prueba, `a11y:check` SHALL auditar en móvil y escritorio `admin-404` (`/admin/no-existe`), `admin-skills-error` (el diálogo **Nueva categoría** guardado vacío, con su error a la vista y sin ningún `POST` a `/api/admin/`) y `admin-builder-diseno` (el constructor con `?tab=diseno`, con recorrido de teclado). Si el título o el error esperado no aparece en 5 segundos, la entrada SHALL contar como problema.

#### Scenario: Pantalla inexistente
- **WHEN** se corre `a11y:check` con panel contra la imagen de producción y una base descartable
- **THEN** el reporte incluye `admin-404` en los dos viewports con el título «Esta pantalla no existe» y 0 violaciones `serious` y 0 `critical`

#### Scenario: Diálogo de categoría con errores
- **WHEN** se corre con credenciales de prueba
- **THEN** el reporte incluye `admin-skills-error` con «El nombre en español es obligatorio» a la vista, 0 violaciones `serious` y 0 `critical`, y ninguna petición `POST` a `/api/admin/`

#### Scenario: Pestaña Diseño
- **WHEN** se corre con credenciales de prueba y la base tiene al menos un perfil
- **THEN** el reporte incluye `admin-builder-diseno` con la lista de secciones en español, sin violaciones bloqueantes y con el recorrido de teclado sin problemas

#### Scenario: El error no aparece
- **WHEN** el diálogo de categoría se guarda vacío y no aparece ningún mensaje en 5 segundos
- **THEN** el script lo informa como problema y sale con código 1

### Requirement: La auditoría ve la confirmación destructiva y el tooltip de un botón de ícono
Con credenciales de prueba, `a11y:check` SHALL auditar en móvil y escritorio `admin-confirm-destructive` (el diálogo «Borrar experiencia» abierto desde `/admin/experiencias`, sin confirmar y sin ningún `DELETE` a `/api/admin/`) y `admin-icon-tooltip` (el tooltip de «Editar …» a la vista en `/admin/perfiles` tras darle foco con el teclado). Si el diálogo o el tooltip no aparece en 5 segundos, la entrada SHALL contar como problema.

#### Scenario: Confirmación destructiva
- **WHEN** se corre `a11y:check` con panel contra la imagen de producción y una base descartable
- **THEN** el reporte incluye `admin-confirm-destructive` en los dos viewports con 0 violaciones `serious` y 0 `critical`, y ninguna petición `DELETE` a `/api/admin/`

#### Scenario: Tooltip de un botón de ícono
- **WHEN** se corre con credenciales de prueba y la base tiene al menos un perfil
- **THEN** el reporte incluye `admin-icon-tooltip` con un `role="tooltip"` visible y 0 violaciones `serious` y 0 `critical`

#### Scenario: El tooltip no aparece
- **WHEN** el foco llega a «Editar …» y no aparece ningún `role="tooltip"` en 5 segundos
- **THEN** el script lo informa como problema y sale con código 1

### Requirement: La auditoría ve los listados agrupados y sin resultados
Con credenciales de prueba, `a11y:check` SHALL auditar en móvil y escritorio `admin-perfiles-agrupados` (`/admin/perfiles?agrupar=rol&estado=todos`, con al menos un `h2` de grupo a la vista) y `admin-skills-sin-resultados` (`/admin/skills` con una búsqueda sin coincidencias, con «Ningún resultado» y **Limpiar filtros** a la vista). Si lo esperado no aparece en 5 segundos, la entrada SHALL contar como problema.

#### Scenario: Perfiles agrupados
- **WHEN** se corre `a11y:check` con panel contra la imagen de producción y una base descartable sembrada con el ejemplo
- **THEN** el reporte incluye `admin-perfiles-agrupados` en los dos viewports con 0 violaciones `serious` y 0 `critical`

#### Scenario: Skills sin resultados
- **WHEN** se corre con credenciales de prueba
- **THEN** el reporte incluye `admin-skills-sin-resultados` con 0 violaciones `serious` y 0 `critical`, y ninguna petición de escritura a `/api/admin/`

#### Scenario: El grupo no aparece
- **WHEN** la lista agrupada no muestra ningún `h2` de grupo en 5 segundos
- **THEN** el script lo informa como problema y sale con código 1

### Requirement: La auditoría ve los modos Móvil e Impresión del constructor
Con credenciales de prueba, `a11y:check` SHALL auditar en móvil y escritorio `admin-builder-movil` (`/admin/perfiles/{id}?vista=movil`, con axe también dentro del `iframe` «Vista previa en móvil») y `admin-builder-impresion` (`?vista=impresion&papel=carta`, con la hoja y su aviso a la vista). En el viewport móvil, la entrada SHALL elegir **Vista previa** antes de auditar. Si el contenido esperado no aparece en 5 segundos, SHALL contar como problema.

#### Scenario: Modo Móvil auditado por dentro
- **WHEN** se corre `a11y:check` con panel contra la imagen de producción y una base descartable
- **THEN** el reporte incluye `admin-builder-movil` en los dos viewports, con los nodos del documento del marco analizados y 0 violaciones `serious` y 0 `critical`

#### Scenario: Modo Impresión
- **WHEN** se corre con credenciales de prueba y la base tiene al menos un perfil
- **THEN** el reporte incluye `admin-builder-impresion` con `[data-print-preview]` y el aviso en `role="status"`, y 0 violaciones `serious` y 0 `critical`

#### Scenario: El marco queda vacío
- **WHEN** el documento del `iframe` no tiene un `h1` a los 5 segundos
- **THEN** el script lo informa como problema y sale con código 1

### Requirement: La auditoría ve el aviso de sesión por vencer y el diálogo de reautenticación
Con credenciales de prueba, `a11y:check` SHALL auditar en móvil y escritorio `admin-sesion-por-vencer`: responde `GET /api/auth/me` desde el navegador con `expiresAt` a 4 minutos, audita con la franja a la vista, pulsa **Renovar sesión** y audita con el `alertdialog` abierto. MUST NOT enviar `POST /api/auth/login` ni escribir en los campos. Sin la franja o el diálogo en 5 segundos, SHALL contar como problema.

#### Scenario: Franja y diálogo auditados
- **WHEN** se corre `a11y:check` con panel contra la imagen de producción y una base descartable
- **THEN** el reporte incluye `admin-sesion-por-vencer` en los dos viewports, con 0 violaciones `serious` y 0 `critical` en las dos pasadas

#### Scenario: Sin login enviado
- **WHEN** termina la entrada `admin-sesion-por-vencer`
- **THEN** el script contó 0 peticiones `POST /api/auth/login` durante la entrada

#### Scenario: El diálogo no aparece
- **WHEN** a los 5 segundos de pulsar **Renovar sesión** no hay un `role="alertdialog"` con un campo de contraseña enfocado
- **THEN** el script lo informa como problema y sale con código 1

### Requirement: La auditoría ve el modo mover
Con credenciales de prueba, `a11y:check` SHALL auditar en móvil y escritorio `admin-mover-item`: en `/admin/formacion`, el modo mover de la primera certificación abierto con Enter y desplazado con Flecha abajo, con su anuncio en `role="status"` y sus controles a la vista, sin ninguna escritura a `/api/admin/`. Si el anuncio no aparece en 5 segundos, la entrada SHALL contar como problema.

#### Scenario: Modo mover auditado
- **WHEN** se corre `a11y:check` con panel contra la imagen de producción y una base descartable sembrada con el ejemplo
- **THEN** el reporte incluye `admin-mover-item` en los dos viewports con 0 violaciones `serious` y 0 `critical`

#### Scenario: Sin escrituras
- **WHEN** termina la entrada `admin-mover-item`
- **THEN** no se envió ningún `POST`, `PATCH`, `PUT` ni `DELETE` a `/api/admin/` y el orden de las certificaciones no cambió

#### Scenario: El anuncio no aparece
- **WHEN** después de Flecha abajo no aparece «posición 2 de» en la región de estado en 5 segundos
- **THEN** el script lo informa como problema y sale con código 1

### Requirement: La auditoría ve el menú «Más» y el borrado con impacto
Con credenciales de prueba, `a11y:check` SHALL auditar en móvil y escritorio `admin-menu-mas` (el menú «Más» de la primera fila de `/admin/perfiles` abierto con el teclado) y `admin-borrar-con-impacto` (el diálogo de borrado del primer proyecto de `/admin/proyectos`, abierto desde su menú, con el impacto ya calculado). Ninguna SHALL enviar escrituras a `/api/admin/`. Si el menú, el diálogo o el impacto no aparecen en 5 segundos, la entrada SHALL contar como problema.

#### Scenario: Menú abierto
- **WHEN** se corre `a11y:check` con credenciales de prueba sobre una base descartable
- **THEN** el reporte incluye `admin-menu-mas` en los dos viewports con 0 violaciones `serious` y 0 `critical`

#### Scenario: Diálogo con impacto
- **WHEN** se corre `a11y:check` con credenciales de prueba sobre una base descartable
- **THEN** el reporte incluye `admin-borrar-con-impacto` en los dos viewports con 0 violaciones `serious` y 0 `critical`, y ninguna petición `POST`, `PATCH`, `PUT` ni `DELETE` a `/api/admin/`

#### Scenario: El impacto no llega
- **WHEN** el diálogo sigue mostrando «Buscando qué perfiles curados lo usan…» a los 5 segundos
- **THEN** la entrada `admin-borrar-con-impacto` cuenta como problema y el comando sale con código distinto de 0

### Requirement: La auditoría ve el registro de una postulación
Con credenciales de prueba, `a11y:check` SHALL auditar en móvil y escritorio `admin-registrar-postulacion`: `/admin/postulaciones?nueva=1&perfil={id}` con el perfil base de la matriz, el diálogo abierto, el perfil elegido y la casilla «Crear enlace de seguimiento» marcada, sin pulsar **Registrar** ni enviar ninguna escritura a `/api/admin/`. Si el diálogo no aparece en 5 segundos, la entrada SHALL contar como problema.

#### Scenario: Diálogo auditado
- **WHEN** se corre `a11y:check` con panel contra la imagen de producción y una base descartable sembrada con el ejemplo
- **THEN** el reporte incluye `admin-registrar-postulacion` en los dos viewports con 0 violaciones `serious` y 0 `critical`

#### Scenario: Sin escrituras
- **WHEN** termina la entrada `admin-registrar-postulacion`
- **THEN** no se envió ningún `POST`, `PATCH`, `PUT` ni `DELETE` a `/api/admin/` y no hay postulaciones nuevas

#### Scenario: El diálogo no aparece
- **WHEN** después de 5 segundos no hay un `dialog` con la casilla «Crear enlace de seguimiento»
- **THEN** el script lo informa como problema y sale con código 1

### Requirement: La auditoría ve el seguimiento de una postulación
Con credenciales de prueba, `a11y:check` SHALL auditar en móvil y escritorio `admin-postulaciones-seguimiento`: en `/admin/postulaciones?estado=todas`, el menú «Seguimiento de …» de la primera fila abierto con Enter, con el grupo «Pasar a» a la vista, sin ninguna escritura a `/api/admin/`. Las postulaciones de prueba SHALL incluir una con la próxima acción en el día de la corrida, para que `admin-postulaciones` audite el bloque «Para hacer hoy» y la columna Seguimiento.

#### Scenario: Menú auditado
- **WHEN** se corre `a11y:check` con panel contra la imagen de producción y una base descartable sembrada con el ejemplo
- **THEN** el reporte incluye `admin-postulaciones-seguimiento` en los dos viewports con 0 violaciones `serious` y 0 `critical`

#### Scenario: Sin escrituras
- **WHEN** termina la entrada `admin-postulaciones-seguimiento`
- **THEN** no se envió ningún `POST`, `PATCH`, `PUT` ni `DELETE` a `/api/admin/`

#### Scenario: Bloque con datos
- **WHEN** se audita `admin-postulaciones`
- **THEN** la página auditada muestra la región «Para hacer hoy» y una celda «Hoy»

### Requirement: La auditoría recorre el combobox de tags con el teclado
Con credenciales de prueba, `a11y:check` SHALL auditar en móvil y escritorio `admin-tags-combobox`: el campo Tags de «Nueva experiencia» en `/admin/experiencias` con la lista abierta por flecha abajo. SHALL verificar con el teclado `aria-expanded`, que `aria-activedescendant` apunte a una opción existente, que Escape cierre la lista con el diálogo abierto y que un segundo Escape lo cierre. Ninguna escritura a `/api/admin/`.

#### Scenario: Lista abierta sin violaciones
- **WHEN** se corre `a11y:check` con credenciales de prueba sobre una base descartable
- **THEN** el reporte incluye `admin-tags-combobox` en los dos viewports con 0 violaciones `serious` y 0 `critical` y el recorrido de teclado sin problemas

#### Scenario: Escape cierra solo la lista
- **WHEN** el recorrido pulsa Escape con la lista abierta
- **THEN** el campo queda con `aria-expanded="false"` y el `role="dialog"` sigue en la página; si se cierra el diálogo, la entrada cuenta como problema

#### Scenario: Sin escrituras
- **WHEN** termina la entrada `admin-tags-combobox`
- **THEN** no se envió ningún `POST`, `PATCH`, `PUT` ni `DELETE` a `/api/admin/`

#### Scenario: La lista no aparece
- **WHEN** el `listbox` no aparece a los 5 segundos de pulsar flecha abajo
- **THEN** la entrada cuenta como problema y el comando sale con código distinto de 0

### Requirement: La auditoría ve la salud del perfil
Con credenciales de prueba, `a11y:check` SHALL auditar en móvil y escritorio `admin-builder-salud`: la pestaña Publicación de `ejemplo-dirigido` con el bloque «Antes de publicar» y al menos un aviso, sin escrituras durante la entrada. `admin-perfiles` SHALL esperar al menos un semáforo antes de auditar.

#### Scenario: Panel auditado
- **WHEN** se corre `a11y:check` con panel contra la imagen de producción y una base descartable sembrada con el ejemplo
- **THEN** el reporte incluye `admin-builder-salud` en los dos viewports con 0 violaciones `serious` y 0 `critical`

#### Scenario: Sin escrituras
- **WHEN** termina la entrada `admin-builder-salud`
- **THEN** no se envió ningún `POST`, `PATCH`, `PUT` ni `DELETE` a `/api/admin/` durante la entrada

#### Scenario: Semáforo en la lista
- **WHEN** se audita `admin-perfiles`
- **THEN** la página auditada muestra al menos un semáforo «Con avisos»

#### Scenario: Contador con nombre
- **WHEN** corre `AdminShell.a11y.test.tsx` con la API simulada con 2 errores y 3 avisos
- **THEN** axe no informa violaciones y el enlace **Revisión** se llama «Revisión, 2 errores y 3 avisos»

### Requirement: La auditoría ve el Dashboard filtrado y el bloque Actividad
Con credenciales de prueba, `a11y:check` SHALL auditar en móvil y escritorio `admin-dashboard-perfil` (`/admin?perfil=<id de all>`, con la franja «Mostrando solo all» y la tabla **Por enlace** con filas) y `admin-builder-actividad` (`/admin/perfiles/<id de all>?tab=publicacion`, con el bloque «Actividad · últimos 30 días» y al menos una apertura por enlace), sin ninguna escritura a `/api/admin/`.

#### Scenario: Entradas auditadas
- **WHEN** se corre `a11y:check` con panel contra la imagen de producción y una base descartable sembrada con el ejemplo
- **THEN** el reporte incluye `admin-dashboard-perfil` y `admin-builder-actividad` en los dos viewports con 0 violaciones `serious` y 0 `critical`

#### Scenario: Datos a la vista
- **WHEN** se prepara `admin-builder-actividad`
- **THEN** la región «Actividad · últimos 30 días» tiene al menos una fila de enlace; si no, la entrada falla con un mensaje que lo dice

#### Scenario: Sin escrituras
- **WHEN** terminan las dos entradas
- **THEN** no se envió ningún `POST`, `PATCH`, `PUT` ni `DELETE` a `/api/admin/`

### Requirement: La auditoría ve el punto de partida
Con credenciales de prueba, la entrada `admin-desde-vacante-analisis` de `a11y:check` SHALL esperar, hasta 5 segundos, el grupo «Punto de partida» con al menos un perfil candidato antes de auditar en móvil y escritorio, sin pulsar **Crear borrador**. Si el grupo no aparece, la entrada SHALL contar como problema.

#### Scenario: Grupo auditado
- **WHEN** se corre `a11y:check` con panel contra la imagen de producción y una base descartable sembrada con el ejemplo
- **THEN** el reporte de `admin-desde-vacante-analisis` incluye el grupo con `ejemplo-backend` y tiene 0 violaciones `serious` y 0 `critical` en los dos viewports

#### Scenario: Sin borradores nuevos
- **WHEN** termina la entrada
- **THEN** no se envió ningún `POST` a `/api/admin/curated-profiles/from-job-posting` y la cantidad de perfiles es la misma que antes

#### Scenario: El grupo no aparece
- **WHEN** después de 5 segundos no hay un grupo «Punto de partida» con un candidato
- **THEN** el script lo informa como problema y sale con código 1

### Requirement: La auditoría ve la versión enviada
`a11y:check` SHALL auditar `admin-version-enviada`: el diálogo «Versión enviada» abierto desde **Ver qué cambió** en la postulación de prueba `APPLIED` con perfil, en los dos viewports, sin violaciones `serious` ni `critical` y sin ninguna escritura a `/api/admin/` durante la entrada.

#### Scenario: Diálogo auditado
- **WHEN** corre `npm run a11y:check` contra una base descartable con la postulación de prueba
- **THEN** `admin-version-enviada` figura en los dos viewports con 0 violaciones bloqueantes

#### Scenario: Sin escrituras
- **WHEN** la entrada abre el diálogo de edición y la versión enviada
- **THEN** se contaron 0 peticiones `POST`, `PATCH`, `PUT` o `DELETE` a `/api/admin/`

### Requirement: La auditoría ve el diálogo de traducción
Contra una API con la IA en `fake`, `a11y:check` SHALL auditar en móvil y escritorio `admin-builder-traduccion`: el diálogo de traducción abierto con propuestas a la vista, al menos un empate y un aviso del juez. Contra una API con la IA apagada o con otro proveedor, SHALL omitir la entrada, decirlo en la salida y no fallar, salvo con `A11Y_CHECK_SCOPE=ia`, donde SHALL salir con 1. Al terminar SHALL dejar el contenido como estaba.

#### Scenario: Diálogo auditado
- **WHEN** se corre `a11y:check` con panel contra la imagen de producción, una base descartable sembrada con el ejemplo y la API con `AI_ENABLED=true` y `AI_PROVIDER=fake`
- **THEN** el reporte incluye `admin-builder-traduccion` en los dos viewports con 0 violaciones `serious` y 0 `critical`

#### Scenario: IA apagada
- **WHEN** se corre `a11y:check` contra una API sin variables `AI_*`
- **THEN** la salida dice «admin-builder-traduccion omitida» y el código de salida no cambia por esa entrada

#### Scenario: Teclado en el diálogo
- **WHEN** se recorre el diálogo con Tab y flechas
- **THEN** el foco queda atrapado en el diálogo, las flechas cambian la muestra elegida en un empate y Escape lo cierra devolviendo el foco a **Proponer traducción**

#### Scenario: Alcance ia sin la IA en fake
- **WHEN** se corre `a11y:check` con `A11Y_CHECK_SCOPE=ia` contra una API con la IA apagada
- **THEN** la salida dice que la IA no está encendida con el proveedor fake, no se audita ninguna entrada del panel y sale con código 1

### Requirement: Contorno de los controles con contraste 3:1
Todo campo, área de texto, combobox, checkbox y riel de switch habilitado de la vista pública y del panel SHALL pintar su contorno con un color de ≥ 3:1 contra el fondo sobre el que está, con cualquier preset, override o `?theme=`. `a11y:check` SHALL medirlo en cada página auditada y salir con 1 si un control visible queda por debajo, con el selector y la razón en el reporte.

#### Scenario: Login del panel
- **WHEN** se corre `a11y:check` contra la imagen de producción y una base descartable
- **THEN** en `admin-login` los campos Email y Contraseña miden ≥ 3:1 contra la tarjeta y el reporte no lista problemas de contorno

#### Scenario: Control con el borde decorativo
- **WHEN** un campo del panel pinta su contorno con `border-border` (1,23:1 en `modern-dark`)
- **THEN** `a11y:check` informa ese control con su razón y sale con código 1

#### Scenario: Control deshabilitado
- **WHEN** la página auditada tiene un campo deshabilitado
- **THEN** la medición de contorno lo omite

### Requirement: Tinta legible sobre el tinte y la superficie elevada
`--t-accent-ink` SHALL medir ≥ 4,5:1 también contra `--t-accent-tint` y `--t-surface-raised`; `--t-text-dim`, `--t-success-ink` y `--t-danger-ink`, también contra `--t-surface-raised`. Con el tema `modern-dark` sin overrides, `--t-accent-ink` MUST seguir siendo `#38bdf8`.

#### Scenario: Cinco presets y perfiles
- **WHEN** se calculan las variables de los cinco presets y de `modern-dark` con cada uno de los 14 acentos de los perfiles del owner
- **THEN** cada derivado mide ≥ 4,5:1 contra cada una de sus superficies, incluidos el tinte y la superficie elevada

#### Scenario: Acento por defecto
- **WHEN** el tema efectivo es `modern-dark` sin overrides
- **THEN** `--t-accent-ink` es `#38bdf8`

### Requirement: Texto de 0,75rem o más sin tamaños en px
Ningún texto de la vista pública ni del panel SHALL medir menos de 0,75rem a escala `default`. Los `.tsx` de producción de `frontend/src` MUST NOT usar tamaños de texto arbitrarios en `px`, ni en `rem` por debajo de 0,75; las unidades `pt` solo SHALL aparecer en la hoja imprimible. Un test estático SHALL hacer cumplir la regla.

#### Scenario: Regla estática
- **WHEN** una línea de `ProfileMenu.tsx` vuelve a usar `text-[10px]`
- **THEN** el test de uso de la escala tipográfica falla señalando esa línea

#### Scenario: Hoja imprimible
- **WHEN** `PrintableSheet.tsx` usa `text-[18pt]`
- **THEN** el test no la señala

#### Scenario: Rótulos del menú de perfiles
- **WHEN** se abre el menú de perfiles de la home
- **THEN** los rótulos de grupo y el `techFocus` de cada perfil miden 12 px o más con escala `default`

### Requirement: Objetivos táctiles de 44 px en la vista pública
En pantallas táctiles, los controles de la barra superior y del hero de la vista pública SHALL medir 44 × 44 px o más. `a11y:check` SHALL medirlo en las páginas públicas en el viewport móvil y salir con 1 si un control visible de esas zonas queda por debajo, con su nombre y su tamaño en el reporte.

#### Scenario: Home en móvil
- **WHEN** se corre `a11y:check` contra la imagen de producción y una base descartable
- **THEN** en `home` móvil los disparadores de tema, layout y menú miden 44 × 44 px o más y el reporte no lista problemas de tamaño

#### Scenario: Control chico
- **WHEN** un disparador de la barra pública vuelve a `size="icon-sm"`
- **THEN** `a11y:check` lo informa con su tamaño y sale con código 1

### Requirement: Estados que no dependen solo del color
El ítem activo del menú de perfiles SHALL marcarse con `aria-current="page"`, un ícono, un borde de ≥ 3:1 y el tinte del acento; la pestaña activa, con un subrayado de 2 px hecho con borde; y toda insignia de estado de la vista pública, con ícono y texto. Ninguno de esos estados MUST expresarse solo con un color de fondo o un degradado.

#### Scenario: Perfil activo en el menú
- **WHEN** se abre el menú de perfiles en la home
- **THEN** el enlace del perfil activo tiene `aria-current="page"`, un ícono de check y un borde distinto del de los demás ítems, sin `bg-brand-gradient`

#### Scenario: Pestaña activa
- **WHEN** se abre `/admin/perfiles/{id}?tab=diseno`
- **THEN** la pestaña «Diseño» tiene `aria-selected="true"` y un borde inferior de 2 px que las demás no tienen

#### Scenario: Experiencia actual
- **WHEN** la línea de tiempo muestra una experiencia en curso
- **THEN** la insignia «Actual» tiene un ícono decorativo y el texto «Actual»

### Requirement: Estados visibles con colores forzados
Con `forced-colors: active`, el ítem activo del menú de perfiles, la pestaña activa, las insignias y el contorno de los controles SHALL seguir distinguiéndose con colores del sistema. `a11y:check` SHALL emular colores forzados en el menú de perfiles abierto de la home y en las pestañas del constructor, correr axe y salir con 1 si el ítem o la pestaña activos pierden su borde o su ícono.

#### Scenario: Menú con colores forzados
- **WHEN** `a11y:check` corre `home-menu-colores-forzados` en escritorio
- **THEN** el ítem activo conserva el ícono de check y un borde de 1 px o más de color distinto del fondo, y axe no informa violaciones `serious` ni `critical`

#### Scenario: Pestañas con colores forzados
- **WHEN** `a11y:check` corre `admin-pestanas-colores-forzados` con panel
- **THEN** la pestaña activa conserva su borde inferior de 2 px

### Requirement: Cierre de diálogos y paneles en el idioma de la pantalla
El botón de cierre de `Dialog` y `Sheet` SHALL tener el nombre accesible que recibe por prop, «Cerrar» por defecto; el panel móvil de la vista pública SHALL usar el del idioma activo. Ningún botón de cierre MUST llamarse «Close» en una pantalla en español.

#### Scenario: Panel móvil en inglés
- **WHEN** a 375 px se abre el menú de `/?lang=en`
- **THEN** el botón de cierre se llama «Close»

#### Scenario: Diálogo del panel
- **WHEN** se abre el diálogo «Nueva experiencia»
- **THEN** el botón de cierre se llama «Cerrar»

### Requirement: La auditoría recorre el panel con cada variante del tema
`a11y:check` SHALL aceptar `A11Y_CHECK_PANEL_THEME` (`dark` por defecto, o `light`), poner la cookie `admin_theme` antes de la primera página del panel y comprobar que el shell usa esa variante; con `A11Y_CHECK_SCOPE=admin` SHALL auditar solo el login y el panel. Un valor desconocido de cualquiera de las dos SHALL hacerlo salir con 2 sin abrir páginas.

#### Scenario: Panel claro
- **WHEN** se corre con panel, `A11Y_CHECK_PANEL_THEME=light` y `A11Y_CHECK_SCOPE=admin` contra una base descartable con los datos de ejemplo
- **THEN** `admin-tema-claro` confirma `admin-light`, no se audita ninguna página pública y sale con 0, sin violaciones `serious` ni `critical`

#### Scenario: Variante desconocida
- **WHEN** se corre con `A11Y_CHECK_PANEL_THEME=sepia`
- **THEN** el script no abre ninguna página y sale con código 2

### Requirement: Objetivos táctiles de 44 px en el panel
En las entradas del panel en móvil, `a11y:check` SHALL medir los botones, disparadores de select y campos visibles y salir con 1 si alguno queda por debajo de 44 × 44 px (los campos, 44 px de alto), con su nombre y su tamaño en el reporte. Checkboxes y switches quedan fuera de esta medición.

#### Scenario: Postulaciones en móvil
- **WHEN** `a11y:check` corre `admin-postulaciones-movil` a 375 px
- **THEN** la tabla está apilada, cada botón mide 44 × 44 px o más y el reporte no lista problemas de tamaño

#### Scenario: Botón compacto con altura fija
- **WHEN** un botón del panel vuelve a `h-8` fijo
- **THEN** la medición lo informa en móvil y el script sale con código 1

### Requirement: El CI audita la IA con el proveedor fake
El job `web-quality` SHALL tener una pierna `a11y-ai` que arranque la API con `NODE_ENV=development`, `AI_ENABLED=true` y `AI_PROVIDER=fake`, sin `ANTHROPIC_API_KEY` ni `AI_EVAL_API_KEY`, sobre una base descartable con `seed:example`, y corra `a11y:check` con `A11Y_CHECK_SCOPE=ia`. Las demás piernas SHALL seguir con `NODE_ENV=production` y la IA apagada.

#### Scenario: Pierna en verde
- **WHEN** corre el job `web-quality` en un PR sin cambios en la IA
- **THEN** la pierna `a11y-ai` audita `admin-builder-traduccion` y `admin-integraciones` en los dos viewports y termina con 0 violaciones `serious` y 0 `critical`

#### Scenario: Una clave en la pierna
- **WHEN** la pierna `a11y-ai` tiene `ANTHROPIC_API_KEY` o `AI_EVAL_API_KEY` con valor
- **THEN** el paso de arranque de la API falla antes de levantarla

#### Scenario: Las demás piernas siguen sin IA
- **WHEN** corren las piernas `a11y`, `a11y-example` y `a11y-admin-light`
- **THEN** la API arranca con `NODE_ENV=production`, sin variables `AI_*`, y `admin-builder-traduccion` se informa como omitida sin cambiar el código de salida

### Requirement: Contenido fuera de landmarks bloqueante en la auditoría
`a11y:check` SHALL salir con 1 ante una violación `region` de cualquier impacto. SHALL tratar como región un `[data-radix-popper-content-wrapper]` solo si contiene un elemento con rol `menu`, `listbox`, `tooltip` o `dialog` y un disparador de la página lo referencia con `aria-controls` o `aria-describedby`; un envoltorio que no cumpla SHALL ser un problema bloqueante.

#### Scenario: Menús y tooltips de Radix
- **WHEN** se corre `a11y:check` con panel y se auditan `admin-menu-mas`, `admin-postulaciones-seguimiento`, `admin-icon-tooltip`, `admin-nav-colapsada` y `home-menu-colores-forzados`
- **THEN** el reporte no lista violaciones `region` y el código de salida es 0

#### Scenario: Contenido suelto en el body
- **WHEN** se corre con `A11Y_CHECK_INJECT_ORPHAN_CONTENT=1`
- **THEN** el reporte lista `region` entre las bloqueantes con el selector del nodo agregado y sale con código 1

#### Scenario: Envoltorio sin rol ni disparador
- **WHEN** se corre con `A11Y_CHECK_INJECT_BARE_POPPER=1`
- **THEN** la salida dice «popper sin rol o sin disparador» con el selector y sale con código 1

### Requirement: Foco al título al cambiar de perfil
Después de una navegación desde el menú de perfiles o el nombre de la barra, con o sin transición, el foco SHALL ir al h1 del perfil (`#hero-title`, con `tabIndex={-1}`) o, si no hay hero, al `<main>`. MUST moverse una sola vez por navegación, y MUST NOT moverse en la carga inicial, con atrás o adelante, ni al cambiar idioma o tema.

#### Scenario: Foco en el nombre
- **WHEN** se elige un perfil del menú de la home con el teclado
- **THEN** al terminar la navegación `document.activeElement` es `#hero-title` y el h1 no está en el orden de tabulación

#### Scenario: Perfil inexistente
- **WHEN** la navegación termina en el estado `notFound`
- **THEN** el foco queda en `<main id="contenido">`

#### Scenario: Carga inicial
- **WHEN** se abre `/ejemplo-backend` directamente
- **THEN** el foco no se mueve al h1

#### Scenario: Cambio de idioma después
- **WHEN** tras llegar al perfil desde el menú se cambia el idioma
- **THEN** el foco no vuelve a moverse

#### Scenario: Auditoría con el teclado
- **WHEN** `a11y:check` corre la entrada `home-menu-navegacion` en escritorio y en móvil
- **THEN** exige el foco en `#hero-title` y 0 violaciones `serious` o `critical`

### Requirement: Sin transiciones de vista con movimiento reducido
Con `prefers-reduced-motion: reduce` la navegación entre perfiles MUST NOT llamar a `startViewTransition` ni esperar la respuesta antes de navegar, y `theme.css` SHALL apagar las animaciones de `::view-transition-group(*)`, `::view-transition-old(*)` y `::view-transition-new(*)`.

#### Scenario: Navegación con movimiento reducido
- **WHEN** con `prefers-reduced-motion: reduce` se elige un perfil del menú
- **THEN** `startViewTransition` no se llama y el foco igual queda en `#hero-title`

#### Scenario: Auditoría con movimiento reducido
- **WHEN** `a11y:check` repite `home-menu-navegacion` con `prefers-reduced-motion: reduce` emulado
- **THEN** cuenta cero llamadas a `startViewTransition`
