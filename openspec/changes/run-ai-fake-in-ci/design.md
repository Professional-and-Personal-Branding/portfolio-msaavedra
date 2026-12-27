# Design — run-ai-fake-in-ci

## Context

- La IA (`add-ai-foundation`, `add-ai-translation-assist`) está apagada por defecto y su proveedor `fake` está prohibido en producción (`backend/src/config/env.validation.ts:318-319`).
- Los tests del backend ya la ejercitan sin red: los e2e con `createAiApp` y `fake`, y las evals con cassettes en `npm test`. Ninguno queda saltado.
- El job `web-quality` mide la imagen de producción contra una API con `NODE_ENV=production`. Con esa API, `a11y:check` no puede encender `fake` y omite `admin-builder-traduccion` sin fallar, tal como pide hoy el requisito *La auditoría ve el diálogo de traducción*. El resultado es que esa pantalla no se audita nunca en el CI.

## Goals / Non-Goals

**Goals:** auditar en cada PR el diálogo de traducción y el bloque de IA de Integraciones con el proveedor `fake`, y hacer que esa auditoría falle si la IA no quedó encendida en `fake`.

**Non-Goals:** cambiar la guarda de producción, llamar a Anthropic, correr `ai:eval` en el CI o tocar los e2e del backend.

## Decisions

### D1 — Una pierna aparte, `a11y-ai`, con `NODE_ENV=development`

- La pierna nueva repite la preparación de `a11y-example` (Postgres de servicio, `prisma:deploy`, `seed:example`, `admin:bootstrap`, imagen de Caddy) y arranca la API con `NODE_ENV=development`, `AI_ENABLED=true` y `AI_PROVIDER=fake`. Es el modo que documenta TC-69.
- `development` es el único modo que admite `fake` fuera de los tests. Las diferencias con producción no afectan a lo que se audita: la cookie no lleva `Secure` (Caddy sirve `http://localhost:8080`), no hay redirección a HTTPS ni HSTS, y el log sale con `pino-pretty` (dependencia de desarrollo, instalada por `npm ci`). La CSP y el resto de las cabeceras del sitio las pone Caddy, igual que en las otras piernas.
- Las otras cuatro piernas siguen con `NODE_ENV=production` y la IA apagada: siguen comprobando que el panel funciona sin IA.

Alternativa descartada: **encender `fake` en una pierna existente** (por ejemplo `a11y-admin-light`). Esa pierna perdería la fidelidad con producción por la que existe, y un fallo de la IA se confundiría con uno del tema claro.

Alternativa descartada: **una excepción en la guarda para el CI** (por ejemplo `AI_ALLOW_FAKE_IN_PRODUCTION`). Abre una puerta para encender `fake` en Railway por error.

### D2 — Datos de ejemplo y tema oscuro

La pierna siembra `seed:example` (lo pide TC-69 y lo usa `seedTranslationFixture`) y audita el panel con el tema oscuro, igual que `a11y-example`. El tema claro ya lo cubre `a11y-admin-light` sobre las mismas pantallas, sin la IA.

### D3 — Alcance `ia` que falla si la IA no está en `fake`

- `A11Y_CHECK_SCOPE` pasa a aceptar `''`, `admin` o `ia`. Con `ia` se audita el login (hace falta la sesión) y solo las entradas marcadas como dependientes de la IA: `admin-builder-traduccion` y `admin-integraciones`. Así la pierna no repite las ~60 entradas del panel que ya auditan las otras.
- Con `ia`, si `GET /api/admin/ai/usage` no responde `enabled: true` y `provider: 'fake'`, el script escribe «La IA no está encendida con el proveedor fake: el alcance ia no puede auditar nada» y sale con **1**. Sin ese corte, un error de configuración de la pierna la dejaría en verde sin auditar nada.
- Con `''` y `admin`, la omisión sigue como hoy: el check se puede correr en local sin IA.

Alternativa descartada: **una variable aparte** (`A11Y_CHECK_REQUIRE_AI=1`). Son dos perillas que tienen sentido solo juntas.

### D4 — Ninguna clave en la pierna

- El paso de arranque falla si `ANTHROPIC_API_KEY` o `AI_EVAL_API_KEY` tienen valor (el workflow no las define; la comprobación protege contra un cambio futuro).
- Después del arranque, `curl` a `/api/admin/ai/usage` con la sesión de prueba no hace falta: el propio `a11y:check` lo comprueba (D3). El adaptador `fake` no abre conexiones de red.

## Risks / Trade-offs

| Riesgo | Mitigación |
|---|---|
| La pierna nueva tarda y suma minutos | Corre en paralelo con las otras; con el alcance `ia` audita pocas pantallas. El repo es público y los minutos no se cobran. |
| `development` diverge de producción en algo que afecte al diálogo | Lo que pinta la pantalla es la misma imagen de Caddy. Si apareciera una diferencia, se documenta en el design y se ajusta la pierna, no la guarda. |
| Un cambio futuro agrega una clave real al workflow | D4 hace fallar el paso. |

## Migration Plan

Sin migraciones ni datos. Al fusionar, la pierna `a11y-ai` aparece como un check más del job `web-quality`. Si el owner quiere que sea requerida en `main`, se agrega a la protección de la rama (pregunta abierta 1).

## Open Questions

1. **[no bloqueante] ¿La pierna `a11y-ai` pasa a ser un check requerido de `main`?**
   - A) Sí, junto a los seis actuales.
   - B) No por ahora: se observa unas semanas y después se decide.

   Recomiendo **A**: es determinística (sin red ni clave) y sin ella el diálogo vuelve a quedar sin auditar en los PR que la ignoren. Cambiar la protección de la rama lo hace el owner en GitHub.
