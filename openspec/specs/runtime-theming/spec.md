# runtime-theming Specification

## Purpose
Hace del theming un pilar verificable: los design tokens (de la base o de un preset) se convierten en CSS variables en runtime y toda la interfaz, incluidos los componentes de librería, responde a ellos sin recargar ni recompilar.

## Requirements

### Requirement: Contrato de tokens compartido con el backend
El frontend SHALL definir un tipo `ThemeTokens` con `mode` (`light|dark`), `colors` (`bg, bgSoft, card, border, text, textMuted, accent, accent2`), `typography` (`fontSans, fontHeading, scale`), `layout` (`radius, maxWidth, density`) y `effects` (`animations, glassmorphism`), compatible con `Theme.tokens` del seed. Tokens ausentes SHALL completarse con los del preset `modern-dark`.

#### Scenario: Tokens parciales se completan
- **WHEN** el `ThemeProvider` recibe `{ colors: { accent: "#ff0000" } }`
- **THEN** el tema efectivo tiene `colors.accent = "#ff0000"` y el resto de tokens de `modern-dark`

### Requirement: Inyección como CSS variables en runtime
El `ThemeProvider` SHALL aplicar cada token como CSS custom property (`--t-bg`, `--t-accent`, `--t-radius`, `--t-font-sans`, …) en el contenedor raíz de la aplicación y `color-scheme` según `mode`, sin recargar la página. Las utilidades de Tailwind y las variables de shadcn/ui (`--background`, `--foreground`, `--primary`, `--card`, `--border`, `--muted`, `--radius`) SHALL derivar de esas variables.

#### Scenario: Cambio de tokens sin recarga
- **WHEN** el tema activo cambia de `modern-dark` a `modern-light`
- **THEN** el contenedor raíz expone `--t-bg: #f8fafc` y `--t-text: #0f172a` sin que ocurra una navegación ni recarga

#### Scenario: Componentes de librería siguen el tema
- **WHEN** el tema activo tiene `colors.accent = "#c8a04e"`
- **THEN** un botón primario de shadcn/ui renderiza con fondo `#c8a04e`

### Requirement: Cinco presets conmutables
El frontend SHALL incluir los presets `modern-dark`, `modern-light`, `minimal`, `elegant` y `corporate` con los mismos tokens que el seed, y un selector visible en la barra superior que permita conmutarlos en runtime. El preset elegido por el visitante SHALL prevalecer sobre el tema del perfil mientras dure la sesión y SHALL reflejarse en `?theme=` para poder compartirlo.

#### Scenario: Los cinco presets se ven distintos
- **WHEN** se recorren los cinco presets
- **THEN** cada uno produce valores de `--t-bg` y `--t-accent` distintos entre sí

#### Scenario: Tema inicial desde la API
- **WHEN** se abre `/tech-lead-dotnet` sin `?theme=`
- **THEN** los tokens aplicados son los de `theme.tokens` de la respuesta de la API (tema del perfil + overrides)

#### Scenario: Preset por URL
- **WHEN** se abre `/tech-lead-dotnet?theme=elegant`
- **THEN** se aplican los tokens de `elegant` y el selector lo muestra activo

### Requirement: Modo, densidad, radio, tipografía y animaciones
`mode` SHALL alternar la paleta clara/oscura; `layout.radius` y `layout.maxWidth` SHALL aplicarse a tarjetas y contenedor; `layout.density` (`compact|comfortable|spacious`) SHALL escalar el espaciado; `typography.fontSans`/`fontHeading` SHALL aplicarse a cuerpo y títulos; con `effects.animations = false` o `prefers-reduced-motion` las animaciones de entrada MUST desactivarse.

#### Scenario: Densidad
- **WHEN** el tema tiene `density: "compact"`
- **THEN** la variable de espaciado base es menor que con `comfortable`

#### Scenario: Animaciones desactivadas
- **WHEN** el tema tiene `effects.animations = false`
- **THEN** las secciones se renderizan sin animación de entrada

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

### Requirement: Escala tipográfica fluida solo en pantalla
El tema SHALL exponer los pasos `--t-step--1` a `--t-step-4`, multiplicados por `--t-scale`, fluidos con `clamp()` solo dentro de `@media screen` y con un máximo de 2,5 veces su mínimo o menos; fuera de pantalla SHALL valer su mínimo. Los títulos de la vista pública SHALL usar esos pasos. La hoja imprimible MUST conservar sus tamaños en `pt`.

#### Scenario: Escala grande
- **WHEN** el tema tiene `typography.scale: large`
- **THEN** el tamaño calculado del h1 del hero es 1,08 veces el que tiene con `default` en el mismo ancho

#### Scenario: Zoom al 200 %
- **WHEN** se abre `/ejemplo-backend` en una ventana de 1280 px con el zoom del navegador al 200 %
- **THEN** la página no tiene desplazamiento horizontal y el h1, medido en píxeles del dispositivo, no es más chico que al 100 %

#### Scenario: Zoom al 500 %
- **WHEN** en la misma ventana el zoom pasa al 500 %
- **THEN** el h1, medido en píxeles del dispositivo, mide el doble o más que al 100 %

#### Scenario: Impresión sin cambios
- **WHEN** se corre `print:check` en A4 y Letter contra la base del seed
- **THEN** cada caso ocupa una hoja y el texto mide ≥ 4,5:1, igual que antes del change

### Requirement: Altura mínima de los controles por token
`Button` (`default`, `icon` y `lg`), `Input`, `Select` (`size="default"`) y `TabsList` SHALL tener como altura mínima `--t-control-h` (2,5rem; 2,75rem con `pointer: coarse` en pantalla) y MUST NOT fijar una altura con `h-9`. Con texto agrandado SHALL crecer en vez de recortar. Los tamaños `sm`, `xs`, `icon-sm` e `icon-xs` quedan fuera de este requisito.

#### Scenario: Puntero fino
- **WHEN** se renderiza un `Input` en escritorio con el mouse
- **THEN** su altura calculada es 40 px o más

#### Scenario: Pantalla táctil
- **WHEN** a 375 px con emulación táctil se mide el disparador del menú de perfiles de la home
- **THEN** mide 44 × 44 px o más

#### Scenario: Contrato en los tests
- **WHEN** `button.tsx`, `input.tsx`, `select.tsx` o `tabs.tsx` vuelven a usar `h-9` para el tamaño por defecto
- **THEN** el test de contrato de los controles falla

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
