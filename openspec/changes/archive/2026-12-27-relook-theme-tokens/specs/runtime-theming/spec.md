## ADDED Requirements

### Requirement: Borde fuerte derivado para los controles
El motor de theming SHALL derivar `--t-border-strong` de cada tema efectivo: `border` si ya mide ≥ 3:1 contra `bg`, `bgSoft` y `card`; si no, la mezcla de `border` hacia `text` más cercana a `border` que llegue a 3:1; si ninguna llega, el de mayor contraste mínimo entre `text`, `#0a0e1a` y `#ffffff`. `--color-input` SHALL salir de `--t-border-strong` y `--color-border` MUST seguir saliendo de `--t-border`. El derivado MUST NOT guardarse.

#### Scenario: Cinco presets
- **WHEN** se calculan las variables de `modern-dark`, `modern-light`, `minimal`, `elegant` y `corporate`
- **THEN** `--t-border-strong` mide ≥ 3:1 contra `bg`, `bgSoft` y `card` de cada uno y `--t-border` conserva el valor del preset

#### Scenario: Hoja de papel
- **WHEN** se calculan las variables de `paperTokens` sobre `modern-dark`
- **THEN** `--t-border-strong` mide ≥ 3:1 contra blanco

#### Scenario: Override sin mezcla posible
- **WHEN** un perfil tiene `themeOverrides.colors` con `bg`, `bgSoft`, `card` y `text` en `#ffffff` y `border` en `#f1f5f9`
- **THEN** `--t-border-strong` es `#0a0e1a` y los tokens guardados no cambian

#### Scenario: Borde que ya cumple
- **WHEN** un override fija `border: #6b7280` sobre `modern-light`
- **THEN** `--t-border-strong` es `#6b7280`

### Requirement: Colores de estado y superficies derivadas emitidos como variables
El `ThemeProvider` SHALL emitir `--t-success` y `--t-danger` (desde `SUCCESS` y `DANGER`), `--t-accent-tint` (acento al 12 % sobre `card`) y `--t-surface-raised` (`card` al 8 % hacia `text`), las dos últimas en hex. El bloque `@theme inline` de `theme.css` MUST NOT contener colores literales: `--color-success` y `--color-destructive` SHALL salir de esas variables.

#### Scenario: Variables emitidas
- **WHEN** el tema efectivo es `modern-dark` sin overrides
- **THEN** el contenedor raíz expone `--t-success: #00bc7d`, `--t-danger: #dc2626` y `--t-accent-tint` y `--t-surface-raised` como hex de 7 caracteres

#### Scenario: Sin literales
- **WHEN** se agrega `--color-success: #00bc7d` al bloque `@theme inline`
- **THEN** el test estático de `theme.css` falla señalando esa línea

### Requirement: Esquema de color del documento según el modo
El `ThemeProvider` de la vista pública, del 404 y del panel SHALL fijar `color-scheme` en `<html>` igual a `tokens.mode` y restaurarlo al desmontar; los del preview del constructor MUST NOT tocar el documento. Antes de que el provider monte, `:root` SHALL declarar `color-scheme: dark`, el del default `modern-dark`.

#### Scenario: Perfil con tema claro
- **WHEN** se abre `/tech-lead-dotnet?theme=modern-light`
- **THEN** `document.documentElement.style.colorScheme` es `light`

#### Scenario: El preview no cambia el panel
- **WHEN** en el constructor se previsualiza un perfil con `mode: light`
- **THEN** `color-scheme` de `<html>` sigue siendo el del tema del panel
