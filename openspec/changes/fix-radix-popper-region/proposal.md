# fix-radix-popper-region — `region` de los poppers de Radix resuelta y bloqueante

> Change chico de herramientas de calidad. No toca la app, la API ni la base. Sin caso de prueba nuevo en el manual: lo cubre `a11y:check` en el CI.

## Why

Verificado contra `origin/main` (`2a72406`) y las corridas de `enforce-strict-site-csp` (#97):

- **Cómo se reportan hoy.** `a11y:check` bloquea solo por impacto: `BLOCKING = new Set(['serious', 'critical'])` (`frontend/scripts/check-a11y.mjs:164`); `moderate` y `minor` se informan sin fallar (cabecera, líneas 112-113, y resumen, líneas 2372-2374). axe corre con las etiquetas `best-practice` (`runAxe`, líneas 232-254), donde vive la regla `region`.
- **Qué aparece.** `region` (moderate), siempre sobre `div[data-radix-popper-content-wrapper=""]`, en 8 nodos con los datos del owner, 8 con los de ejemplo y 7 en el panel claro (`verification/6.2-a11y-seed.txt:160`, `6.2-a11y-example.txt:140` y `6.2-a11y-admin-light.txt:105` de #97). Las entradas:
  - `admin-menu-mas` (menú «Más» de Perfiles), `admin-postulaciones-seguimiento` (menú «Seguimiento de …») y `home-menu-colores-forzados` (menú «Perfiles» de la barra pública): `DropdownMenu` modal, con `role="menu"`;
  - `admin-icon-tooltip` y `admin-nav-colapsada`: `Tooltip`, con un `role="tooltip"` dentro.
- **Por qué pasa.** Los `Content` de Radix se montan en un `Portal` al final de `<body>` (`shared/components/ui/tooltip.tsx:33`, `dropdown-menu.tsx:30`), y Floating UI los envuelve en `[data-radix-popper-content-wrapper]`, fuera de todo landmark. La regla `region` de axe acepta como región solo landmarks, `aria-live` (`polite`/`assertive`), los roles `alert`, `log` y `status` y lo que indique la opción `regionMatcher` del check. No exime ni menús ni tooltips.
- **No hay contenido perdido para quien navega por landmarks.** El tooltip existe mientras el disparador tiene foco o puntero y se anuncia por `aria-describedby` desde el disparador. El menú modal recibe el foco al abrirse, y Radix oculta con `aria-hidden` el resto de la página mientras está abierto (el mismo motivo por el que `home-menu-colores-forzados` ya desactiva `aria-hidden-focus`, línea 1498). Con el menú abierto no hay otro contenido que navegar; cerrado, no existe.
- **El riesgo real es otro.** Como `moderate` no bloquea, cualquier contenido persistente que quede fuera de un landmark (un aviso, una barra, un panel montado en `body`) pasaría el CI en verde, escondido entre estos falsos positivos.

## What Changes

- **Los poppers de Radix cuentan como región, con condiciones (D1).** `a11y:check` configura el check `region` de axe con `regionMatcher: '[data-radix-popper-content-wrapper]'`. Antes de correr axe, una verificación propia exige que cada envoltorio presente contenga un elemento con rol `menu`, `listbox`, `tooltip` o `dialog`, y que lo controle o describa un disparador de la página (`aria-controls` o `aria-describedby` que apunte a él o a su contenido). Un envoltorio que no cumpla es un problema bloqueante, con su selector.
- **`region` bloquea con cualquier impacto (D2).** Además de `serious` y `critical`, el script sale con 1 ante una violación `region`. El resumen lo muestra en la lista de bloqueantes.
- **Autocontrol (D3).** `A11Y_CHECK_INJECT_ORPHAN_CONTENT=1` agrega un `<div>` con texto al final de `<body>` en la primera entrada del panel: el check debe salir con 1 por `region`. `A11Y_CHECK_INJECT_BARE_POPPER=1` agrega un `[data-radix-popper-content-wrapper]` sin rol ni disparador: debe salir con 1 por la verificación propia.
- `docs/CHANGELOG.md` y la cabecera del script lo registran.

## Non-goals

- No se mueven los portales de Radix dentro de un landmark (D1, alternativa descartada).
- No se tocan `landmark-one-main` ni `page-has-heading-one` de `home-menu-colores-forzados` (efecto del `aria-hidden` del menú modal sobre `#root`): siguen `moderate` y se informan. Ver la pregunta abierta 1 del design.
- No pasan a bloquear las demás reglas `moderate` ni las `minor`.

## Capabilities

### Modified Capabilities

- `web-accessibility`: se agrega *Contenido fuera de landmarks bloqueante en la auditoría*.

## Impact

- `frontend/scripts/check-a11y.mjs` (configuración de axe, verificación de envoltorios, criterio de salida, resumen, dos inyecciones de autocontrol y cabecera).
- `docs/CHANGELOG.md`; `openspec/specs/web-accessibility/spec.md` al archivar; `CLAUDE.md` (Roadmap) al archivar.
- Sin cambios en `frontend/src`, contrato, dependencias ni datos.
- **Base de la rama:** apilada sobre #97 (`feat/enforce-strict-site-csp`) o salida de `main` después de su merge: #97 agrega 168 líneas a `check-a11y.mjs`, entre ellas el criterio de salida por violaciones de la CSP, que es la misma zona que toca este change. Si `run-ai-fake-in-ci` se implementa antes, este va encima de él (los dos tocan `check-a11y.mjs`).
