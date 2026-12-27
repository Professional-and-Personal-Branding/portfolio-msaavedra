# ai-translation-assist Specification

## Purpose
Propone al owner la traducción al inglés de los textos del CV que solo existen en español, sin escribir nada por su cuenta. Con dos muestras, un juez determinístico y términos protegidos elige una candidata, estima su costo y respeta el presupuesto y la frontera de datos de la IA; con la IA apagada no hace nada.

## Requirements

### Requirement: Propuestas de traducción al inglés por la API del panel
`POST /api/admin/translations/proposals` SHALL requerir sesión y aceptar `targetLocale: "en"` con 1 a 25 ítems `{ entity, id, field }` del catálogo de faltantes del constructor (diez entidades y sus campos bilingües). SHALL devolver 201 con una propuesta por ítem, `skipped` y el costo, y tener un límite de 5 peticiones por minuto. Otra entidad, otro campo, otro idioma o más de 25 ítems MUST responder 400.

#### Scenario: Propuesta con el proveedor fake
- **WHEN** con `AI_ENABLED=true` y `AI_PROVIDER=fake` se pide la propuesta del `summary` de una experiencia sin inglés
- **THEN** responde 201 con un ítem cuyo `source` es el resumen en español y al menos una candidata con `selected: true`

#### Scenario: Sin sesión
- **WHEN** se pide sin cookie ni Bearer
- **THEN** responde 401 y el adaptador no recibe ninguna llamada

#### Scenario: Campo fuera del catálogo
- **WHEN** se pide `{ entity: "experience", field: "company" }`
- **THEN** responde 400 y no se crea ningún `AiRun`

#### Scenario: Demasiados ítems
- **WHEN** se piden 26 ítems
- **THEN** responde 400

#### Scenario: Sexta propuesta en un minuto
- **WHEN** se piden seis propuestas dentro del mismo minuto
- **THEN** la sexta responde 429

### Requirement: Solo se propone lo que sigue faltando
El servidor SHALL leer los valores guardados y proponer solo los ítems en que `isMissingTranslation(valor, "en")` es verdadero. Los demás SHALL ir a `skipped` con su motivo (`not-found`, `not-missing`, `no-source` o `legacy-plain`) y MUST NOT enviarse al modelo. Si no queda ningún ítem, MUST responder 422 sin llamar al proveedor.

#### Scenario: Campo ya traducido
- **WHEN** se pide un campo que ya tiene inglés
- **THEN** figura en `skipped` con `not-missing` y su texto no aparece en el payload que recibe el adaptador

#### Scenario: Nada para proponer
- **WHEN** todos los ítems pedidos están en `skipped`
- **THEN** responde 422 y no se crea ningún `AiRun`

### Requirement: Dos muestras con su propia reserva
Cada propuesta SHALL correr la tarea `translation.propose-en` dos veces, con `muestra` 1 y 2 en la entrada, por `AiTaskRunner`. Cada muestra SHALL reservar su peor caso en el `BudgetGuard`. Si una muestra falla, la propuesta SHALL seguir con la otra e informar el motivo. Si ninguna llegó a reservar, SHALL responder el error del runner (422 o 503).

#### Scenario: Doble reserva
- **WHEN** corre una propuesta con el proveedor fake
- **THEN** quedan dos `AiRun` de la tarea, con `inputHash` distintos, y cada uno reservó su peor caso antes de llamar

#### Scenario: Segunda muestra sin tope
- **WHEN** el tope alcanza para una reserva y no para dos
- **THEN** responde 201 con una muestra `SUCCEEDED`, la otra con `failureKind: "BudgetExhausted"` y los ítems con `outcome` `single`

#### Scenario: Tope agotado
- **WHEN** se pide una propuesta con `AI_MONTHLY_BUDGET_USD=0`
- **THEN** responde 422 «Se alcanzó el tope de IA del mes» y el adaptador no recibe ninguna llamada

#### Scenario: Ocupada sin reintento facturable
- **WHEN** con `AI_MAX_CONCURRENCY=1` se pide una propuesta
- **THEN** las dos muestras corren una después de la otra y el adaptador recibe exactamente dos llamadas a `complete`

### Requirement: Caché por muestra y Regenerar
Cada muestra SHALL tener su propia clave de caché. Repetir la misma propuesta SHALL devolver las dos muestras como `CACHED` con costo 0 y sin llamar al proveedor. Con `regenerate: true`, las dos muestras SHALL ignorar la caché.

#### Scenario: Misma propuesta dos veces
- **WHEN** se pide dos veces la misma propuesta sin cambiar el español
- **THEN** la segunda respuesta trae `cached: true` en las dos muestras y el adaptador no recibe llamadas nuevas

#### Scenario: Regenerar
- **WHEN** se repite con `regenerate: true`
- **THEN** el adaptador recibe dos llamadas nuevas

### Requirement: Juez determinístico de cada candidata
Un juez puro de dominio SHALL evaluar cada candidata con cuatro chequeos: `present` (no vacía), `figures` (mismo multiconjunto de cifras, ignorando separadores entre dígitos), `terms` (conserva los términos protegidos del original) y `shape` (largo entre 0,6 y 1,5 veces el original desde 20 caracteres; en las listas, la misma cantidad de ítems). MUST NOT llamar a ningún modelo.

#### Scenario: Cifras con otro separador
- **WHEN** el original dice «1.500 usuarios y 30 %» y la candidata «1,500 users and 30%»
- **THEN** `figures` pasa

#### Scenario: Cifra perdida
- **WHEN** el original dice «desde 2019» y la candidata no tiene dígitos
- **THEN** `figures` falla y su detalle nombra `2019`

#### Scenario: Término protegido cambiado
- **WHEN** el original contiene `.NET` y la candidata dice «dotnet»
- **THEN** `terms` falla y su detalle nombra `.NET`

#### Scenario: Lista con otra cantidad
- **WHEN** el original tiene 3 logros y la candidata 2
- **THEN** `shape` falla

### Requirement: Términos protegidos
Los términos protegidos de un campo SHALL ser los que aparecen en su original entre los nombres de skills, los tags y tecnologías de experiencias, proyectos y repositorios, los nombres propios del ítem (empresa, institución, emisor, nombre del proyecto o del repositorio) y las siglas o nombres técnicos del texto (dos o más mayúsculas, letras con dígitos, o `.`, `#`, `+` o `/` internos).

#### Scenario: Nombre de la empresa
- **WHEN** el resumen de una experiencia de «Acme Pagos» menciona «Acme Pagos»
- **THEN** «Acme Pagos» está entre los términos protegidos de ese campo

#### Scenario: Sigla del texto
- **WHEN** el original contiene `CI/CD` y `AWS`
- **THEN** los dos están entre los términos protegidos

#### Scenario: Palabra común con mayúscula
- **WHEN** el original dice «el equipo de Plataforma» y «Plataforma» no está en el catálogo
- **THEN** «Plataforma» no es un término protegido

### Requirement: Selección de la ganadora o empate
Por ítem, la selección SHALL dar `none` sin candidatas presentes, `single` con una, `agree` si las dos son iguales tras normalizar espacios, `winner` si una supera a la otra comparando en orden `present`, `figures`, `terms` y `shape`, y `tie` si tienen el mismo resultado y textos distintos. En `tie` SHALL marcar las dos como seleccionadas.

#### Scenario: Gana la que conserva las cifras
- **WHEN** la muestra 1 conserva `2019` y la muestra 2 no
- **THEN** el `outcome` es `winner` y solo la muestra 1 tiene `selected: true`

#### Scenario: Empate
- **WHEN** las dos muestras pasan los cuatro chequeos con textos distintos
- **THEN** el `outcome` es `tie` y las dos tienen `selected: true`

#### Scenario: Coinciden
- **WHEN** las dos muestras devuelven el mismo texto salvo espacios
- **THEN** el `outcome` es `agree` y una sola candidata tiene `selected: true`

#### Scenario: Ganadora con aviso
- **WHEN** las dos fallan `terms` y solo una conserva las cifras
- **THEN** el `outcome` es `winner` y la ganadora trae `terms.ok: false` con su detalle

### Requirement: Estimación del costo de una propuesta
`GET /api/admin/translations/estimate` SHALL requerir sesión, aceptar los mismos ítems por query (`entity:id:field`) y devolver los ítems válidos, `skipped`, las muestras en caché, `maxUsd` (la suma de las reservas de las muestras sin caché), `remainingUsd` y `fits`. MUST NOT reservar, crear `AiRun` ni llamar a `messages`. Límite: 20 por minuto.

#### Scenario: Estimación sin gasto
- **WHEN** se estima una propuesta de 3 ítems con el proveedor fake
- **THEN** responde 200 con `maxUsd` mayor que 0, la cantidad de `AiRun` no cambia y el gasto y lo reservado del mes siguen iguales

#### Scenario: Estimación igual a la reserva
- **WHEN** se estima y luego se propone sin caché
- **THEN** `maxUsd` es igual a la suma de `reservedMicroUsd` de las dos corridas, en USD

#### Scenario: Ya en caché
- **WHEN** se estima una propuesta ya hecha
- **THEN** devuelve `cachedSamples: 2` y `maxUsd: 0`

### Requirement: Traducción asistida apagada con la IA apagada
Con `AI_ENABLED` ausente o `false`, las dos rutas de traducción SHALL responder 422 «La IA está apagada en este servidor», MUST NOT construir el cliente de Anthropic ni llamar a ningún adaptador, y MUST NOT crear `AiRun`. El resto de la API SHALL responder igual que antes del change.

#### Scenario: Sin variables de IA
- **WHEN** la API arranca sin variables `AI_*` y se pide la estimación o la propuesta
- **THEN** las dos responden 422 con ese texto, no hay `AiRun` nuevos y la factory del cliente no se invocó

### Requirement: Frontera de datos de la traducción
La entrada de `translation.propose-en` SHALL armarse campo por campo con `origen`, `destino`, `muestra` y, por campo, un `ref` opaco, un contexto fijo, el tipo, el texto o los ítems en español y los términos a conservar. MUST NOT incluir ids, URLs, slugs, tokens, fechas ni datos de visitas o postulaciones. Un email o teléfono en un texto SHALL bloquear con 422, nombrando el campo sin mostrar el valor.

#### Scenario: Payload sin ids
- **WHEN** el adaptador espía recibe una propuesta en el e2e
- **THEN** el mensaje no contiene ningún id de las entidades pedidas, ninguna URL ni el email del perfil

#### Scenario: Email en un resumen
- **WHEN** el resumen en español de una experiencia contiene una dirección de email
- **THEN** responde 422 nombrando «Experiencias · Resumen», el mensaje no incluye la dirección y el adaptador no recibe llamadas

### Requirement: La traducción asistida no escribe contenido
El módulo `translation-assist` MUST NOT escribir en ningún agregado de contenido: solo lee por los puertos de los módulos dueños y recibe el runner por `AI_TASK_RUNNER`. La propuesta SHALL aplicarse solo con una acción del owner por las rutas de escritura existentes. Un test de arquitectura SHALL comprobarlo.

#### Scenario: Arquitectura
- **WHEN** corre el test de arquitectura
- **THEN** `translation-assist` no llama a métodos de escritura de repositorios ajenos, no usa Prisma y no importa `modules/ai/infrastructure`

#### Scenario: Proponer no cambia el contenido
- **WHEN** se pide una propuesta en el e2e
- **THEN** la experiencia sigue sin inglés y su `updatedAt` no cambió

### Requirement: Evals de la tarea de traducción
`translation.propose-en` SHALL tener casos de eval con datos ficticios del ejemplo y cassettes versionados que corren en `npm test` sin red ni clave. El validador SHALL ser el juez determinístico: cada campo con `present`, `figures`, `terms` y `shape` aprobados. Un caso SHALL cubrir el truncado por `max_tokens`.

#### Scenario: CI sin clave
- **WHEN** corre `npm test` sin `ANTHROPIC_API_KEY` ni red
- **THEN** las evals de `translation.propose-en` pasan con sus cinco cassettes

#### Scenario: Prompt editado
- **WHEN** cambia `prompts/translation.propose-en/v1.md` sin registrar una versión nueva
- **THEN** el test de prompts y el de cassettes fallan nombrando la tarea
