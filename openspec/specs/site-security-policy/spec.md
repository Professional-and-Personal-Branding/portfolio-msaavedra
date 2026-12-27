# site-security-policy Specification

## Purpose
Define la Content-Security-Policy que el contenedor `web` (Caddy) sirve con la SPA, para que el sitio solo ejecute scripts propios y no se pueda embeber, y cómo pasarla a modo solo-reporte sin reconstruir la imagen.

## Requirements

### Requirement: Content-Security-Policy del sitio
Las respuestas que el contenedor `web` sirve desde la SPA (el HTML, con o sin fragmento de head, y los estáticos) SHALL incluir una CSP con `default-src`, `script-src`, `font-src`, `connect-src`, `base-uri` y `form-action` en `'self'`, `style-src 'self'` más solo hashes `sha256-` que un test deriva de las dependencias, `img-src 'self' data:`, `object-src 'none'` y `frame-ancestors 'none'`. Las respuestas que pasan por el proxy hacia la API MUST NOT recibir esta política desde Caddy.

#### Scenario: Cabecera en el HTML
- **WHEN** se pide `/` o `/tech-lead-dotnet` al contenedor `web`
- **THEN** la respuesta trae `Content-Security-Policy` con `script-src 'self'`, `style-src 'self' 'sha256-`, `font-src 'self';` y `frame-ancestors 'none'`, y sin `unsafe-inline`, `fonts.googleapis.com` ni `fonts.gstatic.com`

#### Scenario: El sitio no se embebe
- **WHEN** otra página intenta mostrar el sitio en un `iframe`
- **THEN** el navegador lo rechaza por `frame-ancestors 'none'`

#### Scenario: La API no la recibe del borde
- **WHEN** se pide `/api/curated-profiles/all` a través del contenedor `web`
- **THEN** la respuesta no trae la `Content-Security-Policy` del sitio

#### Scenario: El test fija la política
- **WHEN** corre `caddyfile.spec.ts`
- **THEN** la política del `Caddyfile` es exactamente la de D1 del change `enforce-strict-site-csp` y sus únicos hashes son el SHA-256 del `<style>` de `SelectViewport` de la versión instalada de `@radix-ui/react-select` y el de la cadena vacía (D3)

### Requirement: La política no rompe lo que el sitio carga
Con la política activa, el sitio público (con cualquier familia de `THEME_FONT_FAMILIES`), la impresión, el panel con sus diálogos, menús, selects y avisos, el constructor con su modo Móvil, el customizador y el JSON-LD del fragmento de head MUST funcionar sin violaciones de CSP en la consola. `script-src` y `style-src` MUST NOT incluir `'unsafe-inline'` ni `'unsafe-eval'`, y ninguna directiva SHALL nombrar otro origen.

#### Scenario: Perfil público sin violaciones
- **WHEN** se abre `/tech-lead-dotnet` en el contenedor `web` con la API arriba
- **THEN** el perfil se ve con sus fuentes y su tema, y la consola no tiene violaciones de CSP

#### Scenario: JSON-LD presente y sin violación
- **WHEN** el HTML trae el `<script type="application/ld+json">` del fragmento de head
- **THEN** el bloque está en el documento y la consola no registra violación por él

#### Scenario: Panel sin violaciones
- **WHEN** se entra al panel, se abre el constructor, se cambia un token del tema y se guarda
- **THEN** el preview aplica el token, aparece el aviso de éxito y la consola no tiene violaciones de CSP

#### Scenario: Diálogos, menús y selects
- **WHEN** en el panel se abren un diálogo, un menú de fila y el selector «Fuente del cuerpo», y se cierran
- **THEN** el fondo no se desplaza mientras están abiertos, el selector oculta su barra de desplazamiento y la consola no tiene violaciones de CSP

#### Scenario: Modo Móvil con una familia alojada
- **WHEN** en el customizador se elige `Playfair Display` y se pasa el preview a **Móvil**
- **THEN** el marco de 375 px muestra la familia y la consola no tiene violaciones de CSP

#### Scenario: Script inline bloqueado
- **WHEN** se inserta en la página un `<script>` inline
- **THEN** el navegador no lo ejecuta y registra una violación de `script-src`

#### Scenario: Estilo inline bloqueado
- **WHEN** se inserta en la página un `<style>` con un contenido cualquiera
- **THEN** el navegador no aplica sus reglas y registra una violación de `style-src`

### Requirement: Modo de la política sin reconstruir la imagen
El nombre de la cabecera SHALL tomarse de la variable `CSP_HEADER`, con `Content-Security-Policy` (bloquea) por defecto. Con `CSP_HEADER=Content-Security-Policy-Report-Only` la misma política SHALL emitirse solo como reporte, sin reconstruir la imagen.

#### Scenario: Default en enforce
- **WHEN** el contenedor arranca sin `CSP_HEADER`
- **THEN** el HTML trae `Content-Security-Policy` y no `Content-Security-Policy-Report-Only`

#### Scenario: Solo reporte
- **WHEN** el contenedor arranca con `CSP_HEADER=Content-Security-Policy-Report-Only`
- **THEN** el HTML trae `Content-Security-Policy-Report-Only` con la misma política y no `Content-Security-Policy`

### Requirement: Estilos de dependencias sin `<style>` en línea
El código del frontend y sus dependencias MUST NOT insertar `<style>` ni atributos `style` en HTML que no autorice la política. Los estilos que `react-remove-scroll` genera en tiempo de ejecución SHALL aplicarse con hojas construidas (`adoptedStyleSheets`) mediante un módulo propio que reemplaza a `react-style-singleton` con la misma API. Los estilos que el código aplica por CSSOM (prop `style` de React) SHALL seguir funcionando.

#### Scenario: Diálogo abierto sin elemento de estilo
- **WHEN** en el navegador se abre un `Dialog` del panel
- **THEN** el documento no tiene ningún `<style>` nuevo, `document.adoptedStyleSheets` tiene la hoja del bloqueo y, al cerrarlo, la hoja se retira

#### Scenario: Contador de instancias
- **WHEN** se agregan dos veces los estilos de un mismo `styleSingleton` y se retira una
- **THEN** la hoja sigue adoptada y se retira recién con la segunda

#### Scenario: Misma API que el paquete original
- **WHEN** corre el test del módulo
- **THEN** los nombres que exporta coinciden con los de `react-style-singleton` instalado y `vite.config.ts` resuelve ese paquete al módulo propio

#### Scenario: Sin `adoptedStyleSheets`
- **WHEN** el entorno no ofrece `adoptedStyleSheets`
- **THEN** el módulo no inserta nada y no lanza errores

### Requirement: Sin Google Fonts en el sitio
Ninguna respuesta del contenedor `web` ni ningún archivo de `frontend/dist` SHALL nombrar `fonts.googleapis.com` ni `fonts.gstatic.com`, y ningún CSS del build SHALL traer fuentes como `data:`. `npm run perf:budget` SHALL fallar con código 1 si encuentra alguno, nombrando el archivo.

#### Scenario: Build limpio
- **WHEN** corre `npm run perf:budget` después de `npm run build`
- **THEN** termina con 0 y no reporta hosts de Google ni fuentes `data:`

#### Scenario: Regresión detectada
- **WHEN** un archivo de `dist/` contiene `https://fonts.googleapis.com/css2`
- **THEN** `perf:budget` sale con 1 y nombra ese archivo

#### Scenario: Código fuente sin Google ni `sonner`
- **WHEN** corre el test estático sobre `frontend/src`, `frontend/index.html`, `frontend/public` y `frontend/package.json`
- **THEN** no aparecen `fonts.googleapis.com`, `fonts.gstatic.com`, `from 'sonner'` ni las dependencias `sonner` y `next-themes`

### Requirement: Los checks de páginas fallan ante violaciones de CSP
`a11y:check`, `print:check` y `manual:capture` SHALL registrar en cada página las violaciones de CSP (evento `securitypolicyviolation` y consola) y salir con código 1 si hubo alguna, listando página y directiva. `perf:check` SHALL fallar si `errors-in-console` de Lighthouse menciona la CSP. Los scripts MUST NOT inyectar `<style>` propios. El job `web-quality` SHALL verificar la cabecera del contenedor.

#### Scenario: Violación en una página
- **WHEN** `a11y:check` corre contra un contenedor cuya política no autoriza el `<style>` de Radix Select
- **THEN** sale con 1 y el resumen nombra la página y `style-src`

#### Scenario: Sitio limpio
- **WHEN** `a11y:check` corre contra la imagen de `frontend/Dockerfile` con la política de D1
- **THEN** el resumen dice «Violaciones de CSP: ninguna» y el código de salida depende solo de los demás criterios

#### Scenario: Estilos de los propios scripts
- **WHEN** `a11y:check` quita las transiciones antes del recorrido de teclado
- **THEN** lo hace con una hoja construida y no se registra ninguna violación por eso

#### Scenario: Cabecera en el CI
- **WHEN** el paso del contenedor del job `web-quality` encuentra `unsafe-inline` o `googleapis` en la CSP de `/tech-lead-dotnet`
- **THEN** el paso sale con 1

### Requirement: Vuelta atrás de la política estricta
`docs/DEPLOY.md` § 9.5 y `docs/DEPLOY-RAILWAY.md` SHALL explicar cómo pasar la política a solo-reporte sin reconstruir: declarar `CSP_HEADER=Content-Security-Policy-Report-Only` en el servicio `web` de `.railway/railway.ts`, `railway config plan` y `apply`, verificar la cabecera, leer la consola y quitar la variable al corregir. La guía MUST NOT indicar cambiar la variable solo en el panel de Railway.

#### Scenario: Guía de vuelta atrás
- **WHEN** se lee § 9.5 de `docs/DEPLOY.md`
- **THEN** figuran la política vigente sin `'unsafe-inline'`, los pasos con `railway.ts`, `plan` y `apply`, y la verificación con `curl -sI`

#### Scenario: Solo reporte en el contenedor
- **WHEN** el contenedor arranca con `CSP_HEADER=Content-Security-Policy-Report-Only` y se inserta un `<style>` en la página
- **THEN** el estilo se aplica, la consola registra la violación como reporte y la respuesta no trae `Content-Security-Policy`
