# enforce-strict-site-csp — CSP estricta del sitio (F0 del re-look)

> Fase **F0** de `docs/relook/PROPUESTA-RELOOK.md` («Hallazgo lateral» y fila F0 del «Plan por fases»). El owner decidió el 2026-12-26 que va como change aparte (pregunta 2) y el 2026-12-27 que las cinco familias de Google se **alojan en el sitio** y que la política estricta se **activa directo**, con la vuelta atrás por `CSP_HEADER` sin reconstruir la imagen. No materializa una fase de `docs/SPECS-POR-FASE.md`: endurece `site-security-policy` y toca `web-performance`, `theme-customizer`, `admin-backoffice-shell`, `printable-curated-profile` y `platform-manual`. Caso de prueba reservado: **TC-74**.

## Why

Verificado contra `origin/main` (`2a72406`):

- **La CSP real no es la que se daba por hecha.** `frontend/Caddyfile` (línea 88) sirve `style-src 'self' 'unsafe-inline' https://fonts.googleapis.com` y `font-src 'self' https://fonts.gstatic.com`. Con `'unsafe-inline'` en `style-src`, una inyección de HTML puede meter CSS arbitrario (exfiltración por selectores de atributo, superposición de contenido falso en el panel), y el sitio depende de un tercero para pintar temas.
- **Quién necesita hoy `'unsafe-inline'`** (búsqueda en `frontend/src` y en las dependencias del build):
  - `sonner` 2.0.8 inserta un `<style>` con todo su CSS al importarse (`__insertCSS`), sin nonce. Lo usan el `Toaster` del panel y 7 llamadas a `toast.success`/`toast.error`.
  - `react-style-singleton` 2.2.3 (vía `react-remove-scroll` y `react-remove-scroll-bar`, dependencias de Radix) inserta un `<style>` **con contenido dinámico** (el ancho medido de la barra de desplazamiento) cada vez que se abre un `Dialog`, `AlertDialog`, `Sheet`, `Select` o `DropdownMenu` modal.
  - `@radix-ui/react-select` 2.3.7 renderiza en `SelectViewport` un `<style>` **estático** (ocultar la barra del visor).
  - Los scripts de calidad: `check-a11y.mjs` (línea 526) y `capture-manual.mjs` (línea 1161) usan `page.addStyleTag({ content })`, que también es un `<style>` en línea.
- **Google Fonts.** `themes/fonts.ts` inyecta `<link href="https://fonts.googleapis.com/css2?...">` para Poppins, Playfair Display, JetBrains Mono, Lora y Merriweather cuando el tema las usa (ningún preset ni el seed las usa: llegan por el customizador). Inter ya es propia (D6 de `improve-mobile-performance`).
- **Lo que no hace falta tocar:** el build no deja scripts ni estilos en línea en `index.html`; React aplica la prop `style` por CSSOM (no la bloquea la CSP); `motion` anima con WAAPI; el JSON-LD es un bloque de datos; la hoja imprimible es CSS del bundle; el `iframe` sin `src` del modo Móvil hereda la política y solo copia `<link>` en producción.
- **Los checks que abren páginas no miran la CSP.** `a11y:check` guarda los errores de consola como nota y no falla; `perf:check` y `print:check` no los miran. Una violación nueva pasaría el CI en verde.

## What Changes

- **Política final** (D1), en `frontend/Caddyfile`:
  `default-src 'self'; script-src 'self'; style-src 'self' 'sha256-441zG27rExd4/il+NvIqyL8zFx5XmyNQtE381kSkUJk=' 'sha256-47DEQpj8HBSa+/TImW+5JCeuQeRkm5NMpJWZG3hSuFU='; font-src 'self'; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'`.
  Cambian `style-src` (sin `'unsafe-inline'` ni Google, con dos hashes: el del `<style>` de Radix Select y el de la cadena vacía, D3) y `font-src` (solo `'self'`); el resto queda igual. Activación directa (`Content-Security-Policy`), con `CSP_HEADER` para pasar a solo-reporte sin rebuild.
- **Estilos de dependencias sin `<style>` en línea** (D2, D3):
  - `react-style-singleton` se reemplaza, con un alias de Vite, por un módulo propio con la misma API que aplica los estilos con **hojas construidas** (`CSSStyleSheet` + `document.adoptedStyleSheets`), que la CSP no bloquea. Cubre todo lo que usa `react-remove-scroll` sin tocar los componentes de Radix.
  - El `<style>` estático de Radix Select se autoriza por **hash**; `caddyfile.spec.ts` deriva el hash de la dependencia instalada y falla si deja de coincidir.
- **Avisos propios en lugar de `sonner`** (D4): `shared/components/ui/toast.tsx` con la misma forma de uso (`toast.success`, `toast.error` con `description`, `toast.dismiss`), éxito en una región `role="status"` y error en una `role="alert"`, botón **Cerrar aviso**, cierre automático que se pausa con el puntero o el foco y la misma ubicación sobre la barra de acciones. Se quitan `sonner` y `next-themes` (sin uso) de `package.json`.
- **Fuentes alojadas** (D5, D6): `@fontsource/poppins`, `@fontsource/playfair-display`, `@fontsource/jetbrains-mono`, `@fontsource/lora` y `@fontsource/merriweather` (subconjunto latino, estilo normal, los pesos de 400 a 800 que publica cada familia). Cada familia tiene su hoja en `themes/fonts/<familia>.css`, que `ensureFontLoaded` pide con un `import()` dinámico solo cuando el tema la usa: sale como `<link rel="stylesheet">` del propio origen y sus woff2 van a `/assets/` con hash (caché inmutable). Las licencias OFL se copian a `public/fonts/licenses/`. El arranque público no carga ni un byte de esas familias.
- **Los checks fallan ante una violación** (D7): un módulo común `scripts/lib/csp-violations.mjs` junta las violaciones (evento `securitypolicyviolation` y mensajes de consola) y `a11y:check`, `print:check` y `manual:capture` salen con 1 si hay alguna; `perf:check` lee `errors-in-console` de Lighthouse. Los scripts dejan `addStyleTag` y usan hojas construidas. `a11y:check` suma una entrada que abre un `Select`, un aviso de éxito y uno de error, y el modo Móvil del constructor con una familia alojada. `perf:budget` falla si algo de `dist/` nombra `fonts.googleapis.com` o `fonts.gstatic.com` o trae una fuente en `data:`. El job `web-quality` comprueba la cabecera del contenedor.
- **Vuelta atrás documentada** (D8): `docs/DEPLOY.md` § 9.5 y `docs/DEPLOY-RAILWAY.md` explican cómo pasar a solo-reporte con `CSP_HEADER` declarado en `.railway/railway.ts` (`railway config plan` → `apply`, redespliega `web` sin reconstruir), cómo leer la consola y cómo volver.
- **Manual** (D10): **TC-74 — La política estricta no rompe el sitio ni el panel**, la lista de fuentes del customizador y la fila de diagnóstico de la CSP actualizadas.

## Non-goals

- **Endpoint de reportes** (`report-to` / `report-uri`): no hay hoy dónde recibirlos; queda como pregunta abierta.
- **Trusted Types** (`require-trusted-types-for 'script'`) y `upgrade-insecure-requests` (Railway termina el TLS en el borde; la razón de `polish-builder-and-edge` sigue).
- **El manual HTML** (`docs/manual/index.html`): se publica aparte y no lo sirve el contenedor `web`; sigue cargando sus fuentes de Google (`platform-manual` § «Sin dependencias nuevas en el manual» no cambia).
- **Nonce por petición**: descartado en D2 (ver `design.md`).
- **Backend, contrato y base**: sin cambios. La API sigue sin recibir la CSP del borde.
- **F4 a F6 del re-look** y la política de navegadores (preguntas 3 a 5 de la propuesta, abiertas).

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `site-security-policy`: política sin `'unsafe-inline'` ni Google, estilos de dependencias sin `<style>` en línea, sitio sin Google Fonts, checks que fallan ante violaciones y vuelta atrás documentada.
- `web-performance`: Inter y las cinco familias de los temas desde el propio origen, bajo demanda y sin bytes en el arranque.
- `theme-customizer`: la lista de fuentes son las familias alojadas.
- `admin-backoffice-shell`: avisos propios y accesibles; la ubicación sobre la barra de acciones se conserva sin `sonner`.
- `printable-curated-profile`: la hoja funciona con la CSP vigente sin cambiarla.
- `platform-manual`: caso TC-74.

## Impact

- **Frontend:** `Caddyfile`, `vite.config.ts` (alias), `package.json` y `package-lock.json` (+5 `@fontsource/*`, −`sonner`, −`next-themes`), `index.html` (solo el comentario), `src/themes/fonts.ts` y `src/themes/fonts/*.css`, `public/fonts/licenses/`, `src/shared/lib/style-singleton.ts` (nuevo), `src/shared/components/ui/toast.tsx` (nuevo; se borra `sonner.tsx`), `features/backoffice/shared/AdminShell.tsx` y los 6 archivos que importan `toast` de `sonner`. Pruebas: `fonts.spec.ts`, `caddyfile.spec.ts`, `toast.test.tsx`, `style-singleton.spec.ts`, un test estático sin Google ni `sonner`, y los tests del panel que hoy mockean `sonner`.
- **Scripts:** `scripts/lib/csp-violations.mjs` (nuevo), `check-a11y.mjs`, `check-lighthouse.mjs`, `check-print-pages.mjs`, `capture-manual.mjs` y `check-bundle-budget.mjs`.
- **CI:** `.github/workflows/ci.yml`, paso «Frontend · Caddy con la imagen de producción» del job `web-quality` (comprobación de la cabecera). Sin jobs nuevos.
- **Docs:** `docs/MANUAL.md`, `docs/manual/index.html`, `docs/DEPLOY.md`, `docs/DEPLOY-RAILWAY.md`, `docs/CHANGELOG.md`, `docs/relook/PROPUESTA-RELOOK.md`, `frontend/README.md` si nombra `sonner` o Google Fonts, y `CLAUDE.md` (Roadmap y la decisión de Hardening).
- **Sin impacto en:** backend, `openapi.json`, la base, `.railway/railway.ts` (la vuelta atrás se documenta, no se aplica).
- **Dependencias:** cinco paquetes de fuentes (solo archivos y CSS, sin JS de runtime); salen dos.
