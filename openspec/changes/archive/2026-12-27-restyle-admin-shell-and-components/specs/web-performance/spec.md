## ADDED Requirements

### Requirement: Una pierna de web-quality por variante del tema del panel
El job `web-quality` SHALL auditar el panel con `admin-dark` en las piernas `a11y` y `a11y-example` (con `A11Y_CHECK_PANEL_THEME=dark` declarado) y con `admin-light` en una pierna `a11y-admin-light`, sembrada con los datos de ejemplo y con `A11Y_CHECK_SCOPE=admin`. Cualquiera de las tres con una violación `serious` o `critical` SHALL hacer fallar el workflow y subir su reporte.

#### Scenario: Matriz
- **WHEN** se revisa `.github/workflows/ci.yml`
- **THEN** la matriz de `web-quality` es `a11y`, `a11y-example`, `a11y-admin-light` y `lighthouse`, y `A11Y_CHECK_DISPOSABLE_DB` sigue solo en el `env` de ese job

#### Scenario: Regresión en el tema claro
- **WHEN** un PR deja un texto del panel con contraste bajo solo en `admin-light`
- **THEN** falla `web-quality (a11y-admin-light)` con el reporte de axe como artefacto
