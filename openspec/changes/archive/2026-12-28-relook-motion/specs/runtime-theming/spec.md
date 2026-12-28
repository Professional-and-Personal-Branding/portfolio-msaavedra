## ADDED Requirements

### Requirement: Tokens de movimiento derivados del tema
`theme.css` SHALL declarar en `:root, [data-theme]` los tokens `--t-dur-fast` (120 ms), `--t-dur-base` (200 ms × `--t-motion`), `--t-dur-slow` (450 ms × `--t-motion`), `--t-ease-out` y `--t-ease-in-out`, y exponer las curvas en `@theme inline`. La duración y la curva de la entrada con Motion MUST coincidir con `--t-dur-slow` y `--t-ease-out`.

#### Scenario: Tokens en el contenedor del tema
- **WHEN** se lee `theme.css`
- **THEN** los cinco tokens están en un bloque cuyo selector incluye `[data-theme]`, y `--t-dur-base` y `--t-dur-slow` multiplican por `var(--t-motion)`

#### Scenario: Curvas como utilidades
- **WHEN** se lee el bloque `@theme inline` de `theme.css`
- **THEN** declara `--ease-theme-out: var(--t-ease-out)` y `--ease-theme-in-out: var(--t-ease-in-out)`, sin valores literales

#### Scenario: Motion alineado al token
- **WHEN** se corre `theme-css.spec.ts`
- **THEN** `ENTRANCE_DURATION` de `entrance-animation.ts` es 0,45 s, igual a `--t-dur-slow`, y su curva es `[0.2, 0.8, 0.2, 1]`, igual a `--t-ease-out`
