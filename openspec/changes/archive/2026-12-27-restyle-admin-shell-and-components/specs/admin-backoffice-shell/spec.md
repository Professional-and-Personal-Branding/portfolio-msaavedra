## MODIFIED Requirements

### Requirement: Estructura del panel
Las rutas autenticadas SHALL compartir un layout con una barra lateral desde `lg`, agrupada en Dashboard, Contenido, Distribución, Calidad y Sistema, que marca la sección activa con `aria-current`, una barra y peso de texto; un enlace al portafolio público y, por debajo de `lg`, el mismo árbol en un menú lateral usable en 375 px. El panel SHALL usar su propio tema (`admin-light` o `admin-dark`), independiente del tema editado y de los presets públicos.

#### Scenario: Navegación
- **WHEN** se está en `/admin/skills`
- **THEN** el enlace "Skills" aparece marcado como activo y los demás enlaces llevan a sus rutas

#### Scenario: El panel no cambia con el tema editado
- **WHEN** en el customizador se elige un tema claro para el perfil
- **THEN** cambian los colores del preview, no los del panel

#### Scenario: Grupos de la barra lateral
- **WHEN** se abre `/admin` a 1280 px
- **THEN** la navegación «Secciones» muestra los grupos Contenido, Distribución, Calidad y Sistema, con nueve enlaces más Cuenta y sin un enlace a Integraciones

#### Scenario: Activo sin depender del color
- **WHEN** se está en `/admin/postulaciones`
- **THEN** el enlace «Postulaciones» tiene `aria-current="page"` y una barra lateral de 3 px que los demás no tienen

#### Scenario: Menú en el teléfono
- **WHEN** a 375 px se pulsa «Abrir menú»
- **THEN** el menú lateral muestra los mismos grupos y enlaces, y la página no tiene desplazamiento horizontal

## ADDED Requirements

### Requirement: Tema del panel claro y oscuro con preferencia en cookie
Sin preferencia guardada, el panel (login incluido) SHALL usar `admin-dark` o `admin-light` según `prefers-color-scheme` y seguir sus cambios en vivo. El menú **Cuenta** SHALL ofrecer «Sistema», «Claro» y «Oscuro», que se guardan en la cookie `admin_theme` con `Path=/admin` y `SameSite=Strict` («Sistema» la borra). El panel MUST NOT usar `localStorage` ni `sessionStorage` para la preferencia.

#### Scenario: Sigue al sistema
- **WHEN** sin la cookie el sistema pasa de claro a oscuro con el panel abierto
- **THEN** el shell cambia de `admin-light` a `admin-dark` sin recargar

#### Scenario: Elegir Claro
- **WHEN** en **Cuenta** se elige «Claro» y se recarga la página
- **THEN** el panel abre en `admin-light`, existe la cookie `admin_theme=light` con `Path=/admin` y `localStorage` no tiene ninguna clave nueva

#### Scenario: La cookie no viaja a la API
- **WHEN** con la cookie guardada el panel pide `GET /api/admin/experiences`
- **THEN** la petición no lleva `admin_theme`

### Requirement: Barra lateral colapsable
Desde `lg`, la barra lateral SHALL poder contraerse a íconos con un botón con `aria-expanded`; en ese modo cada enlace SHALL conservar su nombre accesible, el contador de Revisión incluido, y mostrarlo en un tooltip al recibir foco o el puntero. El modo SHALL recordarse en la cookie `admin_nav`, con las mismas reglas que la del tema.

#### Scenario: Contraer y recargar
- **WHEN** se pulsa «Contraer barra» y se recarga
- **THEN** la barra sigue en modo íconos y el botón dice «Expandir barra» con `aria-expanded="false"`

#### Scenario: Nombre en modo íconos
- **WHEN** en modo íconos se enfoca con Tab el enlace de Revisión con 2 errores
- **THEN** su nombre accesible es «Revisión, 2 errores» y aparece un tooltip con «Revisión»

### Requirement: Controles compactos con objetivo táctil
Los botones `sm`, `xs`, `icon-sm` e `icon-xs` y el `Select` `sm` SHALL tener como altura mínima `--t-control-h-sm` (o su par `--t-control-h-xs`): 32 y 24 px con puntero fino y 44 px con `pointer: coarse` en pantalla. MUST NOT fijar su altura con `h-*` ni `size-*`.

#### Scenario: Filas de Perfiles en el teléfono
- **WHEN** a 375 px con emulación táctil se abre `/admin/perfiles`
- **THEN** «Editar» y «Más» de cada fila miden 44 × 44 px o más y la página no tiene desplazamiento horizontal

#### Scenario: Escritorio sin cambios
- **WHEN** en escritorio con el mouse se mide un botón `size="sm"`
- **THEN** su altura es 32 px

### Requirement: Sin degradados como estado en el panel
Ningún estado del panel (tag activo, cifras, barras) SHALL expresarse con un degradado: el tag activo del constructor SHALL llevar tinte, borde fuerte e ícono además de `aria-pressed`, y las cifras y barras del Dashboard, color sólido con cifras tabulares. Fuera del ícono de marca del login y del formulario de token, `src/` MUST NOT usar `text-gradient`, `bg-clip-text` ni `bg-brand-gradient`.

#### Scenario: Tag activo
- **WHEN** en **Selección** del constructor se activa el tag `dotnet`
- **THEN** el botón tiene `aria-pressed="true"`, un ícono de check y no tiene `bg-brand-gradient`

#### Scenario: Regla estática
- **WHEN** `DashboardPage.tsx` vuelve a usar `text-gradient`
- **THEN** el test de degradados falla señalando esa línea

### Requirement: Tabla de Postulaciones apilable
La tabla de Postulaciones SHALL tener un `caption` y, con su contenedor por debajo de 36rem, mostrarse apilada con el rótulo de cada columna y los roles de tabla. Como sus filas tienen controles, su contenedor MUST NOT ser una región con `tabIndex`.

#### Scenario: Postulaciones en el teléfono
- **WHEN** a 375 px se abre `/admin/postulaciones` con cinco postulaciones
- **THEN** cada postulación se ve como un bloque con sus rótulos, sin desplazamiento horizontal, y el menú de cada fila sigue alcanzable con Tab
