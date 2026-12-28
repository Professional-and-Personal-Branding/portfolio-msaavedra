## MODIFIED Requirements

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
