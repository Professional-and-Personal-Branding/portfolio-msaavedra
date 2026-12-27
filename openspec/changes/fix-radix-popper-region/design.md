# Design — fix-radix-popper-region

## Context

- `a11y:check` corre axe con `best-practice` y falla solo con `serious` o `critical`. La regla `region` es `moderate`.
- En las tres piernas de accesibilidad, todas las violaciones `region` son el envoltorio que Floating UI pone a los `Content` de Radix montados en un `Portal` en `<body>`: menús modales (`admin-menu-mas`, `admin-postulaciones-seguimiento`, `home-menu-colores-forzados`) y tooltips (`admin-icon-tooltip`, `admin-nav-colapsada`).
- La regla `region` de axe considera región a los landmarks, a `aria-live` `polite`/`assertive`, a los roles `alert`, `log` y `status`, y a lo que coincida con la opción `regionMatcher` del check (`lib/checks/navigation/region-evaluate.js` de axe-core).

## Goals / Non-Goals

**Goals:** que `region` deje de aparecer por contenido efímero bien atado a su disparador, y que cualquier otro contenido fuera de un landmark haga fallar el CI.

**Non-Goals:** cambiar componentes de `frontend/src`, otras reglas `moderate` o el `aria-hidden` de los menús modales.

## Decisions

### D1 — `regionMatcher` para los envoltorios de Radix, con una verificación propia

- `a11y:check` configura el check `region` (con `axe.configure`, después de inyectar axe y antes de `axe.run`) con `regionMatcher: '[data-radix-popper-content-wrapper]'`.
- Para que eso no sea un pase libre, antes de axe se evalúa cada `[data-radix-popper-content-wrapper]` de la página. Cada uno debe:
  1. contener un elemento con rol `menu`, `listbox`, `tooltip` o `dialog`;
  2. estar atado a un disparador: algún elemento de la página fuera del envoltorio con `aria-controls` hacia el contenido, o con `aria-describedby` hacia el `role="tooltip"`.
- Si alguno no cumple, la entrada suma un problema bloqueante: «popper sin rol o sin disparador: <selector>».
- **Por qué es correcto y no solo silenciar:** el objetivo de `region` es que quien navega por landmarks no se pierda contenido. Un tooltip vive mientras su disparador tiene foco y se anuncia desde él; un menú modal recibe el foco y deja el resto de la página con `aria-hidden` mientras está abierto. Ninguno es contenido que se navegue por landmarks. La verificación propia acota la excepción a exactamente ese caso.

Alternativa descartada: **montar los portales dentro de un landmark** (`container` de `Portal` hacia un nodo dentro de `<main>`, por un contexto en los envoltorios de `tooltip.tsx`, `dropdown-menu.tsx` y `select.tsx`).
- Los disparadores están en la barra lateral (`<aside>`/`<nav>`), en el `<header>` público y en `<main>`. Mandar todo a `<main>` ubicaría el tooltip de un ítem del menú lateral dentro del contenido principal en la lista de landmarks: peor semántica que hoy.
- Elegir el landmark del disparador obliga a un contenedor por landmark y a resolverlo por instancia: más código en 3 componentes compartidos del panel y del sitio público.
- Un contenedor dentro de un ancestro con `transform`, `filter` o `contain` rompe el `position: fixed` de Floating UI, y el panel anima pantallas y paneles. Es un riesgo de regresión visual sin beneficio para el usuario.

Alternativa descartada: **desactivar `region` en esas entradas** (`axeDisable`). Esconde también cualquier contenido persistente fuera de landmark que aparezca en esas pantallas.

### D2 — `region` bloquea con cualquier impacto

- Además de `BLOCKING` por impacto, un conjunto `BLOCKING_RULES = new Set(['region'])` hace salir con 1 ante una violación `region`, sea cual sea su impacto. El resumen la lista entre las bloqueantes y la línea final suma sus nodos.
- Así, si mañana un componente monta un aviso o una barra en `<body>`, el CI falla con el selector.

Alternativa descartada: **bloquear todas las `moderate`.** Hoy también aparecen `landmark-one-main` y `page-has-heading-one` en `home-menu-colores-forzados` por el `aria-hidden` del menú modal; ver D4.

### D3 — Autocontrol con dos inyecciones

- `A11Y_CHECK_INJECT_ORPHAN_CONTENT=1`: en la primera entrada del panel agrega `<div>Contenido fuera de landmarks</div>` al final de `<body>`. Debe salir con 1 por `region`.
- `A11Y_CHECK_INJECT_BARE_POPPER=1`: agrega `<div data-radix-popper-content-wrapper><div>Sin rol</div></div>`. Debe salir con 1 por la verificación de D1 (axe no lo reporta, porque coincide con `regionMatcher`).
- Las dos siguen el patrón de las inyecciones existentes (`A11Y_CHECK_INJECT_WEAK_BORDER` y otras) y no escriben en la base.

### D4 — `landmark-one-main` y `page-has-heading-one` fuera de `home-menu-colores-forzados`

- En esa entrada, `axeDisable` suma `landmark-one-main` y `page-has-heading-one` a `color-contrast` y `aria-hidden-focus`. Con el menú modal abierto, Radix oculta `#root` con `aria-hidden` y axe no ve `main` ni `h1`; la página entera sí se audita en `home`, `profile` y las demás entradas públicas.

## Risks / Trade-offs

| Riesgo | Mitigación |
|---|---|
| Una versión nueva de axe cambia el nombre de la opción | `axe-core` está fijado en `4.13.0`. Si la opción deja de tener efecto, `region` vuelve a aparecer sobre los envoltorios de `admin-menu-mas` y `admin-icon-tooltip`, ahora como bloqueante, y el CI falla: el error se ve, no se esconde. |
| Radix cambia el atributo del envoltorio | Las entradas `admin-menu-mas` y `admin-icon-tooltip` volverían a mostrar `region`, ahora bloqueante: el CI avisa. |
| Un `Select` con `position="popper"` futuro | Su contenido tiene `role="listbox"` y su disparador `aria-controls`: pasa la verificación. |

## Migration Plan

Sin datos ni contrato. Al fusionar, las piernas de accesibilidad pasan a fallar ante `region`; con la configuración nueva, la línea base de #97 queda en 0.

## Open Questions

Ninguna abierta. Resuelta por el owner (opción B):

1. **`landmark-one-main` y `page-has-heading-one` en `home-menu-colores-forzados`.** Aparecían porque el menú «Perfiles» de la barra pública es modal y Radix pone `aria-hidden` en `#root` mientras está abierto. Se desactivan solo en esa entrada (`axeDisable`), con el mismo motivo que ya justifica `aria-hidden-focus` ahí; las demás entradas siguen auditándolas con la página entera. Descartadas: dejarlas informadas (A) y hacer el menú no modal (C, un cambio de interacción del sitio público que merece su propio change).
