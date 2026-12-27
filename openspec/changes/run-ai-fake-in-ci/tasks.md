# Tasks — run-ai-fake-in-ci

> Referencias: `proposal.md`, `design.md` (D1 a D4) y el delta de `specs/web-accessibility`. La evidencia va en `verification/`.
>
> **Base de la rama:** sale de `main` **después del merge de #97** (`enforce-strict-site-csp`). Si hay que empezar antes, la rama sale de `origin/feat/enforce-strict-site-csp` y el PR va con base `main`; se rebasa sobre `main` cuando #97 entre. Las dos piezas que se tocan (`.github/workflows/ci.yml` y `frontend/scripts/check-a11y.mjs`) las modifica #97.
>
> **Manual:** sin caso nuevo (TC-69 cubre la traducción a mano).

## 0. Restricciones operativas (valen para todas las tareas)

- Nunca correr `seed`, `seed:example`, `admin:bootstrap`, checks ni migraciones contra la base del owner `portfolio` (Postgres en el puerto 5434). Solo bases **descartables** con otro nombre (por ejemplo `portfolio_ai_ci_check`), que se borran al cerrar.
- No usar ni matar los procesos que escuchan en 3300 y 5173: la API de prueba y el contenedor van en puertos libres (por ejemplo 3311 y 8092).
- No tocar `frontend/src/test/setup.ts`.
- Sin llamadas reales a terceros, Anthropic incluida, salvo instalar paquetes npm. La API de prueba arranca **sin** `ANTHROPIC_API_KEY` ni `AI_EVAL_API_KEY`.
- Sin cambios en `backend/`, `openapi.json`, la base ni `.railway/`. La guarda de `fake` en producción (`backend/src/config/env.validation.ts:318-319`) no se toca.

## 1. Spec y verificación previa

- [ ] 1.1 Comprobar que nada del backend quedó saltado: `git grep -nE "it\.skip|describe\.skip|skipIf|runIf" backend` vacío y los e2e de IA (`ai-foundation`, `translation-assist`, `ai-env`) presentes en la salida del job `backend-e2e` de la última corrida de `main`. Verificar: salida guardada en `verification/1.1-backend.txt`.
- [ ] 1.2 `npx --no-install openspec validate run-ai-fake-in-ci --strict` y `validate --all --strict`. Verificar: el change pasa; ninguna falla nueva respecto de `main` ni «Archive would refuse».

## 2. Alcance `ia` en `a11y:check`

- [ ] 2.1 `A11Y_CHECK_SCOPE` acepta `ia` (la validación de valores de la línea ~147 suma el valor; un valor desconocido sigue saliendo con 2). Con `ia` se audita el login y solo `admin-builder-traduccion` y `admin-integraciones`, en móvil y escritorio. Verificar: con `A11Y_CHECK_SCOPE=otro` sale con 2 sin abrir páginas.
- [ ] 2.2 Con `ia`, si `seedTranslationFixture` devuelve `false` (la IA no está en `fake`), el script escribe «La IA no está encendida con el proveedor fake: el alcance ia no puede auditar nada» y sale con 1 sin auditar el panel (D3). Con `''` y `admin` la omisión sigue igual. Verificar: contra una API de prueba **sin** variables `AI_*`, `A11Y_CHECK_SCOPE=ia` sale con 1 y `A11Y_CHECK_SCOPE=admin` sale con 0 y la línea «omitida»; salidas en `verification/2.2-alcance.txt`.
- [ ] 2.3 Cabecera del script: documentar `ia` junto a `''` y `admin`. Verificar: revisión del diff.

## 3. Pierna `a11y-ai` en el CI

- [ ] 3.1 `web-quality`: `matrix.check` suma `a11y-ai`; la preparación de la base usa `seed:example` para `a11y-ai` como para `a11y-example`. Verificar: revisión del diff.
- [ ] 3.2 Paso de arranque de la API: para `a11y-ai`, `NODE_ENV=development`, `AI_ENABLED=true`, `AI_PROVIDER=fake`; antes de arrancar, `test -z "${ANTHROPIC_API_KEY:-}" && test -z "${AI_EVAL_API_KEY:-}"` o falla (D4). Las otras piernas, sin cambios (`NODE_ENV=production`, sin `AI_*`). Verificar: en la corrida del PR, el registro de la pierna muestra el arranque en `development` y las otras en `production`.
- [ ] 3.3 Paso de accesibilidad: para `a11y-ai`, `A11Y_CHECK_SCOPE=ia`, `A11Y_CHECK_PROFILE=ejemplo-backend` y `A11Y_CHECK_PANEL_THEME=dark`. Verificar: la pierna `a11y-ai` del PR en verde con `admin-builder-traduccion` y `admin-integraciones` en los dos viewports; copia del resumen en `verification/3.3-ci.txt`.
- [ ] 3.4 Comentario de cabecera del job: describir la pierna `a11y-ai` y por qué corre en `development`. Verificar: revisión del diff.
- [ ] 3.5 Prueba en local del mismo recorrido: base descartable, `seed:example`, administrador de prueba, API en un puerto libre con `fake` y la imagen de `frontend/Dockerfile`; `A11Y_CHECK_DISPOSABLE_DB=1 A11Y_CHECK_SCOPE=ia npm run a11y:check -- http://localhost:8092`. Verificar: sale con 0 y el reporte trae las dos entradas; salida en `verification/3.5-local.txt`.
- [ ] 3.6 Autocontrol: en una corrida de prueba (commit temporal que se revierte, o en local), arrancar la pierna sin `AI_PROVIDER=fake`. Verificar: `a11y:check` sale con 1 con el mensaje de 2.2.

## 4. Documentación y cierre

- [ ] 4.1 `docs/CHANGELOG.md`: entrada con la pierna nueva y el alcance `ia`. Verificar: revisión del diff.
- [ ] 4.2 Borrar las bases descartables y detener la API y el contenedor de prueba (solo los procesos iniciados para este change). Verificar: `psql -l` sin `portfolio_ai_ci_check`; 3300 y 5173 siguen como estaban.
- [ ] 4.3 Al archivar: sincronizar `openspec/specs/web-accessibility/spec.md`, mover el change a `openspec/changes/archive/` y marcar `run-ai-fake-in-ci` en el Roadmap de `CLAUDE.md` con la fecha. Verificar: `npx --no-install openspec validate --all --strict` sin fallas nuevas y el ítem del Roadmap en el diff.
