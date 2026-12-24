# Tasks — add-ai-translation-assist

> Referencias: `proposal.md`, `design.md` (D1 a D19) y los deltas de `specs/`: `ai-translation-assist` (nueva), `ai-assistance`, `curated-profile-builder`, `api-contract-types`, `web-accessibility` y `platform-manual`. La evidencia va en `verification/`, como en los changes 1 a 14.
>
> **Precondición:** tiene que existir la rama del change 14, `add-sent-profile-snapshot`. No hace falta su merge.
> - La rama de este change sale de la **punta de la rama del change 14**. Se comprueba con `git merge-base --is-ancestor <punta de la rama del change 14> HEAD`.
> - Si la rama del change 14 no existe, o si debajo falta lo del change 11 (`GetCuratedProfileHealthUseCase` y el helper `invalidate` que invalida la salud), no se empieza.
> - El PR va con base `main`, como el resto de la pila. Si los changes anteriores ya entraron a `main`, se rebasa sobre `main` antes de abrir el PR.
>
> **Orden:** 1 → 2 → 3 → 4 → 5 → 6 → 7 → 8 → 9 → 10 → 11. Cada grupo de código va en el mismo commit que sus tests. El grupo 10 (docs) puede escribirse en paralelo con el 8, salvo las capturas, que necesitan la app del grupo 9.
>
> **Límites.** No se tocan:
> - `schema.prisma`, las migraciones, el seed ni los datos de ejemplo;
> - las variables de entorno, `env.validation.ts` ni `.railway/railway.ts`;
> - `frontend/src/test/setup.ts` ni `frontend/src/app/`;
> - `package.json` (sin dependencias nuevas);
> - la salida de la ruta pública, del head, del sitemap ni del JSON Resume;
> - las reglas 1 a 4 del bloque `ai` de `test/architecture.spec.ts`, ni la lista `PUBLIC_MODULES`.
>
> Si una tarea parece pedir alguno, se detiene y se consulta al arquitecto.
>
> **IA.** **Ninguna** tarea hace una llamada real a Anthropic: los tests y el CI usan cassettes, el proveedor `fake` o un adaptador espía. Ningún comando de este archivo lleva `ANTHROPIC_API_KEY` ni `AI_EVAL_API_KEY`. `npm run ai:eval` es la tarea 11.2, **del owner**: ni el agente ni el CI la corren.
>
> **Bases:**
> - `portfolio` (la del owner, `localhost:5434`): **ninguna** tarea le escribe ni corre contra ella `test:e2e`, `a11y:check`, `manual:capture` o la app.
> - `portfolio_translation_e2e`: base descartable **nueva** en el mismo contenedor, migrada y sembrada con `docs/cv-data.json`, solo para `test:e2e`. Se borra al terminar. En PowerShell: `$env:DATABASE_URL = "postgresql://portfolio:portfolio@localhost:5434/portfolio_translation_e2e?schema=public"`.
> - `portfolio_translation_check`: base descartable **nueva**, sembrada con `npm run seed:example`, para la app real del grupo 9. Se borra al terminar.
>
> Antes de cada comando que escriba en una base, correr `npm run prisma:status` en `backend/` y confirmar el destino.

## 1. Punto de partida

- [x] 1.1 Confirmar en la rama lo que describe el Context de `design.md`:
  - `detectMissingTranslations` con sus diez entidades y sus campos, e `isMissingTranslation`;
  - `MissingTranslationsNotice` con las props `data`, `locale` y `pending`;
  - las rutas `PATCH` de las nueve entidades y el `PUT /api/admin/profile`;
  - en `modules/ai`: `AiTaskRunner.run`, `AiTaskDefinition` sin `fakeOutput`, `AI_TASKS` con solo `ai.smoke`, `FakeLlmAdapter` con `fakeExample`, `CassetteLlmAdapter`, `findCassetteProblems` y `AI_EVAL_SUITES`;
  - `useAiUsage` y la salud y el `invalidate` del change 11.

  Verificar:
  - en `backend/`: `npm run lint`, `npm run typecheck` y `npm run test`;
  - en `frontend/`: `npm run lint`, `npm run typecheck`, `npm test` y `npm run build`;
  - `npm run perf:budget` anotado como referencia;
  - salida en `verification/1.1-punto-de-partida.txt`.

## 2. Base de IA: `estimate` y `fakeOutput` (D12, D13)

- [x] 2.1 `AiTaskRunner.estimate(task, source, { signal })`: `prepareTaskRun`, la búsqueda de caché, `countInputTokens` y `estimateReservation`, sin semáforo, sin reserva y sin `AiRun`. Si el conteo devuelve `BudgetExhausted`, bloquea el mes con `blockProvider`, igual que `run`. Verificar en `ai-task-runner.spec.ts`, con el store en memoria y un adaptador espía, los escenarios de *Estimación del costo antes de correr una tarea*:
  - sin efectos: una llamada a `countInputTokens`, ninguna a `complete` y sin cambios en `runs` ni en el mes;
  - la misma cifra que `reservedMicroUsd` de un `run` posterior con la misma entrada;
  - con caché: `cached: true`, reserva 0 y sin conteo;
  - con la IA apagada: `AiDisabledError`;
  - con `ForbiddenData`: el error, sin conteo.
- [x] 2.2 `fakeOutput?(structured)` en `AiTaskDefinition`. `FakeLlmAdapter`, en `ok`, parsea el bloque `<datos>` del mensaje del usuario y la usa si la tarea la declara; si no, sigue con `fakeExample`. Verificar en `ai-adapters.spec.ts`:
  - *Tarea sin fakeOutput*: `ai.smoke` devuelve `{ estado: 'ok' }`;
  - una tarea de prueba con `fakeOutput` recibe los datos estructurados (con `<` y `>` escapados en el original) y su salida pasa el schema;
  - una `fakeOutput` que devuelve algo inválido da `InvalidOutput`.

## 3. Tarea `translation.propose-en` (D2 a D5, D13)

- [x] 3.1 Escribir `prompts/translation.propose-en/v1.md` (D4) y la tarea `application/tasks/translation-propose-en.task.ts`:
  - parámetros de D2 y schema Zod de D2;
  - `buildInput` con lista blanca (D3);
  - `sampleSource` con datos del ejemplo;
  - `fakeExample` válido (un campo `c1`) y `fakeOutput` de D13.

  Darla de alta en `AI_TASKS`. Verificar:
  - `registry.spec.ts`: `taskDefinitionIssues` vacío para la tarea nueva;
  - el test de prompts: el hash registrado coincide con el archivo;
  - `tasks-data-boundary.spec.ts`: la tarea pasa el test de lista negra (sin el email del ejemplo y sin claves prohibidas);
  - un spec propio: `buildInput` no incluye ids, URLs ni fechas aunque el origen los traiga; `muestra` 1 y 2 dan `cacheKey` distintas; un email en `text` da `ForbiddenDataError` con `structured.campos[i]` en el mensaje; y `fakeOutput` da, en la muestra 2, `c1` sin dígitos y el prefijo `[EN 2] `.

## 4. Dominio de `translation-assist` (D6, D8, D11)

- [x] 4.1 `domain/translatable-fields.ts`: el catálogo entidad → campo → `{ kind, label, context }`, con los diez tipos y los mismos campos que `detectMissingTranslations`. Verificar con un spec que el catálogo coincide **exactamente** con los campos que recorre `detectMissingTranslations`: se recorre un `MissingTranslationsInput` con todos los campos vacíos en EN y se compara el conjunto `(entity, field)`. Así no pueden divergir.
- [x] 4.2 `domain/protected-terms.ts`: `collectProtectedTerms(catalog, ownNames, sourceText)`. Verificar los escenarios de *Términos protegidos*:
  - el nombre de la empresa;
  - las siglas `CI/CD`, `AWS`, `.NET`, `C#`, `Node.js` y `K8s`;
  - «Plataforma» no cuenta;
  - un término del catálogo ausente del original no cuenta;
  - coincidencia con límite de palabra: `Java` no aparece por estar dentro de `JavaScript`.
- [x] 4.3 `domain/translation-judge.ts` (`judgeCandidate`). Verificar los escenarios de *Juez determinístico de cada candidata*:
  - separadores: `1.500` y `1,500`, `1,5` y `1.5`, `30 %` y `30%`;
  - la cifra perdida, con el detalle;
  - una cifra de más;
  - el término cambiado;
  - la lista con otra cantidad;
  - el largo fuera de rango con 20 caracteres o más, y el texto corto que pasa;
  - la candidata vacía y la lista con un ítem vacío.
- [x] 4.4 `domain/select-translation.ts` (`selectTranslation`). Verificar los escenarios de *Selección de la ganadora o empate*: `none`, `single`, `agree` (con espacios distintos), `winner` por cifras, `winner` por términos con las cifras empatadas, `tie` y la ganadora con un aviso. También el orden de las candidatas en un `tie` (muestra 1 primero).
- [x] 4.5 El dominio es puro: ningún archivo de `translation-assist/domain` importa `@nestjs`, `@prisma/client` ni `modules/ai`. Verificar con la regla de dominio existente de `architecture.spec.ts`. Si no cubre la carpeta nueva por patrón, se agrega a su lista.

## 5. Casos de uso y API (D1, D7, D9, D10)

- [x] 5.1 `application/build-translation-source.ts`: de las entidades leídas y los ítems pedidos arma `TranslationTaskSource`, el mapa `ref → ítem` y `skipped` (`not-found`, `not-missing`, `no-source`, `legacy-plain`). Verificar con un spec sin Nest que:
  - cada motivo aparece cuando corresponde;
  - el orden de los `ref` respeta el orden pedido;
  - `highlights` va como `list`;
  - `availability.modality` se lee anidado;
  - los términos de cada campo salen de 4.2.
- [x] 5.2 `EstimateTranslationProposalUseCase`: valida, lee las entidades (a lo sumo nueve lecturas), arma las dos muestras y llama a `runner.estimate` por muestra. Devuelve ítems, `skipped`, `cachedSamples`, `maxUsd`, `remainingUsd` y `fits`; el restante sale del mismo cálculo que `GetAiUsageUseCase`. Verificar con los repositorios y el runner simulados:
  - con 3 ítems, una sola lectura por repositorio;
  - `maxUsd` es la suma de las dos reservas;
  - con caché, `cachedSamples: 2` y `maxUsd: 0`;
  - sin ítems válidos, 422.
- [x] 5.3 `ProposeTranslationsUseCase` (D7): las dos muestras en paralelo con la misma `signal`; un `AiBusyError` se reintenta una vez cuando termina la otra; un fallo de muestra deja la otra como `single`; sin ninguna reserva, se devuelve el error del runner. Arma `items` con `selectTranslation` y `costUsd` con la suma de los costos. Traduce un `ForbiddenDataError` al rótulo del campo, sin el valor (D3). Verificar con el runner simulado:
  - *Doble reserva*;
  - *Segunda muestra sin tope*;
  - *Tope agotado*;
  - el reintento por ocupado, que deja exactamente dos llamadas a `complete`;
  - *Email en un resumen*, con el mensaje que nombra «Experiencias · Resumen» y no incluye la dirección;
  - el caso de uso no llama a ningún método de escritura de los repositorios simulados.
- [x] 5.4 `AdminTranslationController`, con `JwtAuthGuard`, `no-store`, DTOs validados con `class-validator` (`targetLocale` enum `en`, de 1 a 25 ítems, `entity` enum y `field` del catálogo), los límites de 20 y 5 por minuto, el `AbortController` atado al cierre de la respuesta, 503 con `Retry-After` y `docs/*.response.ts`. `TranslationAssistModule` importa `AuthModule`, `AiModule` y los ocho módulos de contenido, y `AppModule` lo importa. Verificar con `npm run typecheck` y `npm run lint`; el comportamiento HTTP se prueba en 6.1.

## 6. E2E y arquitectura (D19)

- [x] 6.1 `test/translation-assist.e2e-spec.ts` contra `portfolio_translation_e2e`. Antes, `npm run prisma:status` confirma el destino. Bloques:
  - **IA apagada** (sin variables `AI_*`): estimación y propuesta dan 422 «La IA está apagada en este servidor», `AiRun` no cambia y la factory del cliente no se invocó (*Traducción asistida apagada con la IA apagada*).
  - **`fake` con adaptador espía**, que registra lo recibido. Se vacía el `en` del `summary` de una experiencia con su `PATCH` y se verifica:
    - la estimación sin gasto, sin `AiRun` nuevos y sin cambios en el mes;
    - la propuesta con 201, dos `AiRun` y la estimación igual a la reserva;
    - el payload sin ids, sin URLs y sin el email del perfil;
    - la repetición `CACHED`;
    - `regenerate`;
    - el campo ya traducido en `skipped`;
    - 400 por un campo fuera del catálogo y por 26 ítems;
    - 401 sin sesión;
    - 429 en la sexta propuesta del minuto;
    - el tope agotado con `AI_MONTHLY_BUDGET_USD=0`;
    - la experiencia sigue sin inglés y su `updatedAt` no cambió (*Proponer no cambia el contenido*);
    - aplicar con el `PATCH` existente deja el campo fuera de `missingTranslations` del preview.

  Al final se restaura el `en` vaciado y se borra la base. Verificar con `npm run test:e2e`, toda la suite verde, y guardar la salida en `verification/6.1-e2e.txt`.
- [x] 6.2 Reglas R5 y R6 en `test/architecture.spec.ts`, con su autocontrol, que detecta un archivo sintético que viola cada una. Verificar con `npm run test -- architecture`: las reglas nuevas pasan, los autocontroles fallan como se espera y las reglas 1 a 4 siguen verdes sin cambios.

## 7. Evals y cassettes (D17)

- [x] 7.1 `evals/translation-propose-en.cases.ts`, con los cinco casos de D17 y el juez como validador, de alta en `AI_EVAL_SUITES`. Escribir a mano los cinco cassettes en `backend/test/fixtures/ai/cassettes/translation.propose-en/`, con la forma de los de `ai.smoke`: `cacheKey` calculada con `prepareTaskRun`, `promptSha256` de v1 y `_nota` que diga que no se grabaron. Verificar:
  - `npm run test -- evals`: `findCassetteProblems` vacío y los cinco casos pasan con umbral 1 (*CI sin clave*);
  - el escaneo de `backend/test/fixtures` no encuentra `sk-ant-` ni emails fuera del dominio del ejemplo;
  - si se cambia un carácter de `v1.md` en una copia local, el test de prompts y el de cassettes fallan nombrando la tarea (*Prompt editado*). Después se revierte.
- [x] 7.2 Cierre del backend: en `backend/`, `npm run lint`, `npm run typecheck`, `npm run test` (con los cassettes y sin red; se corre con la variable `ANTHROPIC_API_KEY` vacía) y `npm run openapi:export`. Verificar que `openapi.json` tiene los schemas y enums de D18 y guardar la salida en `verification/7.2-backend.txt`.

## 8. Frontend (D14 a D16)

- [x] 8.1 `npm run api:types`. Verificar que el test de deriva pasa y que `git diff` de `api.d.ts` solo trae lo de D18 (*Propuestas de traducción en el contrato generado*).
- [x] 8.2 `curated-profiles/apply-translation.ts` (puro): `buildApplyRequest` por entidad (D16). Verificar con un spec:
  - la ruta y el método de las diez entidades;
  - el cuerpo `{ [field]: { es, en } }`;
  - `highlights` como lista;
  - el perfil base como `PUT`, que cambia solo el campo pedido sobre el cuerpo leído, incluido `availability.modality` anidado.
- [x] 8.3 `use-translation-assist-api.ts` (estimación como `useQuery`, habilitada solo con el diálogo abierto; propuesta como `useMutation` con `AbortSignal`) y `TranslationAssistDialog.tsx` (D15). Verificar con Vitest y la API simulada los escenarios de *Costo estimado antes de proponer* y de *Aplicar una propuesta de traducción campo por campo*:
  - la estimación a la vista sin `POST`;
  - «No alcanza el tope del mes»;
  - «Sin costo»;
  - el empate como `radiogroup`;
  - el aviso del juez, con edición y aplicación;
  - aplicar el resumen con un solo `PATCH` y «Aplicado»;
  - el perfil base con `GET` y `PUT`;
  - proponer sin aplicar no escribe;
  - el error de un `PATCH` en `role="alert"`;
  - más de 25 faltantes;
  - cerrar el diálogo aborta la propuesta;
  - axe sin violaciones en el diálogo con un empate.
- [x] 8.4 `MissingTranslationsNotice`: el botón de D14, con las props `curatedProfileId` e `isDirty` que pasa `ProfileBuilderPage`. Verificar con Vitest los escenarios de *Proponer traducción desde el aviso de faltantes*:
  - **IA apagada** (`enabled: false`): no hay botón y el texto del aviso es idéntico al de hoy, comparado con el snapshot de texto del test actual;
  - la consulta de uso cargando o con error: tampoco hay botón;
  - la IA encendida;
  - el preview en ES;
  - con cambios sin guardar;
  - el tope agotado.

  Los tests existentes del aviso y del constructor siguen verdes sin tocar `frontend/src/test/setup.ts`.
- [x] 8.5 Cierre del frontend: en `frontend/`, `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`, `npm run perf:budget` (el arranque público queda igual que en 1.1) y `npm run manual:check`, que se repite después del grupo 10. Salida en `verification/8.5-frontend.txt`.

## 9. App real, auditoría y capturas (D19)

- [x] 9.1 Levantar `portfolio_translation_check` con `npm run seed:example`, después de confirmar el destino con `prisma:status`. Arrancar la API de la rama con `AI_ENABLED=true` y `AI_PROVIDER=fake`, sin ninguna clave, y la imagen de `frontend/Dockerfile`. Recorrer TC-69 de punta a punta. Verificar y anotar en `verification/9.1-app.md`:
  - sin variables `AI_*`, no hay botón;
  - con `fake`: la estimación, la propuesta con un `winner` y un `tie`, aplicar un campo, el aviso con uno menos y Regenerar;
  - con `AI_MONTHLY_BUDGET_USD=0`, el botón deshabilitado;
  - con un email escrito en un resumen, el 422 con el rótulo y sin la dirección.
- [x] 9.2 `check-a11y.mjs`: entrada `admin-builder-traduccion` (D19). Verificar:
  - `npm run a11y:check -- <base>`, con `A11Y_CHECK_DISPOSABLE_DB=1` y credenciales de prueba, contra la app de 9.1: la entrada en los dos viewports, 0 `serious` y 0 `critical`, con el recorrido de teclado del escenario *Teclado en el diálogo*;
  - contra la misma app con la IA apagada, la salida dice «admin-builder-traduccion omitida» y el resto pasa igual;
  - al terminar, el `en` de la experiencia quedó como estaba.

  Salida en `verification/9.2-a11y.txt`.
- [x] 9.3 `capture-manual.mjs`: `tc69-costo` y `tc69-propuesta`, generadas con `--only` y `MANUAL_CAPTURE_DISPOSABLE_DB=1` contra la app de 9.1. El script exige `enabled` y `fake`, como `bo-integraciones-ia`. Verificar:
  - las dos imágenes muestran la estimación y un diálogo con un `winner` y un `tie`;
  - regenerarlas dos veces seguidas da lo mismo, con como mucho un `PATCH` de preparación y su restauración;
  - cada imagen pesa 150 KB o menos.

## 10. Documentación (D19)

- [x] 10.1 `docs/MANUAL.md` y `docs/manual/index.html`:
  - TC-69 «Proponer y aplicar traducciones al inglés con IA», con la precondición de la base descartable y `AI_PROVIDER=fake`, los pasos de 9.1 y un último paso con Anthropic real marcado como del owner;
  - B12: el botón y el diálogo;
  - B13: el aviso con el botón y los mensajes literales del escenario *Mensajes literales*;
  - B18: la tarea `translation.propose-en` en la tabla de corridas;
  - la fila de TC-69 en la suite § 6 y el glosario («muestra», «juez», «empate»).

  Verificar con `npm run manual:check` (código 0) y anotar en el caso el estado 🔍 hasta la tarea 11.2.
- [x] 10.2 `docs/CHANGELOG.md`: la entrada del change. Verificar que menciona la IA apagada por defecto, las dos muestras con reserva doble, el juez, la aplicación campo por campo y que no hay migraciones ni variables nuevas.

## 11. Cierre

- [x] 11.1 Validar: `npx --no-install openspec validate add-ai-translation-assist --strict` y `npx --no-install openspec validate --all --strict`. Las fallas preexistentes por requisitos de más de 500 caracteres se informan aparte y no se arreglan de paso. Verificar que no hay avisos «Archive would refuse» del change y guardar la salida en `verification/11.1-openspec.txt`.
- [ ] 11.2 **Tarea manual del owner, que no corren el agente ni el CI.** Desde una terminal local, con la clave del **workspace de evals**:
  1. `npm run ai:eval -- --task translation.propose-en`, con `AI_EVAL_API_KEY` y `AI_EVAL_ALLOW_SPEND=1` (tope de 2 USD por corrida);
  2. si pasa el umbral, `-- --record` para regrabar los cinco cassettes;
  3. commit de los cassettes con la tasa, los tokens y el costo informados por el script en `verification/11.2-ai-eval.md`.

  Verificar que el script informa una tasa de 1 en la tarea (o lo que decida la pregunta abierta 3), que los cassettes regrabados pasan `npm run test -- evals` y que el escaneo de fixtures sigue limpio. Hasta que esta tarea esté hecha, la IA **no** se enciende en producción (pregunta abierta 4) y TC-69 queda en 🔍.
- [ ] 11.3 Al archivar: `docs/backoffice/PROPUESTA-BACKOFFICE.md` § 5 (fila 15) y la línea del roadmap en `CLAUDE.md`. Verificar con `git diff` que solo cambian esas líneas.
