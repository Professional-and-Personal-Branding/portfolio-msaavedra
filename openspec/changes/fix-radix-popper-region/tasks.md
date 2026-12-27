# Tasks — fix-radix-popper-region

> Referencias: `proposal.md`, `design.md` (D1 a D3) y el delta de `specs/web-accessibility`. La evidencia va en `verification/`.
>
> **Base de la rama:** `main` **después del merge de #97** (`enforce-strict-site-csp`), o apilada sobre `origin/feat/enforce-strict-site-csp` con el PR en base `main` y rebase cuando #97 entre. Si `run-ai-fake-in-ci` ya tiene rama, este change va encima (los dos tocan `frontend/scripts/check-a11y.mjs`).
>
> **Manual:** sin caso nuevo.

## 0. Restricciones operativas (valen para todas las tareas)

- Nunca correr `seed`, `seed:example`, `admin:bootstrap`, checks ni migraciones contra la base del owner `portfolio` (Postgres en el puerto 5434). Solo bases **descartables** con otro nombre (por ejemplo `portfolio_region_check` y `portfolio_region_example`), que se borran al cerrar.
- No usar ni matar los procesos que escuchan en 3300 y 5173: la API de prueba y el contenedor van en puertos libres (por ejemplo 3313 y 8094).
- No tocar `frontend/src/test/setup.ts`.
- Sin llamadas reales a terceros, Anthropic incluida, salvo instalar paquetes npm.
- Sin cambios en `frontend/src`, `backend/`, `openapi.json`, la base ni `.railway/`.

## 1. Spec y línea base

- [x] 1.1 `npx --no-install openspec validate fix-radix-popper-region --strict` y `validate --all --strict`. Verificar: el change pasa y no hay fallas nuevas ni «Archive would refuse».
- [x] 1.2 Línea base: correr `a11y:check` con panel sobre `portfolio_region_example` (`seed:example`, API en 3313 con `NODE_ENV=production`, imagen de `frontend/Dockerfile` en 8094) antes de tocar el script. Verificar: el resumen lista `region` (moderate) sobre `div[data-radix-popper-content-wrapper=""]` en las cinco entradas del proposal; salida en `verification/1.2-antes.txt`.

## 2. Poppers como región, con verificación (D1)

- [x] 2.1 Después de inyectar axe y antes de `axe.run`, configurar el check `region` con `regionMatcher: '[data-radix-popper-content-wrapper]'`. Confirmar el nombre de la opción en `node_modules/axe-core/lib/checks/navigation/region-evaluate.js` de la versión fijada (4.13.0) y anotarlo en `verification/2.1-axe.txt`. Verificar: con el cambio, la corrida de 1.2 ya no lista `region` en esas entradas.
- [x] 2.2 Verificación propia de cada envoltorio (rol `menu`, `listbox`, `tooltip` o `dialog` adentro, y un disparador fuera con `aria-controls` hacia el contenido o `aria-describedby` hacia el `role="tooltip"`), como problema bloqueante «popper sin rol o sin disparador: <selector>». Comprobar en el DOM real que el `DropdownMenuTrigger` lleva `aria-controls` y el disparador del `Tooltip` abierto lleva `aria-describedby`. Verificar: las cinco entradas pasan sin problemas nuevos.

## 3. `region` bloqueante (D2)

- [x] 3.1 `BLOCKING_RULES = new Set(['region'])` junto a `BLOCKING`; el criterio de salida, el resumen (`blocking`) y la línea final cuentan las violaciones de esas reglas con cualquier impacto. Cabecera del script al día (líneas 112-113). Verificar: revisión del diff y la corrida de 2.1 con código 0.

## 3b. Entrada del menú público (D4)

- [x] 3b.1 En `forcedMenuEntry` (`home-menu-colores-forzados`), `axeDisable` suma `landmark-one-main` y `page-has-heading-one`, con el motivo en el comentario. Verificar: la corrida de 4.3 no lista esas dos reglas y `home`, `profile` y las demás entradas públicas siguen auditándolas.

## 4. Autocontrol (D3)

- [x] 4.1 `A11Y_CHECK_INJECT_ORPHAN_CONTENT=1` agrega un `<div>` con texto al final de `<body>` en la primera entrada del panel. Verificar: sale con 1 y el resumen lista `region` como bloqueante con ese selector; salida en `verification/4.1-orphan.txt`.
- [x] 4.2 `A11Y_CHECK_INJECT_BARE_POPPER=1` agrega un envoltorio de popper sin rol ni disparador. Verificar: sale con 1 con «popper sin rol o sin disparador»; salida en `verification/4.2-bare.txt`.
- [x] 4.3 Corrida completa sin inyecciones con los datos de ejemplo y con el panel claro (`A11Y_CHECK_SCOPE=admin`, `A11Y_CHECK_PANEL_THEME=light`). Verificar: las dos salen con 0 y sin `region`; resúmenes en `verification/4.3-despues.txt`.

## 5. Documentación y cierre

- [x] 5.1 `docs/CHANGELOG.md`: `region` bloqueante y los poppers de Radix aceptados con verificación. Verificar: revisión del diff.
- [ ] 5.2 Las piernas `a11y`, `a11y-example` y `a11y-admin-light` del PR en verde. Verificar: enlace a la corrida en la descripción del PR.
- [x] 5.3 Borrar las bases descartables y detener solo la API y el contenedor de prueba. Verificar: `psql -l` sin ellas; 3300 y 5173 como estaban.
- [ ] 5.4 Al archivar: sincronizar `openspec/specs/web-accessibility/spec.md`, mover el change a `openspec/changes/archive/` y marcar `fix-radix-popper-region` en el Roadmap de `CLAUDE.md` con la fecha. Verificar: el ítem del Roadmap en el diff y `validate --all --strict` sin fallas nuevas.
