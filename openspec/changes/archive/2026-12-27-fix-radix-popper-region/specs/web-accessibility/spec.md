## ADDED Requirements

### Requirement: Contenido fuera de landmarks bloqueante en la auditoría
`a11y:check` SHALL salir con 1 ante una violación `region` de cualquier impacto. SHALL tratar como región un `[data-radix-popper-content-wrapper]` solo si contiene un elemento con rol `menu`, `listbox`, `tooltip` o `dialog` y un disparador de la página lo referencia con `aria-controls` o `aria-describedby`; un envoltorio que no cumpla SHALL ser un problema bloqueante.

#### Scenario: Menús y tooltips de Radix
- **WHEN** se corre `a11y:check` con panel y se auditan `admin-menu-mas`, `admin-postulaciones-seguimiento`, `admin-icon-tooltip`, `admin-nav-colapsada` y `home-menu-colores-forzados`
- **THEN** el reporte no lista violaciones `region` y el código de salida es 0

#### Scenario: Contenido suelto en el body
- **WHEN** se corre con `A11Y_CHECK_INJECT_ORPHAN_CONTENT=1`
- **THEN** el reporte lista `region` entre las bloqueantes con el selector del nodo agregado y sale con código 1

#### Scenario: Envoltorio sin rol ni disparador
- **WHEN** se corre con `A11Y_CHECK_INJECT_BARE_POPPER=1`
- **THEN** la salida dice «popper sin rol o sin disparador» con el selector y sale con código 1
