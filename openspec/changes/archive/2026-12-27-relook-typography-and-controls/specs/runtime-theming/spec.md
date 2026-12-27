## ADDED Requirements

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
