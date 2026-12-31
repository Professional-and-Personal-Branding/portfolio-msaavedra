# public-portfolio-frontend Specification

## Purpose
La cara visible del producto: una SPA que muestra la home y cada perfil curado consumiendo la API real, con navegación por perfiles, acceso a perfiles protegidos y comportamiento correcto en móvil y escritorio.

## Requirements

### Requirement: Home consumiendo la API real
`/` SHALL renderizar el perfil curado `all` obtenido de `GET /api/curated-profiles/all` (perfil base, experiencias, skills, proyectos, educación, certificaciones, presencia y contacto) con su tema. MUST NOT existir datos de portafolio hardcodeados en el frontend.

#### Scenario: Home
- **WHEN** se abre `/` con el backend seedeado
- **THEN** se muestran el nombre del perfil base, 15 experiencias y 12 categorías de skills provenientes de la API

#### Scenario: Sin datos hardcodeados
- **WHEN** se busca en `frontend/src` el texto "Novacomp" o "Saavedra"
- **THEN** no aparece en el código fuente (solo en tests con datos mock)

### Requirement: Vista curada por slug
`/:slug` SHALL renderizar el perfil curado resuelto por la API con sus experiencias filtradas, tema y secciones. Un slug inexistente o `PRIVATE` SHALL mostrar una página 404 propia.

#### Scenario: Perfil curado
- **WHEN** se abre `/tech-lead-dotnet`
- **THEN** se muestran su título, 13 experiencias y el tema `modern-dark`

#### Scenario: 404
- **WHEN** se abre `/no-existe`
- **THEN** se muestra la página "perfil no encontrado" con enlace a la home

### Requirement: Navegación por perfiles curados
La barra superior SHALL ofrecer el menú de perfiles **únicamente en la home** (`/`), con los perfiles de `GET /api/curated-profiles` —públicos, enumerados y no archivados— agrupados por `roleType` y mostrando `techFocus`; en móvil SHALL abrirse en un panel lateral. En `/:slug` MUST NOT renderizarse ningún enlace a otro slug de perfil curado, cualquiera sea el valor de `listed` de los demás: un perfil enviado no ofrece navegación a los otros.

#### Scenario: Menú agrupado
- **WHEN** se abre el menú en la home
- **THEN** aparecen los perfiles del listado público agrupados por `roleType` (ej. "Tech Lead", "Backend") y cada uno muestra su `techFocus`

#### Scenario: Un perfil enviado no enumera a los demás
- **WHEN** se abre `/tech-lead-dotnet`
- **THEN** el DOM no contiene ningún enlace a otro slug de perfil curado

#### Scenario: La home sí ofrece el menú
- **WHEN** se abre `/`
- **THEN** el menú lista los perfiles públicos, enumerados y no archivados, agrupados por `roleType`

### Requirement: Perfiles protegidos
Si la API responde 401 para `/:slug`, el frontend SHALL mostrar un formulario para ingresar el token; al enviarlo SHALL reintentar con `X-Access-Token` y, si es válido, renderizar el perfil y reflejar `?token=` en la URL para compartir. `?token=` presente en la URL SHALL usarse automáticamente.

#### Scenario: Token por URL
- **WHEN** se abre `/dotnet-backend?token=<válido>` y el perfil es PROTECTED
- **THEN** se renderiza el perfil sin pedir el token

#### Scenario: Token incorrecto
- **WHEN** se envía un token incorrecto en el formulario
- **THEN** se muestra un mensaje de error y el formulario permanece

### Requirement: Estados de carga y error
Mientras carga, la vista SHALL mostrar esqueletos; ante un error de red o 5xx SHALL mostrar un mensaje con acción de reintentar.

#### Scenario: Error de red
- **WHEN** la API no responde
- **THEN** se muestra un estado de error con botón "Reintentar" que vuelve a pedir los datos

### Requirement: Responsive
La vista SHALL ser usable en 375 px y en 1280 px: sin desbordes horizontales, menú accesible en móvil y grillas que colapsan a una columna.

#### Scenario: Móvil
- **WHEN** el viewport es de 375 px de ancho
- **THEN** no hay scroll horizontal, la grilla de skills es de una columna y el menú se abre desde un botón

### Requirement: Calidad de construcción
`npm run typecheck`, `npm run lint`, `npm run test` y `npm run build` del frontend SHALL pasar; el bundle inicial de producción SHALL ser menor a 400 KB gzip.

#### Scenario: Build
- **WHEN** se ejecuta `npm run build`
- **THEN** termina con código 0 y el reporte de Vite muestra un JS inicial menor a 400 KB gzip

### Requirement: El escritor de metadatos del cliente es idempotente
`applyDocumentMeta` SHALL reutilizar la etiqueta existente de cada clave de metadato (por `name` o `property`, aunque no lleve el marcador `data-managed-meta`) y marcarla como gestionada al escribirla. Tras aplicarse sobre un head ya poblado por el servidor, el documento MUST contener **exactamente una** etiqueta por clave, un solo `<link rel="canonical">` y un solo `<script type="application/ld+json">`.

`restoreDocumentMeta` SHALL seguir limpiando únicamente lo marcado como gestionado.

#### Scenario: Head pre-poblado por el servidor
- **WHEN** el documento ya trae `og:title`, `description` y `canonical` del fragmento del servidor y el cliente resuelve el perfil
- **THEN** esas mismas etiquetas se actualizan y no se agrega ninguna duplicada

#### Scenario: Navegación entre perfiles sin recargar
- **WHEN** se navega de un perfil a otro dentro de la SPA
- **THEN** cada clave de metadato sigue teniendo una sola etiqueta, con los valores del perfil nuevo

#### Scenario: Head vacío (desarrollo, sin borde)
- **WHEN** el documento no trae metadatos del servidor
- **THEN** el cliente los crea y el resultado es el mismo que antes de este change

#### Scenario: Los textos del cliente y del servidor coinciden
- **WHEN** se comparan el fragmento del backend y el resultado de `metaFromProfile` para el mismo perfil e idioma
- **THEN** título, descripción y canonical son iguales

### Requirement: Certificación verificable en la sección pública
Cada certificación con `verificationUrl` SHALL mostrar un enlace «Ver credencial» («View credential» en inglés) con `target="_blank"`, `rel="noopener noreferrer"` y un nombre accesible que incluye el nombre de la certificación. SHALL mostrar el `credentialId` si existe y, según `expiresAt` y la fecha del navegador, «Válida hasta» con el mes o «Vencida». Sin esos datos la tarjeta MUST quedar como antes. MUST NOT sumar recursos de otros orígenes.

#### Scenario: Enlace a la credencial
- **WHEN** se abre `/` con una certificación que tiene `verificationUrl: "https://example.org/c/1"`
- **THEN** su tarjeta tiene un enlace «Ver credencial» a esa URL con `target="_blank"` y `rel="noopener noreferrer"`

#### Scenario: Nombre accesible propio
- **WHEN** dos certificaciones de la sección tienen enlace
- **THEN** cada enlace tiene un nombre accesible distinto que empieza con «Ver credencial» y nombra su certificación

#### Scenario: En inglés
- **WHEN** se abre `/?lang=en` con la misma certificación
- **THEN** el enlace dice «View credential» y apunta a la misma URL

#### Scenario: Vigente y vencida
- **WHEN** con la fecha del navegador en octubre de 2026 una certificación tiene `expiresAt: "2029-06"` y otra `expiresAt: "2025-12"`
- **THEN** la primera muestra «Válida hasta» con junio de 2029 y la segunda muestra «Vencida»

#### Scenario: Sin credencial
- **WHEN** una certificación no tiene `verificationUrl`, `credentialId` ni `expiresAt`
- **THEN** su tarjeta muestra solo nombre, emisor y año, sin enlace

#### Scenario: Presupuesto del arranque
- **WHEN** se corre `npm run perf:budget` sobre el build con este cambio
- **THEN** el arranque público sigue en 155 KB gzip o menos y en un solo JS de módulo

### Requirement: El cliente escribe el mismo JSON-LD que el fragmento
`metaFromProfile` SHALL derivar el bloque `ProfilePage` con las mismas reglas que el fragmento del servidor, de modo que para el mismo perfil, idioma y origen los dos objetos sean iguales, con las claves en el mismo orden. Con `noindex` (perfil no público) el cliente MUST NOT escribir JSON-LD y SHALL quitar el bloque que hubiera en el documento.

#### Scenario: Paridad con el servidor
- **WHEN** se compara el `jsonLd` de `metaFromProfile` con el del fragmento del backend para cada caso de `docs/fixtures/profile-head-consistency.json`
- **THEN** los dos coinciden con `expected.jsonLd`, también en el orden de las claves

#### Scenario: Perfil protegido abierto con token
- **WHEN** se abre un perfil `PROTECTED` con su token válido
- **THEN** el documento no contiene ningún `<script type="application/ld+json">`

#### Scenario: Navegación a otro perfil
- **WHEN** se navega de `/` a `/tech-lead-dotnet` dentro de la SPA
- **THEN** hay un solo bloque JSON-LD y su `url` es la de `/tech-lead-dotnet`

#### Scenario: Presupuesto del arranque
- **WHEN** se corre `npm run perf:budget` sobre el build con este cambio
- **THEN** el arranque público sigue en 155 KB gzip o menos y en un solo JS de módulo

### Requirement: Hero y cifras sin texto con degradado
El h1 del hero SHALL pintarse en el color de texto del tema, con una línea decorativa de acento debajo del headline, y el brillo SHALL quedar solo en el botón de contacto. Las cifras de estadísticas y presencia y el 404 SHALL usar color sólido con cifras tabulares. La vista pública MUST NOT usar `text-gradient`, `bg-clip-text` ni `text-transparent`, y un test estático SHALL hacerlo cumplir.

#### Scenario: Hero
- **WHEN** se abre `/tech-lead-dotnet`
- **THEN** el h1 tiene color de texto sólido, sin `background-clip: text`, y la línea de acento está oculta a los lectores de pantalla

#### Scenario: Regla estática
- **WHEN** `Stats.tsx` vuelve a usar `text-gradient`
- **THEN** el test de degradados de la vista pública falla señalando esa línea

### Requirement: Tarjetas de las secciones como contenedor
Las tarjetas de Experiencia, Proyectos, Repositorios y Certificaciones SHALL adaptar su disposición interna a su propio ancho (container queries), no al del viewport. Al pasar el puntero SHALL cambiar solo el borde, sin mover el texto. Con un enlace interno enfocado, el borde de la tarjeta SHALL resaltarse sin agregar un segundo indicador de foco.

#### Scenario: Layout sidebar en escritorio
- **WHEN** se abre `/ejemplo-backend?layout=sidebar` a 1280 px y una tarjeta de proyecto mide menos de 28rem
- **THEN** la tarjeta usa su disposición de una columna aunque el viewport sea ancho

#### Scenario: Puntero sobre una experiencia
- **WHEN** se pasa el puntero sobre una experiencia de la línea de tiempo
- **THEN** cambia el color del borde y el elemento no tiene `transform` ni barra con degradado

### Requirement: Insignias y chips en mono sobre el tinte
Las insignias informativas y los chips de la vista pública SHALL usar la familia mono del tema a 0,75rem con cifras tabulares. Las insignias informativas SHALL pintarse sobre `--t-accent-tint` con texto `--t-accent-ink`; las de estado («Actual») SHALL conservar su color de estado y sumar un ícono.

#### Scenario: Insignia de educación
- **WHEN** la sección de educación muestra una insignia
- **THEN** usa la familia de `--t-font-mono`, fondo `--t-accent-tint` y texto `--t-accent-ink`, con un ícono decorativo

#### Scenario: Chips de tecnologías
- **WHEN** se renderiza una experiencia con tecnologías
- **THEN** cada chip usa la familia de `--t-font-mono` y 12 px o más con escala `default`

### Requirement: Transición entre perfiles con los datos ya cargados
Al elegir un perfil del menú o el nombre de la barra con clic primario, si hay soporte de `document.startViewTransition` y el tema tiene animaciones sin `prefers-reduced-motion: reduce`, la vista SHALL pedir el perfil destino con la clave de `useCuratedProfile` y navegar con view transition cuando llega. Si tarda más de 1 s o falla, SHALL navegar sin transición. Cada cambio MUST hacer una sola petición del perfil.

#### Scenario: Perfil ya pintado en la transición
- **WHEN** con `startViewTransition` disponible se elige `ejemplo-backend` en el menú de la home y la API responde en 100 ms
- **THEN** la URL no cambia antes de la respuesta, `startViewTransition` se llama una vez y el primer render de `/ejemplo-backend` muestra el hero sin `LoadingSkeleton`

#### Scenario: Una sola petición y una sola visita
- **WHEN** se cambia de perfil desde el menú con transición
- **THEN** MSW recibe exactamente una petición a `/api/curated-profiles/ejemplo-backend` y la vista de destino no hace otra

#### Scenario: Respuesta lenta
- **WHEN** la API tarda 3 s en responder
- **THEN** pasado 1 s se navega sin transición, se ve `LoadingSkeleton` y sigue habiendo una sola petición

#### Scenario: Sin soporte o con modificadores
- **WHEN** `document.startViewTransition` no existe, o se hace Ctrl+clic, o el tema tiene `effects.animations = false`
- **THEN** el enlace navega como antes, sin esperar la respuesta y sin llamar a `startViewTransition`

#### Scenario: Espera visible
- **WHEN** se eligió un perfil y la respuesta todavía no llegó
- **THEN** el enlace elegido tiene `aria-busy="true"`

### Requirement: Transición sobria y compatible con la CSP
El CSS de la transición SHALL vivir en `theme.css`, dentro de `@supports (view-transition-name: none)` y `@media screen and (prefers-reduced-motion: no-preference)`: fundido de la raíz con `--t-dur-base` y `--t-ease-in-out`, y la barra superior con su propio `view-transition-name` por clase. MUST NOT agregar `<style>` ni atributos `style` para la transición.

#### Scenario: Reglas condicionadas
- **WHEN** se lee `theme.css`
- **THEN** `::view-transition-old(root)`, `::view-transition-new(root)` y `.vt-topbar` solo aparecen dentro de ese `@supports` y de ese `@media`, salvo el bloque de `prefers-reduced-motion: reduce` que pone `animation: none`

#### Scenario: Sin violaciones de CSP
- **WHEN** `a11y:check` recorre `home-menu-navegacion` contra la imagen de `frontend/Dockerfile`
- **THEN** el vigilante informa «Violaciones de CSP: ninguna»

### Requirement: Indicio de carga al cambiar de perfil
Mientras el cambio de perfil espera la respuesta, la barra superior SHALL mostrar, pasados 150 ms, una barra indeterminada de 3 px en su borde inferior con `role="progressbar"` y nombre localizado, y marcar `aria-busy` en el `<header>`. El estado de espera MUST ser compartido entre los enlaces, de modo que siga visible cuando el menú se cierre. Sin movimiento (`prefers-reduced-motion: reduce`) MUST ser estática, no se imprime y MUST NOT usar estilos en línea.

#### Scenario: Menú de escritorio cerrado
- **WHEN** con la API lenta se elige un perfil en el menú de escritorio y este se cierra
- **THEN** aparece `progressbar` «Cargando perfil» y el `<header>` lleva `aria-busy="true"` hasta que llega la vista de destino

#### Scenario: Respuesta rápida
- **WHEN** la API responde antes de 150 ms
- **THEN** el indicador no llega a mostrarse

#### Scenario: Movimiento reducido e impresión
- **WHEN** se lee `theme.css`
- **THEN** la animación de `.t-progress::before` está solo bajo `prefers-reduced-motion: no-preference`, el color es `var(--t-accent-ink)` y `@media print` lo oculta
