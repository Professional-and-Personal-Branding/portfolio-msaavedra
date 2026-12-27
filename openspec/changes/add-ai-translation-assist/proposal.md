# add-ai-translation-assist — Traducción EN asistida con IA

> Change **15 de 16** del plan del backoffice (`docs/backoffice/PROPUESTA-BACKOFFICE.md`: § 4.3, «Traducción EN asistida con IA»; § 5, fila 15; § 6, riesgo de una traducción semánticamente errónea; § 8, la IA de tags queda fuera). El owner aceptó todas las recomendaciones el 2026-12-23 (§ 9). Por la **P5 = A**, la primera tarea de IA de producto es esta: concreta la **E2.4** de `docs/PROPUESTA-FEATURES.md` («Traducción asistida de los faltantes ES/EN»). Por la P1 = A entra después del deploy 1.0.0. Se apila después de los changes 1 a 14. **Precondición: la rama del change 14**, `add-sent-profile-snapshot`, no su merge. Caso de prueba reservado: **TC-69**.

## Why

El constructor ya avisa qué textos faltan en inglés, pero traducirlos sigue siendo trabajo manual. Lo verificamos en `main` (`fd04b15`) y en las specs de los changes 1 a 14:

- **El aviso dice qué falta, no cómo completarlo.** `MissingTranslationsNotice` (pestaña Publicación) lista los faltantes del preview en el idioma que está a la vista. Los calcula `detectMissingTranslations`, con el predicado único `isMissingTranslation`. Para completarlos, el owner abre cada experiencia, proyecto o certificación y escribe el inglés a mano.
- **La salud del change 11 hace visible el problema en los dos idiomas.** El panel «Antes de publicar» cuenta los faltantes ES y EN de lo guardado, pero no ofrece una forma rápida de resolverlos.
- **La base de IA ya está y no tiene ninguna tarea de producto.** `add-ai-foundation` dejó el módulo `ai` con `LlmPort`, `BudgetGuard`, `AiRun`, la caché por hash, los prompts versionados, la frontera de datos, los cassettes, `ai:eval` y `ai-runs:purge`. El registro (`application/tasks/registry.ts`) solo tiene `ai.smoke`.
- **Las vacantes internacionales piden el perfil en inglés.** Un perfil curado con el EN incompleto cae al español campo por campo, y en una postulación en inglés eso se nota.

Impacto en el portafolio: las versiones EN quedan completas para las vacantes internacionales, con un humano que revisa y aplica cada texto. Con la IA apagada, que es el valor por defecto, no cambia nada visible.

## What Changes

- **Tarea `translation.propose-en`** en el módulo `ai` (D2 a D5):
  - prompt versionado `prompts/translation.propose-en/v1.md`;
  - Haiku 5.5 (`claude-haiku-5-5`), effort `low` y thinking `off`, sin `temperature`, porque la API la rechaza;
  - salida estructurada validada con Zod;
  - lista blanca campo por campo, sin ids ni URLs;
  - registrada en `AI_TASKS`.
- **Dos muestras y un juez determinístico** (D6 a D8): cada propuesta corre la tarea **dos veces**, con una clave de caché por muestra. Cada muestra reserva su peor caso en el `BudgetGuard`, así que la propuesta reserva el doble. Un juez puro de dominio, en TypeScript, evalúa cada candidata:
  - si conserva las cifras;
  - si conserva los términos protegidos: tags, tecnologías, skills, nombres propios del ítem y siglas;
  - si tiene una forma comparable: el largo, y la misma cantidad de ítems en las listas.

  Elige la ganadora. Si empatan, se muestran las dos; si coinciden, una sola.
- **Módulo nuevo `translation-assist`** (D1, D9): dueño de los casos de uso `EstimateTranslationProposalUseCase` y `ProposeTranslationsUseCase`.
  - Lee el contenido por los puertos de lectura que ya exportan los módulos, como `cv-consistency`.
  - Recibe el runner por `AI_TASK_RUNNER`.
  - **No escribe nada** fuera de lo que escribe el runner (`AiRun` y `AiBudgetMonth`), y lo comprueba un test de arquitectura.
- **API del panel** (D10, D11):
  - `GET /api/admin/translations/estimate?targetLocale=en&items=…`: el costo máximo antes de ejecutar. Usa `count_tokens`, que es gratis, y no reserva ni crea `AiRun`.
  - `POST /api/admin/translations/proposals`: las propuestas, con la ganadora o el empate por campo. Tiene un límite de 5 por minuto.
  - Las dos rutas aceptan hasta 25 ítems `{ entity, id, field }` del mismo catálogo que el aviso y responden 422 con la IA apagada, sin llamar a nada.
- **Base de IA** (D12, D13):
  - `AiTaskRunner.estimate(task, source)`: guardián, caché, conteo y `estimateReservation`, sin reservar ni llamar al modelo;
  - `AiTaskDefinition.fakeOutput` opcional, para que el proveedor `fake` devuelva una salida que corresponda a la entrada.
- **Panel** (D14 a D16):
  - **Proponer traducción** en `MissingTranslationsNotice`, solo si `GET /api/admin/ai/usage` dice `enabled: true`, el preview está en EN y hay faltantes. Con la IA apagada el botón **no se renderiza**, y un test lo comprueba.
  - Un diálogo muestra el costo estimado («Hasta 0,0094 USD por 2 muestras») y lo que queda del tope antes de ejecutar.
  - El owner revisa y edita cada propuesta y la **aplica campo por campo** con los `PATCH` existentes, o con el `PUT` del perfil base.
  - **Regenerar** ignora la caché.
- **Evals y cassettes** (D17): cinco casos con datos ficticios del ejemplo y cassettes escritos a mano, con `_nota`, para el CI. El juez es el validador. **`npm run ai:eval` queda como tarea manual del owner**, con la clave del workspace de evals, antes de encender la IA en producción.
- **Contrato, auditoría y manual** (D18, D19):
  - `openapi.json` y `api.d.ts` regenerados;
  - una entrada `admin-builder-traduccion` en `a11y:check`, que corre solo contra una API con la IA en `fake`;
  - el manual suma **TC-69 — Proponer y aplicar traducciones al inglés con IA** y actualiza B12, B13 y B18.

## Non-goals

- **Traducir de EN a ES.** El destino es solo `en` (`targetLocale` acepta un único valor). Ver la pregunta abierta 1.
- **Aplicar en lote** o «Aplicar todas». El owner decidió aplicar campo por campo.
- **Aplicar sin intervención.** Ninguna salida de IA se escribe sola: la regla *Humano en el bucle* de `ai-assistance` sigue vigente.
- **IA de tags** y la votación de 3 muestras (§ 8 de la propuesta). El autocompletado del change 10 cubre los tags.
- **Batch de Anthropic.** La E2.4 lo mencionaba, pero el owner espera la respuesta en el panel. Ver D7.
- **Traducir campos sin aviso de faltantes:** nombres de skills, empresas y otros campos planos.
- **Juez con IA** (LLM-as-judge). El juez es determinístico, como decidió la propuesta.
- **Cambiar** la ruta pública, el head, el sitemap, el JSON Resume, `schema.prisma`, las migraciones, las variables de entorno o el tope de 10 USD.
- **Correr `ai:eval`** desde un agente o desde el CI.

## Capabilities

### New Capabilities

- `ai-translation-assist`: propuestas de traducción ES→EN de los campos bilingües faltantes, con estimación previa del costo, dos muestras, juez determinístico, selección de la ganadora o empate, frontera de datos de la tarea, evals y la separación de módulos que garantiza que nada se escribe solo.

### Modified Capabilities

- `ai-assistance`: ADDED *Estimación del costo antes de correr una tarea* y *Salida de prueba derivada de la entrada*.
- `curated-profile-builder`: ADDED *Proponer traducción desde el aviso de faltantes*, *Costo estimado antes de proponer* y *Aplicar una propuesta de traducción campo por campo*.
- `api-contract-types`: ADDED *Propuestas de traducción en el contrato generado*.
- `web-accessibility`: ADDED *La auditoría ve el diálogo de traducción*.
- `platform-manual`: ADDED *Caso TC-69 de la traducción asistida*.

## Impact

- **Backend (`backend/src/modules/`):**
  - `ai/`:
    - `application/tasks/translation-propose-en.task.ts` (nuevo) y su alta en `registry.ts`;
    - `prompts/translation.propose-en/v1.md` (nuevo);
    - `application/tasks/ai-task.ts`, con `fakeOutput?` opcional;
    - `application/services/ai-task-runner.ts`, con `estimate()`;
    - `infrastructure/fake/fake-llm.adapter.ts`, que usa `fakeOutput` si la tarea lo declara;
    - `evals/translation-propose-en.cases.ts` (nuevo) y su alta en `suites.ts`.
  - `translation-assist/` (nuevo):
    - `domain/`: `translatable-fields.ts` (catálogo), `protected-terms.ts`, `translation-judge.ts` y `select-translation.ts`, todos puros;
    - `application/`: los dos casos de uso, `build-translation-source.ts` y los DTOs de salida;
    - `infrastructure/controllers/admin-translation.controller.ts` y sus `docs/*.response.ts`;
    - `translation-assist.module.ts`.
  - `app.module.ts` importa `TranslationAssistModule`.
  - Tests: unitarios de cada pieza; `test/translation-assist.e2e-spec.ts` (nuevo, con la IA apagada y con `fake`); dos reglas nuevas en `test/architecture.spec.ts`; cassettes en `backend/test/fixtures/ai/cassettes/translation.propose-en/`.
- **Contrato:** `backend/openapi.json` y `frontend/src/shared/types/api.d.ts`, regenerados.
- **Frontend (`frontend/src/features/backoffice/`):**
  - `curated-profiles/MissingTranslationsNotice.tsx`, con el botón y las props `curatedProfileId` e `isDirty`, y `ProfileBuilderPage.tsx`, que se las pasa;
  - `curated-profiles/TranslationAssistDialog.tsx`, `use-translation-assist-api.ts` y `apply-translation.ts` (nuevos; el último es puro);
  - reusa `useAiUsage` de `integrations/use-ai-usage-api.ts`.
- **Scripts:** `frontend/scripts/check-a11y.mjs` (una entrada condicionada) y `frontend/scripts/capture-manual.mjs` (dos capturas nuevas).
- **Docs:**
  - `docs/MANUAL.md` y `docs/manual/index.html`: TC-69, B12, B13, B18 y la suite § 6;
  - `docs/CHANGELOG.md`;
  - `docs/backoffice/PROPUESTA-BACKOFFICE.md` § 5 (fila 15) y la línea del roadmap en `CLAUDE.md`, al archivar.
- **Sin cambios** en:
  - `schema.prisma`, las migraciones, el seed y los datos de ejemplo;
  - las variables de entorno y `.railway/railway.ts`;
  - la ruta pública, el head, el sitemap y el JSON Resume;
  - `perf:budget` (todo va en el chunk del panel), `frontend/src/test/setup.ts`, `frontend/src/app/`, Caddy, la CSP y `package.json` (sin dependencias nuevas).
