## ADDED Requirements

### Requirement: Foco al título al cambiar de perfil
Después de una navegación desde el menú de perfiles o el nombre de la barra, con o sin transición, el foco SHALL ir al h1 del perfil (`#hero-title`, con `tabIndex={-1}`) o, si no hay hero, al `<main>`. MUST moverse una sola vez por navegación, y MUST NOT moverse en la carga inicial, con atrás o adelante, ni al cambiar idioma o tema.

#### Scenario: Foco en el nombre
- **WHEN** se elige un perfil del menú de la home con el teclado
- **THEN** al terminar la navegación `document.activeElement` es `#hero-title` y el h1 no está en el orden de tabulación

#### Scenario: Perfil inexistente
- **WHEN** la navegación termina en el estado `notFound`
- **THEN** el foco queda en `<main id="contenido">`

#### Scenario: Carga inicial
- **WHEN** se abre `/ejemplo-backend` directamente
- **THEN** el foco no se mueve al h1

#### Scenario: Cambio de idioma después
- **WHEN** tras llegar al perfil desde el menú se cambia el idioma
- **THEN** el foco no vuelve a moverse

#### Scenario: Auditoría con el teclado
- **WHEN** `a11y:check` corre la entrada `home-menu-navegacion` en escritorio y en móvil
- **THEN** exige el foco en `#hero-title` y 0 violaciones `serious` o `critical`

### Requirement: Sin transiciones de vista con movimiento reducido
Con `prefers-reduced-motion: reduce` la navegación entre perfiles MUST NOT llamar a `startViewTransition` ni esperar la respuesta antes de navegar, y `theme.css` SHALL apagar las animaciones de `::view-transition-group(*)`, `::view-transition-old(*)` y `::view-transition-new(*)`.

#### Scenario: Navegación con movimiento reducido
- **WHEN** con `prefers-reduced-motion: reduce` se elige un perfil del menú
- **THEN** `startViewTransition` no se llama y el foco igual queda en `#hero-title`

#### Scenario: Auditoría con movimiento reducido
- **WHEN** `a11y:check` repite `home-menu-navegacion` con `prefers-reduced-motion: reduce` emulado
- **THEN** cuenta cero llamadas a `startViewTransition`
