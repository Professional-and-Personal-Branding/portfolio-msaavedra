# web-performance Specification

## Purpose
Que un perfil curado abra rápido en un teléfono de gama media con red móvil, sin depender de cache en el servidor: el arranque público carga solo el JS que necesita para pintar, el contenido principal no espera animaciones y un presupuesto medible impide volver atrás.

## Requirements

### Requirement: Presupuesto de JS del arranque público
La suma gzip de todos los scripts que carga `dist/index.html` (el *entry*, sus `modulepreload` y los `<script src>` clásicos) SHALL ser ≤ 155 KB, con un solo JS de módulo y ningún `modulepreload`. Esos scripts MUST NOT contener la API clásica de `zod`, las animaciones de Motion para React ni el *popper* de Radix, que SHALL cargarse en diferido. `npm run perf:budget` SHALL medirlo sobre `dist/` y salir con 1 si se incumple.

#### Scenario: Build dentro del presupuesto
- **WHEN** se corre `npm run build` y luego `npm run perf:budget`
- **THEN** el script informa el total gzip del arranque, es ≤ 155 KB, hay un solo JS de módulo y sale con código 0

#### Scenario: Regresión detectada
- **WHEN** un componente público vuelve a importar `zod` clásico, `motion/react` o un menú de Radix de forma estática
- **THEN** `npm run perf:budget` sale con código 1 y nombra el chunk y la marca encontrada

#### Scenario: Arranque partido
- **WHEN** la configuración de build vuelve a separar el arranque en varios chunks (por ejemplo, con `manualChunks`)
- **THEN** `npm run perf:budget` sale con código 1 aunque el total no supere 155 KB

#### Scenario: El script temprano cuenta
- **WHEN** `dist/index.html` carga `/profile-prefetch.js`
- **THEN** su tamaño gzip entra en el total informado

### Requirement: El contenido principal no espera animaciones
El hero de la vista pública SHALL pintarse con opacidad completa desde su primer render, con o sin animaciones en el tema. Las demás secciones MAY animar su entrada al aparecer en pantalla según `runtime-theming`.

#### Scenario: Hero visible al primer render
- **WHEN** se abre `/tech-lead-dotnet` con un tema que tiene `effects.animations = true`
- **THEN** la sección `hero` tiene opacidad 1 en el primer frame en que existe en el DOM

#### Scenario: Secciones inferiores
- **WHEN** se abre el mismo perfil y se baja hasta *Experiencia*
- **THEN** esa sección sigue animando su entrada

### Requirement: Umbral de Lighthouse verificable
`npm run perf:check -- <base>` SHALL correr Lighthouse (versión exacta) en mobile `PERF_CHECK_RUNS` veces (default 3) sobre `/`, un perfil y su variante `?lang=en&theme=modern-dark&layout=sidebar`, y salir con 1 si la mediana de Performance baja de `PERF_CHECK_MIN_PERFORMANCE` (default 90) o la de Accessibility, Best Practices o SEO baja de 90; en `/admin/login`, solo Accessibility y Best Practices. Sin `A11Y_CHECK_DISPOSABLE_DB=1` SHALL salir con 2.

#### Scenario: Páginas públicas en mobile
- **WHEN** se corre contra el build de producción servido por Caddy y una base descartable
- **THEN** las tres páginas públicas tienen mediana ≥ 90 en las cuatro categorías y el script sale con código 0

#### Scenario: Login sin exigencia de SEO
- **WHEN** se mide `/admin/login`, que lleva `noindex`
- **THEN** su SEO se informa pero no hace fallar el script

#### Scenario: Sin base descartable
- **WHEN** se corre sin `A11Y_CHECK_DISPOSABLE_DB=1`
- **THEN** no se ejecuta ninguna medición y el script sale con código 2

#### Scenario: Umbral de Performance parametrizado
- **WHEN** se corre con `PERF_CHECK_RUNS=5` y `PERF_CHECK_MIN_PERFORMANCE=85` y una página da medianas de Performance 87 y de SEO 100
- **THEN** el script hace cinco corridas por página pública y esa página no lo hace fallar

### Requirement: Los checks de calidad web bloquean en CI
El workflow de CI SHALL correr, en cada push y PR a `main`, `perf:budget` sobre el build del frontend, y `a11y:check` y `perf:check` (5 corridas, Performance ≥ 85) contra la imagen de `frontend/Dockerfile` y la API sobre un Postgres de servicio migrado y sembrado. `A11Y_CHECK_DISPOSABLE_DB=1` SHALL definirse solo en ese job. Si un check falla, el workflow SHALL fallar y subir sus reportes como artefacto.

#### Scenario: Regresión de accesibilidad en un PR
- **WHEN** un PR a `main` vuelve a usar `text-brand` como texto con un acento oscuro
- **THEN** el job de accesibilidad falla por `color-contrast` y el workflow queda en rojo con el reporte de axe como artefacto

#### Scenario: Corrida verde
- **WHEN** un push a `main` no introduce regresiones
- **THEN** `perf:budget`, `a11y:check` y `perf:check` pasan y no se sube ningún artefacto

#### Scenario: La variable no se filtra
- **WHEN** se revisa `.github/workflows/ci.yml`
- **THEN** `A11Y_CHECK_DISPOSABLE_DB` aparece solo en el `env` del job que levanta su propio Postgres

#### Scenario: Umbral de Performance en CI
- **WHEN** se revisa el paso de Lighthouse del job `web-quality`
- **THEN** corre con `PERF_CHECK_RUNS` igual a 5 y `PERF_CHECK_MIN_PERFORMANCE` igual a 85

#### Scenario: Mobile de gama media
- **WHEN** el job `web-quality (lighthouse)` mide `/`, `/tech-lead-dotnet` y `/tech-lead-dotnet?lang=en&theme=modern-dark&layout=sidebar` en el runner de GitHub
- **THEN** la mediana de Performance de cada una es ≥ 85 y el job pasa

### Requirement: Render del perfil en dos tiempos
Al recibir el perfil por primera vez en su montaje, la vista pública SHALL renderizar solo la sección `hero`, con un relleno `aria-hidden` de al menos el alto de la pantalla, y SHALL renderizar el resto de `sections`, en el orden recibido, dentro de una transición. Una vez revelada, la vista MUST NOT volver a mostrar solo el hero mientras siga montada. El preview del constructor MUST NOT usar este revelado.

#### Scenario: Hero primero
- **WHEN** se abre `/tech-lead-dotnet` y llega el perfil
- **THEN** el primer render con datos contiene `#hero` y el relleno, y después aparecen las demás secciones en el orden de `sections` y el relleno desaparece

#### Scenario: Cambio de idioma
- **WHEN** con el perfil ya revelado el visitante pasa de `ES` a `EN`
- **THEN** ningún render intermedio muestra solo el hero: las secciones siguen en pantalla y se actualizan al idioma nuevo

#### Scenario: Cambio de perfil en la misma ruta
- **WHEN** con `/dotnet-backend` revelado se navega a `/tech-lead-dotnet` sin recargar
- **THEN** al llegar el perfil nuevo se renderizan todas sus secciones sin pasar por «solo hero»

#### Scenario: Preview del constructor
- **WHEN** el constructor del panel muestra el preview de un perfil
- **THEN** renderiza todas las secciones en el primer render con datos

### Requirement: Render del perfil interrumpible
El render que depende de los datos del perfil SHALL ocurrir con prioridad de transición (valor diferido) y el montaje inicial de la app SHALL hacerse dentro de `startTransition`. Las secciones con animación de entrada SHALL declarar `content-visibility: auto` con un tamaño intrínseco recordado; el hero MUST NOT declararlo.

#### Scenario: Secciones fuera de pantalla
- **WHEN** se renderiza un perfil con la sección `experience`
- **THEN** `#experience` tiene `content-visibility: auto` y `#hero` no

#### Scenario: Estado de carga con valor diferido
- **WHEN** la consulta ya resolvió pero el valor diferido todavía no se aplicó
- **THEN** la vista sigue mostrando el esqueleto de carga y no un error

### Requirement: Menús de la barra en diferido
El selector de tema y el menú de perfiles MUST NOT viajar en el arranque. Hasta que carguen, la barra SHALL mostrar disparadores con el mismo nombre accesible, `aria-haspopup` y aspecto. SHALL cargarse al revelarse el perfil (o al llegar a un estado terminal) en un momento ocioso tras `load`, o antes ante `pointerenter`, `pointerdown` o `focus` en el disparador. El foco y una activación previa a la carga MUST conservarse.

#### Scenario: Disparador equivalente
- **WHEN** se renderiza la barra antes de que cargue el selector de tema
- **THEN** existe un botón con el nombre accesible del selector y `aria-haspopup="menu"`, y sus atributos accesibles coinciden con los del disparador real

#### Scenario: Foco conservado
- **WHEN** el disparador provisional tiene el foco de teclado y llega el módulo del menú
- **THEN** el foco queda en el disparador real, sin pasar por `body`

#### Scenario: Activación antes de la carga
- **WHEN** el visitante pulsa `Enter` sobre el disparador provisional del selector de tema antes de que cargue
- **THEN** al cargar, el menú se abre con el foco en su contenido y Escape devuelve el foco al disparador

#### Scenario: Carga fallida
- **WHEN** el import del menú falla
- **THEN** el disparador provisional sigue en la barra, la vista no muestra el estado de error y una nueva activación reintenta la carga

### Requirement: Petición temprana del perfil
`index.html` SHALL cargar con `async` un script clásico del propio origen, sin módulos compartidos con el bundle, que pida el perfil de `/` (slug `all`) y de `/:slug` con el slug, el idioma, el token, `via` y `src` que usaría la app. La app SHALL tomar esa respuesta una sola vez si la clave `[slug, locale, token, via, src]` coincide y la API es del mismo origen. Cada carga MUST hacer una sola petición del perfil y registrar una sola visita. MUST NOT correr en `/admin/*`.

#### Scenario: Una sola petición
- **WHEN** se abre `/tech-lead-dotnet?lang=es` en la imagen de producción contra una base descartable
- **THEN** hay exactamente una petición a `/api/curated-profiles/tech-lead-dotnet?locale=es` y la base registra un solo `ProfileView` nuevo

#### Scenario: Idioma y token
- **WHEN** se abre `/dotnet-backend?lang=en&token=abc`
- **THEN** la petición temprana es `GET /api/curated-profiles/dotnet-backend?locale=en` con la cabecera `X-Access-Token: abc` y la app la reutiliza

#### Scenario: Enlace de seguimiento y portal
- **WHEN** se abre `/tech-lead-dotnet?via=k7m2q9xw4t&src=indeed`
- **THEN** la petición temprana es `GET /api/curated-profiles/tech-lead-dotnet?locale=es&via=k7m2q9xw4t&src=indeed` y la app la reutiliza sin una segunda petición

#### Scenario: Idioma del navegador
- **WHEN** se abre `/` sin `lang` con `navigator.language = "en-US"`
- **THEN** la petición temprana es `GET /api/curated-profiles/all?locale=en`

#### Scenario: Panel excluido
- **WHEN** se abre `/admin/login`
- **THEN** el script no hace ninguna petición

#### Scenario: Clave distinta
- **WHEN** la clave que dejó el script no coincide con la de la consulta de la app
- **THEN** la app no usa esa respuesta y pide el perfil con su propia petición

#### Scenario: Error de la API
- **WHEN** la petición temprana responde 401 o 404
- **THEN** la vista muestra el formulario de token o la página «perfil no encontrado», como sin el script

#### Scenario: El script no queda en caché
- **WHEN** se pide `/profile-prefetch.js` a la imagen de producción
- **THEN** la respuesta trae `Cache-Control: no-cache`

### Requirement: Animación de entrada sin remontar
Con animaciones activas, cada sección animada SHALL ser el mismo elemento `<section>` desde su primer render. Si el navegador soporta `animation-timeline: view()`, SHALL llevar `data-motion="scroll"`, animar su entrada solo con CSS y no cargar el módulo de animación; si no, `data-motion="on"` y animarla con Motion. Una sección que ya entró MUST NOT volver a ocultarse por un re-render. Si la animación no puede aplicarse o cargarse, la sección SHALL quedar visible.

#### Scenario: Sin remontaje
- **WHEN** se renderiza `ExperienceTimeline` con animaciones activas, sin soporte de `animation-timeline`, y llega el módulo de animación
- **THEN** el nodo DOM de `#experience` y los de su contenido son los mismos antes y después

#### Scenario: Animaciones desactivadas
- **WHEN** el tema tiene `effects.animations = false` o el visitante pidió `prefers-reduced-motion: reduce`
- **THEN** la sección tiene `data-motion="off"`, no se carga el módulo de animación y el contenido es visible

#### Scenario: Re-render tras la entrada
- **WHEN** una sección ya animó su entrada y el visitante cambia de idioma
- **THEN** la sección sigue visible, sin repetir la animación

#### Scenario: Módulo inaccesible
- **WHEN** el import del módulo de animación falla
- **THEN** la sección queda con opacidad 1

#### Scenario: Entrada con CSS donde hay soporte
- **WHEN** se renderiza `ExperienceTimeline` con animaciones activas y `CSS.supports('animation-timeline: view()')` devuelve verdadero
- **THEN** `#experience` tiene `data-motion="scroll"` y el módulo `entrance-animation` no se importa

#### Scenario: Keyframe con final explícito
- **WHEN** se lee `theme.css`
- **THEN** `@keyframes t-enter` declara `from` y `to`, el `to` deja `opacity: 1` y `translate: none`, y la regla de `[data-motion='scroll']` está dentro de `@supports (animation-timeline: view())` y de `@media screen and (prefers-reduced-motion: no-preference)`, sin ninguna regla estática que oculte `[data-motion='scroll']`

#### Scenario: Impresión
- **WHEN** se imprime una vista con secciones en `data-motion="scroll"` o `data-motion="on"` todavía no vistas
- **THEN** la regla de `@media print` las deja con opacidad 1, sin desplazamiento y sin animación

#### Scenario: Sin JS de animación en Chrome
- **WHEN** se abre `/tech-lead-dotnet` en Chrome sobre el build y se baja hasta el pie
- **THEN** no se pide el chunk de `entrance-animation`

### Requirement: Una sola política de caché por respuesta del sitio
Cada respuesta del contenedor `web` SHALL llevar exactamente una cabecera `Cache-Control`. Los assets con hash y las fuentes versionadas SHALL salir como `public, max-age=31536000, immutable`; una respuesta de la API que traiga su propio `Cache-Control` SHALL conservarlo solo; cualquier otra respuesta SHALL salir con `no-cache`.

#### Scenario: Ruta del panel con no-store
- **WHEN** con la sesión iniciada se pide `GET /api/admin/consistency` al contenedor `web`
- **THEN** la respuesta trae una sola línea `Cache-Control`, con valor `no-store`

#### Scenario: Exportación protegida
- **WHEN** se pide al contenedor `web` el `resume.json` de un perfil `PROTECTED` con su token
- **THEN** la respuesta trae una sola línea `Cache-Control`, con valor `private, no-store`

#### Scenario: API sin política propia
- **WHEN** se pide `GET /api/curated-profiles/all` al contenedor `web`
- **THEN** la respuesta trae una sola línea `Cache-Control`, con valor `no-cache`

#### Scenario: HTML y assets sin cambios
- **WHEN** se piden `/`, `/profile-prefetch.js` y un archivo de `/assets/` al contenedor `web`
- **THEN** `/` y `/profile-prefetch.js` traen una sola línea `no-cache` y el asset una sola línea `public, max-age=31536000, immutable`

#### Scenario: El CI cuenta las cabeceras
- **WHEN** corre el job `web-quality` y alguna de las URLs verificadas sale con dos líneas `Cache-Control` o con otro valor
- **THEN** el paso de Caddy falla y el job no pasa

### Requirement: Los modos de la vista previa no tocan el arranque público
El marco móvil, la página de impresión, el selector de modos y el atajo de guardado SHALL vivir en el chunk del panel. El arranque público SHALL seguir siendo un solo JS de módulo sin `modulepreload`, y su gzip SHALL crecer menos de 0,5 KB respecto de la rama base, que es lo que suma la prop `presentation` de `PrintableSheet`.

#### Scenario: Presupuesto
- **WHEN** se corre `npm run build && npm run perf:budget` en la rama del change
- **THEN** sale con código 0, con un solo JS de módulo, sin `modulepreload` y con el gzip del arranque menos de 0,5 KB por encima del de la rama base

#### Scenario: Sin código del panel en el arranque
- **WHEN** se busca en los scripts del arranque de `dist/index.html` el texto «Vista previa en móvil» o «Fin de la página 1»
- **THEN** no aparece en ninguno

### Requirement: Tope de CLS en perf:check
`perf:check` SHALL fallar con código 1 si la mediana de Cumulative Layout Shift de una página pública supera `PERF_CHECK_MAX_CLS` (0,1 por defecto) y SHALL informar el CLS y el LCP de cada página. Con `PERF_CHECK_SCREEN_WIDTH` SHALL emular esa anchura de pantalla móvil; sin ella, la emulación por defecto de Lighthouse.

#### Scenario: CLS dentro del tope
- **WHEN** se corre `perf:check` contra la imagen de producción y una base descartable y la home mide CLS 0,02
- **THEN** la home no hace fallar el script por CLS

#### Scenario: CLS por encima
- **WHEN** una página pública da una mediana de CLS de 0,15
- **THEN** el script la informa con su valor y sale con código 1

#### Scenario: Corrida a 375 px
- **WHEN** se corre con `PERF_CHECK_SCREEN_WIDTH=375`
- **THEN** el reporte indica 375 px de ancho y lista el LCP y el CLS de cada página

### Requirement: Una pierna de web-quality por variante del tema del panel
El job `web-quality` SHALL auditar el panel con `admin-dark` en las piernas `a11y` y `a11y-example` (con `A11Y_CHECK_PANEL_THEME=dark` declarado) y con `admin-light` en una pierna `a11y-admin-light`, sembrada con los datos de ejemplo y con `A11Y_CHECK_SCOPE=admin`. Cualquiera de las tres con una violación `serious` o `critical` SHALL hacer fallar el workflow y subir su reporte.

#### Scenario: Matriz
- **WHEN** se revisa `.github/workflows/ci.yml`
- **THEN** la matriz de `web-quality` es `a11y`, `a11y-example`, `a11y-admin-light` y `lighthouse`, y `A11Y_CHECK_DISPOSABLE_DB` sigue solo en el `env` de ese job

#### Scenario: Regresión en el tema claro
- **WHEN** un PR deja un texto del panel con contraste bajo solo en `admin-light`
- **THEN** falla `web-quality (a11y-admin-light)` con el reporte de axe como artefacto

### Requirement: Tipografía desde el propio origen
Inter SHALL servirse desde el propio origen como woff2 bajo `/fonts/`, con su licencia junto al archivo y un nombre que cambia con su contenido; `index.html` SHALL precargarla (`rel="preload" as="font"`). `index.html` MUST NOT referenciar `fonts.googleapis.com` ni `fonts.gstatic.com`, y ninguna familia de los temas SHALL pedirse a Google Fonts.

#### Scenario: Una sola petición de la fuente
- **WHEN** se abre `/` con el tema por defecto
- **THEN** el woff2 de Inter se pide una sola vez, al propio origen, y no hay peticiones a `fonts.googleapis.com` ni a `fonts.gstatic.com`

#### Scenario: Caché larga con nombre versionado
- **WHEN** se pide el woff2 de Inter al contenedor `web`
- **THEN** la respuesta trae `Cache-Control: public, max-age=31536000, immutable`

#### Scenario: Otra familia también desde el propio origen
- **WHEN** el tema activo usa `Playfair Display`
- **THEN** su hoja y sus woff2 se piden al propio origen bajo `/assets/`, no hay peticiones a Google y la consola no registra violaciones de CSP

### Requirement: Familias de los temas alojadas y bajo demanda
Poppins, Playfair Display, JetBrains Mono, Lora y Merriweather SHALL salir de paquetes `@fontsource/*` (subconjunto latino, estilo normal, los pesos de 400 a 800 que publica cada una), servirse bajo `/assets/` con hash y llevar su licencia OFL en `/fonts/licenses/`. La hoja de una familia SHALL pedirse una sola vez y solo si el tema activo la usa, como `<link rel="stylesheet">` del propio origen. El arranque público MUST NOT incluir sus bytes.

#### Scenario: Tema por defecto
- **WHEN** se abre `/tech-lead-dotnet` con un tema que solo usa Inter
- **THEN** no se pide ninguna hoja ni woff2 de las cinco familias

#### Scenario: Una familia, una sola vez
- **WHEN** `ensureFontLoaded('Lora')` se llama dos veces
- **THEN** su cargador corre una sola vez y `ensureFontLoaded('Inter')` y `ensureFontLoaded('Georgia')` no cargan nada

#### Scenario: Caché inmutable
- **WHEN** se pide al contenedor `web` un woff2 de una familia alojada
- **THEN** sale de `/assets/` con `Cache-Control: public, max-age=31536000, immutable`

#### Scenario: Licencias junto a las fuentes
- **WHEN** corre `fonts.spec.ts`
- **THEN** hay un `public/fonts/licenses/<familia>-OFL.txt` por familia, igual al `LICENSE` del paquete instalado, y los pesos declarados existen en el paquete

#### Scenario: Arranque sin crecer
- **WHEN** corre `npm run perf:budget` después del build
- **THEN** el JS del arranque sigue en 155 KB gzip o menos, con un solo JS de módulo, y ningún CSS ni woff2 de esas familias forma parte del arranque

### Requirement: La transición entre perfiles no degrada el arranque
Con la transición entre perfiles, `perf:check` con `PERF_CHECK_RUNS=5` y `PERF_CHECK_MIN_PERFORMANCE=85` SHALL dar una mediana de Performance de 85 o más en las tres páginas públicas, y la mediana de LCP de cada una MUST NOT superar en más de 100 ms la de la línea base medida sin la transición. Si no se cumple, la transición SHALL retirarse y el foco al título se conserva.

#### Scenario: Dentro de la regla
- **WHEN** se corre `perf:check` sobre la rama con la misma base y máquina que la línea base de `relook-motion`
- **THEN** las tres páginas tienen mediana de Performance ≥ 85 y LCP ≤ línea base + 100 ms, y el script sale con código 0

#### Scenario: Regla de descarte
- **WHEN** alguna página da mediana de Performance < 85 o LCP > línea base + 100 ms
- **THEN** el change se archiva sin el CSS de la transición, sin la espera y sin `viewTransition`, con el foco al título, y la medición queda en `verification/`

#### Scenario: Presupuesto del arranque
- **WHEN** se corre `npm run build` y `npm run perf:budget`
- **THEN** el arranque sigue en 155 KB gzip o menos, con un solo JS de módulo

### Requirement: La entrada scroll-driven llega a opacidad plena cerca del borde
La entrada de `[data-motion='scroll']` SHALL usar `animation-range: entry 0% entry 20%`, de modo que una sección que asoma en el pliegue llegue a opacidad 1 con poco desplazamiento y su texto atenuado no baje de 4,5:1 mientras se mide. El keyframe `t-enter` MUST conservar `from` y `to` explícitos y la regla MUST seguir dentro de `@supports (animation-timeline: view())` y de `prefers-reduced-motion: no-preference`.

#### Scenario: Tramo corto
- **WHEN** se lee `theme.css`
- **THEN** la regla de `[data-motion='scroll']` declara `animation-range: entry 0% entry 20%`, y `from` y `to` de `@keyframes t-enter` no cambian

#### Scenario: Sección en el pliegue
- **WHEN** `perf:check` con `PERF_CHECK_RUNS=5` mide `/`, un perfil y su variante `?lang=en&theme=modern-dark&layout=sidebar` con los datos de ejemplo
- **THEN** la mediana de Accessibility es 100 en las tres, la de Performance no baja de la medida antes del cambio y `color-contrast` no reporta nodos
