## ADDED Requirements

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
