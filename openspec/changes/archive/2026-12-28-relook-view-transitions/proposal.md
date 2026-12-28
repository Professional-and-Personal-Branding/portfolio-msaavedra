# relook-view-transitions — Transición entre perfiles (F5)

> Fase **F5** de `docs/relook/PROPUESTA-RELOOK.md` («Plan por fases», objeción O-2, pantalla «Barra superior y menú de perfiles»). El owner decidió el 2026-12-28 hacerla **ahora, antes del deploy 1.0.0** (preguntas 3 y 5), con una regla de descarte: **si el LCP retrocede o la mediana de Performance de `perf:check` baja de 85, se descarta y queda solo un fundido, o nada**. Tercero de tres changes en orden: se apila sobre la rama de `relook-motion` (F4), cuyos tokens `--t-dur-base` y `--t-ease-in-out` usa y cuya medición de `perf:check` es la línea base. No materializa una fase de `docs/SPECS-POR-FASE.md`: es pulido de `public-portfolio-frontend`, `web-accessibility` y `web-performance`. Caso de prueba reservado: **TC-76**.

## Why

Verificado contra el código de esta punta (`73925e9`):

- **El cambio de perfil es un salto con esqueleto.** El menú de perfiles existe solo en la home (spec `public-portfolio-frontend` § Navegación por perfiles curados) y lleva de `/` a `/:slug`; el nombre de la barra lleva de vuelta a `/`. Son dos rutas con elementos distintos:
  - `HomePage` y `CuratedProfilePage` (`router.tsx:12` y `:21`) montan cada una su `CuratedProfileView`, así que la vista se vuelve a montar;
  - `useCuratedProfile` arranca en `loading`, porque `placeholderData` solo conserva datos del mismo slug (`use-curated-profile.ts:62-63`);
  - se ve `LoadingSkeleton` y después el hero.
- **O-2 de la propuesta, confirmada.** Una view transition alrededor de la navegación capturaría el esqueleto, porque el perfil llega por TanStack Query después de navegar.
- **El foco se pierde.** Al elegir un perfil del menú, el menú se desmonta con la ruta y el foco queda en `body`. Ni el h1 del hero (`Hero.tsx:36`, `id="hero-title"`) ni el `<main>` lo reciben.
- **No hay continuidad visual** entre perfiles (guía `same-document-transitions`). Es el punto 5 del diagnóstico de la propuesta.

## What Changes

- **Primero los datos, después la navegación** (D1). Al elegir un perfil del menú (o el nombre de la barra), si la transición corresponde (D2):
  - se pide el perfil con `queryClient.fetchQuery`, con la misma clave que va a usar la vista (`curatedProfileQueryKey`, extraída de `useCuratedProfile`);
  - cuando llega, se navega con `navigate(to, { viewTransition: true, state })` de React Router.

  La vista de destino lee la caché (`staleTime` de 5 minutos): **una sola petición y una sola visita**. Si la respuesta tarda más de 1 s o falla, se navega sin transición, como hoy, y la vista se engancha a la misma petición en vuelo.
- **Cuándo hay transición** (D2): con clic primario sin modificadores, `animationsEnabled` (tema con animaciones y sin `prefers-reduced-motion: reduce`), `typeof document.startViewTransition === 'function'` y un destino distinto de la ruta actual. En cualquier otro caso, el `Link` hace lo de hoy.
- **Transición sobria** (D3): fundido de la raíz con `--t-dur-base` (200 ms) y `--t-ease-in-out`. La barra superior lleva su propio `view-transition-name`, así que no parpadea. Todo va dentro de `@supports (view-transition-name: none)` y `@media screen and (prefers-reduced-motion: no-preference)`, más un bloque que apaga las animaciones con `reduce`. Sin estilos en línea: compatible con la CSP estricta.
- **Foco al título** (D4): después de una navegación desde el menú o la barra, con o sin transición, el foco va al h1 del perfil (`#hero-title`, con `tabIndex={-1}`). Si no hay hero (404, token o error), va al `<main>`. No pasa en la carga inicial, ni con atrás y adelante, ni al cambiar idioma o tema.
- **Indicio de espera** (D1): mientras se esperan los datos, el enlace lleva `aria-busy="true"` y el cursor `progress`.
- **Regla de descarte medida** (D5): `perf:check` con 5 corridas sobre la rama de la F4 (línea base) y sobre esta. Si alguna página pública baja de 85 de mediana de Performance, o su mediana de LCP empeora más de 100 ms, se descarta la transición:
  - se quitan el CSS, la espera y el `viewTransition`;
  - el foco al h1 se conserva;
  - «solo un fundido» se evalúa únicamente si la regresión se atribuye a la espera.
- **Auditoría** (D6): `a11y:check` suma la entrada `home-menu-navegacion`. Elige un perfil del menú con el teclado y exige el foco en `#hero-title` y cero violaciones de CSP.
- **Manual** (D7): **TC-76 — Cambiar de perfil sin perder el lugar ni el foco**. Sin capturas.

## Non-goals

- **Transiciones entre documentos** (`@view-transition { navigation: auto }`): la app es una SPA.
- **Atrás y adelante del navegador**: navegan como hoy, sin transición ni espera.
- **Precarga al pasar el puntero o al enfocar.** Cada `GET /api/curated-profiles/:slug` exitoso registra una visita (spec `profile-view-analytics` § Registro de visita en cada resolución pública exitosa): precargar al pasar el puntero contaría visitas de perfiles que no se abrieron. Además, en el teléfono no hay puntero.
- **Loaders de React Router** (D1, alternativa descartada).
- **Morfología de elementos compartidos** (el h1 que viaja de un perfil a otro): la propuesta pide transiciones sobrias.
- **El panel** (`/admin`): sin transiciones.
- **Backend, contrato y endpoints nuevos.**

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `public-portfolio-frontend`: transición entre perfiles con los datos ya cargados y una sola petición.
- `web-accessibility`: foco al título al cambiar de perfil y transiciones apagadas con movimiento reducido.
- `web-performance`: la transición no baja la mediana de Performance de 85 ni empeora el LCP (regla de descarte).
- `platform-manual`: caso TC-76.

## Impact

- **Frontend:**
  - `features/curated-view/hooks/use-curated-profile.ts`: `curatedProfileQueryKey` exportada y usada por el hook;
  - `features/navigation/profile-navigation.ts` (nuevo): hook `useProfileNavigation`;
  - `features/navigation/ProfileMenu.tsx` (`ProfileLink`) y `features/navigation/TopBar.tsx` (nombre);
  - `features/curated-view/CuratedProfileView.tsx` (foco);
  - `shared/components/portfolio/Hero.tsx` (`tabIndex={-1}`);
  - `themes/theme.css` (CSS de la transición);
  - tests: `ProfileMenu.test.tsx`, `TopBar.test.tsx`, `CuratedProfileView` (foco), `profile-navigation.test.tsx` y `theme-css.spec.ts`.
- **Scripts:** `frontend/scripts/check-a11y.mjs` (entrada `home-menu-navegacion`).
- **Docs:** `docs/MANUAL.md` y `docs/manual/index.html` (TC-76), `docs/CHANGELOG.md` y `docs/relook/PROPUESTA-RELOOK.md` (F5 hecha o descartada, con la medición).
- **Sin impacto en:** backend, contrato, base, CSP (sin `<style>` ni `style=` nuevos), `.github/workflows/ci.yml`.
- **`perf:budget`:** el hook va en el arranque por el nombre de la barra. Se estima en menos de 1 KB gzip y se mide en la tarea 5.1.
- **Dependencias:** ninguna nueva. `viewTransition` ya existe en `react-router` 8.3.
