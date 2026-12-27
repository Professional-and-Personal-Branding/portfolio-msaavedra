# Design — enforce-strict-site-csp

## Context

Ver `proposal.md`. Estado verificado el 2026-12-27 sobre `origin/main` (`2a72406`):

- **Borde.** `frontend/Caddyfile` agrega la CSP solo en el bloque que sirve la SPA (`handle` con `root * /srv`); lo que pasa por el proxy (`@backend`, `@head`) no la recibe. El nombre de la cabecera sale de `{$CSP_HEADER:Content-Security-Policy}`. Solo `index.html` pasa por `templates`, que quita `ETag` y `Last-Modified`. `/assets/*` y `/fonts/*` salen con `Cache-Control: public, max-age=31536000, immutable`. `caddyfile.spec.ts` hoy solo verifica el `Cache-Control`.
- **Fuentes.** `themes/fonts.ts` (en el arranque, lo importa `theme-provider.tsx`) inyecta un `<link>` a `fonts.googleapis.com` con `wght@400;500;600;700;800` para cinco familias. Ningún preset ni `cv-data.json` las usa: entran por `themeOverrides.typography.fontSans`/`fontHeading` desde el customizador. Lora no publica el peso 800 (su eje va de 400 a 700); hoy esa petición a Google podría fallar entera y conviene confirmarlo al implementar (no cambia la solución).
- **`<style>` en tiempo de ejecución** (búsqueda en `frontend/node_modules` con el lock vigente):
  - `sonner` 2.0.8: `__insertCSS(...)` al importar el módulo.
  - `react-style-singleton` 2.2.3: `makeStyleTag()` crea un `<style>` (con `nonce` solo si alguien llamó a `get-nonce`), lo usan `react-remove-scroll` (`SideEffect`, reglas por id) y `react-remove-scroll-bar` (bloqueo del `body` con el ancho medido de la barra). Lo montan `Dialog`, `AlertDialog`, `Sheet`, `Select` y `DropdownMenu` modal.
  - `@radix-ui/react-select` 2.3.7: `SelectViewport` renderiza `<style dangerouslySetInnerHTML={{ __html: '[data-radix-select-viewport]{scrollbar-width:none;-ms-overflow-style:none;-webkit-overflow-scrolling:touch;}[data-radix-select-viewport]::-webkit-scrollbar{display:none}' }} nonce={nonce} />`. Su SHA-256 en base64 es `441zG27rExd4/il+NvIqyL8zFx5XmyNQtE381kSkUJk=`.
  - `@radix-ui/react-scroll-area`, `framer-motion` (`PopChild`, solo con `AnimatePresence mode="popLayout"`), `motion-dom` (view transitions de `motion`), `next-themes` y `ScrollRestoration` de React Router también crean `<style>` o scripts, pero el código no los usa.
- **Lo que la CSP no bloquea:** estilos por CSSOM (`el.style.x = …`, `style.setProperty`, que es como React aplica la prop `style`), hojas construidas (`new CSSStyleSheet()` + `adoptedStyleSheets`) y animaciones WAAPI (`motion/mini`).
- **Modo Móvil del constructor.** `PreviewFrame` usa un `iframe` del mismo origen **sin `src`**: su `about:blank` hereda la política del panel. `syncStyles` copia al marco los `<link rel=stylesheet>` y `<style>` del `head` del panel (en producción, solo `<link>`; en desarrollo, también los `<style>` de Vite, sin CSP).
- **Checks.** `a11y:check` (puppeteer) junta los `console.error` en `consoleNotes` sin fallar e inyecta axe con `page.evaluate` (no lo bloquea la CSP); usa `addStyleTag` para quitar transiciones. `perf:check` llama a Lighthouse por `npx`. `print:check` abre las páginas con puppeteer. El CI (`web-quality`) corre `a11y:check` y `perf:check` contra la imagen de `frontend/Dockerfile`; `print:check` y `manual:capture` se corren a mano.
- **Deploy.** La 1.0.0 todavía no salió. `.railway/railway.ts` no declara `CSP_HEADER` en `web` (sin definir, bloquea).

## Goals / Non-Goals

**Goals:** `style-src` sin `'unsafe-inline'` y sin orígenes de terceros; ninguna fuente pedida a Google; ninguna violación de CSP en el sitio, el panel, el constructor (con su modo Móvil), el customizador, la impresión y el JSON-LD; checks que fallen ante una violación; vuelta atrás sin reconstruir.

**Non-Goals:** ver `proposal.md` § Non-goals.

## Decisions

### D1 — Política final y activación

```
default-src 'self'; script-src 'self'; style-src 'self' 'sha256-441zG27rExd4/il+NvIqyL8zFx5XmyNQtE381kSkUJk=' 'sha256-47DEQpj8HBSa+/TImW+5JCeuQeRkm5NMpJWZG3hSuFU='; font-src 'self'; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'
```

| Directiva | Hoy | Después |
|---|---|---|
| `style-src` | `'self' 'unsafe-inline' https://fonts.googleapis.com` | `'self' 'sha256-441z…UJk=' 'sha256-47DE…FSU='` |
| `font-src` | `'self' https://fonts.gstatic.com` | `'self'` |
| las demás | — | sin cambios |

- No se separan `style-src-elem` y `style-src-attr`: con `style-src 'self'` los atributos `style` del HTML parseado ya quedan bloqueados, y no hay ninguno.
- Los hashes van en `style-src` y no se agrega `'unsafe-hashes'` (no hay atributos que autorizar).
- **Activación directa** (decisión del owner): la cabecera sigue siendo `{$CSP_HEADER:Content-Security-Policy}`. El comentario del `Caddyfile` se reescribe con las razones nuevas (por qué no hay `'unsafe-inline'`, de dónde sale el hash y cómo se recalcula).

Alternativa descartada: **pasar primero por `Report-Only` en producción.** El owner eligió activar directo; la cobertura de los checks (D7) y la vuelta atrás (D8) cubren el riesgo.

### D2 — Estilos dinámicos de Radix con hojas construidas (alias de `react-style-singleton`)

`vite.config.ts` agrega `resolve.alias` con coincidencia exacta (`find: /^react-style-singleton$/`) hacia `src/shared/lib/style-singleton.ts`, que exporta la misma API pública (`stylesheetSingleton`, `styleHookSingleton`, `styleSingleton`) con la misma semántica de conteo (la hoja se agrega con la primera instancia y se quita con la última). En lugar de un `<style>`, `stylesheetSingleton().add(css)` crea una `CSSStyleSheet`, llama a `replaceSync(css)` y la suma a `document.adoptedStyleSheets`; `remove()` la saca. Si el entorno no tiene `adoptedStyleSheets` (jsdom), no hace nada.

- Cubre a la vez `react-remove-scroll` y `react-remove-scroll-bar`, sin tocar los componentes de `shared/components/ui` ni pasar props.
- `adoptedStyleSheets` es Baseline ampliamente disponible (Chrome 73, Firefox 101, Safari 16.4). Un navegador sin soporte abre los diálogos sin bloquear el desplazamiento del fondo; no se rompe nada más.
- Efecto lateral bueno: `syncStyles` ya no copia al `iframe` del modo Móvil el bloqueo del `body` del panel (las hojas adoptadas no están en el `head`).
- En Vitest, las dependencias de `node_modules` se externalizan y siguen usando el paquete original (jsdom no aplica CSP): el alias se verifica con un test propio del módulo, un test de configuración y `a11y:check` en la imagen real.

Alternativas descartadas:
- **Nonce por petición** generado por Caddy (`{http.request.uuid}` en la cabecera y, por `templates`, en un `<meta>` que la app lee para `setNonce` de `get-nonce` y para la prop `nonce` de `SelectViewport`). Funciona (los `templates` quitan `ETag`, así que no hay 304 con un nonce viejo), pero acopla el HTML a un valor por petición, expone el nonce a todo script, depende de que el clonado de `importNode` conserve el nonce en las copias del `iframe` y suma piezas al borde para lo que se resuelve en el cliente sin estado.
- **`modal={false}`** en los componentes: quita `RemoveScroll` en `DropdownMenu`, pero no existe en `Select` y en `Dialog` también quita la trampa de foco.
- **`patch-package`** sobre `react-style-singleton`: el parche se pierde en silencio si cambia la versión; el alias falla de forma visible (test de exportaciones).

### D3 — El `<style>` estático de Radix Select, por hash

El texto es fijo y no depende de props: se autoriza con `'sha256-441zG27rExd4/il+NvIqyL8zFx5XmyNQtE381kSkUJk='`. `caddyfile.spec.ts` lee `node_modules/@radix-ui/react-select/dist/index.mjs`, extrae el `__html` de `SelectViewport`, calcula su SHA-256 y exige que sea el único hash de `style-src`. Una actualización de Radix que cambie el texto rompe el test antes del deploy.

> **Hallazgo al implementar (segundo hash).** React 19 reasigna `innerHTML` al `<style>` de `SelectViewport` ya conectado en cada render (el objeto `dangerouslySetInnerHTML` es nuevo cada vez) y Chrome evalúa primero el vaciado: sin más, abrir cualquier select registra dos violaciones de `style-src-elem` con el hash de la cadena vacía (`sha256-47DEQpj8HBSa+/TImW+5JCeuQeRkm5NMpJWZG3hSuFU=`), que el vigilante de D7 detectó en `admin-csp-recorrido`. Se autoriza también ese hash: solo permite un `<style>` vacío, que no aplica ninguna regla; no es `'unsafe-inline'`. `caddyfile.spec.ts` exige exactamente los dos hashes (el de Radix, derivado de `node_modules`, y el de la cadena vacía).

Alternativa descartada: **nonce** (ver D2) o **no usar `SelectViewport`**: es la pieza que posiciona los ítems; reemplazar el `Select` es el candidato «Primitivas nativas» que el panel del re-look no eligió.

### D4 — Avisos propios en lugar de `sonner`

`src/shared/components/ui/toast.tsx` exporta `toast` (`success(message, { description? })`, `error(message, { description? })`, `dismiss()`) y `<Toaster />`, con un almacén de módulo y `useSyncExternalStore` (sin dependencias). Contrato:

- Dos regiones vivas presentes desde que se monta el `Toaster` (vacías): `role="status"` (`aria-live="polite"`) para éxito y `role="alert"` para error, cada una con nombre («Avisos» y «Errores»). Así el lector de pantalla anuncia el texto que entra; una región creada junto con su contenido no siempre se anuncia.
- Cada aviso: ícono decorativo (`aria-hidden`), texto, descripción opcional y el botón **Cerrar aviso**. Éxito se cierra solo a los 5 s y error a los 10 s; el plazo se pausa mientras el puntero o el foco están sobre el aviso. Como mucho 3 visibles: el cuarto saca el más viejo.
- Colores del tema (`--t-card`, `--t-border`, `--t-success-ink`, `--t-danger-ink`), contraste AA verificado por `a11y:check`. Sin animación con `prefers-reduced-motion`.
- Ubicación: abajo a la derecha a 24 px (16 px en móvil) del borde inferior y, con una `StickyActionBar` montada, a `calc(var(--admin-action-bar-h) + 24px)` (16 px en móvil), con una clase o un `data-*` y no con estilos en línea.
- Las 6 llamadas conservan su forma; cambia solo el `import`. Los tests que mockean `sonner` pasan a mockear `@/shared/components/ui/toast`.
- Se quitan `sonner` y `next-themes` (sin ningún `import` en `src/`) de `package.json`.

Alternativa descartada: **conservar `sonner` y autorizar su CSS por hash.** Es viable (el texto es fijo), pero ata la política a un bloque grande de CSS de terceros que cambia con cada versión, deja `sonner` con una sola región `aria-live="polite"` también para los errores y mantiene una dependencia que el re-look ya proponía retirar.

### D5 — Fuentes desde paquetes `@fontsource/*`

Se instalan `@fontsource/poppins`, `@fontsource/playfair-display`, `@fontsource/jetbrains-mono`, `@fontsource/lora` y `@fontsource/merriweather` (versión vigente al implementar, con el rango `^` del proyecto: 6.x; el API de `latin-<peso>.css` es el mismo que en 5.x).

- **Por qué paquetes y no copiar woff2 al repo:** versión y licencia vienen juntas y se actualizan con `npm`, los archivos pasan por el pipeline de Vite (nombre con hash, caché inmutable que ya existe para `/assets/*`) y no hay que inventar nombres versionados como `inter-latin-v20.woff2`. Copiar 20 a 25 binarios al repo y mantenerlos a mano no aporta nada.
- **Por qué estáticas y no `@fontsource-variable/*`:** Poppins no tiene versión variable y mezclar los dos formatos complica el cargador; con estáticas, el navegador baja solo los pesos que la página usa, igual que con Google.
- **Subconjunto latino** (`latin-<peso>.css`): cubre el español completo (á, é, í, ó, ú, ñ, ü, ¿, ¡). Estilo normal, como hoy (Google no pedía itálicas).
- **Pesos:** los de 400 a 800 que publique cada paquete. Efectivos al implementar (paquetes 6.x): Poppins, Playfair Display, JetBrains Mono y Merriweather 400, 500, 600, 700 y 800; Lora 400, 500, 600 y 700 (no publica 800). La lista queda en el código y un test la compara con los archivos del paquete.
- **Licencias:** el `LICENSE` (OFL 1.1) de cada paquete se copia a `public/fonts/licenses/<familia>-OFL.txt`; un test exige que exista uno por familia y que su contenido sea igual al del paquete instalado.

Alternativa descartada: **retirar las cinco familias** del customizador. El owner eligió alojarlas.

### D6 — Carga bajo demanda, sin bytes en el arranque

> **Hallazgo al implementar (zod).** Zod 4 prueba si el entorno permite `new Function`; con una CSP sin `'unsafe-eval'`, esa prueba atrapada igual dispara un `securitypolicyviolation` (lo vio el vigilante de D7 en `/admin/login`, desde antes de este change). `src/shared/lib/zod-config.ts` fija `config({ jitless: true })` de `zod/mini` (la configuración es global y la comparten `zod` y `zod/mini`) y `main.tsx` lo importa primero.

- Una hoja por familia en `src/themes/fonts/<familia>.css`, con un `@import` por peso del `latin-<peso>.css` del paquete; Vite la junta en un CSS con hash bajo `/assets/` y reescribe las `url()` de los woff2 a `/assets/…woff2` con hash.
- `fonts.ts` mantiene `THEME_FONT_FAMILIES` (mismo orden) y cambia `ensureFontLoaded(family)`: si la familia es una de las cinco y no se pidió, llama a su cargador (`() => import('./fonts/<familia>.css')`). En el build, Vite resuelve ese `import()` agregando un `<link rel="stylesheet">` del propio origen al `head`; nunca un `<style>`. Si la importación falla, la familia queda libre para reintentar y la página sigue con el respaldo del stack.
- `build.assetsInlineLimit` no debe convertir ningún woff2 en `data:` (rompería `font-src 'self'`): se excluyen las fuentes en la configuración y `perf:budget` lo verifica (D7).
- `syncStyles` copia ese `<link>` al `iframe` del modo Móvil, así el preview muestra la familia también en 375 px (con la API `FontFace` no pasaría: `document.fonts` es por documento).
- **Arranque:** no entra ningún CSS ni woff2 de estas familias. En el JS del arranque, el mapa de cargadores reemplaza al armado de la URL de Google; la diferencia se mide con `perf:budget` y se registra (se espera menos de 0,5 KB gzip), con el tope de 155 KB y un solo JS de módulo.
- `index.html`: solo cambia el comentario de las fuentes. Inter, su `preload` y `/fonts/inter-latin-v20.woff2` no cambian.

### D7 — Los checks fallan ante una violación de CSP

- `scripts/lib/csp-violations.mjs` exporta `watchCsp(page, label)`: con `page.evaluateOnNewDocument` registra un listener de `securitypolicyviolation` que guarda `violatedDirective`, `blockedURI` y `sourceFile`, y además escucha los mensajes de consola de tipo error que nombran «Content Security Policy» (cubre el `iframe` del modo Móvil, que comparte el proceso). `collect()` devuelve las violaciones de la página.
- `a11y:check`, `print:check` y `manual:capture` lo usan en cada página: si hay violaciones, las listan con página y directiva y salen con 1 (junto con los demás motivos que ya tienen). El resumen de `a11y:check` suma la línea «Violaciones de CSP: …».
- `check-a11y.mjs` y `capture-manual.mjs` dejan `page.addStyleTag({ content })` y aplican su CSS con una hoja construida desde `page.evaluate` (no lo bloquea la CSP).
- `a11y:check` suma la entrada `admin-csp-recorrido` (escritorio, con panel): abre el selector «Fuente del cuerpo» (Radix `Select`), elige `Playfair Display`, pasa al modo Móvil y comprueba con `document.fonts.check` dentro del marco que la familia cargó, dispara un aviso de éxito y uno de error con peticiones interceptadas (sin escribir en la base) y los audita con axe. Las entradas que ya abren diálogos, menús y el panel móvil quedan cubiertas por el vigilante.
- `perf:check`: después de cada corrida, si `errors-in-console` del informe trae una entrada que menciona «Content Security Policy», la página falla.
- `perf:budget` suma, sobre `dist/`: ningún archivo nombra `fonts.googleapis.com` ni `fonts.gstatic.com`, y ningún CSS trae `url(data:font` ni `data:application/font`.
- CI (`web-quality`, paso del contenedor): la cabecera de `/tech-lead-dotnet` contiene `style-src 'self' 'sha256-` y `font-src 'self';` y no contiene `unsafe-inline`, `googleapis` ni `gstatic`; si no, el paso sale con 1.

Alternativa descartada: **solo `consoleNotes` informativo**, como hoy: una violación nueva pasaría el CI en verde.

### D8 — Vuelta atrás sin reconstruir

Con el sitio desplegado y una violación que rompe algo:

1. En `.railway/railway.ts`, servicio `web`, `env` suma `CSP_HEADER: "Content-Security-Policy-Report-Only"`.
2. `railway config plan` (debe proponer solo esa variable) y `railway config apply`: Railway redespliega `web` con la misma imagen.
3. Se verifica con `curl -sI` que la respuesta trae `Content-Security-Policy-Report-Only` y no `Content-Security-Policy`, y se lee la consola para ver qué se bloquearía.
4. Se corrige en un PR (o se revierte este change) y se quita la variable con el mismo `plan` → `apply`.

El paso 1 respeta la regla de IaC del proyecto (ninguna variable solo en el panel). Se documenta en `docs/DEPLOY.md` § 9.5 (reemplaza el párrafo de Google Fonts) y en `docs/DEPLOY-RAILWAY.md` (paso de `web` y verificación del paso 7, que pasa a comprobar `style-src` sin `'unsafe-inline'`). `.railway/railway.ts` no cambia en este change.

### D9 — Alcance

Solo frontend, scripts, el paso de cabeceras del CI y documentación. Sin cambios en `backend/`, `openapi.json`, la base ni `.railway/`. `frontend/src/test/setup.ts` no se toca: los tests que necesiten `adoptedStyleSheets` o `CSSStyleSheet` los simulan en el propio archivo.

### D10 — Manual: TC-74

**TC-74 — La política estricta no rompe el sitio ni el panel 🔍**, en la sección 2, después de TC-73: cabeceras del contenedor (enforce y Report-Only), perfil público sin violaciones, una familia alojada en el customizador (escritorio y Móvil), diálogos, menús, selects y avisos del panel, impresión, y los checks. Sin captura nueva: la evidencia son cabeceras y consola, en `verification/`. Además: la lista de fuentes de B (constructor, pestaña Diseño) dice «las alojadas en el sitio», la fila de diagnóstico «El sitio dejó de cargar algo…» apunta a la vuelta atrás de D8, y § 5.1 menciona que los checks fallan ante violaciones de CSP.

## Risks / Trade-offs

- **[Alias sobre una dependencia transitiva]** → Si `react-remove-scroll` cambia la API que importa, el alias queda desalineado. Mitigación: test que compara los nombres exportados por el módulo propio con los del paquete original (cargado con `createRequire`) y `a11y:check` con diálogos y selects abiertos en la imagen real.
- **[Hash atado a la versión de Radix]** → Una actualización cambia el texto del `<style>`. Mitigación: `caddyfile.spec.ts` recalcula el hash desde `node_modules` y falla antes del deploy.
- **[Violaciones que los checks no ven]** → Pantallas que ninguna entrada abre. Mitigación: el vigilante corre en todas las páginas de `a11y:check`, `print:check` y `manual:capture` (que recorre casi todo el panel), más TC-74 a mano.
- **[Lighthouse y la consola]** → Si `errors-in-console` no reporta las violaciones en alguna versión, `perf:check` no las vería. Mitigación: se prueba con un caso sintético (tarea 6.3) y `a11y:check` cubre las mismas páginas públicas.
- **[Fuentes como `data:`]** → `assetsInlineLimit` podría incrustar un woff2 chico. Mitigación: exclusión en la configuración y escaneo de `dist/` en `perf:budget`.
- **[Peso de las familias]** → Un tema con títulos en Playfair Display y cuerpo en Lora baja dos o tres woff2 de 15 a 25 KB cada uno, desde el propio origen y con caché inmutable; igual o menos que con Google (sin la conexión a dos orígenes extra).
- **[Navegadores sin `adoptedStyleSheets`]** → Sin bloqueo del desplazamiento de fondo en diálogos. Aceptado: Baseline ampliamente disponible.
- **[Activación directa]** → Una violación no cubierta rompe algo en producción. Mitigación: D8, sin rebuild.

## Migration Plan

1. Implementar en una rama desde `main`; todos los checks contra la imagen de `frontend/Dockerfile` y bases descartables.
2. Merge: el deploy 1.0.0 (pendiente) sale ya con la política estricta. Si el sitio estuviera desplegado antes, el deploy de `web` aplica la política nueva sin migraciones.
3. Después del deploy: `curl -sI https://<dominio>/` (cabecera exacta) y un recorrido de TC-74 con la consola abierta.
4. Vuelta atrás: D8. Sin datos que migrar ni revertir.

## Open Questions

Ninguna bloquea la implementación. **Resueltas el 2026-12-27 con la opción recomendada (a) en las dos:** sin endpoint de reportes de CSP y el manual HTML sigue con Google Fonts (el contenedor `web` no lo sirve).

1. **Endpoint de reportes de CSP** [no bloqueante]. Opciones: (a) nada, como hoy; (b) `report-to` hacia una ruta nueva de la API que solo registre en el log; (c) un servicio externo. Recomendación: (a) ahora y revisar después del deploy; (b) suma backend y una ruta pública que hay que limitar.
2. **Google Fonts en el manual HTML** (`docs/manual/index.html`) [no bloqueante]. Opciones: (a) dejarlo; (b) alojar sus tres familias también. Recomendación: (a), el contenedor `web` no lo sirve y la spec del manual lo permite.
