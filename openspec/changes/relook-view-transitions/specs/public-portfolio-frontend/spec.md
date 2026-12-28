## ADDED Requirements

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
