## ADDED Requirements

### Requirement: La auditoría recorre el panel con cada variante del tema
`a11y:check` SHALL aceptar `A11Y_CHECK_PANEL_THEME` (`dark` por defecto, o `light`), poner la cookie `admin_theme` antes de la primera página del panel y comprobar que el shell usa esa variante; con `A11Y_CHECK_SCOPE=admin` SHALL auditar solo el login y el panel. Un valor desconocido de cualquiera de las dos SHALL hacerlo salir con 2 sin abrir páginas.

#### Scenario: Panel claro
- **WHEN** se corre con panel, `A11Y_CHECK_PANEL_THEME=light` y `A11Y_CHECK_SCOPE=admin` contra una base descartable con los datos de ejemplo
- **THEN** `admin-tema-claro` confirma `admin-light`, no se audita ninguna página pública y sale con 0, sin violaciones `serious` ni `critical`

#### Scenario: Variante desconocida
- **WHEN** se corre con `A11Y_CHECK_PANEL_THEME=sepia`
- **THEN** el script no abre ninguna página y sale con código 2

### Requirement: Objetivos táctiles de 44 px en el panel
En las entradas del panel en móvil, `a11y:check` SHALL medir los botones, disparadores de select y campos visibles y salir con 1 si alguno queda por debajo de 44 × 44 px (los campos, 44 px de alto), con su nombre y su tamaño en el reporte. Checkboxes y switches quedan fuera de esta medición.

#### Scenario: Postulaciones en móvil
- **WHEN** `a11y:check` corre `admin-postulaciones-movil` a 375 px
- **THEN** la tabla está apilada, cada botón mide 44 × 44 px o más y el reporte no lista problemas de tamaño

#### Scenario: Botón compacto con altura fija
- **WHEN** un botón del panel vuelve a `h-8` fijo
- **THEN** la medición lo informa en móvil y el script sale con código 1
