# run-ai-fake-in-ci — el CI audita la IA con el proveedor `fake`

> Change chico de CI y herramientas de calidad. No toca la app, la API, la base ni `.railway/`. Sin caso de prueba nuevo en el manual: TC-69 ya cubre la traducción asistida con `fake` a mano.

## Why

Verificado contra `origin/main` (`2a72406`) y contra las corridas de `enforce-strict-site-csp` (#97):

- **El backend ya ejercita la IA con `fake` y con cassettes en el CI.** No hay tests saltados:
  - `backend/test/ai-foundation.e2e-spec.ts` (líneas 42, 330, 358, 385 y 427) y `backend/test/translation-assist.e2e-spec.ts` (líneas 122, 386, 406 y 430) arman la app con `createAiApp({ AI_ENABLED: 'true', AI_PROVIDER: 'fake' })` (`backend/test/ai-helpers.ts`), que pone y restaura las variables `AI_*` en el propio test. Corren en el job `backend-e2e` (`npm run test:e2e`).
  - `backend/src/modules/ai/evals/evals.spec.ts` reproduce los cassettes de `ai.smoke` y `translation.propose-en` (`backend/test/fixtures/ai/cassettes/`) en `npm test`, sin red ni clave.
  - En el repo no hay ningún `it.skip`, `describe.skip`, `skipIf` ni `runIf`.
- **La guarda contra `fake` en producción existe y está probada.** `backend/src/config/env.validation.ts:318-319` rechaza `AI_PROVIDER=fake` con `NODE_ENV=production` («el proveedor "fake" no puede usarse en producción»). La cubren `backend/src/config/env.validation.spec.ts:414` y `backend/test/ai-env.e2e-spec.ts:109`, que arranca `node dist/main` y comprueba que no levanta. `.railway/railway.ts` no declara `AI_PROVIDER`, así que en Railway vale `anthropic` por defecto.
- **El hueco está en la interfaz.** El job `web-quality` arranca la API con `NODE_ENV=production` (`.github/workflows/ci.yml:249-252`), donde `fake` está prohibido, y sin variables `AI_*`. Por eso la entrada `admin-builder-traduccion` de `a11y:check` (requisito *La auditoría ve el diálogo de traducción*) **se omite en las tres piernas de accesibilidad**: `seedTranslationFixture` (`frontend/scripts/check-a11y.mjs:2246-2249`) imprime «admin-builder-traduccion omitida: la IA está apagada o no es fake» y sigue en verde. Las corridas de #97 lo muestran en `verification/6.2-a11y-seed.txt:65`, `6.2-a11y-example.txt:43` y `6.2-a11y-admin-light.txt:10`. Tampoco se audita el bloque «Inteligencia artificial» de Integraciones con la IA encendida.
- Resultado: el diálogo de traducción, su foco atrapado y el contraste de la propuesta solo se auditan cuando alguien corre el check a mano con `fake`. Una regresión de accesibilidad ahí pasa el CI en verde.

## What Changes

- **Pierna nueva `a11y-ai` en `web-quality` (D1, D2).** Misma preparación que `a11y-example` (base descartable de servicio, `seed:example`, administrador de prueba, imagen de Caddy), pero la API arranca con `NODE_ENV=development`, `AI_ENABLED=true` y `AI_PROVIDER=fake`, sin `ANTHROPIC_API_KEY`. Las otras cuatro piernas no cambian: siguen con `NODE_ENV=production` y la IA apagada.
- **Alcance `ia` en `a11y:check` (D3).** `A11Y_CHECK_SCOPE` acepta `ia`: audita el login y solo las entradas que dependen de la IA (`admin-builder-traduccion` y `admin-integraciones` con el bloque de IA encendido), en móvil y escritorio. Con ese alcance, si `GET /api/admin/ai/usage` no dice `enabled: true` y `provider: 'fake'`, el script **sale con 1** en lugar de omitir. Con los demás alcances la omisión sigue igual.
- **Ninguna llamada a Anthropic (D4).** El paso de la pierna comprueba que `ANTHROPIC_API_KEY` y `AI_EVAL_API_KEY` estén vacías antes de arrancar la API y que la respuesta de uso diga `provider: "fake"`.
- `docs/CHANGELOG.md` y el comentario de cabecera del job registran la pierna nueva.

## Non-goals

- No se relaja la guarda de producción ni se agrega una excepción para el CI.
- No se tocan los e2e ni las evals con cassettes (ya corren).
- No se corre `ai:eval` (en vivo) en el CI: sigue a demanda y con su propia clave.
- No se agrega un caso al manual: TC-69 sigue siendo la verificación manual.

## Capabilities

### Modified Capabilities

- `web-accessibility`: *La auditoría ve el diálogo de traducción* suma que con `A11Y_CHECK_SCOPE=ia` la omisión falla; se agrega *El CI audita la IA con el proveedor fake*.

## Impact

- `.github/workflows/ci.yml` (job `web-quality`: matriz, paso de arranque de la API y paso de accesibilidad).
- `frontend/scripts/check-a11y.mjs` (alcance `ia`, salida con 1 sin `fake`, cabecera).
- `docs/CHANGELOG.md`; `openspec/specs/web-accessibility/spec.md` al archivar; `CLAUDE.md` (Roadmap) al archivar.
- Costo: una pierna más de la matriz (unos 6 a 9 minutos de runner, en paralelo; el repo es público y los minutos de Actions no se cobran). Sin cambios de contrato, dependencias ni datos.
- **Base de la rama:** apilada sobre #97 (`feat/enforce-strict-site-csp`) o salida de `main` después de su merge. Las dos piezas que toca (`ci.yml` y `check-a11y.mjs`) las modifica #97.
