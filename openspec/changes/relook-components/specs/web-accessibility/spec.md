## ADDED Requirements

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

## MODIFIED Requirements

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
