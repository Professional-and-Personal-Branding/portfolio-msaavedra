# CHANGELOG — Datos del Portafolio

## Update — Diciembre 2026 (`polish-motion-range-and-nav-pending`)

Dos ajustes chicos que quedaron de la F4 y la F5 del re-look. **Solo frontend** (más `MANUAL.md` y `PROPUESTA-RELOOK.md`): sin cambios en el backend, la base, `openapi.json`, la CSP ni el contrato.

- **Fundido más corto.** La entrada scroll-driven pasa de `animation-range: entry 0% entry 40%` a `entry 0% entry 20%`. Con 40 %, una sección que asoma en el pliegue del móvil (`#stats` de `/ejemplo-backend`) se medía con la opacidad en 0,85 y su `text-text-dim` daba 4,42:1: Lighthouse Accessibility 96. El rango se eligió midiendo con axe sobre 101 alturas de viewport (la ventana de fallo baja de 30 a 14 px de pliegue) y 20 % deja la entrada perceptible. Con el cambio, Accessibility 100 en las tres páginas públicas; Performance 95, 95 y 96, LCP 2,7, 2,7 y 2,4 s y CLS 0,002, sin cambios.
- **Indicio de carga al cambiar de perfil.** La espera de `useProfileNavigation` pasa a un store de Zustand (`pending-profile-store.ts`) y la barra superior muestra, pasados 150 ms, una barra indeterminada de 3 px en su borde inferior (`role="progressbar"`, «Cargando perfil» o *Loading profile*), con `aria-busy` en el `<header>`. En escritorio Radix cierra el menú al elegir y el enlace en espera desaparecía; ahora la espera sigue a la vista. Color `--t-accent-ink`, estática sin movimiento permitido, oculta al imprimir y sin estilos en línea (CSP). Un clic posterior ya no pierde el `aria-busy` por la limpieza del intento anterior.
- **Manual.** TC-76 suma el paso 9 (indicio de carga).

## Update — Diciembre 2026 (`relook-view-transitions`)

F5 del re-look: el cambio de perfil desde el menú o desde el nombre de la barra se hace con una view transition, con el perfil nuevo ya cargado, y el foco va al título. **Solo frontend** (más `check-a11y.mjs`, `MANUAL.md` y `PROPUESTA-RELOOK.md`): sin cambios en el backend, la base, `openapi.json`, la CSP ni el CI.

- **Primero los datos, después la navegación.** `useProfileNavigation` pide el perfil con `queryClient.fetchQuery` (la misma clave que `useCuratedProfile`, extraída como `curatedProfileQueryKey`) y navega al llegar con `viewTransition`; si tarda más de 1 s o falla, navega sin transición. Una sola petición y una sola visita por cambio; un segundo clic gana. Solo con clic primario sin modificadores, tema con animaciones, sin `prefers-reduced-motion: reduce` y con `document.startViewTransition`. `router.navigate` (por `UNSAFE_DataRouterContext`) y no `useNavigate`, que bajo el `<Routes>` declarativo descarta la opción.
- **Fundido sobrio.** En `theme.css`, dentro de `@supports (view-transition-name: none)` y `@media screen and (prefers-reduced-motion: no-preference)`: fundido de la raíz con `--t-dur-base` y `--t-ease-in-out`, y la barra con su propio `view-transition-name` (`.vt-topbar`). Un bloque con `reduce` apaga las animaciones de las transiciones. Sin `<style>` ni `style=`.
- **Foco al título.** Después de elegir un perfil (con o sin transición) el foco va a `#hero-title` (`tabIndex={-1}`), o al `<main>` si no hay hero. Una vez por navegación PUSH; no en la carga inicial, ni con atrás o adelante, ni al cambiar idioma o tema.
- **Espera visible.** El enlace elegido lleva `aria-busy` y `cursor-progress` en el panel móvil (que se cierra al navegar); el menú de escritorio lo cierra Radix al elegir.
- **`a11y:check`.** Entrada `home-menu-navegacion` (escritorio y móvil): elige un perfil con el teclado, exige el foco en `#hero-title` y una llamada a `startViewTransition`; con `prefers-reduced-motion: reduce` exige cero llamadas, el mismo foco y 0 `serious`/`critical`.
- **Manual.** TC-76, sin capturas.
- **Medido.** `perf:check` (5 corridas, base de ejemplo, mobile) contra la línea base de la F4 en la misma sesión: Performance 95 y CLS 0,002 en las tres páginas públicas, LCP −1, −1 y +1 ms; arranque +0,5 KB gzip (152,4 KB de 155). La regla de descarte del owner no se cumple: la transición se queda.

## Update — Diciembre 2026 (`relook-motion`)

F4 del re-look: la entrada de las secciones pasa a CSS donde el navegador lo permite y el movimiento gana tokens. **Solo frontend** (más `check-a11y.mjs`, `MANUAL.md` y `PROPUESTA-RELOOK.md`): sin cambios en el backend, la base, `openapi.json`, la CSP ni el CI.

- **Entrada scroll-driven.** `MotionSection` decide `data-motion` al renderizar: `off` (animaciones apagadas), `scroll` (el navegador soporta `animation-timeline: view()`: entrada solo CSS con `@keyframes t-enter` de `from` a `to` explícitos, `animation-range: entry 0% entry 40%` y sin regla estática que oculte la sección) u `on` (sin soporte: Motion en diferido, como hasta ahora). En Chrome el chunk `entrance-animation` (3,3 KB gzip) ya no se descarga.
- **Tokens de movimiento.** `--t-dur-fast`, `--t-dur-base`, `--t-dur-slow`, `--t-ease-out` y `--t-ease-in-out` en `:root, [data-theme]`, y las utilidades `ease-theme-out` y `ease-theme-in-out`. `surface-card` y la rama `on` los usan; la rama `on` pasa de 550 a 450 ms, con un test que ata la constante de JS al token.
- **Impresión y movimiento reducido.** `@media print` deja `scroll` y `on` con opacidad 1 y sin animación; el bloque animado está dentro de `@media screen` y `prefers-reduced-motion: no-preference`.
- **`a11y:check`.** Apaga la entrada scroll-driven (por CSSOM, que la CSP admite) después del recorrido, para medir el contraste del estado final y no el de una sección a mitad del fundido.
- **Primer commit aparte.** `content-visibility` detrás de `supports-[…]:` (el mismo cambio que `adopt-browser-support-policy`, para que las dos ramas no choquen).
- **Manual.** TC-75, sin capturas. Medido: `perf:check` (5 corridas, base de ejemplo, mobile) con Performance 95, LCP 2,7 s y CLS 0,002 en las tres páginas públicas.

## Update — Diciembre 2026 (`adopt-browser-support-policy`)

Se adopta la política de navegadores del re-look (pregunta 4, decisión del owner del 2026-12-28). **Solo frontend y documentación**: sin cambios en el backend, la base, `openapi.json`, el CI ni el manual.

- **Destino declarado.** `browserslist` en `frontend/package.json` (`baseline widely available`, `not firefox < 128`; hoy Chrome y Edge 125, Firefox 128, Safari e iOS 17.5) y `build.target: 'baseline-widely-available'` en `vite.config.ts`. `browserslist` pasa a `devDependency` directa.
- **Dos tests.** `browser-support.spec.ts` verifica la consulta y que su piso no quede por debajo del destino de Vite 8 ni del de Tailwind 4; `browser-support-usage.spec.ts` falla si el CSS propio o una clase arbitraria usa una función Newly available de su lista (scroll-driven, view transitions, `font-size-adjust`, `content-visibility`) sin `@supports`, o si se llama a `startViewTransition` sin detección.
- **Código en regla.** `MotionSection` aplica `content-visibility` y `contain-intrinsic-size` solo con `supports-[content-visibility:auto]:`.
- **`CLAUDE.md`.** Subsección «Política de navegadores» y una línea en «Decisiones tomadas».

## Update — Diciembre 2026 (`fix-radix-popper-region`)

`a11y:check` deja de informar `region` sobre los menús y tooltips de Radix y pasa a bloquear cualquier contenido suelto fuera de landmarks. **Solo el script de calidad**: sin cambios en `frontend/src`, el backend, la base, `openapi.json` ni `.railway/`.

- **Poppers de Radix aceptados con verificación.** El check `region` de axe suma `[data-radix-popper-content-wrapper]` a su `regionMatcher`, pero antes de axe cada envoltorio debe contener un elemento con rol `menu`, `listbox`, `tooltip` o `dialog` y estar referenciado por un disparador (`aria-controls` o `aria-describedby`); si no, es un problema bloqueante «popper sin rol o sin disparador».
- **`region` bloquea con cualquier impacto.** Antes era `moderate` e informativa y quedaba escondida entre los falsos positivos de los poppers.
- **Autocontroles.** `A11Y_CHECK_INJECT_ORPHAN_CONTENT=1` y `A11Y_CHECK_INJECT_BARE_POPPER=1` deben salir con 1.
- **`home-menu-colores-forzados`.** Desactiva también `landmark-one-main` y `page-has-heading-one` (el `aria-hidden` del menú modal oculta `#root`), igual que ya hacía con `aria-hidden-focus`.

## Update — Diciembre 2026 (`fix-admin-duplicate-analytics-request`)

Change chico del panel. Se había visto el agregado de visitas pedido dos veces en el Dashboard en un teléfono. La reproducción con la imagen de producción, una base descartable y Chrome (375 × 812 táctil y 1280 × 800, cuatro URLs, sin recargar) dio **un solo pedido por combinación de filtros** en los ocho casos: no hay defecto en la app. Con una recarga salen dos (un `QueryClient` nuevo), que es lo que hace `a11y:check`. **Solo frontend**: sin cambios en el backend, la base, `openapi.json` ni el CI.

- **Regla.** El Dashboard pide `GET /api/admin/analytics/views` una vez por combinación de `from`, `to` y `profileId` en una carga de `/admin`; volver a una combinación vista en los últimos 5 minutos no pide de nuevo. No cuentan el reintento ante un error distinto de 401 y 404, el reenvío tras reautenticarse ni **Reintentar**.
- **Prueba de regresión.** `DashboardPage.requests.test.tsx` cuenta los pedidos en la red (MSW), con `StrictMode`, la caché real de la aplicación y los dos anchos; con una clave inestable falla (`verification/3.2-autocontrol.txt`).

## Update — Diciembre 2026 (`run-ai-fake-in-ci`)

El CI audita en cada PR el diálogo de traducción asistida y el bloque de IA de Integraciones, que con la API en producción nunca se auditaban. **Solo CI y el script `a11y:check`**: sin cambios en el backend, la base, `openapi.json` ni `.railway/`; la guarda que prohíbe `fake` en producción no se toca. Ninguna llamada a Anthropic.

- **Pierna `a11y-ai`.** `web-quality` suma una pierna con datos de ejemplo, tema oscuro y la API en `NODE_ENV=development` con `AI_ENABLED=true` y `AI_PROVIDER=fake` (el único modo que admite `fake`). El paso de arranque falla si `ANTHROPIC_API_KEY` o `AI_EVAL_API_KEY` tienen valor. Las otras piernas siguen en `production` y con la IA apagada.
- **Alcance `ia`.** `A11Y_CHECK_SCOPE=ia` audita el login y solo `admin-builder-traduccion` y `admin-integraciones`; si la IA no está encendida con `fake`, sale con 1 sin auditar nada. Con `''` y `admin` la omisión sigue igual.
- El check nuevo no está entre los *required checks* de `main` hasta que el owner lo decida.

## Update — Diciembre 2026 (`enforce-strict-site-csp`)

F0 del re-look visual (`docs/relook/PROPUESTA-RELOOK.md`): la CSP del sitio deja de permitir `'unsafe-inline'` y Google. **Solo frontend** (más los scripts de calidad, el paso de cabeceras del CI y la documentación): sin cambios en el backend, la base, `openapi.json` ni `.railway/`.

- **Política estricta.** `style-src 'self'` más dos hashes (el `<style>` fijo de Radix Select, que `caddyfile.spec.ts` recalcula desde `node_modules`, y el de la cadena vacía) y `font-src 'self'`; el resto de las directivas igual. Activación directa (`Content-Security-Policy`); la vuelta atrás sin reconstruir es `CSP_HEADER: "Content-Security-Policy-Report-Only"` en `railway.ts` (`docs/DEPLOY.md` § 9.5).
- **Fuentes alojadas.** Poppins, Playfair Display, JetBrains Mono, Lora y Merriweather salen de paquetes `@fontsource/*` (subconjunto latino, 400 a 800; Lora hasta 700), una hoja por familia cargada bajo demanda desde `fonts.ts`; el arranque no suma CSS ni `woff2` (152,2 → 152,3 KB gzip). Licencias OFL en `public/fonts/licenses/`; `assetsInlineLimit` nunca incrusta una fuente.
- **Avisos propios.** `shared/components/ui/toast.tsx` reemplaza a `sonner` (que inserta un `<style>`): región `status` para éxito y `alert` para error desde el montaje, **Cerrar aviso**, 5 s y 10 s con pausa por puntero y foco, tope de 3. Se retiran `sonner` y `next-themes`.
- **Estilos de Radix sin `<style>`.** Alias de Vite de `react-style-singleton` hacia `shared/lib/style-singleton.ts`: el bloqueo de desplazamiento de diálogos, menús y paneles usa hojas construidas (`adoptedStyleSheets`).
- **Zod sin `eval`.** `shared/lib/zod-config.ts` fija `jitless`: la prueba de `new Function` de Zod 4 disparaba una violación de `script-src` en todo el panel (ya con la política anterior; la dejó a la vista el vigilante nuevo).
- **Checks que fallan ante violaciones.** `scripts/lib/csp-violations.mjs` (evento `securitypolicyviolation` más consola) en `a11y:check` (entrada `admin-csp-recorrido`: selector de fuentes, Playfair Display en el modo Móvil y avisos), `print:check` y `manual:capture`; `perf:check` falla si Lighthouse ve una; `perf:budget` escanea `dist/` (hosts de Google y fuentes `data:`); el paso de cabeceras del CI exige la política estricta.
- **Manual.** TC-74 nuevo, lista de fuentes del customizador, fila de diagnóstico de la CSP y § 5.1 al día.

## Update — Diciembre 2026 (`restyle-admin-shell-and-components`)

Change 16 del backoffice (`docs/backoffice/PROPUESTA-BACKOFFICE.md`): el panel aplica lo hecho en las fases F1 a F3 del re-look y deja de usar el tema del perfil que se edita. **Solo frontend** (más el script `a11y:check` y el job `web-quality` del CI): sin cambios en el backend, la base ni `openapi.json`.

- **Tema propio del panel.** `admin-light` y `admin-dark` viven en código (`themes/presets/admin.ts`, fuera de `THEME_PRESETS`); `ThemeProvider` acepta `tokens` y `name`. La preferencia es la cookie `admin_theme` (`light` o `dark`; «Sistema» la borra y sigue a `prefers-color-scheme`), con `Path=/admin`, `SameSite=Strict` y un año; nunca `localStorage`. El menú **Cuenta** suma el grupo **Tema del panel**.
- **Barra lateral agrupada.** Contenido, Distribución, Calidad y Sistema, con el Dashboard suelto; **Integraciones** sigue sin ítem (D25) y **Cuenta** pasa a Sistema. Se contrae a íconos con tooltip al foco (cookie `admin_nav`, mismas reglas que `admin_theme`); en móvil abre como panel lateral. El enlace activo lleva borde izquierdo de 3 px y tinte, y el borde sobrevive a los colores forzados.
- **Controles táctiles.** `--t-control-h-sm` y `--t-control-h-xs` (2rem y 1,5rem; 2,75rem con `pointer: coarse`) para `Button` y `Select`; `a11y:check` mide 44 px en el panel en móvil. Sin degradados como estado (`text-gradient` retirado) y movimiento del panel acotado a 150 ms con `motion-reduce` (test estático).
- **Dashboard con jerarquía.** Región **Avisos** y **Para hacer hoy**, tres cifras clave (con **Visitas atribuidas**), **Por enlace** y **Por portal**, serie por día o por semana ISO con más de 45 días, **Por perfil** con barras proporcionales y **Detalle** (origen, idioma y tipo) en lugar de pestañas.
- **Postulaciones apilable.** `caption` oculto y `stackBelow` con el rótulo de cada dato; sin `regionLabel`.
- **Customizador.** Insignias de contraste en vivo (**AA**, **Bajo**, **Se ajusta en texto**, **Decorativo**), fuentes tomadas del tema, radio en rem y etiquetas únicas por color.
- **CI.** `web-quality` suma la pierna `a11y-admin-light` (datos de ejemplo, tema claro, solo el panel) y fija `A11Y_CHECK_PANEL_THEME=dark` en `a11y` y `a11y-example`. El check nuevo no está entre los *required checks* de `main` hasta que el owner lo decida.
- **Manual.** TC-70 nuevo, §1, B1, B2, B11, B14 y B15 al día, capturas del panel regeneradas con `admin_theme=dark` y `tc70-panel-claro` y `tc70-contraste-customizador` nuevas.

## Update — Diciembre 2026 (`relook-components`)

Fase F3 del re-look visual (`docs/relook/PROPUESTA-RELOOK.md`): los estados dejan de depender del color, el hero y las cifras pierden el degradado y las tablas del panel se leen en el teléfono. **Solo frontend**: sin cambios en el backend, la base, `Theme.tokens`, `openapi.json`, la CSP ni el CI; sin dependencias.

- **Estados sin color.** El ítem activo del menú de perfiles lleva tinte, borde marcado y una tilde (`aria-current`); la pestaña activa, un subrayado de 2 px; `Badge variant="tint"` en monoespaciada (`--t-font-mono`) y las insignias «Actual» y de formación suman ícono y texto.
- **Sin degradado en la vista pública.** Hero, cifras, presencia y 404 en color sólido con una línea de acento de 3 px; el brillo queda solo en el botón principal. `themes/gradient-usage.spec.ts` impide reintroducir `text-gradient` en esa zona (la utilidad sigue para el Dashboard hasta el change 16).
- **Tarjetas como contenedor.** `Card` con `@container`; experiencias, proyectos, repositorios y certificaciones reordenan su contenido por el ancho de su contenedor y solo cambian el borde al pasar el puntero (sin `translate` ni barra con degradado).
- **Tabla responsive.** `Table` suma `caption`, `captionHidden`, `stickyHeader`, `stickyFirstColumn` y `stackBelow` (cada dato lleva su rótulo con `data-label`); **Por enlace** y **Por portal** del Dashboard las usan y `a11y:check` exige que **Por enlace** no desborde a 375 px.
- **Superficies elevadas.** `--color-popover` pasa a `--t-surface-raised`, velo `bg-scrim` en los diálogos y paneles, `overscroll-behavior: contain` y `closeLabel` localizado («Cerrar» / «Close»).
- **Colores forzados.** Bloque `@media (forced-colors: active)` y las entradas `home-menu-colores-forzados` y `admin-pestanas-colores-forzados` de `a11y:check`.
- **Ajustes de F1 hallados al auditar.** `--t-border-strong` se deriva también contra la superficie elevada (los campos de un diálogo bajaban de 3:1; los valores por preset de TC-71 cambiaron apenas); el borde de un campo inválido usa `--t-danger-ink`. Además, cada perfil del menú expone `role="menuitem"` y la flecha abajo mueve el foco (antes solo el contenedor tenía el rol y `axe` marcaba `aria-required-children`).
- **Manual.** TC-73 nuevo, TC-05, TC-18, B2 y TC-71 al día y la captura `tc73-tabla-apilada`; las demás capturas de la vista pública se regeneraron con `manual:capture`.

## Update — Diciembre 2026 (`relook-typography-and-controls`)

Fase F2 del re-look visual (`docs/relook/PROPUESTA-RELOOK.md`): el texto respeta el zoom y el escalado del sistema, y los controles se tocan con el dedo. **Solo frontend**: sin cambios en el backend, la base, `Theme.tokens`, `openapi.json`, la CSP ni el CI; sin dependencias.

- **Escala fluida.** `--t-step--1` a `--t-step-4` (utilidades `text-step-*`) con `clamp()` solo dentro de `@media screen`, multiplicados por `--t-scale` y con un máximo de 2,5 veces su mínimo o menos; fuera de pantalla valen su mínimo fijo y la hoja imprimible conserva sus `pt`. Los títulos del hero, las secciones, las cifras y la 404 usan los pasos; `text-wrap: balance` en `h1` a `h3` y `text-pretty` en los resúmenes. `cn()` declara los pasos a `tailwind-merge`: sin eso `text-transparent` los descartaba.
- **Nada por debajo de 0,75rem.** Fuera `text-[10px]`, `text-[11px]` y `text-[15px]` de la vista pública y del panel; `themes/type-scale-usage.spec.ts` impide volver a escribir tamaños en px. Eyebrows con `tracking-[0.08em]`.
- **Controles por token.** `--t-control-h` (2,5rem; 2,75rem con `pointer: coarse` en pantalla) como altura mínima de `Button` (`default`, `icon` y `lg`), `Input`, `Select` y `TabsList`; `--t-radius-sm` y `--t-radius-md` proporcionales al radio del tema. Los tamaños `sm`, `xs`, `icon-sm` e `icon-xs` no cambian (los resuelve el change 16).
- **Barra pública a 44 px.** Disparadores de perfiles, tema, layout y menú, selector de idioma, botón de imprimir y botones del hero compacto pasan a tamaño completo.
- **Gates.** `perf:check` suma `PERF_CHECK_MAX_CLS` (0,1 por defecto, bloqueante) y `PERF_CHECK_SCREEN_WIDTH`; `a11y:check` mide los objetivos táctiles de la barra y del hero en móvil y sale con 1 si alguno baja de 44 × 44 px.
- **Manual.** TC-72, C5 y R8 al día y la captura `tc72-zoom-200` nueva.

## Update — Diciembre 2026 (`relook-theme-tokens`)

Fase F1 del re-look visual (`docs/relook/PROPUESTA-RELOOK.md`): los campos del sitio y del panel se ven con cualquier tema. **Solo frontend**: sin cambios en el backend, la base, `Theme.tokens`, `openapi.json` ni `api.d.ts`; sin dependencias.

- **`--t-border-strong`.** Variable derivada (no se guarda): `border` si ya mide 3:1 contra `bg`, `bgSoft` y `card`; si no, la mezcla de `border` hacia `text` más cercana que llega; sin mezcla posible, el mejor entre `text`, `#0a0e1a` y `#ffffff`. `--color-input` (campos, áreas de texto, selects, checkboxes y riel de los switches) pasa a usarla; `--t-border` sigue para separadores y tarjetas. Los bordes por defecto medían entre 1,13 y 1,25:1 (1,92:1 en la hoja de papel).
- **Estados y superficies emitidos.** `--t-success` y `--t-danger` salen de `SUCCESS` y `DANGER`; `--t-accent-tint` (acento al 12 % sobre `card`) y `--t-surface-raised` (`card` al 8 % hacia `text`) en hex. `@theme inline` ya no tiene colores literales y un test estático lo impide. La tinta del acento, del verde y del rojo y el texto atenuado se validan también contra la superficie elevada; algunos derivados se movieron un paso (p. ej. `--t-danger-ink` de `modern-dark`: `#e45656` a `#e87171`).
- **`color-scheme` del documento.** `:root` declara `dark` y el `ThemeProvider` raíz (vista pública, 404 y panel) lo fija en `<html>` según el modo del tema con la prop `documentColorScheme`; los previews del constructor no lo tocan.
- **Switch.** El riel apagado deja de atenuarse en el tema oscuro (`bg-input` sin `/80`) para llegar a 3:1.
- **Auditoría y manual.** `a11y:check` mide el contorno de cada control visible y habilitado (3:1) y sale con 1 si alguno queda por debajo; manual con TC-71, B1 y R5 al día y la captura `tc71-campos-visibles` nueva.

## Update — Diciembre 2026 (`add-ai-translation-assist`)

Traducción al inglés asistida con IA, campo por campo. Suma dos rutas (`GET /api/admin/translations/estimate` y `POST /api/admin/translations/proposals`) y sus schemas al contrato (aditivos); **sin migraciones**, **sin variables nuevas** y sin dependencias. La IA sigue **apagada por defecto** (`AI_ENABLED`): apagada, el aviso de faltantes queda exactamente igual.

- **Qué hace.** Desde el aviso de faltantes del constructor (preview en EN) el botón **Proponer traducción** abre un diálogo que primero muestra el costo estimado (el peor caso, sin gastar nada) y recién después pide la propuesta. Propone solo ES a EN, nunca escribe: lo único que guarda es **Aplicar**, con las escrituras de siempre (los `PATCH` de las entidades y el `PUT` del perfil base, leído fresco).
- **Dos muestras y un juez.** Cada campo se pide dos veces (tarea `translation.propose-en`, Haiku 5.5, prompt v1) con **reserva doble** en el tope del mes. Un juez determinístico, sin IA, elige la mejor: conserva las cifras y los términos protegidos y tiene un largo razonable. Si las dos pasan igual, es un **empate** y el dueño elige. Si una muestra falla (por ejemplo, el tope), la otra se muestra sola con el motivo.
- **Costo y caché.** `AiTaskRunner.estimate` cuenta los tokens (gratis) sin reservar ni crear una corrida; con las dos muestras en caché el diálogo dice «Sin costo». **Regenerar** ignora la caché.
- **Frontera de datos.** El servidor lee lo guardado (no el borrador), manda solo un `ref` opaco, un rótulo fijo, el texto y los términos protegidos, y se niega con un 422 que nombra el campo (nunca el valor) si un texto lleva un email, un teléfono o una credencial.
- **Evals.** Cinco casos en `evals/translation-propose-en.cases.ts` y sus cassettes, escritos a mano (no hay clave en el repo) con su `_nota`; el dueño los regraba con `npm run ai:eval -- --task translation.propose-en --record`. La IA no se enciende en producción antes de esa corrida (TC-69 queda en 🔍 hasta entonces).
- **Arquitectura.** Dos reglas nuevas en el test de arquitectura (R5: `translation-assist` no escribe repositorios ajenos ni usa Prisma; R6: de `ai` importa solo el runner, su tarea y sus errores), con su autocontrol.
- **Auditoría y manual.** `a11y:check` suma `admin-builder-traduccion` (solo con la IA en `fake`; si no, la salida dice «admin-builder-traduccion omitida»); manual con TC-69, B13 y B18 al día y las capturas `tc69-costo` y `tc69-propuesta` nuevas.

## Update — Diciembre 2026 (`add-sent-profile-snapshot`)

Versión enviada de cada postulación. Suma un campo opcional (`sentLocale`), una ruta de lectura y `sentSnapshot` en la respuesta (aditivos) y **una migración aditiva** (`add_application_sent_snapshot`, la 19); sin dependencias.

- **Captura.** Al entrar en `APPLIED` con un perfil vinculado (alta, edición o reapertura sin versión vigente) se guarda `Application.sentSnapshot`, un sobre `{ v, locale, curatedProfileId, slug, document }` con el JSON Resume del perfil, obtenido por el puerto `CURATED_PROFILE_RESUME_EXPORTER` (sin duplicar la resolución). Idioma: `sentLocale`, el de la vacante (`es` o `en`) o `es`. Una sola versión por postulación: reabrir conserva la primera.
- **API.** `GET /api/admin/applications/:id/sent-snapshot` devuelve lo enviado y su comparación con el perfil de hoy, por sección y por ítem (`diffSentResume`, en el servidor); `ApplicationResponse.sentSnapshot` trae solo las fechas. `Cache-Control: private, no-store`.
- **Retención.** 180 días desde el cierre (*Aceptada*, *Rechazada* o *Retirada*): `npm run sent-snapshots:purge` simula por defecto y `-- --apply` vacía el documento con un `UPDATE` que no mueve `updatedAt`.
- **Panel.** **Idioma de lo enviado** al elegir *Postulada*, la línea de la versión enviada en el diálogo, **Ver versión enviada** en el menú de la fila y el diálogo «Versión enviada — <empresa>» con los cambios por sección y **Descargar lo enviado**.
- **Auditoría y manual.** `a11y:check` suma `admin-version-enviada` (cero escrituras); manual con TC-68 y B15 al día y la captura `tc68-version-enviada` nueva.

## Update — Diciembre 2026 (`add-intake-smart-defaults`)

Crear desde una vacante con mejores valores por defecto. Suma una ruta de lectura y un campo opcional al contrato (aditivos) y **una migración aditiva** (`add_curated_profile_source_job_posting`); sin dependencias.

- **API.** `GET /api/admin/curated-profiles/base-candidates?jobPostingId=` devuelve hasta 3 perfiles base (no archivados, con `filterTags` y al menos un tag en común, por coincidencias, proporción y slug); `POST …/from-job-posting` acepta `baseProfileId` (400 «El perfil base ya no existe») y copia selección manual, tema, diseño y secciones del perfil base. El borrador sigue siendo `PRIVATE`, no enumerado y sin token. El DTO de admin suma `sourceJobPostingId`.
- **Slug neutro.** `suggestedSlugBase` y el slug por defecto salen del puesto y los tags, sin el nombre de la empresa (`neutralSlugBase`); `computeTagCoverage` pasó a `shared/domain`.
- **Vínculo.** `CuratedProfile.sourceJobPostingId` (nula, inmutable, solo por el panel; clave foránea `SET NULL`): borrar la vacante conserva los perfiles y las postulaciones sin el vínculo. Los perfiles que ya existían quedan sin vínculo.
- **Panel.** Grupo «Punto de partida» con **Empezar de cero**, aviso si el slug nombra a la empresa, «Perfiles creados desde esta vacante», «Creado desde la vacante» en Publicación y `&perfil=` / `&vacante=` en **Registrar postulación**.
- **Auditoría y manual.** `a11y:check` espera el grupo «Punto de partida» en `admin-desde-vacante-analisis` (cero escrituras); manual con TC-67, B12 y B17 al día y la captura `bo-desde-vacante` regenerada.

## Update — Diciembre 2026 (`add-dashboard-profile-filter`)

Dashboard por perfil y bloque «Actividad» en Publicación. Suma `profileId` y `previous` al contrato de `GET /api/admin/analytics/views` (aditivo); **sin migraciones**, sin dependencias y sin tocar el arranque público.

- **API.** `profileId` opcional limita todo el agregado (también `byKind`, `byShareLink`, `bySource`) a un perfil; 404 si no existe, 200 con un perfil archivado y 400 por rango invertido antes que el 404. `previous {from, to, total}` es el período inmediatamente anterior de la misma longitud (`previousRange`, función pura) y solo cuenta visitas de personas. `byProfile` suma `profileId` por fila.
- **Arquitectura.** `ViewScope` y `ProfileRef` en el puerto de visitas, con `countHuman` y `findProfileRef`; el caso de uso sigue siendo uno solo y lee todo en un único `Promise.all`.
- **Panel.** Selector **Perfil** y `?perfil=` (conserva `?dias=`), franja «Mostrando solo <slug>», **Solo este** en Por perfil, comparación sin porcentajes, y bloque **Actividad · últimos 30 días** en Publicación con la misma clave de consulta que el Dashboard filtrado. La cifra de 30 días coincide con `humanViews30d` de «Antes de publicar» (hay un test e2e).
- **Defecto corregido.** Los botones «Copiar link» y «Revocar» de Enlaces de seguimiento heredaban el color atenuado de la fila y no llegaban a 4,5:1; lo encontró la entrada nueva de `a11y:check`.
- **Auditoría y manual.** `a11y:check` suma `admin-dashboard-perfil` y `admin-builder-actividad`; manual con TC-66, B2 y B12 al día, las capturas `tc66-dashboard-perfil` y `tc66-actividad` nuevas y `tc18-dashboard` regenerada.

## Update — Diciembre 2026 (`add-curated-profile-health`)

Salud del perfil curado «Antes de publicar»: dos rutas de lectura nuevas en el módulo `cv-consistency`, el semáforo en Perfiles, el bloque en Publicación y el contador en Revisión. Suma dos rutas y esquemas al contrato (`CuratedProfileHealth*`); **sin migraciones**, sin dependencias y sin tocar la ruta pública, el head, el sitemap ni el JSON Resume (el arranque público no cambia: 151,2 KB gzip).

- **API.** `GET /api/admin/consistency/curated-profiles` (nivel y conteos de todos) y `GET /api/admin/consistency/curated-profiles/{id}` (chequeos, faltantes ES/EN, visitas humanas de 30 días y enlaces activos), con `?locale=`, JWT, `no-store` y sin escribir ni registrar visitas. La salud es la Revisión (`buildCvReport`) filtrada por lo que el perfil muestra, más `section.single-item` (aviso) y `section.empty` (sugerencia), que solo existen acá. Niveles: `error`, `warning`, `ok` (las sugerencias no lo cambian) y `archived` sin chequeos.
- **Arquitectura.** Los casos de uso `GetCuratedProfileHealth` y `ListCuratedProfileHealth` viven en `cv-consistency` y leen por el puerto `CURATED_PROFILE_INSPECTOR` (adaptador en `curated-profile`, con una sola lectura de las fuentes del `CuratedProfileComposer`, ahora dividido en `loadSources` y `composeFrom`). `LoadCvContent` centraliza la lectura que comparten la Revisión y la salud. Tres reglas nuevas en `architecture.spec.ts` (D15). `HOME_SLUG` pasó al dominio para que `cv-consistency` no importe `application/` de otro módulo.
- **Ventana de visitas.** `humanViews30d` cuenta 30 días calendario UTC con hoy incluido (la ventana del Dashboard), distinta de la del perfil frío de `curated.no-recent-views` (los últimos 30 días corridos), que no cambia.
- **Panel.** `HealthBadge` en cada fila no archivada (una sola petición), `HealthPanel` en la pestaña Publicación (Errores, Avisos y Sugerencias, faltantes por idioma, nota de lo guardado, **Reintentar**) y contador de errores más avisos junto a **Revisión**, en la barra y en el menú móvil. `invalidate()` pasó a un solo helper que refresca la revisión y la salud tras cualquier escritura de contenido; `issueHref` lleva cada hallazgo de perfil curado a su pestaña (`?tab=`).
- **Auditoría y manual.** `a11y:check` suma `admin-builder-salud` (con un tag sin coincidencias que el script agrega a `ejemplo-dirigido`, sin otras escrituras) y espera el semáforo en `admin-perfiles`; manual con TC-65, B8, B12 y B16 al día, la captura `tc65-antes-de-publicar` nueva y `tc12a-perfiles-lista` y `bo-revision` regeneradas.

## Update — Diciembre 2026 (`add-tag-autocomplete`)

Autocompletado de tags en el panel, solo en el frontend (sin cambios de contrato, de base, de dependencias ni de tokens; el arranque público no cambia: 151,2 KB gzip).

- **Vocabulario.** `buildTagVocabulary`, `suggestTags`, `findExistingTag` y `describeTagEvidence` (puros, en `shared/tags/`) arman, con las cinco listas que el panel ya pide, los tags de experiencias, skills, proyectos, repositorios y de los `filterTags` de los perfiles no archivados, con cuántos ítems (y cuántos visibles) y perfiles los usan. `tagUniverse` se mudó ahí y se re-exporta desde `profile-draft.ts`.
- **Campo.** `TagComboboxField`: combobox de la APG (`aria-expanded`, `aria-activedescendant`, lista de hasta 8 en el mismo árbol, sin dependencias) para **Tags** de experiencias, skills, proyectos y repositorios y **Tags de filtrado** del constructor. Lo escrito que ya existe salvo mayúsculas se agrega con la forma existente; las marcas «tag nuevo: no lo usa ningún perfil», «ningún perfil lo filtra», «ningún ítem lo usa» y «solo en ítems ocultos» son texto visible dentro del nombre accesible. Si una lista falla, el campo agrega lo escrito, sin sugerencias.
- **Escape.** `DialogContent` evita el descarte cuando el origen es un combobox expandido: el primer Escape cierra la lista y el segundo, el diálogo. Ctrl/Cmd+S sigue guardando con la lista abierta.
- **Auditoría y manual.** `a11y:check` suma `admin-tags-combobox` (lista abierta, `aria-activedescendant`, recorrido de Escape, cero escrituras; falla si se quita el `preventDefault` de `DialogContent`); manual con TC-64, B4, B5, B7 y B10 al día y las capturas `tc64-tags-sugerencias` y `tc64-tag-nuevo` nuevas.

## Update — Diciembre 2026 (`add-application-follow-up`)

Seguimiento de postulaciones: próxima acción, postulaciones estancadas y «Para hacer hoy». Suma campos al contrato (`nextActionAt` y `stale` en `ApplicationResponse`, `nextActionAt` en el alta y la edición, el código `curated.no-recent-views` en `CvIssueCode`) y una migración aditiva (`add_application_next_action`); no agrega rutas.

- **Base.** `Application.nextActionAt` (`DATE`, nula): las filas existentes quedan intactas y sin próxima acción.
- **Backend.** `validateNextActionAt` (solo estados en curso, hasta 365 días adelante, el pasado se admite) y `isStale` (umbrales de 7, 14, 10 y 5 días) son servicios puros del dominio; pasar a un estado cerrado vacía la próxima acción y `stale` sale calculado con el reloj del servidor (`CLOCK`). La regla `curated.no-recent-views` (sugerencia, 30 días, solo visitas de persona, perfiles públicos, listados, no archivados y no el base) usa el puerto de visitas de `analytics` por token y corre solo en la **Revisión**: `cv:lint` sigue con las 14 reglas de contenido.
- **Frontend.** Campo **Próxima acción** en el diálogo, columna **Seguimiento** (Hoy, Vencida, **Estancada** y «La abrieron…»), bloque **Para hacer hoy**, filtro `?seguimiento=` y menú de la fila (**Seguimiento de …**) para cambiar de estado y agendar sin abrir el diálogo. «Para hoy» se decide con el día local del navegador.
- **Auditoría y manual.** `a11y:check` suma `admin-postulaciones-seguimiento` (menú abierto, cero escrituras) y deja una próxima acción de hoy en la postulación de ejemplo; manual con TC-63, B15 y B16 («Las 15 reglas») al día, y las capturas `tc63-para-hacer-hoy` y `bo-postulaciones` regeneradas.
- **Despliegue.** Las migraciones de la 1.0.0 pasan de 16 a 17 (`docs/DEPLOY.md`, `docs/DEPLOY-RAILWAY.md` y `docs/DEPLOY-ARCHITECTURE.md`).

## Update — Diciembre 2026 (`add-application-from-job-posting`)

Postulación registrada en un paso desde la vacante o desde Publicación. Suma una ruta al contrato (`POST /api/admin/applications/register`) y una migración aditiva (`add_application_job_posting`); no toca los tokens de diseño ni la ruta pública.

- **Base.** `Application.jobPostingId` (clave foránea `SET NULL`: borrar la vacante conserva la postulación) y `Application.registrationKey` (`@unique`, nulas): las filas existentes quedan intactas. Son 16 migraciones.
- **Backend.** `RegisterApplicationUseCase` crea la postulación `DRAFT` y, si se pide, su enlace de seguimiento por el puerto `SHARE_LINK_ISSUER` de `curated-profile` (el módulo no importa `job-posting` ni escribe en `ShareLink`: lo comprueba `architecture.spec.ts`). Es idempotente por `registrationKey` (201 la primera vez, 200 después), reanuda una fila sin enlace y compensa borrando la postulación si el enlace falla; un mutex por clave dentro del proceso evita dos enlaces en una carrera. El alta y el `PATCH` manuales rechazan `jobPostingId` (400) y las respuestas traen `jobPosting {id, title}`.
- **Frontend.** **Registrar postulación** en el resumen de la vacante y en **Publicación**; el diálogo se precarga desde `?nueva=1&vacante=&perfil=`, ofrece **Crear enlace de seguimiento** y termina en el paso **Listo** con **Copiar enlace**. La edición enlaza a la vacante de origen.
- **Auditoría y manual.** `a11y:check` suma `admin-registrar-postulacion` (cero escrituras); manual con TC-62, B12, B15 y B17 al día y la captura `tc62-registrar-postulacion` nueva.

## Update — Diciembre 2026 (`add-safe-delete-with-impact`)

Borrado que dice qué se pierde, solo en el frontend (sin cambios de contrato, de base ni de tokens; el arranque público no cambia).

- **Impacto.** `computeDeleteImpact` cruza los ids con `includeIds` y `excludeIds` de `GET /api/admin/curated-profiles` (pedido al abrir el diálogo, sin caché): el diálogo de Experiencias, Skills, Formación, Proyectos y Repositorios dice qué perfiles curados lo incluyen o lo excluyen a mano, las referencias que quedan huérfanas y que deja de verse donde entraba por sus tags. La categoría de Skills muestra la cascada en el botón («Borrar categoría y sus N skills»).
- **Perfiles.** El diálogo detalla las visitas, los enlaces de seguimiento activos y las postulaciones que quedan sin perfil vinculado (omite lo que vale cero) y ofrece **Archivar en su lugar**.
- **Alternativas.** **Ocultar en su lugar** (un `PATCH` con solo `visible`) donde el ítem tiene visibilidad.
- **Menú «Más».** **Borrar** (y **Duplicar** en Perfiles) pasan a un menú **Más acciones de …** no modal; el diálogo se abre al cerrarse el menú y, al borrar, el foco pasa al **Más** de la fila siguiente.
- **Auditoría y manual.** `a11y:check` suma `admin-menu-mas` y `admin-borrar-con-impacto` (cero escrituras) y abre `admin-confirm-destructive` desde «Más»; manual con TC-61, B4 a B8, TC-21 y TC-56 al día, dos capturas nuevas y ocho regeneradas.

## Update — Diciembre 2026 (`add-inline-visibility-and-reorder`)

Visibilidad y orden desde la fila en las seis pantallas de contenido del panel. Suma ocho rutas `PUT …/order` al contrato (schema nuevo `ReorderDto`); no toca la base ni los tokens de diseño y el arranque público no cambia.

- **Backend.** Ocho `PUT` de orden (experiencias, educación, certificaciones, proyectos, enlaces sociales, repositorios, categorías de skills y las skills de una categoría), cada uno con su `Reorder*UseCase`: la lista de ids debe ser una permutación exacta de las filas actuales (`checkExactPermutation`, `ReorderMismatchError` → 422), sin ids en el mensaje, y se aplica en una transacción (si una fila falta, nada cambia). Responden 204; el cuerpo lo valida `ReorderDto` (400).
- **Visibilidad.** Cada fila trae el interruptor **Visible en el portafolio** (un `PATCH` con solo `visible`, optimista, con vuelta atrás y aviso si falla). En Experiencias, una fila que sale del filtro al ocultarla pasa el foco al interruptor de la siguiente.
- **Modo mover.** **Mover** con flechas (en las skills, también izquierda y derecha), Inicio, Fin, Enter o **Listo** para guardar y Escape, **Cancelar**, Tab hacia fuera o un clic afuera para cancelar; anuncios en un `role="status"`; una sola fila a la vez; un solo `PUT` por movimiento, optimista y con vuelta atrás; mientras hay un `PUT` en vuelo los **Mover** se bloquean; con la sesión vencida el `PUT` se retiene y se reenvía una vez (change `add-admin-session-reauth`).
- **Experiencias.** El orden público sigue siendo cronológico: una leyenda lo explica y **Mover** solo aparece entre las que empiezan el mismo mes; con una búsqueda o un filtro no hay **Mover**.
- **Auditoría y manual.** `a11y:check` suma `admin-mover-item` (cero escrituras); manual con TC-60 y B4 a B7 al día, la captura `tc60-mover-item` nueva y cuatro regeneradas.

## Update — Diciembre 2026 (`add-admin-session-reauth`)

Reautenticación en el lugar cuando vence la sesión del panel. Suma un campo al contrato (`expiresAt` en `GET /api/auth/me`, schema nuevo `CurrentAdminResponse`) y no toca la base ni los tokens de diseño; el arranque público no cambia.

- **Backend.** `GET /api/auth/me` devuelve `id`, `email`, `name` y `expiresAt` (ISO 8601, del `exp` del token): nunca `sv`, `iat` ni el token. `parseSessionExpiry` (dominio) y `GetCurrentAdminUseCase` rechazan con `SessionRevokedError` un token sin `exp` válido. No hay `/api/auth/refresh` ni renovación deslizante (P2 del owner).
- **Reautenticación.** Con la sesión vencida el panel abre el `alertdialog` **Tu sesión venció** sin desmontar la pantalla (lo escrito queda como estaba). Un middleware de `openapi-fetch` retiene los `PATCH` y `PUT` a `/api/admin/*` que responden 401 y los reenvía **una sola vez** al volver a entrar; los `POST` y los `DELETE` no se reenvían y la franja dice «N acciones no se completaron: volvé a hacerlas». Las dos rutas de `preview` se reintentan (son lecturas). Si entra otra cuenta, vuelve al Dashboard.
- **Aviso.** Desde 5 minutos antes del vencimiento una franja avisa «Tu sesión vence a las HH:MM» con **Renovar sesión**; sin cuenta regresiva, reprogramada con `setTimeout` y al volver a la pestaña. Cambiar la contraseña la reprograma con el vencimiento nuevo.
- **Borrador.** **Ir al login** guarda una copia del borrador del constructor solo en memoria (sin `localStorage` ni `sessionStorage`) y la ficha ofrece **Recuperar / Descartar**, con aviso si el perfil cambió después; una recarga o cerrar sesión la borran.
- **Auditoría y manual.** `a11y:check` suma `admin-sesion-por-vencer` (franja y cuadro, sin enviar ningún login) y `manual:capture` las capturas `tc59-sesion-por-vencer` y `tc59-reautenticar` con la misma interceptación de `/me`; manual con TC-59 y B1, B9, B14, § 8 y el glosario al día.

## Update — Diciembre 2026 (`add-builder-action-bar-and-preview-modes`)

Barra de acciones, Ctrl/Cmd+S y modos de la vista previa del constructor, solo en el frontend (sin cambios de contrato ni de tokens; el arranque público crece 53 bytes gzip, dentro del límite de 500).

- **Barra fija y atajo.** El constructor guarda desde una `StickyActionBar` (**Volver** y **Guardar**, deshabilitado sin cambios) y con **Ctrl/Cmd+S**, que valen también en la Portada y en los diez formularios en diálogo. `SaveShortcutProvider` mantiene una pila de registros: solo el último montado (el diálogo sobre la pantalla) atiende la tecla, la tecla se intercepta siempre que haya un registro (el navegador no abre «Guardar como») y se ignora con un aviso de cambios sin guardar abierto. Un candado evita guardados duplicados y un 409 deja el perfil con cambios.
- **Vista previa fija.** Desde 1280 px queda a la derecha mientras se baja por el editor; por debajo, un conmutador **Editar / Vista previa** (`SegmentedControl`) muestra una columna por vez.
- **Modos de la vista previa.** `?vista=escritorio|movil|impresion` y `?papel=a4|carta`: **Móvil** es un `iframe` sin `src` de 375 × 812 px (con los estilos del panel copiados, en modo estándar, sin animaciones de entrada dentro del marco y escalado para entrar); **Impresión** reutiliza `PrintableSheet` con `presentation="screen"` sobre una hoja A4 o Carta, con «Fin de la página 1» y un aviso de una hoja que es un **cálculo aproximado** (`print:check` sigue mandando). Cambiar de modo no pide nada al servidor.
- **Auditoría y manual.** `a11y:check` suma `admin-builder-movil` (con axe dentro del marco) y `admin-builder-impresion`; el lienzo desplazable es alcanzable con el teclado. Manual con TC-58 y B3, B4 a B7, B9, B12, B13 y B15 al día, dos capturas nuevas y las del constructor regeneradas.

## Update — Diciembre 2026 (`add-admin-list-toolbar`)

Búsqueda, filtros y agrupación en la URL de los listados del panel, solo en el frontend (sin cambios de contrato, tokens ni del arranque público; filtrado en el cliente).

- **Búsqueda común.** `?q=` en Perfiles, Skills, Experiencias y Postulaciones, sin distinguir mayúsculas ni tildes y por subcadena (`foldText` y `matchesQuery`); la pestaña Selección del constructor conserva su criterio. Un campo con copia local (`useSearchParamText`) no pierde teclas y escribe con `replace`.
- **Perfiles.** Los archivados quedan ocultos por defecto (**Mostrar**: `?estado=activos|archivados|todos`), con el conteo «Mostrando 8 de 9 perfiles»; el interruptor **Agrupar por tipo de rol** (`?agrupar=rol`) separa la lista en grupos con su encabezado.
- **Skills y Experiencias.** Skills busca por nombre; Experiencias por empresa, rol, tags y tecnologías, con **Mostrar** (`?estado=todas|visibles|ocultas`) y `?editar=` que abre el diálogo aunque el ítem quede fuera del filtro.
- **Postulaciones.** `?q=` filtra por empresa o puesto sobre lo que devolvió la API; **Estado** pasa al `Select` compartido y deja de pisar los demás parámetros. **Exportar CSV** sigue saliendo por estado.
- **Sin resultados.** «Ningún resultado» con **Limpiar filtros** (una sola escritura de la URL), distinto del estado de lista vacía.
- **Auditoría y manual.** `a11y:check` suma `admin-perfiles-agrupados` y `admin-skills-sin-resultados`; manual con TC-57 y B4, B5, B8 y B15 al día.

## Update — Diciembre 2026 (`add-admin-ui-kit`)

Kit compartido del panel sobre los tokens actuales, solo en el frontend (sin cambios de contrato, tokens ni del arranque público).

- **`IconButton`.** Exige `label` (nombre accesible) y lo muestra en un globo al recibir foco o el puntero; reemplaza los 30 botones de solo ícono del panel. Un test de código fuente impide volver a escribir un `<Button size="icon…">`.
- **`StatusBadge`.** Insignia con ícono y texto y un tono cerrado (`muted`, `brand`, `brand-2`, `success`, `danger`) en Postulaciones (siete estados), Integraciones, IA, enlaces de seguimiento y «Actual» en Experiencias.
- **`ConfirmDialog` con tono.** `tone` es obligatorio: las 18 confirmaciones declaran `destructive` (ícono de advertencia y botón rojo) o `neutral` (Duplicar, Archivar y Probar la conexión). El foco inicial sigue en **Cancelar**.
- **`StickyActionBar`.** Barra fija al pie con «Cambios sin guardar» y **Guardar**; Portada la adopta y los avisos suben para no taparla.
- **`ListToolbar`.** Búsqueda y filtros presentacional y controlada, sin cablear: la usa el change `add-admin-list-toolbar`.
- **Auditoría y manual.** `a11y:check` suma `admin-confirm-destructive` y `admin-icon-tooltip`; manual con TC-56 y B3, B4, B5, B15 y B18 al día.

## Update — Diciembre 2026 (`fix-admin-quick-frictions`)

Siete fricciones del panel que no pedían backend, resueltas solo en el frontend (sin cambios de contrato ni del arranque público).

- **Pantalla inexistente.** Una dirección de `/admin/*` que no es ninguna pantalla muestra «Esta pantalla no existe» con **Ir al Dashboard**, con la barra del panel y sin reescribir la URL. Un perfil que no existe en el constructor dice «Ese perfil no existe» con **Volver a perfiles** (antes un botón **Reintentar** que navegaba); el error real de la lista conserva **Reintentar**.
- **Skills.** El diálogo de skill trae un selector **Categoría**: moverla envía `categoryId` en el `PATCH` (el alta usa la ruta de la categoría elegida y nunca lo manda). Categoría y skill pasan a React Hook Form + Zod con mensajes en línea (`aria-invalid`, `aria-describedby`, foco al primer error) y «sucio» medido sobre el cuerpo; `LocalizedField` liga su error a los dos controles.
- **Estado de la vista en la URL.** `?tab=` en el constructor y `?dias=` en el Dashboard (`useViewParam`, con lista blanca, `replace` y sin ensuciar el borrador).
- **Secciones en español.** La lista de la pestaña Diseño muestra Encabezado, Estadísticas, Experiencia, Skills… y los controles se leen «Mostrar Experiencia».
- **Menú Cuenta.** Muestra el nombre y el email del administrador y reúne **Cuenta y contraseña** y **Cerrar sesión**; se retira el `span` oculto y el botón suelto.
- **Estados vacíos con su acción.** Experiencias, Skills, Formación, Proyectos, Portada (idiomas), Perfiles y Postulaciones traen el mismo botón de alta que el encabezado; Postulaciones con un filtro sin resultados ofrece **Ver todas**.
- **Auditoría y manual.** `a11y:check` suma `admin-404`, `admin-skills-error` y `admin-builder-diseno`; manual con TC-55 y B1, B2, B5, B9, B11 y B14 al día.

## Update — Noviembre 2026 (`migrate-railway-iac`)

La configuración de Railway pasa de Config as Code a infraestructura como código. Railway deprecó Config as Code: los servicios nuevos no pueden usarlo y los archivos `railway.json` dejan de leerse el 2026-12-01, antes del primer deploy.

- **`.railway/railway.ts`.** Declara el entorno `production`: la base `Postgres` (imagen 18 del helper de IaC), `api` (Railpack, build con `prisma generate`, pre-deploy `prisma migrate deploy`, healthcheck y drenaje) y `web` (Dockerfile, `PORT`, `API_ORIGIN` derivado de `api` y el dominio `mjsaavedra.is-a.dev` desde el primer `apply`). Fuente en `main` con *Wait for CI*. Los secretos (`JWT_SECRET`, `ANALYTICS_SALT`) van con `preserve()`: su valor se carga por CLI antes del primer `plan`. Paquete propio con versiones exactas (`railway` 3.17.0, `typescript` 5.9.3).
- **Test sin red.** `.railway/railway.test.ts` (`node --test`) comprueba que el archivo siga alineado con `backend/package.json`, el Dockerfile, el Caddyfile, el dominio y los secretos, y que la imagen de Postgres termine en `:18`.
- **CI.** Job `railway-iac` (*Infra · IaC de Railway (sin red)*): `npm ci`, typecheck y test, sin token ni llamadas a Railway. Los jobs con Postgres (`backend-e2e` y `web-quality`) pasan a `postgres:18-alpine`, la misma versión mayor que producción.
- **Retirados** `backend/railway.json` y `frontend/railway.json`.
- **Guías.** `docs/DEPLOY-RAILWAY.md` (primer apply con `api` vacío y secretos sellados, tabla «Qué va por IaC, por CLI y por panel»), `DEPLOY.md`, `DEPLOY-ARCHITECTURE.md` y `RELEASE-1.0.0-CHECKLIST.md`, alineadas con el flujo `railway config plan` → `apply`. Sin cambios en `backend/src`, `frontend/src`, el Dockerfile ni el Caddyfile.

## Update — Noviembre 2026 (`prepare-deploy-1-0-0`)

Último endurecimiento antes del primer deploy (1.0.0) y guías de deploy alineadas con el código (28 discrepancias de la revisión del 2026-11-18).

- **Arranque en producción.** `ANALYTICS_SALT` es obligatoria, de 32 caracteres o más y distinta de `JWT_SECRET` y de toda clave de `INTEGRATIONS_KEYS`; `FRONTEND_URL` tiene que ser un origen (sin barra final, ruta, query ni credenciales) en todos los entornos. Los mensajes nombran la variable y no imprimen el valor.
- **`admin:bootstrap`.** Con `NODE_ENV=production` rechaza, sin tocar la base, la contraseña de `.env.example` y las de menos de 12 caracteres.
- **`job-postings:purge`.** Simula por defecto y escribe con `-- --apply`, como `views:reclassify` y `ai-runs:purge`. Sin servicio cron: purga perezosa más una corrida mensual a mano.
- **Guías.** `docs/DEPLOY-RAILWAY.md`, `DEPLOY.md` y `DEPLOY-ARCHITECTURE.md`: las 15 migraciones, renombre de servicios a `api` y `web`, `FRONTEND_URL` final desde el primer deploy, tabla completa de variables por servicio, spend limits de 12 y 5 USD, GitHub e IA en una fase posterior y un «Checklist de la 1.0.0» con vuelta atrás y respaldos.

## Update — Noviembre 2026 (`add-ai-foundation`)

La base de IA de la Fase 2.0, sin ninguna feature para el usuario: un puerto hacia el modelo, un tope mensual que no se puede pasar, el registro de cada corrida, una frontera de datos con su prueba de lista negra y evals que corren en el CI sin red ni clave. Con `AI_ENABLED=false` (el default) la app funciona exactamente igual que antes.

- **Módulo `ai`.** `LlmPort` con adaptadores `anthropic` (SDK oficial `@anthropic-ai/sdk` 1.9.0, el único archivo que lo importa), `fake` (ocho escenarios, prohibido en producción), `disabled` y de cassettes. Modelos por tarea declarados en código (Haiku 5.5 por defecto, Sonnet 5.5 si una eval lo justifica; Opus fuera del registro), thinking apagado según el modelo, salida validada con Zod y revisión de `stop_reason` antes de leer el contenido. Sin `temperature`, `top_p`, `top_k`, prefill ni `tool_choice` forzado.
- **Presupuesto.** `AiBudgetMonth` y `AiRun` (migración aditiva `add_ai_foundation`): dinero en micro-USD enteros, reserva del peor caso con un `UPDATE` condicional atómico (probado con 20 reservas concurrentes contra Postgres), conciliación con el `usage`, timeout que imputa la reserva entera, reservas huérfanas que vencen y bloqueo del mes si Anthropic corta por su spend limit. La llamada facturable no se reintenta; el conteo de tokens (gratis) sí.
- **Clasificador de errores.** `ProviderFailure`, `classifyAnthropicError` y `sanitizeFailure` pasan a `shared/domain/provider-failure`; el 400 de la Console reconoce el texto confirmado («You have reached your specified … API usage limits») y el 429 `ramp_limit_exceeded` no cuenta como presupuesto.
- **Frontera de datos.** Constructores con lista blanca, guardián en `application` (claves y valores prohibidos, redacción de emails y teléfonos del texto libre) y tres capas de pruebas, incluida la lista negra por tarea sobre `docs/examples/`. Caché por hash y prompts versionados con su SHA-256 verificado.
- **Ruta pública aislada.** Reglas de arquitectura (el SDK solo en su adaptador; la ruta pública no importa `ai`; `ai` solo escribe `AiRun` y `AiBudgetMonth`), semáforo por proceso, timeouts y un e2e con una llamada lenta en curso.
- **Evals.** Cassettes en `backend/test/fixtures/ai/` dentro de `npm test`; `npm run ai:eval` a demanda con un presupuesto en memoria, que se niega (código 2, sin gastar) sin `AI_EVAL_API_KEY` —la clave de un workspace aparte con spend limit de 5 USD y 2 USD por corrida, que no es la de la app—, sin `AI_EVAL_ALLOW_SPEND=1` o con las reservas por encima del tope, y que redacta los secretos al grabar.
- **Retención.** `npm run ai-runs:purge` deja en nulo la salida de las corridas de más de 180 días (simulación por defecto).
- **Panel.** Bloque **Inteligencia artificial** al final de `/admin/integraciones` (sin ítem en la barra): estado por texto, gasto del mes contra el tope, corte del proveedor, corridas recientes y **Probar conexión** con confirmación; aviso en el Dashboard cuando se alcanzó el tope. `GET /api/admin/ai/usage` y `POST /api/admin/ai/smoke`.
- **Docs.** `docs/MANUAL.md` e `index.html` (TC-54, B18 y glosario), `docs/DEPLOY-RAILWAY.md` (dos workspaces, spend limits, variables y vuelta atrás), `docs/ARCHITECTURE.md` y `backend/.env.example`. Contrato: `openapi.json` y `api.d.ts` regenerados.

## Update — Noviembre 2026 (`polish-pre-deploy-cleanup`)

Limpieza antes del Deploy 1.0.0: una columna que nadie leía, una cabecera duplicada y dos tablas del Dashboard que el teclado no alcanzaba en el celular.

- **Se retira `FeaturedRepository.stars`.** Migración `retire_featured_repository_stars` (`DROP COLUMN`, destructiva), probada con filas de `stars` no nulas y con el rollback por SQL. El seed olvida la clave: un archivo anterior con `stars` carga igual y no la escribe. Sin cambios de contrato (`openapi.json` y `api.d.ts` idénticos). Comprobación previa, respaldo y rollback en `docs/DEPLOY.md`.
- **Una sola línea `Cache-Control` por respuesta.** La regla de Caddy pasa a `header @noCache ?Cache-Control "no-cache"`: es el valor por defecto y no se suma al de la API. El HTML, `/profile-prefetch.js` y las rutas de la API sin política siguen con `no-cache`; las que traen la suya (`no-store` del panel, `private, no-store` del `resume.json` protegido) salen solas. El paso de Caddy del job `web-quality` cuenta las líneas de cinco respuestas y un test de Vitest exige el `?` en el `Caddyfile`.
- **Tablas del Dashboard alcanzables con teclado.** `Table` acepta `regionLabel`; **Por enlace** y **Por portal** pasan a ser regiones con nombre y foco (como **Visitas por día**), así que a 375 px se desplazan con las flechas y axe ya no marca `scrollable-region-focusable`. Las demás tablas del panel no cambian.
- **`a11y:check` ve esas tablas con filas.** Antes del panel crea (una vez, por la API) un enlace de seguimiento con etiqueta larga en el perfil `all` y registra desde Node visitas de persona con `?via=` y `?src=`; la entrada nueva `admin-dashboard-tablas` exige filas en las dos tablas y, en móvil, que la de **Por enlace** desborde. La prueba negativa con el `Table` anterior reporta la violación.
- **Docs.** `docs/MANUAL.md` e `index.html` (TC-53 y B2), `docs/DEPLOY.md`, `docs/DATA-POPULATION.md` § 12 y `docs/ARCHITECTURE.md`.

## Update — Noviembre 2026 (`add-github-code-evidence`)

Los repositorios destacados dicen cuántas stars tienen, en qué lenguajes están escritos y cuándo se verificaron, sin que la ruta pública dependa de GitHub.

- **Proveedor `github`.** Entrada del catálogo de integraciones, permitido en producción, con `GITHUB_SYNC_TOKEN` opcional (si está, manda sobre la credencial del panel) y `GITHUB_TRANSPORT` (`http` o `fixture`; `fixture` prohibido en producción). La URL base `https://api.github.com` es fija.
- **Conector en serie.** `GET /repos/{owner}/{repo}` y `/languages` por repositorio, siempre con `Authorization` y `If-None-Match` (un `304` autorizado no gasta cuota), hasta 50 repositorios por trabajo, timeout de 15 s por petición, cuerpo de hasta 512 KiB y redirecciones solo dentro de `api.github.com`. Reserva de cuota (con 50 peticiones o menos el trabajo se pausa hasta el reinicio), 401 como fallo permanente, límite secundario con espera de un minuto, y 404, 403 y 451 como estado de **un** repositorio sin frenar a los demás. Snapshots reducidos a una lista blanca de campos.
- **Tabla `RepositoryEvidence`.** Migración aditiva `add_github_code_evidence` (un tipo y una tabla, sin tocar las existentes). La escribe solo el conector; `featured-repository` la lee. Lo curado a mano no se sobrescribe y el lenguaje manual manda sobre el de GitHub.
- **Vista pública.** La tarjeta suma stars (desde 1), hasta 3 lenguajes con porcentaje, hasta 5 topics sin repetir tecnologías, «Archivado», el mes del último cambio y «Verificado en GitHub el…» (ES/EN); sin evidencia válida queda igual que antes. El PDF no cambia y el JSON Resume solo usa el lenguaje efectivo.
- **Panel.** Cada repositorio de `/admin/proyectos` muestra su estado de verificación, el diálogo la descripción de GitHub de solo lectura y el lenguaje de GitHub como placeholder, y el bloque avisa con el enlace **Ver integraciones** si la última sincronización falló. Sin ítem nuevo en la barra. Con el token vencido el sitio sigue mostrando los últimos datos con su fecha.
- **Pruebas sin red.** Transporte de fixtures (`backend/test/fixtures/github`, cuenta ficticia), un servidor HTTP en `127.0.0.1` para el transporte real y e2e de las dos corridas, el 304, el token vencido y la ausencia de peticiones desde la ruta pública. Regla de arquitectura: solo el almacén del conector escribe la evidencia.
- **Docs.** `docs/MANUAL.md` e `index.html` (TC-52, B7, B18, glosario; las capturas `tc52-*` y `bo-integraciones-github*`), `docs/DEPLOY.md` y `docs/DEPLOY-RAILWAY.md` (cómo crear el token fine-grained, dónde cargarlo y qué hacer al vencer), `docs/ARCHITECTURE.md`, `docs/DATA-POPULATION.md` § 10 y `backend/.env.example`. Las dos pantallas «B17» del manual se separan: **Integraciones pasa a B18**. Contrato: `openapi.json` y `api.d.ts` regenerados.

## Update — Noviembre 2026 (`raise-manual-images-cap`)

- **Tope del total de imágenes del manual en 8 MB.** `npm run manual:check` admitía hasta 4 MB y las 55 capturas ya sumaban 3,99 MB: para fusionar `add-job-posting-intake` hubo que recomprimir tres. El tope por imagen (150 KB) y el de `index.html` (1 MB) no cambian, y el mensaje de error toma el valor de la constante.

## Update — Noviembre 2026 (`add-job-posting-intake`)

De una vacante a un borrador de perfil curado, sin IA: se importa una URL o un texto, se cruza con los tags reales del owner y se crea un borrador privado.

- **Módulo `job-posting`.** Entidad `JobPosting` (migración aditiva: dos enums, una tabla y tres índices, sin relaciones), casos de uso de importar, listar, leer, borrar y sugerir, y `JobPostingReader` como único puerto que `curated-profile` consume. Reglas de arquitectura en `test/architecture.spec.ts`: `job-posting` no importa `curated-profile` ni escribe `CuratedProfile`, y `curated-profile` solo importa su puerto.
- **Fuentes.** Greenhouse, Lever y Ashby por la API pública de su tablero (hosts fijos), respaldo JSON-LD `JobPosting` para cualquier página https pública y texto pegado con extracción determinística (modalidad, tipo de empleo, idioma, título). La variante EU de Greenhouse no figura en su documentación y cae al respaldo.
- **Portales cerrados.** Lista versionada (LinkedIn, Indeed, Glassdoor, Wellfound, Computrabajo, Bumeran, Laborum, ZonaJobs, Workana, Upwork, Torre, Get on Board y agregadores): 422 sin DNS ni petición, también en cada redirect.
- **Guarda contra SSRF.** Política de URL (solo `https`, puerto 443, sin usuario ni IP literales ni nombres locales), `SafeHttpClient` con la IP validada como la del socket, rechazo de direcciones privadas, loopback, link-local, CGNAT, ULA, NAT64, 6to4 e IPv4 mapeadas, redirects a mano (máximo 3, cada salto revalidado), tope de tamaño tras descomprimir, plazo de 10 s y sin credenciales salientes. Sin dependencias nuevas.
- **Cobertura y borrador.** `computeTagCoverage` y el vocabulario de tags (`shared/domain/tag-vocabulary`, el mismo criterio que `curated.unmatched-filter-tag`); `POST /api/admin/curated-profiles/from-job-posting` crea un perfil `PRIVATE`, no enumerado y sin token, con tags que existen en los datos.
- **Límite y purga.** 10 importaciones por minuto y por IP (429 con `Retry-After`). La descripción se guarda 90 días y se purga al listar, leer o importar, o con `npm run job-postings:purge`; la respuesta remota nunca se guarda.
- **Panel.** Pantalla `/admin/perfiles/desde-vacante` (botón **Desde una vacante** en Perfiles curados, sin ítem nuevo en la barra): formulario por URL o texto, cobertura con casillas, borrador y tabla de vacantes importadas con `?vacante={id}`. `a11y:check` suma tres entradas.
- **Docs.** `docs/MANUAL.md` e `index.html` (B17, TC-51, glosario y la variante de R1; `bo-desde-vacante.jpg` con `manual:capture`) y `docs/ARCHITECTURE.md`. Contrato: `openapi.json` y `api.d.ts` regenerados.

## Update — Noviembre 2026 (`add-integrations-foundation`)

Base reutilizable para hablar con terceros sin demorar ninguna petición, sin ejecutar un trabajo dos veces y sin dejar un token en claro. No trae ningún proveedor real (GitHub llega en `add-github-code-evidence`).

- **Módulo `integrations`** (Clean Architecture completa). Puerto `ConnectorPort` por proveedor, registro de los habilitados por `INTEGRATIONS_ENABLED` y un único proveedor, `fake`, solo para tests y prohibido con `NODE_ENV=production`. Casos de uso: listar, encolar («Sincronizar ahora»), pausar/reanudar, guardar y borrar credencial, planificar y ejecutar. Ningún módulo de la ruta pública lo importa (test de arquitectura).
- **Cola y scheduler.** `@nestjs/schedule` `~6.1.3` (única dependencia nueva; usa `cron` 4.4.0), registrado a mano y **apagado por defecto** (`INTEGRATIONS_SCHEDULER_ENABLED`). Planificador diario (`INTEGRATIONS_SYNC_CRON`, UTC) y ejecutor por intervalo (`INTEGRATIONS_TICK_SECONDS`). Un único ejecutor por arriendo en una fila más `FOR UPDATE SKIP LOCKED` en cada reclamo; trabajos idempotentes por clave; reintentos con jitter completo (30 s a 6 h) y clasificación de errores (`RetryAfter`, `ResetAt`, `Transient`, `Permanent`, `BudgetExhausted`, incluida la de la API de Anthropic para 2.0); pausa por proveedor y circuit breaker persistidos; apagado ordenado dentro del drenaje de 10 s; retención de 30 y 90 días.
- **Secreto opcional (D11 enmendado).** La variable del secreto de un proveedor (`FAKE_PROVIDER_TOKEN`) ya no se exige al arrancar; solo `INTEGRATIONS_KEYS` e `INTEGRATIONS_ACTIVE_KEY`. Sin variable ni credencial la tarjeta dice «Falta la credencial» con el formulario a la vista y el trabajo termina fallido.
- **Credenciales.** AES-256-GCM con keyring (`INTEGRATIONS_KEYS`, `INTEGRATIONS_ACTIVE_KEY`) y dato asociado por proveedor; la variable de entorno tiene prioridad sobre la base; API de solo escritura. `npm run integrations:rekey` (simulación por defecto, `-- --apply`) recifra con la clave activa, idempotente.
- **Snapshots y logs.** `ExternalSnapshot` con `etag`, hash del contenido y tope de 1 MiB; cada línea de un trabajo lleva `syncRunId`, `jobId` y `provider`; `redactSecrets` y cuatro rutas más en la redacción del logger (`secret`, `ciphertext`, `credential`, `token`).
- **Migración** `add_integrations_foundation`: dos enums y seis tablas (más la fila `runner` del arriendo); sin `ALTER` ni `DROP` sobre tablas existentes ni claves foráneas hacia ellas.
- **API.** Cinco rutas bajo `/api/admin/integrations` (la de sincronizar responde 202); `openapi.json` y `api.d.ts` regenerados.
- **Panel.** Pantalla **Integraciones** (`/admin/integraciones`) **sin ítem en la barra** (D25): se llega desde **Cuenta** y desde un aviso del Dashboard cuando hay una sincronización atrasada (más de 48 h) o un trabajo fallido.
- **CLI.** `npm run integrations:sync [-- --provider <id>] [-- --plan]` corre el ejecutor una vez, sin HTTP ni servicio de Railway; salidas 0, 1 y 2.
- **No genera cuellos de botella (medido).** Con un trabajo lento corriendo en el mismo proceso (~6 s en 60 pasos y 5 ms de CPU por paso), `GET /health/live` mantiene su p95 (línea de base 4–5 ms; con trabajo 4–8 ms contra un umbral de +25 ms), su máximo queda en 5–11 ms (umbral 150 ms) y el p99 del retardo del event loop en ~22–24 ms (umbral 50 ms); «Sincronizar ahora» responde 202 en 16–22 ms sin llamar al conector; `app.close()` con un trabajo en curso tarda 18 ms (3 s si el conector ignora la señal; tope 5 s).
- **CI.** El job `backend-e2e` suma `npm run build` antes de los e2e: `integrations-env.e2e-spec.ts` arranca `node dist/main` como proceso hijo.
- **Docs.** `docs/DEPLOY.md` y `docs/DEPLOY-RAILWAY.md` (variables, keyring, rotación, una sola réplica, `drainingSeconds` > 8 s), `docs/ARCHITECTURE.md` (módulo, rutas y presupuesto de los trabajos) y `docs/MANUAL.md` con `index.html` (B18, TC-49, glosario, `bo-integraciones.jpg`).

## Update — Noviembre 2026 (`add-featured-repositories`)

Los repositorios destacados dejan de ser inertes: se cargan a mano desde el panel, se muestran en una sección nueva y viajan al PDF y al JSON Resume.

- **Módulo `featured-repository`.** Entidad, puerto, reglas de dominio, casos de uso públicos y de administración, adaptador Prisma y controllers, sobre la plantilla de `project`. `GET /api/featured-repositories` (visibles, al locale) y CRUD en `/api/admin/featured-repositories`. **Sin migración y sin dependencias nuevas:** la tabla de `init` alcanza; `stars` queda sin exponer.
- **URL solo de GitHub.** `parseGithubRepositoryUrl` (función pura del dominio) valida `https://github.com/<usuario>/<repositorio>` en la API, el panel (Zod) y el seed; el mismo `usuario/repositorio`, sin distinguir mayúsculas, no se carga dos veces (409).
- **Sección `repositories`, décimo id del catálogo**, entre Proyectos y Educación. Se filtra por `tags` e `includeIds`/`excludeIds` como los proyectos y **se muestra solo con 2 o más repositorios resueltos**; con menos, la vista conserva el dato en `repositories` pero la sección no figura en `sections`. Una migración de datos (`order_repositories_section`, sin cambios de schema, idempotente) inserta `repositories` después de `projects` en los perfiles sembrados con el orden anterior de nueve ids.
- **Vista pública.** `Repositories.tsx` en un chunk diferido (`lazyWithPreload`) que se precarga cuando `sections` trae `repositories`; el nombre es un enlace a GitHub (`target="_blank"`, `rel="noopener noreferrer"`). Arranque público: 149,7 KB gzip contra 148,9 antes (+0,8 KB: 0,3 de la sección y sus rótulos y 0,5 de la línea del PDF); el tope sigue en 155 KB.
- **PDF de una página.** Una línea «Repositorios: a · b · c · y N más», solo si entra según `estimatePrintLines` y `PRINT_CAPACITY_LINES = 63` (calibrada con `print:check`: el perfil de 62 líneas estimadas desborda en Letter). Sin línea de omitidos cuando no entra.
- **JSON Resume.** Los repositorios van en `projects`, después de los proyectos, con `type: "repository"` y `keywords` (lenguaje y tecnologías).
- **Panel.** Bloque **Repositorios destacados** en `/admin/proyectos` (la página pasa a llamarse «Proyectos, repositorios y enlaces»), bloque **Repositorios** en la pestaña Selección del constructor (Incluir/Excluir, ocultos marcados, aviso «se muestra desde 2», referencias huérfanas con las cuatro listas) y los repositorios en el aviso de faltantes de traducción.
- **Consistencia del CV.** `i18n.missing-translation` cubre la descripción de los repositorios visibles; los ids y los tags de los repositorios cuentan como referencias válidas en las reglas de perfiles curados.
- **Seed.** Carga todos los repositorios (también los ocultos), acepta `id` opcional para `repository:<id>` en `includeRefs`/`excludeRefs`, valida la URL antes de escribir y sigue aceptando `stars` (se ignora). `docs/cv-data.json` pasa su placeholder a `featuredRepositories: []`. El digest del seed por defecto cambió solo por el nuevo id en `sectionsOrder`.
- **Ejemplo.** Tres repositorios ficticios bajo `portafolio-ejemplo-ficticio` (uno oculto), `ejemplo-secciones` con las diez secciones y `ejemplo-renombrado` como caso del umbral.
- **Contrato y docs.** `openapi.json` y `api.d.ts` regenerados. Manual: TC-50, B7, B10, glosario y tres capturas; `DATA-POPULATION.md` § 10 y § 12.10.

## Update — Noviembre 2026 (`add-cv-consistency-rules`)

El CV se contrasta consigo mismo: una pantalla del panel y un comando sin base listan lo que se contradice.

- **`computeYearsOfExperience`.** Función pura (`profile/domain/services`): meses inclusivos de `YYYY-MM`, fusión de intervalos solapados o contiguos, actuales hasta `asOf`. Probada con `fast-check` (devDependency del backend, `~4.10.2`).
- **14 reglas.** Módulo `cv-consistency` con una instantánea propia y reglas puras (fechas, años declarados, traducciones, URLs, vencimientos, referencias de los perfiles curados); severidades `error`, `warning` e `info`. Ninguna regla `error` depende de la fecha. El predicado de faltantes de traducción pasó a `shared/domain/i18n` y lo comparten el constructor y la revisión.
- **API.** `GET /api/admin/consistency` (sesión de administrador, ocho lecturas fijas, sin escrituras, `Cache-Control: no-store`, `?locale=`); en el contrato, los enums `CvIssueCode`, `CvSeverity` y `CvEntityType`. `openapi.json` y `api.d.ts` regenerados. Sin migraciones.
- **Panel.** Pantalla **Revisión** (`/admin/revision`) con bloques por severidad y enlaces **Abrir**; `?editar=<id>` abre el diálogo del ítem en Experiencias, Skills, Formación y Proyectos.
- **`npm run cv:lint`.** Las mismas reglas sobre el archivo del seed, sin base; salidas 0, 1 (algún error) y 2 (archivo inválido). Dos pasos nuevos en el job `backend` del CI. `readSeedFile` pasó a `scripts/lib/seed-file.ts` (sin Prisma).
- **Docs.** `docs/MANUAL.md` e `index.html` (B16, TC-47, glosario; `bo-revision.jpg`) y `docs/DATA-POPULATION.md` § 8.1. Con `docs/cv-data.json` aparece el aviso de años (10 declarados contra 8 años y 7 meses): es un hallazgo para el owner, el archivo no se tocó.

## Update — Noviembre 2026 (`raise-manual-html-size-cap`)

El tope de `docs/manual/index.html` pasa de 300 KB a 1 MB: el HTML ya pesaba ~289 KB y cada caso de prueba suma unos 3 KB.

- **`manual:check`.** `MAX_HTML = 1024 * 1024` y el mensaje de error toma el tope de la constante. Los topes de imágenes siguen en 150 KB cada una y 4 MB en total.
- **Spec.** *Tope de tamaño del manual* (`platform-manual`) con el tope nuevo y escenarios para el HTML. Se descartaron normalizar la sangría y quitar el historial porque solo ahorran espacio una vez (design D2).

## Update — Noviembre 2026 (`add-application-tracking`)

CRM personal de postulaciones en el panel: a quién te postulaste, en qué estado está cada proceso y si abrieron el enlace.

- **Módulo `application-tracking`.** Entidad `Application` con siete estados (`DRAFT`, `APPLIED`, `INTERVIEWING`, `OFFER`, `ACCEPTED`, `REJECTED`, `WITHDRAWN`) y la máquina de transiciones en el dominio; la API devuelve `nextStatuses` para armar el selector. Vínculo opcional con un perfil y con un enlace de seguimiento `MANUAL` (uno por postulación). Sin datos de contacto de personas y sin rutas públicas.
- **422.** `RuleViolationError` en `shared/domain` y su mapeo a `422 Unprocessable Entity` en `toHttpException`; una transición inválida lo usa. La validación de entrada sigue dando 400.
- **«Abierto el…».** `ShareLinkOpens.firstOpenedAt` (`_min.viewedAt` en el mismo `groupBy`); la lista resuelve las aperturas de todas las filas con una sola consulta de agregado.
- **CSV.** `GET /api/admin/applications/export`: BOM UTF-8, CRLF, todas las celdas entre comillas y apóstrofo delante de lo que empieza con `=`, `+`, `-`, `@`, tabulación o retorno de carro.
- **Panel.** Pantalla `/admin/postulaciones` (filtro en la URL, diálogo con React Hook Form y Zod, borrado con confirmación, **Exportar CSV**) y una franja de postulaciones activas en el Dashboard. Ítem **Postulaciones** en la navegación.
- **`normalizeSource`** pasa a `shared/domain` (con re-export desde `curated-profile`).
- **Migración aditiva** `add_application_tracking` (tabla, enum e índices); sin dependencias nuevas. Contrato y tipos del frontend regenerados.
- **Herramientas y manual.** `a11y:check` suma `admin-postulaciones` y `admin-postulaciones-error`; `manual:capture` suma `bo-postulaciones` con tres postulaciones ficticias idempotentes. Manual: TC-46 y la pantalla B15.

## Update — Noviembre 2026 (`fix-error-contrast-and-date-modified`)

Los mensajes de error del panel cumplen contraste AA y el JSON-LD del perfil declara cuándo se modificó.

- **Token `--t-danger-ink`.** Derivado de `#dc2626` con `accentInk` contra `bg`, `bgSoft` y `card` (≥ 4,5:1 en todos los presets). Reemplaza a `text-destructive` en los formularios, `form.tsx`, el login y el panel; `AccountPage` deja `ERROR_TEXT` y usa `text-danger-ink`.
- **Regla `danger`.** `status-color-usage.spec.ts` detecta `text-destructive` (con o sin variante) y `text-[…destructive…]`.
- **`a11y:check` con errores a la vista.** Parámetro `prepare(page)` y entradas `admin-login-error` y `admin-experiencias-error`, que auditan los formularios con sus mensajes de error visibles.
- **`dateModified`.** El JSON-LD del perfil (servidor y cliente) lo toma de `CuratedProfile.updatedAt` con `isoDay` (día UTC), el mismo valor que el `<lastmod>` del sitemap.
- **Contrato.** `updatedAt` (`string | null`, `date-time`) en `CuratedProfileOutput` y `CuratedProfileResponse`; `openapi.json` y `api.d.ts` regenerados. Sin migraciones.
- **Manual.** TC-44 actualizado con la verificación de `dateModified` (`docs/MANUAL.md` e `index.html`).

## Update — Noviembre 2026 (`add-admin-password-change`)

El administrador cambia su contraseña desde el panel y el cambio revoca las demás sesiones.

- **Endpoint.** `POST /api/auth/password` (`{ currentPassword, newPassword }`, cookie o Bearer): verifica la actual, guarda el hash argon2id de la nueva y responde 200 con el cuerpo del login y una cookie `portfolio_session` nueva. La nueva tiene de 12 a 256 caracteres (puntos de código) y es distinta de la actual (400); una actual incorrecta da 401 genérico.
- **`sessionVersion`.** `AdminUser.sessionVersion` (entero, por defecto 0) y claim `sv` en el JWT. El guard, `GET /api/auth/me` y el reconocimiento de visitas propias comparten una sola verificación: un token con otra versión da 401 y una visita con él ya no cuenta como `OWNER`. Un token sin `sv` vale como versión 0 (las sesiones abiertas antes del deploy siguen hasta el primer cambio). La escritura es condicional por versión: dos cambios simultáneos no pueden ganar los dos.
- **Límite y logs.** Contador propio para el cambio (5 por minuto e IP, después de validar la sesión, independiente del login; ventana compartida en `CredentialAttemptLimiter`). `currentPassword` y `newPassword` se redactan en los logs.
- **Panel.** Pantalla **Cuenta** (`/admin/cuenta`, botón en la barra) con React Hook Form + Zod. `RequireSession` manda al login cuando `GET /api/auth/me` vuelve 401 (antes la caché conservaba al administrador y el panel seguía montado).
- **`admin:bootstrap`.** Incrementa `sessionVersion` al actualizar: sigue siendo la recuperación y cierra todas las sesiones.
- **Migración aditiva** `add_admin_session_version` (un `ADD COLUMN ... DEFAULT 0`); sin dependencias nuevas.
- **Docs.** `docs/MANUAL.md` e `index.html` (TC-45, B14, glosario; `bo-cuenta.jpg`), `docs/DEPLOY.md` § 3 y `docs/DEPLOY-RAILWAY.md`.

## Update — Noviembre 2026 (`polish-views-updated-at-and-builder`)

Tres correcciones chicas, sin cambios de contrato ni migraciones.

- **Una visita no es una edición (D1, D2).** El incremento de `views` (registro de visitas y `npm run views:reclassify`) pasa a un `UPDATE` crudo parametrizado dentro de la misma transacción, sin tocar `CuratedProfile.updatedAt`. El `<lastmod>` del sitemap ya no se mueve con cada visita humana. Las fechas ya infladas en bases locales se corrigen con la próxima edición del perfil (D3). Con esto `updatedAt` es confiable: este change hizo el arreglo que `upgrade-profile-structured-data` nombraba `fix-curated-profile-updated-at`; `dateModified` queda para un change aparte (P1).
- **Concordancia de número en el panel (D5, D6, P2).** El helper `formatCount` (sobre `Intl.PluralRules`) arregla «1 experiencia · 1 categoría · 1 proyecto» en el preview y los contadores de visitas (constructor, lista de perfiles, aviso de borrar, `aria-label` del dashboard) y de skills. Siguen en español aunque el preview muestre el contenido en inglés.
- **Pruebas del frontend en frío (D7).** `testTimeout` de 15 s y `hookTimeout` de 30 s en `frontend/vite.config.ts`; el `findBy` de 1 s de `setup.ts` no cambia.
- **Manual.** Epígrafe y captura de TC-12 (`tc12b-identidad.jpg`) corregidos; sin casos nuevos.

## Update — Noviembre 2026 (`upgrade-profile-structured-data`)

El head de cada perfil público emite `ProfilePage` con el `Person` adentro, en el servidor y en el cliente.

- **Forma (D1, D2).** El único `<script type="application/ld+json">` pasa de `Person` a `ProfilePage`: `url` (el canonical, sin query), `name` y `description` (los de `<title>` y la meta), `inLanguage` y `mainEntity`. El `Person` conserva `name`, `jobTitle`, `email`, `address` y `sameAs`, y suma `@id` y `url` iguales en todos los perfiles (la home).
- **Lo que sabe, estudió y acredita (D3, D4).** `knowsAbout` (skills del perfil, sin repetidos, hasta 50), `alumniOf` (instituciones distintas) y `hasCredential` (certificaciones, con `url`, `identifier` y `expires` si existen), solo si su sección se muestra. Sin consultas ni datos nuevos.
- **Sin `dateModified` (D5, P1).** `CuratedProfile.updatedAt` se mueve con cada visita humana; publicarlo sería falso. P1 resuelta con la opción A: el arreglo de `updatedAt` (y del `<lastmod>` del sitemap) va en un change aparte, `fix-curated-profile-updated-at`.
- **Solo donde la página es indexable (D6).** `PUBLIC` no archivado emite el bloque; `PROTECTED`, `PRIVATE`, archivado e inexistente, no. El cliente deja de escribirlo con `noindex` y quita el que trajo el servidor.
- **Paridad y escape (D7, D8).** El fixture `docs/fixtures/profile-head-consistency.json` es el snapshot del bloque para los dos lados (igualdad profunda y orden de claves). `safeJson` escapa `<`, `>`, `&`, U+2028 y U+2029.
- **Sin cambios** en CSP, `openapi.json`, `api.d.ts`, base, migraciones ni dependencias; el arranque público crece 0,4 KB gzip.
- **Docs.** `docs/MANUAL.md` e `index.html` (TC-44), `docs/DEPLOY.md` § 9.5, `docs/DEPLOY-RAILWAY.md`, `docs/RELEASE-1.0.0-CHECKLIST.md`.

## Update — Octubre 2026 (`add-builder-skill-project-overrides`)

El constructor incluye y excluye skills y proyectos, no solo experiencias. Solo frontend: sin cambios de dominio, de API, del OpenAPI ni de la base.

- **Selección.** La pestaña suma los bloques **Skills** (una fila por skill, agrupadas por categoría, con el buscador **Buscar skill** por nombre y el conteo «N incluidas · M excluidas» por categoría) y **Proyectos**. Las filas de experiencias, skills y proyectos son un solo componente.
- **Mismo arreglo.** Skills y proyectos se guardan en los mismos `includeIds`/`excludeIds` que las experiencias, como ids cuid crudos; nunca ids de categoría (el núcleo los ignora).
- **Exclusión mutua.** **Incluir** y **Excluir** de un ítem se apagan entre sí (también en las experiencias); un id en los dos arreglos, solo posible por API o seed, se muestra excluido y dice que la exclusión gana. El resultado del perfil no cambia: la exclusión ya ganaba.
- **Ocultos y huérfanos.** Experiencias y proyectos con `visible: false` van al final con la insignia **Oculta**/**Oculto** y **Incluir** deshabilitado (salvo para quitar una inclusión existente). Los ids que no corresponden a ningún ítem se conservan al guardar; con las tres listas cargadas, la pestaña los cuenta y ofrece **Quitar**.
- **Tags.** El universo de tags de la pestaña suma los de los proyectos.
- **Núcleo.** Tests de regresión (sin tocar su código): include/exclude de skills, ids de categoría sin efecto, proyectos forzados y ocultos, e2e del preview igual a la ruta pública con overrides de skills y proyectos, y los datos de `ejemplo-overrides`.
- **Docs.** `docs/MANUAL.md` e `index.html` (TC-43, B10 sin la «Limitación vigente», TC-13, C3, R1, glosario; `tc43-overrides.jpg` nueva y `tc13-seleccion.jpg` regenerada), `docs/DATA-POPULATION.md` § 12 y `docs/PROPUESTA-FEATURES.md` § 6.2.

## Update — Octubre 2026 (`add-certification-verification`)

Cada certificación puede llevar el enlace a su credencial, su ID y su vencimiento.

- **Campos.** `Certification.verificationUrl` (URL absoluta solo `https`, hasta 2048), `credentialId` (hasta 100) y `expiresAt` (`AAAA-MM` o `AAAA`), los tres opcionales y sin traducir. Migración `add_certification_credential` solo aditiva (tres `ADD COLUMN`, sin backfill).
- **Validación en tres capas.** Dominio (`isHttpsUrl`, `validateCertification`), DTO (`@IsUrl` https, `@MaxLength`, `@Matches`) y panel (Zod). `http://`, `javascript:` y las relativas dan 400; un vencimiento anterior al año también.
- **API.** `GET /api/certifications`, la vista curada y el preview devuelven los tres campos (nulos si no hay); el backend no calcula si venció.
- **Sitio y PDF.** «Ver credencial» (`target=_blank`, `rel=noopener noreferrer`), ID, «Válida hasta» y «Vencida» (derivada en el cliente con la fecha del navegador); en la hoja imprimible, «Ver credencial» clicable sin imprimir la URL y «vencida» en el paréntesis. `print:check` sigue dando una página.
- **Panel.** El diálogo de certificación suma Enlace de verificación, ID de credencial y Vence.
- **Seed.** El formato acepta los tres campos con las reglas del dominio y los valida antes de escribir; `seed:verify` los compara. `docs/cv-data.json` no cambia (los enlaces reales los carga el owner); el ejemplo suma una credencial vigente con enlace e ID y otra vencida.
- **Docs.** `docs/MANUAL.md` e `index.html` (TC-42, B6, R6, glosario; `tc42-credencial.jpg` nueva y `bo-formacion-certificacion.jpg` regenerada), `docs/DATA-POPULATION.md` § 12.6.

## Update — Octubre 2026 (`add-share-links`)

Cada visita humana se puede atribuir al destinatario o al portal que recibió el link, sin depender del referrer (que en producción nunca llega).

- **Enlaces de seguimiento.** Tabla `ShareLink`: código aleatorio de 10 caracteres (base32 de Crockford en minúsculas, único), etiqueta de 1 a 80 caracteres, portal opcional y tipo `MANUAL` o `LINKEDIN_POST`. El código, el portal y el perfil no cambian; la etiqueta sí. Revocar es irreversible, idempotente y solo deja de atribuir: el link sigue abriendo. Se borran con su perfil y el duplicado no los copia.
- **Atribución.** `GET /api/curated-profiles/:slug` acepta `?via=` y `?src=` (nunca da 400; el primer valor si se repiten). `ProfileView.shareLinkId` (`SET NULL`) y `ProfileView.source`, resueltos en la tarea en segundo plano: un código revocado, inexistente, mal formado o de otro perfil no atribuye; el portal del enlace gana sobre `src`; la respuesta es idéntica con o sin `via` y un perfil `PROTECTED` sigue exigiendo el token. Migración `add_share_links` (sin `UPDATE` ni `DROP`).
- **API del panel.** `GET/POST /api/admin/curated-profiles/:id/share-links`, `PATCH .../:linkId`, `POST .../:linkId/revoke` y `POST .../linkedin` (reusa el enlace `LINKEDIN_POST` activo; 409 si el perfil no es `PUBLIC` o está archivado). Cada enlace trae `opens` y `lastOpenedAt` (solo `HUMAN`). El agregado de visitas suma `byShareLink` y `bySource`.
- **Cliente.** La SPA y `public/profile-prefetch.js` mandan `via` y `src` a la API con la misma clave `[slug, locale, token, via, src]`: una carga con `?via=` sigue siendo una petición y una visita. El menú de la home no arrastra `via` ni `src`. `canonical` y `og:url` siguen sin query y `robots.txt` no bloquea `?via=`.
- **Panel.** Pestaña Publicación: enlaces de seguimiento (crear, renombrar, copiar, revocar con confirmación), link genérico por portal (`?src=`) y «Compartir en LinkedIn». Dashboard: tablas **Por enlace** y **Por portal**, y la aclaración de que **Por origen** casi siempre da `directo`. Todo el código vive en el chunk del admin: el arranque público sigue bajo 155 KB.
- **Docs.** `docs/MANUAL.md` e `index.html` (TC-41, B2, B12, R9, C8, glosario; `tc41-enlaces.jpg` y `tc18-dashboard.jpg` regeneradas con `manual:capture`, que crea el enlace de ejemplo por la API del panel), `CLAUDE.md`, `backend/README.md` y `docs/PROPUESTA-FEATURES.md`.

## Update — Octubre 2026 (`classify-profile-views`)

`views` y el dashboard cuentan solo las visitas de personas; cada visita se guarda con su tipo.

- **Tipo de visita.** `ProfileView.kind` (`HUMAN`, `OWNER`, `BOT`), obligatorio y con `HUMAN` por defecto: la migración no cambia ningún número. `OWNER` si la petición trae una sesión de administrador válida (cookie `portfolio_session` o `Authorization: Bearer`; se valida en la tarea en segundo plano, así que la ruta pública sigue anónima, sin latencia extra y sin 401 por una cookie vieja); `BOT` si falta el `User-Agent` o coincide con la lista versionada (`classifyUserAgent`, v1); `HUMAN` el resto.
- **Qué suma.** `views` de cada perfil y el total, `byProfile`, `byLocale`, `byDay` y `byReferrer` del agregado cuentan solo `HUMAN`. El agregado suma `byKind` (`HUMAN`, `OWNER`, `BOT`, siempre los tres) y el dashboard, la tabla **Por tipo**.
- **Reclasificación.** `npm run views:reclassify` recalcula `kind` con la misma función y `views` como la cantidad de visitas `HUMAN`: simulación por defecto, `-- --apply` escribe en una transacción, idempotente, sin tocar las `OWNER`. En la base local del owner la corre él; las visitas propias anteriores al change no se pueden recuperar.
- **Scripts de calidad.** Sus visitas quedan como `BOT`: Puppeteer ya manda `HeadlessChrome`; `a11y:check` (sus GET con `fetch`) y `perf:check` (UA emulado de Lighthouse) llevan el token `PortfolioCheck`.
- **Docs.** `docs/MANUAL.md` e `index.html` (TC-39, B2, R9, C8, glosario y `tc18-dashboard.jpg` regenerada), `docs/DEPLOY.md` § 7, `docs/DEPLOY-RAILWAY.md`, `docs/DATA-POPULATION.md` y `backend/README.md`.

## Update — Octubre 2026 (`fix-admin-contrast`)

El contraste del panel y de los estados pasa la auditoría con cualquier juego de datos. Sin cambios de dominio, de API, del OpenAPI ni de la base.

- **Ítems ocultos del panel** (experiencias, formación, certificaciones, proyectos, enlaces): dejan de bajar la opacidad de la fila (daba 2,44:1 y 3,13:1). Se distinguen por la insignia «Oculta»/«Oculto» (`HiddenBadge`, compartida), un borde punteado y el fondo suave (`surface-hidden`). El texto conserva sus colores.
- **Insignia «Actual»** de la línea de tiempo y del panel: usa el nuevo derivado `--t-success-ink` (`text-success-ink`), calculado como el acento legible a partir del verde `#00bc7d` y de las superficies del tema. En `modern-dark` y `elegant` no cambia; en `modern-light`, `minimal` y `corporate` pasa a `#00754e`, `#007a51` y `#00754e` (≥ 4,67:1; antes 2,06–2,15:1). No se guarda.
- **Barras por día del dashboard:** la lista va dentro de una región con nombre «Visitas por día» y enfocable, que se desplaza con las flechas (antes `scrollable-region-focusable` en móvil). La sección que la contiene ya no es un landmark con el mismo nombre.
- **`a11y:check`:** verifica el perfil base antes de abrir páginas y sale con 2 si no resuelve; la variable `A11Y_CHECK_PROFILE` queda documentada.
- **CI:** el job `web-quality` suma la pierna `a11y-example` (siembra `seed:example` y audita `ejemplo-backend`), en paralelo con `a11y` y `lighthouse`: unos 9 minutos de runner más por corrida, sin alargar el tiempo de pared.
- **Medido:** `a11y:check` con panel sobre el ejemplo pasó de 39 `color-contrast` + 1 `scrollable-region-focusable` a 0, y sobre `cv-data.json` sigue en 0. Tests nuevos de las filas, la insignia, la región, `--t-success-ink` y un test estático contra colores con nombre y opacidad por estado.
- **Docs:** `docs/MANUAL.md` y `docs/manual/index.html` (TC-40; ajustes de TC-33 y TC-34) y la línea de `a11y:check` de `CLAUDE.md`.

## Update — Octubre 2026 (`fix(deploy)`)

Correcciones de despliegue que salieron de la revisión integral previa al deploy en Railway.

- **`backend/railway.json`.** `buildCommand` corre `prisma generate` antes de `nest build`; `startCommand` pasa a `node dist/main`; `watchPatterns` con ruta absoluta del repo (`/backend/**`); `drainingSeconds: 10` y `preDeployTimeoutSeconds: 300` versionados (claves confirmadas en el schema de Railway).
- **`frontend/railway.json`.** `watchPatterns` `/frontend/**` y `healthcheckPath: /`.
- **Config file path.** Los dos servicios deben apuntar a `/backend/railway.json` y `/frontend/railway.json` (absolutas desde la raíz): `railway.json` relativo al Root Directory no lo encuentra.
- **`frontend/Caddyfile`.** `header_up X-Forwarded-For {http.request.header.X-Real-IP}` en los dos proxies: sin esto la API veía la IP del borde para todos (límite de peticiones y de login compartidos, un solo `ipHash`).
- **Imágenes base.** `frontend/Dockerfile` fija `node:22.23.3-alpine` y `caddy:2.11.4-alpine`; `backend/package.json` declara `engines.node` `22.x`.
- **Docs.** `docs/DEPLOY-RAILWAY.md` reescrita como guía de 10 pasos (poblado y administrador desde la máquina del owner contra `DATABASE_PUBLIC_URL`, sin `railway run`; rotación de la contraseña con `admin:bootstrap`; dominio sin `www`; prueba de IP real; backup fuera de Railway y restauración). `docs/DEPLOY.md` y `docs/RELEASE-1.0.0-CHECKLIST.md` alineados. El comando de recarga de la entrada anterior (`railway run -- sh -c ...`) quedó reemplazado por el del paso 4 de la guía.

## Update — Octubre 2026 (`protect-default-seed`)

`npm run seed` ya no puede pisar una base con contenido por accidente.

- **Comportamiento.** Sin `--file`, el seed cuenta las filas de las 13 tablas que limpia (no `AdminUser`). Con todas en cero, carga sin flags: primer arranque local, primer deploy y `prisma migrate reset`. Con alguna fila, sale con **código 2** y no escribe: muestra el destino sin credenciales, los conteos por tabla, un `pg_dump` sin contraseña (`<base>-AAAA-MM-DD.dump`) y cómo forzar.
- **`--overwrite`.** `npm run seed -- --overwrite` borra y recarga aunque haya contenido, con un aviso previo de lo que se pierde. Sin confirmación interactiva ni `pg_dump` automático: el respaldo se recomienda, no se exige.
- **Producción.** Con `NODE_ENV=production` y contenido hacen falta las dos llaves: `--overwrite` y `SEED_ALLOW_PRODUCTION=1`, esta última solo para el comando y nunca como variable del servicio `api`. El `preDeployCommand` sigue siendo solo `prisma:deploy`: un deploy no siembra.
- **Códigos de salida.** 0 ok · 1 fuente inválida, error de uso (`--overwrite` con `--file`, o en `seed:verify`) o falla al contar (base sin migrar o sin conexión: no se borra nada) · 2 negativa.
- **Operación.** Un `npm run seed` de rutina sobre una base con datos ahora sale con 2: usar `--overwrite` (con `pg_dump` previo) si la recarga es a propósito.
- **Docs.** `docs/DEPLOY.md`, `docs/DEPLOY-RAILWAY.md` (comando de recarga en producción: `railway run -- sh -c 'SEED_ALLOW_PRODUCTION=1 npm run seed -- --overwrite'`), `docs/DATA-POPULATION.md`, `docs/MANUAL.md` (TC-38) y `backend/README.md`.

## Update — Octubre 2026 (`add-learning-guide-and-example-data`)

Una guía para aprender a poblar y usar la plataforma, sobre una base de datos de ejemplo. Sin cambios de esquema ni de contrato HTTP.

- **Datos de ejemplo ficticios** (`docs/examples/cv-data.example.json`): una persona inventada con las 9 secciones, todas las entidades y todos los mecanismos del perfil curado (filtro por tags, incluir y excluir, secciones reordenadas y ocultas, tema y layout propios, las tres visibilidades, no enumerado, archivado, alias de slug) y 105 visitas sintéticas. Es la base de referencia del manual.
- **Seed con formato extendido** (`backend/scripts/lib/`): `npm run seed -- --file <ruta>`, `seed:example` y `seed:example:verify`. Campos opcionales por plantilla (`theme`, `layout`, `visibility`, `accessToken`, `sectionsOrder`, `sectionsHidden`, `includeRefs`/`excludeRefs`, `archived`, `slugAliases`) y `exampleViews`; sin ellos el seed hace exactamente lo de siempre (instantánea de 79 llamadas). La fuente se valida completa **antes** de borrar (código 1).
- **Negativa en tres capas** con `--file`: `SEED_DISPOSABLE_DB=1`, `NODE_ENV` distinto de `production` y base vacía o con el mismo perfil. Si falla alguna, código 2 sin escribir y con el destino sin contraseña. El `npm run seed` por defecto lo protege `protect-default-seed`.
- **Guía** (`docs/DATA-POPULATION.md` § 11 y 12): cómo crear, sembrar y borrar la base de ejemplo y una referencia campo por campo.
- **Manual** (`docs/MANUAL.md`, `docs/manual/index.html`): ruta de aprendizaje de ocho conceptos, nueve recorridos por objetivo, manual del backoffice por pantalla con los mensajes literales del código, TC-36 y TC-37, glosario, filtros por área y por change y registro de una corrida con *Copiar resultado*. 44 capturas regeneradas con `npm run manual:capture`.
- **`npm run manual:check`** (corre en el CI): casos, conceptos, recorridos y pantallas alineados entre los dos formatos, imágenes sin huérfanas, mensajes literales en `frontend/src` y topes de tamaño (150 KB por imagen, 4 MB en total, 300 KB el HTML).
- **CI:** el job de e2e carga el ejemplo dos veces en una segunda base y comprueba la negativa contra la base con el CV.

## Update — Octubre 2026 (ronda 1.1.x — `improve-mobile-performance`)

La vista pública abre más rápido en un móvil de gama media: el objetivo es Performance ≥ 85 en el runner de GitHub (antes 71–76, con TBT de 300–400 ms y LCP de ≈ 3,8 s). Sin backend, sin contrato HTTP, sin migración y sin tocar la CSP.

- **Cambios visibles.**
  - **El hero aparece primero.** Con el perfil recién llegado se pinta solo el hero y, en una transición interrumpible, el resto de las secciones; mientras tanto se reserva el alto de la pantalla para que el pie no se mueva. Cambiar de idioma, de tema o de perfil dentro de la misma ruta no vuelve a ese estado.
  - **Inter sale del propio sitio** (`/fonts/inter-latin-v20.woff2`, licencia OFL junto al archivo), con `preload`: la cadena de la carga ya no pasa por `fonts.googleapis.com` ni `fonts.gstatic.com`. Las demás familias de los temas se siguen pidiendo a Google Fonts.
  - **Los menús de la barra** (tema y perfiles) cargan en diferido: la barra muestra desde el primer render disparadores idénticos (mismo nombre accesible, `aria-haspopup`, aspecto) y el menú real llega en un momento ocioso tras `load`, o antes si el visitante apunta o enfoca el botón. Un `Enter` o un clic antes de que llegue abre el menú apenas carga, con el foco adentro.
  - **La animación de entrada** de las secciones es imperativa (API *vanilla* de Motion) sobre la misma `<section>`: ya no se remonta el contenido al llegar la librería (25,9 → 3,3 KB gzip). Las secciones fuera de pantalla usan `content-visibility: auto`.
  - **Arreglo:** el layout `sidebar` declara una sola columna en móvil (antes la columna implícita se ensanchaba al revelarse el resto; CLS 0,416 → 0,001).
- **Arranque.** Un solo archivo JS (`codeSplitting.groups` de Rolldown en lugar de `manualChunks`): de 179 KB en tres archivos a 148 KB en uno. La petición del perfil sale desde `public/profile-prefetch.js` (script clásico, sin inline) mientras baja el bundle y la app la toma una sola vez: **una petición y una visita por carga**.
- **Medición** (Linux, Chrome 155, Lighthouse 13.5.0, mobile, mediana de 5 contra una base descartable): proxy rápido 88 / 88 / 90 → 97 / 98 / 97 con TBT ≈ 0 y CLS 0,001; proxy lento (más pesimista que el runner) 54 / 55 / 59 → 74 / 75 / 81. Detalle en `openspec/changes/archive/2026-10-16-improve-mobile-performance/verification.md`.
- **Presupuesto y CI.** `perf:budget` mide todos los scripts del arranque (módulo, `modulepreload` y clásicos): ≤ 155 KB gzip, un solo JS de módulo, sin `modulepreload`, sin `zod` clásico, Motion para React ni el *popper* de Radix. El umbral de Performance del CI sube de 70 a **85** (mediana de 5).
- **Docs.** `docs/MANUAL.md` § 5.1 (umbrales) y el caso TC-35; `docs/DEPLOY.md` § 9.5 (`/fonts/*` inmutable, `profile-prefetch.js` con `no-cache` a propósito).
- **CI y archivado:** la corrida del PR #31 dio medianas de Performance de 97 / 97 / 97 y el change se archivó el 16 de octubre de 2026, después de `improve-a11y-and-performance` (que crea la capability `web-performance`).

## Update — Octubre 2026 (ronda 1.1.x — `improve-a11y-and-performance`)

Accesibilidad WCAG AA y arranque público más liviano, medidos con comandos que ahora viven en el repositorio y corren en el CI. Sin backend, sin contrato HTTP, sin migración y sin tocar la CSP: los acentos y los temas guardados no cambian.

- **Cambios visibles.**
  - **El acento como texto se ajusta:** cuando un acento no llega a 4,5:1 contra el fondo (13 de los 14 perfiles sobre `modern-dark`, y `modern-light`), el titular del hero, el *eyebrow* de las secciones, el badge de disponibilidad y las etiquetas del menú usan un derivado del mismo tono, más claro en temas oscuros y más oscuro en claros (`--t-accent-ink`). Los rellenos, bordes e íconos siguen con el acento elegido. El segundo acento, cuando se usa como texto (títulos de las categorías de skills), recibe el mismo tratamiento (`--t-accent2-ink`).
  - **El texto atenuado** (fechas, etiquetas, contadores) gana contraste: era 3,5–4,0:1 y ahora cumple 4,5:1 (`--t-text-dim`).
  - **El botón primario de `modern-light`** pasa a texto oscuro (4,70:1 en vez de 4,10:1 con blanco): el texto sobre el acento se elige por contraste WCAG y no por brillo.
  - **El foco se ve:** un contorno sólido de 2 px, separado del borde (`--t-ring`), en la vista pública y en el panel. Antes era el acento al 50 %, casi invisible con los acentos oscuros.
  - **El hero ya no hace fundido de entrada:** se pinta de una vez. Las demás secciones siguen animando al aparecer en pantalla.
- **Navegación.** Enlace *Saltar al contenido* (*Skip to content*) como primer foco del sitio y del panel; `/admin/login` pasa a tener un `<main>`; el scroll suave respeta `prefers-reduced-motion`. Al cerrar con Escape un diálogo del panel, el foco vuelve al botón que lo abrió (antes se perdía en `<body>`).
- **Estructura.** El `dl` de contacto y las pestañas ES/EN del panel (campos bilingües y conmutador de idioma de las vistas previas) tienen estructura ARIA válida.
- **Arranque.** El JS que baja una ruta pública pasó de 228 a 179 KB gzip: los tokens se validan con `zod/mini` y `motion` carga en diferido. La hoja de Inter se pide desde el HTML, una sola vez.
- **Medición (mobile, mediana de 3, sitio de producción en local).** Lighthouse: Accessibility 88 → 100, Best Practices 96 → 100, SEO 100, Performance 89–94 → 94–95. axe: de 1376 nodos de `color-contrast`, 330 de `dl` y 22 críticos del panel a 0 violaciones.
- **Nuevos comandos del frontend:** `npm run perf:budget` (tope de 180 KB gzip, sin navegador; luego 155 KB, ver arriba), `npm run a11y:check` (axe + recorrido de teclado) y `npm run perf:check` (Lighthouse con versión fija y mediana). Los dos últimos abren páginas reales y se niegan a correr sin `A11Y_CHECK_DISPOSABLE_DB=1`, porque cada carga registra una visita.
- **CI.** `perf:budget` en el job `frontend` y un job nuevo, `web-quality` (*Frontend · accesibilidad y Lighthouse*, dos ejecuciones en paralelo), que levanta un Postgres descartable, la API en producción y la imagen de producción del frontend. Bloquea con los umbrales de `docs/MANUAL.md` § 5.1 (en CI, Performance ≥ 70 con mediana de 5: es lo que mide hoy el equipo de referencia de Lighthouse; subirlo es un change aparte; luego 85, ver arriba). Suma unos 6–7 minutos de pared por PR.
- Cierra los ítems *Accesibilidad* y *Caché / performance* del checklist 1.0.x. Sin cache de lectura en el backend (la API responde en ≈ 20 ms) y sin lazy-loading de imágenes (la vista pública no tiene `<img>`).

## Update — Octubre 2026 (ronda 1.1.x — `localize-language-level`)

Mergeado en PR #28 y archivado en `openspec/changes/archive/2026-10-10-localize-language-level/`, con sus specs sincronizadas. La migración ya se aplicó a la base de desarrollo del owner, con respaldo previo.

En inglés, el nivel de cada idioma salía como lo guardaba la base (*"Spanish · Nativo"*, defecto registrado en `add-printable-one-page`). Ahora es un texto bilingüe como el resto del perfil base.

- **Cambio visible:** con `?lang=en`, el contacto, la hoja imprimible y el perfil curado muestran *"Spanish · Native"*; con `?lang=es`, *"Español · Nativo"*.
- **Migración de datos** (`localize_language_level`, escrita a mano, no destructiva): `Language.level` pasa de `TEXT` a `JSONB` en la misma fila. Un nivel conocido en español queda `{ es, en }`, un código MCER (`B1-B2`, `C1`) `{ es: x, en: x }` y cualquier otro texto `{ es: x }`, sin inventar el inglés. Se aplica con `prisma migrate deploy` (en Railway, desde el `preDeployCommand`); ensayada, junto con su rollback, en una copia descartable de la base de desarrollo.
- **Contrato público sin cambio de forma:** `languages[].level` sigue siendo `string`, ahora en el idioma pedido.
- **Contrato admin (BREAKING, sin clientes afectados):** `POST`/`PATCH /api/admin/languages` reciben `level` como `{ es, en? }`; un string responde 400. La salida cruda devuelve `{ es, en }` (o el string de un dato legado). Se regeneran `openapi.json` y `api.d.ts`.
- **Panel:** el nivel se edita con pestañas ES/EN en la Portada (español obligatorio). El informe de faltantes del constructor suma los idiomas del perfil (entidad `language`: nombre mostrado, nivel y detalle) y el aviso los nombra.
- **Seed:** `docs/cv-data.json` guarda el nivel como `{ es, en }` y `seed:verify` lo compara por idioma.

## Update — Octubre 2026 (ronda 1.1.x — `add-printable-one-page`)

Un perfil curado se puede imprimir o guardar como PDF en **una hoja legible**, en A4 y en Letter. Sin backend, sin contrato HTTP, sin migración y sin tocar la CSP.

- **Hoja dedicada en el mismo documento.** La vista pública monta `PrintableSheet` junto al layout de pantalla; solo se ve al imprimir (con Ctrl+P o con el botón). La barra, el pie y la decoración no se imprimen. No hay ruta nueva ni pedidos a la API.
- **Qué entra.** `buildPrintSheet` (puro y probado) respeta el orden y el ocultado de `sections`, suma el contacto y los enlaces destacados al encabezado, deja afuera `stats` y aplica límites (`PRINT_LIMITS`): 3 experiencias en detalle con 2 logros, 3 en una línea, 3 categorías de skills, 2 proyectos, 3 formaciones y 4 certificaciones. Lo que no entra se cuenta (*"y 7 experiencias más"*) y el pie trae la URL de la versión completa, sin `token`, `theme` ni `layout`.
- **Tinta sobre papel.** Paleta fija de papel (`themes/presets/paper.ts`, fuera de los presets conmutables) con cualquier tema; contraste mínimo medido de 9,7:1. Las animaciones no ocultan nada: la hoja no usa `motion` y una regla de `@media print` fuerza la opacidad de `[data-motion="on"]`.
- **Botón *Imprimir / Guardar PDF*** en la barra superior, solo con el perfil resuelto. Imprimir no pide nada ni suma una visita.
- **`npm run print:check`** (`puppeteer-core`, devDependency, con el Chrome del sistema) genera el PDF de cada perfil en `es`/`en` × A4/Letter × dos temas, cuenta las páginas y mide el contraste.
- **Ajuste de límites.** Los valores iniciales de la spec (6 en una línea, 6 categorías, 3 logros) daban dos páginas en los 14 perfiles del seed: se bajaron con `print:check` y se actualizaron la spec y el diseño.
- Cierra el ítem *Export PDF de perfil* del checklist 1.0.x: el PDF lo genera el navegador.

## Update — Octubre 2026 (ronda 1.1.x — `retire-accent-color`)

Segunda etapa de la decisión D9 de `polish-builder-and-edge`: `accentColor` deja de existir en todas las capas. El owner eligió **P1 = B**, así que los colores no se pierden: pasan al tema.

- **Primera migración destructiva del proyecto** (`retire_accent_color`, escrita a mano): copia el `accentColor` de cada perfil a `themeOverrides.colors.accent` (un `colors.accent` que ya existía no se pisa) y después borra la columna. Es idempotente y se aplica con `prisma migrate deploy` (en Railway, desde el `preDeployCommand`); sobre una base vacía no toca filas. La base de desarrollo del owner se migró primero, con respaldo previo, ensayo y rollback probado en una copia (evidencia en `openspec/changes/archive/2026-10-09-retire-accent-color/verification.md`).
- **Cambio visible:** los 13 perfiles de las plantillas dejan de verse con el `#38bdf8` del preset y pasan a su acento propio. Varios contrastan poco con el fondo `#0a0e1a` de `modern-dark` (8 de 13 quedan por debajo de 3:1): riesgo aceptado por el owner, se corrige desde el customizador.
- **Contrato (BREAKING, sin clientes afectados):** `accentColor` sale de los DTO de entrada y de las cuatro respuestas del perfil curado; un cuerpo que lo traiga responde 400. Se regeneran `openapi.json` y `api.d.ts`.
- **Dominio y frontend:** sale la regla hex y `HEX_COLOR_REGEX`; desaparecen los tipos `*Wire` y sus casts.
- **Seed:** `docs/cv-data.json` guarda el color de cada plantilla como `themeOverrides.colors.accent`, y `seed:verify` lo comprueba.
- Verificado: 529 unitarios, 168 e2e y 243 del frontend.

## Update — Octubre 2026 (ronda 1.1.x — fix del preview con slug vacío)

Mergeado en PR #22 (`fix/preview-empty-slug`), sobre `polish-builder-and-edge`. Al armar un perfil nuevo en el constructor, el preview fallaba mientras el slug estaba vacío o todavía no era kebab-case válido.

- **Frontend:** el borrador omite el `slug` del cuerpo del preview cuando no es válido (el backend usa uno provisorio) y la clave de caché del preview deja de depender del slug. Con dos tests de regresión (`profile-draft.spec.ts` y `ProfileBuilderPage.test.tsx`).
- Sin backend, sin contrato HTTP ni migración.

## Update — Octubre 2026 (ronda 1.1, pulido — `polish-builder-and-edge`)

Mergeado en PR #21 (`feat/polish-1-1`) y archivado en `openspec/changes/archive/2026-10-09-polish-builder-and-edge/` (PR #23), con sus specs sincronizadas. Cuatro defectos menores del constructor, del panel y del borde, más el aviso en los formularios en diálogo que sumó el owner.

- **Aviso de cambios sin guardar.** El constructor y la Portada avisan antes de perder un borrador: `beforeunload` al cerrar o recargar, y un diálogo del panel (*Seguir editando* / *Descartar*) al navegar dentro de la SPA. Cambiar solo el `?lang=` de la Portada no cuenta como salir. El router pasa a ser un *data router* (`createBrowserRouter`) para poder usar `useBlocker`. Los formularios en diálogo (experiencia, categoría, skill, formación, certificación, proyecto, enlace social e idioma) piden confirmar si se cierran con cambios. Casos TC-28 a TC-30 del manual.
- **La visita sale del camino crítico.** `ResolveCuratedProfileUseCase` entrega el registro a un puerto `BackgroundTasks` y responde sin esperarlo; la transacción atómica no cambia y los fallos van al log. `PrismaService.onModuleDestroy` drena las tareas en vuelo (con tope de 5 s) antes de desconectar la base; en Railway, `RAILWAY_DEPLOYMENT_DRAINING_SECONDS` debe quedar por encima.
- **CSP del sitio.** Caddy aplica una Content-Security-Policy en modo *enforce* a las respuestas de la SPA; el nombre de la cabecera se cambia con `CSP_HEADER` (por ejemplo a `Content-Security-Policy-Report-Only`) sin reconstruir la imagen. Capability nueva `site-security-policy`.
- **`accentColor`, primera etapa de su retiro.** El constructor deja de enviarlo y el OpenAPI lo marca `deprecated`; la etapa 2 es `retire-accent-color`.
- **Defecto previo corregido:** el perfil público devolvía los idiomas en el orden físico de Postgres; ahora van ordenados por `id`, como el listado del panel.
- Sin migración. Verificado: 532 unitarios, 164 e2e y 241 del frontend; los pasos con la app real, contra el contenedor `web` con la CSP en bloqueo.

## Update — Octubre 2026 (ronda 1.1, change 5 — `add-bilingual-builder-parity`)

Mergeado en PR #18 (`feat/bilingual-builder-parity`) y archivado en `openspec/changes/archive/2026-10-08-add-bilingual-builder-parity/` (PR #19), con sus specs sincronizadas. Cierra la ronda 1.1. Ahora el perfil se puede revisar y completar en inglés antes de mandarlo.

- **Preview en ES/EN.** El panel de vista previa del constructor tiene un conmutador de idioma que pide el preview con `?locale=en`. Es estado de vista (no se guarda) y la caché de TanStack Query se indexa por perfil **e** idioma, así que volver al idioma anterior no repite la petición.
- **Logros en inglés editables.** `highlights.en` se edita en el formulario de experiencias junto al español, con los mismos chips. Editar solo el español conserva el inglés (test de regresión).
- **Aviso de faltantes de traducción.** Un servicio puro del backend recorre las entidades bilingües del perfil resuelto y el preview devuelve `missingTranslations`: los campos que caerían al español. La pestaña Publicación lo muestra con el conteo y la lista agrupada por entidad. Es informativo: no impide guardar ni publicar. La ruta pública no trae el informe.
- Sin migración. Verificado: 517 unitarios, 160 e2e y 187 del frontend.

## Update — Octubre 2026 (ronda 1.1, change 4 — `add-profile-content-admin`)

Mergeado en PR #9 y archivado en `openspec/changes/archive/2026-10-08-add-profile-content-admin/`, con sus specs sincronizadas. Ahora el portafolio se administra desde el panel donde más se ve: hasta este change, el hero, la formación, los proyectos y los enlaces solo se cambiaban por seed o SQL.

- **Perfil base**: `GET` y `PUT /api/admin/profile` (titular, resumen, contacto y disponibilidad, bilingües), con la página `/admin/portada`, que previsualiza el hero antes de guardar.
- **CRUD** de idiomas, enlaces sociales, educación, certificaciones y proyectos, con la plantilla de capas de `admin-experience-crud`. Páginas `/admin/formacion` y `/admin/proyectos`.
- **Analítica por origen**: el agregado suma `byReferrer`, con el origen normalizado a su dominio y lo vacío agrupado como "directo". Lee lo que ya estaba guardado, sin capturar nada nuevo. El dashboard lo muestra en una tabla.
- Un perfil curado puede dejar el titular vacío y heredar el del perfil base.
- Sin migración: todos los campos ya existían. Verificado: 420 unitarios, 140 e2e y 153 del frontend.

## Update — Octubre 2026 (ronda 1.1, changes 2 y 3 — `add-server-rendered-head` y `add-curated-profile-lifecycle`)

Mergeados en PR #7 y #8, más la corrección de #11 sobre el head. Archivados en `openspec/changes/archive/2026-10-08-*`, con sus specs sincronizadas.

### Change 2 — el link compartido dice quién es Manuel
- `GET /api/public/profile-head?slug=&lang=` devuelve el fragmento de `<head>` de cada perfil (title, description, canonical, Open Graph, Twitter, robots y JSON-LD). Siempre responde 200 y lo arma el mismo composer de la ruta pública. Los perfiles no públicos dan el genérico con `noindex`.
- Caddy procesa `index.html` con `templates` y lo inserta con `httpInclude`. Si la API falla o tarda más de 500 ms, el sitio sirve el head de fallback (#11 cubrió también los 4xx/5xx). El fragmento de cada perfil público se cachea un minuto.
- `og:image` pasa a ser un PNG de 1200×630 en lugar del SVG. El cliente reutiliza las etiquetas del servidor en lugar de duplicarlas.
- Pendiente: la verificación con LinkedIn y Slack, que necesita el sitio desplegado (`docs/RELEASE-1.0.0-CHECKLIST.md`).

### Change 3 — duplicar, archivar, enumerar y renombrar
- Tres ejes disjuntos: `visibility` (quién puede abrirlo), `archivedAt` (si sigue vivo: archivado da 404, siempre) y `listed` (si se enumera). La decisión de acceso está en una sola función, `resolvability`, con la tabla de verdad de doce casos.
- Duplicar (`POST …/{id}/duplicate`): la copia nace privada y no enumerada. Archivar y desarchivar con endpoints propios: se conservan las visitas.
- Alias de slug: renombrar no rompe los links ya enviados. El menú de perfiles solo aparece en la home.
- Primera migración incremental, aditiva: `20261005201934_curated_profile_lifecycle`.

## Update — Octubre 2026 (ronda 1.1, change 1 — `unify-section-catalog`; CI)

Primer change de la ronda 1.1 (`docs/ROADMAP-1.1.md` § 4), mergeado en PR #4 y archivado en `openspec/changes/archive/2026-10-05-unify-section-catalog/`. Antes, en PR #2, se agregó el CI.

### Catálogo de secciones
- **Una sola fuente de verdad**: `SECTION_IDS` en el dominio del backend, con 9 ids en orden canónico (`hero, stats, experience, skills, projects, education, certifications, presence, contact`). Viaja al cliente como enum `SectionId` del OpenAPI. Antes el backend declaraba 7 y el frontend 9.
- **El backend decide el orden final**: el composer aplica el orden, el ocultado y el relleno (las secciones con datos que no figuran en `sectionsOrder` van al final) y descarta las vacías. El frontend renderiza `sections` tal cual llega; desaparecen `orderSections` y `hasData` del cliente.
- **Validación**: un id fuera del catálogo en `sectionsOrder` o `sectionsHidden` responde 400 nombrando el id, al crear, al editar y en el preview.
- **Contrato que compila**: el registro de componentes del frontend es `Record<SectionId, …>`; si el backend agrega una sección y el cliente no la implementa, el build falla.
- **Seed**: las plantillas y `all` usan `SECTION_IDS`. Visiblemente se ven las mismas secciones; `projects` y `presence` pasan del final a su lugar canónico.
- Specs sincronizadas: `curated-profile-resolution` (requisito nuevo *Catálogo canónico de secciones*; *Secciones ordenadas y ocultas* reescrito), `layout-engine` y `admin-curated-profile-crud` (*Validación de ids de sección*).

### CI (`.github/workflows/ci.yml`)
- En cada push y PR a `main`: backend (lint, typecheck, unitarios, build y control de que `openapi.json` siga al día), backend e2e contra Postgres 16 con `prisma migrate deploy` y seed, y frontend (lint, tests y build). Cierra el ítem CI/CD del checklist 1.0.x.
- `asyncUtilTimeout` de Testing Library a 5 s: las pantallas lazy del backoffice fallaban al azar con el segundo por defecto.

## Update — Octubre 2026 (defectos D-01 y D-02 de la suite de regresión manual)

Los dos defectos que encontró la primera ejecución completa de la suite (`docs/MANUAL.md` § 6.1, 5 de octubre de 2026). Corregidos en PR #1; PR #3 agrega la cobertura de punta a punta y una guardia general.

### D-01 — El dashboard no mostraba las visitas de hoy
- `GET /api/admin/analytics/views`: el rango `from`/`to` es **cerrado**. Una fecha sin hora se resuelve al borde de su día en UTC —inicio para `from`, último milisegundo para `to`— en `range-boundaries.ts`; un instante completo se respeta tal cual, para consultar ventanas de horas. Antes `to=<fecha>` caía en la medianoche inicial y el panel, que manda `to=<hoy>`, nunca contaba el día en curso.
- Spec `profile-view-analytics`: requisito nuevo *El rango de fechas es cerrado*. Tests unitarios de los bordes y e2e del día en curso.

### D-02 — Omitir un objeto obligatorio respondía 500
- `@IsDefined()` en los campos bilingües obligatorios: `role` y `summary` de experiencias, `title` y `headline` de perfiles curados y `name` de categorías de skills. Ahora responden 400, como ya exigían `api-platform` y las specs de CRUD. Los `PATCH` parciales no cambian: `PartialType` anula el `@IsDefined()`.
- `backend/test/dto-validation.spec.ts`: por cada DTO de entrada listado, un cuerpo sin cada campo obligatorio, o con él en `null`, falla la validación.
- `backend/test/security.spec.ts` (PR #3): guardia sobre los metadatos de `class-validator` de **toda** clase validada en `src/`; un `@ValidateNested()` sin `@IsOptional()` debe llevar `@IsDefined()`. Cubre los DTO que todavía no están en la lista anterior.
- `backend/test/admin.e2e-spec.ts` (PR #3): las seis omisiones por HTTP responden 400 con el campo en el mensaje, sin crear nada.

## Update — Septiembre 2026 (Fase 6 — change OpenSpec `add-production-hardening`)

Hardening para el release 1.0.0 (propuesta aprobada por Human Gate, commit `33029cc`). Cierra los 6 bloqueantes del checklist y 5 de los 6 importantes; el sexto (backups) no es código.

### Backend (`backend/`)
- `AllExceptionsFilter` global: todo error sale como `{ statusCode, message, error, requestId, timestamp }`, sin stack traces, SQL ni códigos de Prisma; el detalle va al log.
- `GET /health` (200 / 503 según la base, con timeout de 2 s) y `GET /health/live`, fuera del prefijo `/api`, sin autenticación y exentos del rate limiting.
- Arranque seguro: con `NODE_ENV=production` la API no levanta con el `JWT_SECRET` de ejemplo, con menos de 32 caracteres, con `ANALYTICS_SALT` repetida o con `FRONTEND_URL` sin https. Swagger solo se publica con `ENABLE_API_DOCS=true`.
- Rate limiting: global por IP (`@nestjs/throttler`) y un guard propio para el login con 429 y `Retry-After`.
- Helmet ajustado a una API JSON, HSTS y redirección 301 a https por `X-Forwarded-Proto` en producción, `SESSION_COOKIE_SAMESITE` configurable (`none` fuerza `Secure`).
- Logs estructurados con pino: JSON en producción, `LOG_LEVEL`, `requestId` por petición (cabecera, cuerpo de error y log) y redacción de credenciales; el `?token=` de los perfiles protegidos se censura.
- `GET /robots.txt` y `GET /sitemap.xml` con los perfiles `PUBLIC` sobre `FRONTEND_URL`.
- Scripts: `prisma:deploy`. Variables nuevas documentadas en `.env.example`.

### Frontend (`frontend/`)
- Metadatos por perfil y por idioma: título, descripción, canonical, OpenGraph, Twitter Card y JSON-LD `Person`; `noindex` en perfiles no públicos y en `/admin`. `index.html` trae metadatos base para rastreadores sin JavaScript.

### Documentación
- **`docs/DEPLOY.md` (nuevo)**: runbook de producción con variables por entorno, generación de secretos, orden de arranque, healthcheck del proveedor, verificación posterior, rollback y backups con su prueba de restauración.
- `docs/RELEASE-1.0.0-CHECKLIST.md` reescrito con el estado real de los 18 ítems.

### Datos
- Sin cambios en `cv-data.json` ni en el schema.

## Update — Septiembre 2026 (Fase 5 — change OpenSpec `add-admin-backoffice`)

Backoffice visual bajo SDD (propuesta aprobada por Human Gate, commit `379bf46`).

### Backend (`backend/`)
- Sesión del panel por cookie `httpOnly` (`portfolio_session`): la emite `POST /api/auth/login`, la borra `POST /api/auth/logout` y el guard acepta cookie o `Authorization: Bearer`. CORS con `credentials`.
- `POST /api/admin/curated-profiles/preview`: resuelve un perfil curado en borrador sin persistir ni registrar visitas, con el mismo cuerpo que la ruta pública. Para lograrlo se extrajo `CuratedProfileComposer` (pasos 3-5 y 7 del núcleo) de `ResolveCuratedProfileUseCase`, que ahora conserva visibilidad, token y registro de visita.
- `GET /api/admin/themes`: catálogo de temas para el customizador (`findAll()` en `ThemeRepository`).
- Contrato: `endDate`, `techFocus`, `themeId` y `accessToken` se declaraban como `object` en OpenAPI por un `@ApiPropertyOptional({ nullable: true })` sin `type`; ahora son `string`.

### Frontend (`frontend/`)
- Panel `/admin` en un chunk aparte (`React.lazy`): login, dashboard, experiencias, skills, perfiles curados.
- Dashboard de visitas con rango de fechas y gráficos propios (sin librería de charts).
- CRUD visual con campos bilingües (`LocalizedField`), listas de chips (`ChipListField`), confirmaciones y avisos (`sonner`).
- Constructor con preview en vivo (retardo de 400 ms, tokens del tema fuera de la clave), selección por tags del universo real, include/exclude por experiencia, orden y ocultamiento de secciones, visibilidad, token y link público con copiar y abrir.
- Customizador de tema en tiempo real: 8 colores con selector y hexadecimal, tipografía, modo, densidad y radio; guarda solo las diferencias contra el tema base.
- Tests: 118 en el frontend (eran 56) y 182 + 91 en el backend (eran 168 + 73).

### Datos
- Sin cambios en `cv-data.json` ni en el schema. El perfil `verificacion-fase5`, creado durante la verificación, se borró al terminar.

## Update — Septiembre 2026 (Fase 4 — change OpenSpec `add-public-frontend-theming`)

Frontend público + motor de theming bajo SDD (propuesta aprobada por Human Gate, commit `62a49d6`).

### Backend (`backend/`)
- Script `npm run openapi:export` (`scripts/export-openapi.ts`): escribe `backend/openapi.json` con el mismo documento de `/api/docs-json`, sin abrir puerto ni conectar a la base; `swagger.ts` expone `buildOpenApiDocument`. `openapi.json` se versiona.

### Frontend (`frontend/`, nuevo)
- SPA React 19 + Vite 8 + TypeScript 5.9 estricto + Tailwind 4 + shadcn/ui + Motion + TanStack Query + react-router 8 + Zustand + Zod. Tipos generados con `openapi-typescript` (`npm run api:types` → `src/shared/types/api.d.ts`, versionado, test de deriva por hash) y cliente `openapi-fetch`.
- Motor de theming: `ThemeTokens` (zod) compatible con `Theme.tokens` del seed, 5 presets, `tokensToCssVars` → `--t-*` aplicadas por `ThemeProvider` en el contenedor raíz; Tailwind `@theme inline` y variables de shadcn derivadas. Selector de presets (`?theme=`), modo, densidad, radio, tipografía y animaciones (respeta `prefers-reduced-motion`).
- Layouts `classic` y `sidebar` (`?layout=`), orden de secciones de la API + conocidas faltantes al final, ocultas/vacías omitidas, `stats` derivadas.
- Home = perfil curado `all`; `/:slug`; menú agrupado por `roleType` (dropdown/panel lateral); estados de carga, error con reintento, 404 propia y formulario de token para PROTECTED (`X-Access-Token`, `?token=`).
- Bilingüe: `?lang=` > `navigator.language`; diccionario `es`/`en` con fallback; toda petición envía `?locale=`.
- Tests Vitest (12 archivos, 56 tests) con Testing Library + MSW; verificación visual con capturas en `openspec/changes/archive/…/verification/`.

### Datos
- Sin cambios en `cv-data.json` ni en el schema. Nota: el perfil `all` no tiene `roleType`; el menú lo muestra como grupo "Perfil completo".

## Update — Septiembre 2026 (change OpenSpec `add-portfolio-sections-api`, previo a Fase 4)

Cierra el hueco de datos para el frontend público (propuesta aprobada por Human Gate, commit `145d4df`).

### Backend (`backend/`)
- Módulos mínimos `education` (educación + certificaciones), `project` y `social-link`: entidades, puertos de lectura, adaptadores Prisma, casos de uso y endpoints `GET /api/education`, `/api/certifications`, `/api/projects`, `/api/social-links` (solo visibles, orden `order`, locale negociado).
- La vista curada agrega `projects` (filtrados por tags + overrides, mismo espacio de ids), `education`, `certifications` y `socialLinks`; `PortfolioSectionsLoader` agrupa las cuatro lecturas.
- Specs: nueva `public-portfolio-sections-api`; `curated-profile-resolution` con la regla de proyectos y la forma completa ampliada.

## Update — Septiembre 2026 (Fase 3 — change OpenSpec `add-auth-and-crud`)

Backoffice API bajo SDD (propuesta aprobada por Human Gate, commit `31cdbe7`).

### Backend (`backend/`)
- Módulo `auth`: `LoginUseCase` con puertos `PasswordHasher` (argon2id) y `TokenSigner` (JWT HS256 vía `@nestjs/jwt` 11 + Passport); `JwtAuthGuard` en todo `/api/admin/*`; `GET /api/auth/me`; `npm run admin:bootstrap`.
- CRUD de experiencias, categorías/skills y perfiles curados con DTOs bilingües `{ es, en? }`, `PATCH` parcial, reglas de dominio (`validateExperience`, `validateCuratedProfile`), `ValidationError` → 400 y `ConflictError` → 409. Campos desconocidos → 400 en rutas con cuerpo (pipe estricto por controller; el global solo transforma).
- Módulo `analytics`: `ProfileView` registrado en cada resolución pública exitosa (transacción `create` + `views++`, IP solo como HMAC-SHA256) y `GET /api/admin/analytics/views` (total, por perfil, por idioma, por día).
- Config: `JWT_SECRET` (min 16), `JWT_EXPIRES_IN`, `ANALYTICS_SALT`; CORS con `POST/PATCH/DELETE` y `Authorization`.
- Tests: 157 unitarios + 65 e2e (auth, backoffice, Fase 1 y 2).

### Docs sincronizadas
- `CLAUDE.md`: checkbox Fase 3; paso 6 del núcleo implementado; comando `admin:bootstrap`.
- `ARCHITECTURE.md` §6/§7: rutas admin reales y Fase 3 marcada.
- `DATA-POPULATION.md`: el seed convive con la edición por API y preserva `AdminUser`.
- `backend/.env.example`: `ADMIN_NAME`, `ANALYTICS_SALT`, notas de `JWT_SECRET`.

## Update — Septiembre 2026 (Fase 2 — change OpenSpec `add-curated-profile-resolution`)

Núcleo del producto implementado bajo SDD (propuesta aprobada por Human Gate, commit `67ea1a9`).

### Backend (`backend/`)
- Módulo `curated-profile`: `ResolveCuratedProfileUseCase(slug, locale, accessToken?)` y `ListCuratedProfilesUseCase`; servicios de dominio puros `select-by-tags` (intersección + overrides), `select-skill-categories`, `resolve-sections`; value object `AccessToken` (comparación en tiempo constante).
- Módulos mínimos `skill` y `theme` (dominio + puerto + adaptador Prisma); `merge-theme-tokens` (merge profundo inmutable de `themeOverrides`); preset por defecto `modern-dark`.
- Endpoints `GET /api/curated-profiles` (solo PUBLIC) y `GET /api/curated-profiles/:slug` (404 PRIVATE/inexistente, 401 PROTECTED sin token vía `X-Access-Token` o `?token=`).
- **Orden canónico de experiencias pasa a cronológico** (`startDate` desc, `order` asc como desempate) en toda la API, incluido `GET /api/experiences` (decisión D1, aprobada). Motivo: los datos reales tenían 2 casos donde `order` no era cronológico.
- `AccessDeniedError` en shared + mapeo a 401. `ProfileModule`/`ExperienceModule` exportan sus puertos.
- Tests: 117 unitarios (incluye arquitectura) + 43 e2e.

### Docs sincronizadas
- `CLAUDE.md`: checkbox Fase 2; § núcleo actualizado (orden canónico, `ProfileView` en Fase 3, visibilidad).
- `ARCHITECTURE.md` §6/§7: rutas de Fase 2 marcadas; endpoint `access` descartado.
- `DATA-POPULATION.md`: overrides no viven en el JSON; orden cronológico.
- `openspec/specs/public-experience-api`: requisito de orden modificado.

## Update — Septiembre 2026 (Fase 1 — change OpenSpec `add-backend-base`)

Primer change de código bajo disciplina SDD con OpenSpec (`openspec/`), aprobado por Human Gate antes de implementar.

### Backend (`backend/`)
- Proyecto NestJS 11.2 + Prisma 6.19 con TypeScript estricto, ESLint/Prettier, Jest.
- Migración inicial versionada `prisma/migrations/20260906055928_init` (14 tablas) generada con `migrate dev`; sin `db push`.
- Seed operativo e idempotente desde `docs/cv-data.json` + `npm run seed:verify` (conteos calculados en runtime desde el JSON).
- Módulos de referencia `profile` y `experience` en Clean Architecture (domain/application/infrastructure) con `Result<T,E>`, puertos + tokens Symbol, adaptadores Prisma, casos de uso con tests mock.
- Endpoints públicos `GET /api/profile`, `GET /api/experiences`, `GET /api/experiences/:id`; Swagger en `/api/docs`, OpenAPI en `/api/docs-json`.
- i18n: núcleo puro reubicado a `shared/domain/i18n` (la ruta `shared/infrastructure/i18n/resolve-locale.ts` queda como fachada + `normalizeLocale`). Negociación `?locale=` > `?lang=` > `Accept-Language` > `es`, header `Content-Language`.
- Tests: 56 unitarios (incluye test de arquitectura de la regla de dependencia) + 26 e2e.

### Docs sincronizadas
- `SPECS-POR-FASE.md`: el criterio de seed refleja los conteos reales (15 experiencias; 13 plantillas + `all` = 14 perfiles curados).
- `ARCHITECTURE.md` §6: rutas públicas planas bajo `/api` (superan el borrador `/api/public/*`); Fase 1 marcada.
- `I18N.md` §4/§9: ubicación del núcleo i18n y precedencia de locale.
- `KICKOFF-ClaudeCode.md`: el paquete npm de OpenSpec es `@fission-ai/openspec`.
- `CLAUDE.md` / `README.md`: checkbox Fase 1.

## Update — Junio 2026 (plantilla de specs por fase para SDD)

Añadido `docs/SPECS-POR-FASE.md`: una especificación ejecutable por cada una de las 6 fases (objetivo, alcance, fuera de alcance, criterios de aceptación verificables y prompt de arranque para Claude Code). Formaliza el flujo de Spec-Driven Development: especificar → planificar → implementar → verificar, una fase a la vez. Referenciado desde ARCHITECTURE.md y CLAUDE.md.

## Update — Junio 2026 (checklist de release 1.0.0)

Añadido `docs/RELEASE-1.0.0-CHECKLIST.md`: guía de hardening para producción priorizada en bloqueantes (secretos, migraciones, CORS, validación, manejo de errores, healthcheck), importantes (rate limiting, Helmet, logging, tests mínimos, SEO, backup DB) y deseables (export PDF, a11y, caché, analítica, CI/CD, repos destacados). La "Fase 6 — Pulido" de `ARCHITECTURE.md` se reescribió como "Fase 6 — Hardening para producción" y apunta a este checklist. El deploy real queda como último paso, tras cerrar bloqueantes e importantes.

## Update — Mayo 2026 (taxonomía de navegación + perfiles Tech Lead .NET y Generalista)

Enriquecidas experiencias recientes y añadida una taxonomía de navegación para agrupar los perfiles curados por tipo de rol y tecnología.

### Taxonomía de navegación (nuevo)
Cada perfil curado ahora tiene dos campos para el menú:
- **`roleType`** (LocalizedText) — categoría de rol: Tech Lead, Backend, Fullstack, DevOps, Arquitecto, Liderazgo, Generalista.
- **`techFocus`** (string) — tecnología destacada: .NET, Java, Node / React, Azure, etc.

El menú de navegación se agrupa por `roleType` y muestra el `techFocus` como subtítulo de cada perfil. En `schema.prisma`, `CuratedProfile` gana `roleType` (Json) y `techFocus` (String).

### Perfiles curados: 11 → 13
Añadidos:
- **tech-lead-dotnet** — Tech Lead · .NET · Modernización Legacy. Acento `#5B2C87`. filterTags: leadership, dotnet, microservices, migration, microsoft, integration, fullstack.
- **generalist-polyglot** — Senior Software Engineer (Generalista) · Polyglot. Acento `#0F766E`. filterTags amplios (java, dotnet, nodejs, fullstack, microservices, cloud, fintech, leadership) — pensado para recruiters con búsquedas abiertas.

### Experiencias enriquecidas (bilingüe ES/EN)
- **K27** → rol "Líder Técnico de Desarrollo": liderazgo de equipo, migración .NET/React, PoC de Kubernetes para banca. Tags nuevos: leadership, fullstack, migration, banking.
- **Tul** → rol "Software Technical Lead · DevOps": separación explícita LT + ingeniería DevOps. Tag nuevo: devops.
- **NEXTGO** → rol "Software Technical Lead · DevOps": LT + IaC/CI-CD destacado.
- **Banco Ganadero** → rol "Fullstack Developer · Encargado de Proyecto": diseño/desarrollo/puesta en producción de GanaSafi (ahorro e inversión) + liderazgo de proyecto con 3 personas. Tag nuevo: leadership.

---

## Update — Mayo 2026 (LinkedIn agregado a la presencia pública)

Sumado LinkedIn como tercer canal de presencia pública, completando el tríptico profesional.

### `cv-data.json`
- Nueva entrada en `profile.socialLinks`: **linkedin** con URL pública verificada (`/in/manuel-joaquin-saavedra-severiche-266a4b125`), `featured: true`.
- Descripción bilingüe basada en el headline público real del perfil ("Senior Full-Stack Software Architect | Senior Tech Lead | Senior Fullstack Developer").

### Demo principal (`demo.html`)
- Reorganización de la sección "Presencia Pública" para acomodar tres enlaces sin amontonar.
- Layout actualizado: **dos tarjetas hero arriba** (GitHub + LinkedIn, grid 1:1) y **YouTube como banda inferior full-width**.
- Nuevo variant CSS `.presence-card--strip` para el formato banda de YouTube.
- Color de marca LinkedIn (`#0a66c2`) aplicado al ícono con clase `.presence-icon--li`.
- Title de sección actualizado: "Código, Red Profesional y Comunidad".

### Decisión de diseño
- **GitHub y LinkedIn como protagonistas duales** — GitHub representa el código y la práctica técnica abierta; LinkedIn representa la trayectoria profesional y el canal de contacto formal. Ambos cumplen funciones complementarias críticas para un perfil senior buscando oportunidades.
- **YouTube se mantiene discreto** — el banda inferior reduce su peso visual sin esconderlo.
- **Sin scraping de LinkedIn** — la descripción se basa solo en el headline público que aparece en resultados de búsqueda (verificado), no en contenido scrapeable del perfil.

---

## Update — Mayo 2026 (presencia pública: GitHub + YouTube)

Añadida la sección de presencia pública al MVP, con GitHub como protagonista visual y YouTube como acompañante discreto.

### Nuevos modelos en `schema.prisma`
- **`SocialLink`** — enlaces a redes (platform, handle, url, label, description, stats, featured, visible).
- **`FeaturedRepository`** — curaduría manual de repos destacados (NO un dump del API de GitHub).

### `cv-data.json` extendido
- `profile.socialLinks` → 2 entradas (github + youtube) con descripción bilingüe honesta.
- `profile.featuredRepositories` → placeholder con `visible: false` esperando curaduría manual de Manuel sobre cuáles repos profesionales destacar (los visibles en su perfil GitHub son mayoritariamente académicos UPSA).

### Demo principal (`demo.html`)
- Nueva sección "Presencia Pública · Código y Comunidad" entre Skills y Footer.
- Tarjeta GitHub grande (protagonista) con icono SVG, handle, descripción narrativa, stats (67 repos, 10+ años activo) y badges (Pull Shark, Arctic Code Vault).
- Tarjeta YouTube lateral discreta con descripción honesta de "contenido mixto técnico".

### Decisiones de diseño documentadas
- **GitHub protagonista, YouTube discreto** (decisión de Manuel).
- **Sin scraping automático de GitHub:** la lista de repos destacados se cura manualmente para evitar mostrar repos universitarios antiguos que diluyen el mensaje profesional.
- **YouTube descrito de forma honesta:** "contenido mixto técnico" sin inventar temáticas que no se pudieron verificar (RSS bloqueado al scraping).

---

## Update — Mayo 2026 (perfil Backend Payments / Ruby on Rails)

Añadido un perfil curado para vacantes de backend de pagos con Ruby on Rails.

### Perfiles curados: 10 → 11
Añadido:
- **backend-payments-ror** — Ingeniero Backend de Pagos · Fintech · Ruby on Rails (en formación). Acento ruby `#9B1C2E`. filterTags: `payments, fintech, banking, ruby, messaging, integration`. Resuelve 7 experiencias (Ensitech, Eron/Directa24, Tul, Banco Ganadero, SCVS, NSoft, Delta Cargo).

### Tags nuevos en experiencias
- `payments` — añadido a Ensitech, Eron/Directa24, Banco Ganadero.
- `ruby` — añadido a Ensitech (refleja formación autodidacta en Ruby/Rails, posicionada con honestidad).

### Nota de posicionamiento
Este perfil encarna el criterio de honestidad aplicado en el CV correspondiente: lidera con la fortaleza real (backend de pagos, fintech, ISO 8583, TDD, SQL avanzado, event-driven) y declara Ruby on Rails como formación en curso, sin inflar. Las equivalencias técnicas (JUnit↔RSpec, BigQuery↔Snowflake, Grafana↔Datadog) se marcan como tales, nunca como la herramienta exacta.

---

## Refactor — Mayo 2026 (post-CVs adicionales)

Actualización de los datos consolidados para reflejar los CVs generados después del scaffold inicial.

### Perfiles curados (profileTemplates): 6 → 10
Añadidos:
- **ai-software-engineer** — Hybrid AI coding (Claude Code, Cursor, MCP), full-stack TS/Python. Acento violeta `#6D28D9`.
- **fullstack-microsoft** — Ecosistema Microsoft end-to-end: .NET, SQL Server, reporting, modernización legacy. Acento `#0078D4`.
- **devops-azure** — DevOps con Azure al frente: Azure DevOps, Terraform, K8s, incident management. Acento `#0078D4`.
- **software-architect** — Arquitectura de software: microservicios, patrones, alto rendimiento. Acento `#1E293B`.

### Tags nuevos en experiencias
- `ai-engineer` — añadido a Ensitech, K27, Tul (donde se usó IA en el flujo).
- `microsoft` — añadido a Ensitech, K27, Delta Cargo, YPFB, NSoft, Banco Ganadero.
- `python` — añadido a Ensitech.
- `azure` — reforzado en K27, Ensitech.
- `fullstack` / `nodejs` — reforzados donde correspondía (Vidoomy, Tul, Banco Ganadero).

### Nueva sección: projects
- **portfolio-web** — el propio portafolio (NestJS + React + Prisma, construido con Claude Code).
- **erp-awa** — ERP AWA de NSoft (de cero a producción).

### Schema
- Nuevo modelo `Project` (name, role, period, summary, technologies, tags, url, order, visible).

### Seed
- Carga de `projects` añadida.
- Heurística de tags por categoría de skill ampliada con `ai-engineer`, `microsoft`, `python`, `azure`.

### Resolución verificada (experiencias / proyectos que matchean por perfil)
```
java-senior-backend      → 11 exp, 1 proy
fullstack-nest-react     → 13 exp, 2 proy
devops-platform          →  8 exp, 0 proy
dotnet-backend           →  7 exp, 1 proy
it-leadership            →  6 exp, 1 proy
integration-architect    →  7 exp, 0 proy
ai-software-engineer     →  9 exp, 1 proy
fullstack-microsoft      →  7 exp, 1 proy
devops-azure             → 10 exp, 1 proy
software-architect       → 12 exp, 1 proy
```
