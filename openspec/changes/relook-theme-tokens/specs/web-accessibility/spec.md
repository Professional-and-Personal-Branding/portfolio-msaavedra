## ADDED Requirements

### Requirement: Contorno de los controles con contraste 3:1
Todo campo, área de texto, combobox, checkbox y riel de switch habilitado de la vista pública y del panel SHALL pintar su contorno con un color de ≥ 3:1 contra el fondo sobre el que está, con cualquier preset, override o `?theme=`. `a11y:check` SHALL medirlo en cada página auditada y salir con 1 si un control visible queda por debajo, con el selector y la razón en el reporte.

#### Scenario: Login del panel
- **WHEN** se corre `a11y:check` contra la imagen de producción y una base descartable
- **THEN** en `admin-login` los campos Email y Contraseña miden ≥ 3:1 contra la tarjeta y el reporte no lista problemas de contorno

#### Scenario: Control con el borde decorativo
- **WHEN** un campo del panel pinta su contorno con `border-border` (1,23:1 en `modern-dark`)
- **THEN** `a11y:check` informa ese control con su razón y sale con código 1

#### Scenario: Control deshabilitado
- **WHEN** la página auditada tiene un campo deshabilitado
- **THEN** la medición de contorno lo omite

### Requirement: Tinta legible sobre el tinte y la superficie elevada
`--t-accent-ink` SHALL medir ≥ 4,5:1 también contra `--t-accent-tint` y `--t-surface-raised`; `--t-text-dim`, `--t-success-ink` y `--t-danger-ink`, también contra `--t-surface-raised`. Con el tema `modern-dark` sin overrides, `--t-accent-ink` MUST seguir siendo `#38bdf8`.

#### Scenario: Cinco presets y perfiles
- **WHEN** se calculan las variables de los cinco presets y de `modern-dark` con cada uno de los 14 acentos de los perfiles del owner
- **THEN** cada derivado mide ≥ 4,5:1 contra cada una de sus superficies, incluidos el tinte y la superficie elevada

#### Scenario: Acento por defecto
- **WHEN** el tema efectivo es `modern-dark` sin overrides
- **THEN** `--t-accent-ink` es `#38bdf8`
