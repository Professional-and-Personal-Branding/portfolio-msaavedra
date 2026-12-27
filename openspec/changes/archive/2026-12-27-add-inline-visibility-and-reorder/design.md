# Design — add-inline-visibility-and-reorder

## Context

Ver `proposal.md`. Estado verificado el 2026-12-23 sobre `main` (`fd04b15`) y sobre las specs de los changes 1 a 5 (`openspec/changes/fix-admin-quick-frictions/`, `add-admin-ui-kit/`, `add-admin-list-toolbar/`, `add-builder-action-bar-and-preview-modes/` y `add-admin-session-reauth/`):

- **Qué tiene `order` y `visible`** (`backend/prisma/schema.prisma`):

  | Modelo | `order` | `visible` | Orden de lectura en el adaptador |
  |---|---|---|---|
  | `Experience` | sí | sí | `CANONICAL_ORDER` (`startDate desc`, `order asc`) y `sortExperiences` en el dominio |
  | `SkillCategory` | sí | no | `order asc`; sus `skills` incluidas con `order asc` |
  | `Skill` | sí (dentro de su categoría) | no | `order asc` |
  | `Education` | sí | sí | `order asc` |
  | `Certification` | sí | sí | `order asc` |
  | `Project` | sí | sí | `order asc` |
  | `SocialLink` | sí | sí | `order asc` |
  | `FeaturedRepository` | sí | sí | `order asc` |
  | `Language`, `CuratedProfile`, `Application`, `ShareLink` | no | — | fuera de alcance |

  Ningún adaptador agrega un desempate a `order asc`: dos ítems con el mismo `order` salen en el orden que elija Postgres.
- **Rutas del panel.** Cada módulo expone `GET`, `GET :id`, `POST`, `PATCH :id` y `DELETE :id` (`admin-experience.controller.ts`, `admin-education.controller.ts`, `admin-certification.controller.ts`, `admin-project.controller.ts`, `admin-social-link.controller.ts`, `admin-featured-repository.controller.ts`). Skills: `admin-skill.controller.ts` con `@Controller('admin')`, `skill-categories`, `skill-categories/:id`, `skill-categories/:categoryId/skills` (solo `POST`) y `skills/:id`. **Ningún controller del panel tiene `@Put`** salvo `admin/profile`, así que `PUT …/order` no choca con `:id`.
- **`PATCH` parcial.** Los seis DTO de edición extienden `PartialType` del de alta; `toExperienceChanges` (y sus pares) solo copian lo definido. `UpdateExperienceUseCase` aplica `existing.with(changes)` y **vuelve a validar la entidad entera** (`validateExperience`) antes de guardar; los demás módulos siguen el mismo patrón. `PATCH { visible: false }` ya oculta (escenario *Ocultar una experiencia* de `admin-experience-crud`).
- **Errores.** `shared/domain/errors` tiene `ValidationError` (400), `NotFoundError` (404), `ConflictError` (409) y la base abstracta `RuleViolationError` (422), que cada módulo especializa (`InvalidApplicationTransitionError`, `ImportFailure`…). `toHttpException` traduce. `Result<T, E>` con `ok`/`fail` en `shared/domain/result.ts`. Los casos de uso son clases `@Injectable()` agrupadas por módulo en `application/use-cases/admin/*-admin.use-cases.ts`, con su spec de repositorio mockeado al lado. `test/architecture.spec.ts` impide importar Prisma o NestJS desde `domain`.
- **Lectura pública.** Formación, certificaciones, proyectos, enlaces sociales, repositorios y skills se leen con `findAllVisible` ordenado por `order asc` desde la ruta pública, `CuratedProfileComposer` (perfiles curados y preview), el PDF y el JSON Resume. Las experiencias siempre pasan por `sortExperiences`.
- **Datos.** `docs/cv-data.json` tiene 15 experiencias con dos pares que empiezan el mismo mes (`2023-01` y `2021-06`). El ejemplo (`docs/examples/cv-data.example.json`) tiene seis, todas con meses distintos, y tres certificaciones (una oculta), tres proyectos (uno oculto) y tres formaciones (una oculta).
- **Frontend.**
  - Las pantallas pintan `<ul>` con una fila por ítem, la marca `HiddenBadge` y el texto «orden N» (`ExperiencesPage.tsx`, `FormacionPage.tsx` con una función `Row` compartida por sus dos listas, `ProyectosPage.tsx` con tres listas). Skills pinta una `<section>` por categoría con sus skills como chips en una fila que se parte.
  - `curated-profiles/profile-draft.ts` define `moveSection(list, index, direction)`, pura, usada por Subir y Bajar de las secciones del constructor.
  - `shared/components/ui/switch.tsx` (Radix) ya se usa en el chunk del panel. No hay librería de arrastrar y soltar.
  - Las mutaciones invalidan su clave de `adminKeys` en `onSuccess`; ninguna es optimista todavía.
- **Changes previos.**
  - Change 2: `IconButton` (`label` obligatorio, Tooltip, sirve de disparador) y un test de código fuente que impide `size="icon…"` fuera de él; `StatusBadge`; `ListToolbar` con su conteo en `role="status"`.
  - Change 3: `?q=` en Skills y Experiencias y `?estado=todas|visibles|ocultas` en Experiencias (D2, D5, D6 de `add-admin-list-toolbar`); Formación y Proyectos quedan sin búsqueda (sus non-goals).
  - Change 5: un middleware retiene el `PATCH` o `PUT` a `/api/admin/*` que recibe 401, abre el diálogo de reautenticación y lo reenvía **una vez** al volver (D6 y D7 de `add-admin-session-reauth`). La promesa de la mutación queda pendiente mientras tanto.
- **Auditoría y manual.** `check-a11y.mjs` ya audita `admin-experiencias`, `admin-skills`, `admin-formacion` y `admin-proyectos`. `capture-manual.mjs` tiene `tc19a-experiencias`, `tc20-skills`, `tc26-formacion` y `tc27-proyectos`. Los changes 1 a 5 reservan TC-55 a TC-59; este, **TC-60**.

## Goals / Non-Goals

**Goals:** ocultar o mostrar un ítem con un gesto, sin abrir su formulario; poner un ítem en otra posición con el teclado, el mouse o el dedo y guardarlo con una sola petición atómica; que el panel no prometa un orden que la ruta pública no respeta.

**Non-Goals:** ver `proposal.md` § Non-goals.

## Decisions

### D1 — Un `PUT …/order` por lista con la lista completa

El cliente manda **todos** los ids de la lista en el orden nuevo: `PUT /api/admin/<recurso>/order` con `{ "ids": ["…", "…"] }`. El servidor asigna `order` = posición (0, 1, 2…) a cada uno y responde **204** sin cuerpo; el cliente ya tiene el orden.

Ocho rutas (tabla del `proposal.md`). Las skills se reordenan **dentro de su categoría**: `PUT /api/admin/skill-categories/:categoryId/skills/order`, con 404 si la categoría no existe. Mover una skill a otra categoría sigue siendo `PATCH /api/admin/skills/:id` con `categoryId`.

La lista completa incluye los ítems **ocultos**: el panel los lista y el orden es uno solo.

Alternativas descartadas:
- **`PATCH :id` con `{ order }` por ítem.** Es lo que se puede hacer hoy; mover un ítem varias posiciones exige varias peticiones no atómicas y deja `order` repetidos.
- **`POST :id/move` con `{ direction }` o `{ before }`.** Más chico, pero el servidor tiene que inferir el orden vigente con los empates actuales, y no es idempotente: un reintento después de reautenticar (change 5) movería dos veces.
- **Un endpoint genérico `PUT /api/admin/order/:resource`.** Cruzaría módulos desde un controller y rompería la regla de un caso de uso por módulo.

### D2 — Caso de uso, permutación exacta y transacción en el adaptador

Por lista, un caso de uso con un único `execute({ ids })` (y `categoryId` en skills):

1. Lee los ids actuales con el puerto (`findAll()` en los cinco módulos y en categorías; `findById(categoryId)` en skills, que ya trae sus skills).
2. Llama a `checkExactPermutation(currentIds, ids)`, función pura de `shared/domain/ordering/`. Devuelve `ok` si los dos conjuntos son iguales y `ids` no repite, y si no `fail(new ReorderMismatchError({ missing, unknown, duplicated }))`. `ReorderMismatchError` extiende `RuleViolationError` (→ **422**, `code = 'REORDER_MISMATCH'`). El mensaje cuenta los faltantes y desconocidos sin listar ids.
3. Llama a `applyOrder(ids)` del puerto (`applyCategoryOrder` y `applySkillOrder(categoryId, ids)` en skills). El adaptador Prisma abre `this.prisma.$transaction(async (tx) => …)` y hace, por posición, un `updateMany({ where: { id }, data: { order: i } })` (en skills, `where: { id, categoryId }`). Si alguno afecta 0 filas, lanza dentro de la transacción para revertirla y devuelve `false`. El caso de uso traduce `false` a `ReorderMismatchError`: el ítem desapareció entre la lectura y la escritura.

El puerto sigue sin conocer Prisma: `applyOrder(ids: readonly string[]): Promise<boolean>`. Prisma vive solo en `infrastructure/persistence/`.

Alternativas descartadas:
- **Validar solo en el adaptador.** Pondría una regla del dominio (la permutación) en infraestructura y no se podría probar con un repositorio mockeado.
- **Aceptar listas parciales (solo los ítems que cambian).** Obliga a definir dónde quedan los demás y vuelve a abrir los empates.
- **409 para la lista desactualizada.** Es tentador, pero la propuesta (§ 4.1 ítem 3) fija 422 y para el cliente la respuesta es la misma: refrescar la lista.
- **Bloqueo de filas (`SELECT … FOR UPDATE`).** Un solo administrador; el `updateMany` con conteo detecta los borrados, que es lo que puede romper la permutación (ver Risks para las altas).

### D3 — `ReorderDto` compartido

`shared/infrastructure/http/reorder.dto.ts`:

- `ids`: `@IsArray()`, `@ArrayMaxSize(200)`, `@ArrayUnique()`, `@IsString({ each: true })`, `@IsNotEmpty({ each: true })`, `@MaxLength(64, { each: true })`, con `@ApiProperty({ type: [String] })`.
- El `adminValidationPipe` de cada controller ya rechaza campos de más (whitelist) → 400.

Una lista vacía pasa el DTO: es válida solo si la lista del servidor también está vacía (204, sin escrituras); si no, 422 por permutación.

Los duplicados se rechazan dos veces a propósito: el DTO da 400 por la forma y `checkExactPermutation` los cuenta igual si el caso de uso se llama desde otro lado.

### D4 — Visibilidad con el `PATCH` existente

No hace falta un endpoint nuevo: `PATCH /api/admin/<recurso>/:id` con **solo** `{ visible }`. El Switch:

- Se llama «Visible en el portafolio: <nombre>» (`aria-label`; el nombre es la empresa, el título en español, el nombre del proyecto, del repositorio o la plataforma del enlace). Muestra el texto «Visible» a su lado en escritorio.
- Es **optimista**: `onMutate` cancela la consulta de la lista, guarda una copia y escribe `visible` en la caché; la fila y su `HiddenBadge` cambian antes de la respuesta. `onError` restaura la copia y muestra «No se pudo cambiar la visibilidad de <nombre>». `onSettled` invalida la lista.
- Está deshabilitado mientras su propia petición está en vuelo, para no encadenar dos `PATCH` del mismo ítem.
- Con el filtro **Mostrar** de Experiencias en *Visibles* u *Ocultas*, la fila sale de la lista al cambiar. El foco pasa al Switch de la fila siguiente (o de la anterior, o al campo de búsqueda si no queda ninguna) y la región de estado de la barra dice «<nombre> quedó oculta y salió del filtro» (o «visible»).

Skills y categorías no tienen `visible`: no llevan Switch. El formulario conserva su casilla «Visible en el portafolio».

Riesgo verificado: como el caso de uso revalida la entidad entera, un ítem con datos que hoy no pasarían la validación responde 400 al Switch. El Switch lo trata como cualquier error (vuelve atrás y avisa), y el aviso sugiere abrir el formulario.

Alternativas descartadas:
- **`PATCH …/:id/visibility`.** Contrato nuevo para algo que el contrato ya resuelve.
- **Switch no optimista (espera la respuesta).** El gesto se siente roto con la latencia de Railway y la propuesta pide optimista con vuelta atrás.

### D5 — Modo mover en lugar de Subir y Bajar por fila

Cada fila reordenable lleva un `IconButton` **Mover <nombre>** (ícono `GripVertical`, `aria-pressed`). Al activarlo, la fila entra en **modo mover**:

| Tecla o acción | Efecto |
|---|---|
| Flecha arriba (o izquierda en los chips de skills) | Sube una posición |
| Flecha abajo (o derecha en los chips de skills) | Baja una posición |
| Inicio / Fin | Primera / última posición permitida |
| Enter, Espacio o **Listo** | Guarda (D7) y sale del modo |
| Escape o **Cancelar** | Vuelve al orden de antes, sin petición, y sale del modo |
| Tab o clic fuera de la fila | Igual que Cancelar |

- El foco queda en el botón **Mover** de la fila, que se desplaza con ella; el resto de la lista no recibe el foco mientras dura el modo.
- Cada paso se anuncia en una región `role="status"` de la lista: «<nombre>: posición 2 de 6». Al guardar: «Orden guardado». Al cancelar: «Movimiento cancelado».
- Para el mouse y el táctil, la fila en modo mover muestra, a la derecha, **Subir una posición** y **Bajar una posición** (`IconButton`, deshabilitados en los extremos) más **Listo** y **Cancelar** con texto.
- Solo una fila a la vez. Activar **Mover** en otra fila cancela la primera.
- Sin la tecla, la descripción del botón (`aria-describedby`, oculta a la vista) dice: «Con las flechas cambiás la posición; Enter guarda y Escape cancela».
- Las listas con menos de dos ítems (o los grupos de D9 con uno) no muestran **Mover**.

`moveItem(list, from, to)` en `shared/move-item.ts` es la función pura; `moveSection` del constructor pasa a llamarla sin cambiar su firma ni su comportamiento. `useMoveMode` concentra el estado (fila activa, índice original, orden provisorio) y el manejo de teclas.

Alternativas descartadas:
- **Subir y Bajar siempre visibles en cada fila** (lo que dice la § 4.1). Duplica las paradas de Tab de cada lista (dos botones por fila, más el Switch, Editar y Borrar), y cada clic sería un `PUT`: mover un ítem cinco posiciones serían cinco escrituras y cinco anuncios.
- **Arrastrar y soltar** (nativo o con una librería). No sirve con teclado sin un modo como este de todos modos, suma peso al chunk del panel o una dependencia, y no es obligatorio.
- **Un `Select` «Posición N de M» por fila.** Accesible, pero cada fila suma un combobox y el resultado de elegir «3» no se ve hasta soltar; el modo mover muestra la lista moviéndose.

### D6 — Dónde aparece Mover

| Pantalla | Lista | Mover | Switch |
|---|---|---|---|
| Experiencias | experiencias | solo dentro de un grupo del mismo mes (D9) | sí |
| Skills | categorías (en el encabezado de cada una) | sí | no |
| Skills | skills de una categoría (en cada chip) | sí, dentro de la categoría | no |
| Formación | formación y certificaciones | sí | sí |
| Proyectos | proyectos, repositorios y enlaces sociales | sí | sí |

El texto «orden N» de las filas se mantiene: es el valor que muestra el formulario.

### D7 — Guardado del orden: un `PUT`, optimista y reintentable

Al confirmar el modo mover:

- Si el orden provisorio es igual al original, no hay petición; se anuncia «Sin cambios».
- Si no, `useReorderMutation` (en `onMutate`) cancela la consulta de la lista, guarda una copia y escribe el orden nuevo en la caché. Después manda `PUT …/order` con todos los ids. `onError` restaura la copia y avisa «No se pudo guardar el orden»; si fue un 422, el aviso agrega «La lista cambió: se volvió a cargar». `onSettled` invalida la lista.
- En Skills, la caché es una sola (`adminKeys.skillCategories`): el orden de las skills se escribe dentro de su categoría.
- Mientras el `PUT` está en vuelo, ningún **Mover** de esa lista se puede activar.
- **Con el change 5**: si el `PUT` recibe 401, el middleware lo retiene y la mutación sigue pendiente; la lista queda con el orden nuevo y los **Mover** deshabilitados. Al reautenticar se reenvía una vez y la mutación termina como cualquier otra; si el owner elige **Ir al login**, la mutación falla y la copia se restaura. Reenviar el mismo `PUT` es idempotente.

### D8 — Con una búsqueda o un filtro activos no se reordena

Con `?q=` no vacío en Skills, o con `?q=` no vacío o `?estado=` distinto de `todas` en Experiencias, la lista que se ve es un subconjunto: mover «una posición» no tiene un significado claro respecto de los ítems ocultos por el filtro. En ese estado:

- Ningún botón **Mover** se pinta.
- Debajo de la barra aparece, en texto atenuado, «Limpiá la búsqueda y los filtros para reordenar».
- El Switch de visibilidad sigue disponible (D4).

Formación y Proyectos no tienen filtros (non-goal del change 3): siempre se puede reordenar.

Alternativas descartadas:
- **Mover respecto de los vecinos visibles.** El ítem saltaría por encima de ítems filtrados que el owner no ve, y el resultado sin filtro sorprendería.
- **Limpiar los filtros automáticamente al pulsar Mover.** Cambia la vista bajo el foco sin que se pida.

### D9 — Experiencias: leyenda y grupos del mismo mes

El panel lista las experiencias en el orden canónico, el mismo que el público. Mover una experiencia por encima de otra con distinto `startDate` no cambiaría nada al recargar, así que:

- Una leyenda bajo el encabezado, visible siempre que haya experiencias: «El portafolio ordena las experiencias por fecha de inicio, de la más reciente a la más antigua. Mover solo cambia el orden entre las que empiezan el mismo mes.»
- `groupTiedExperiences(experiences)` (puro, en `experiences/experience-tie-groups.ts`) marca los grupos consecutivos con el mismo `startDate`. **Mover** aparece solo en las filas de un grupo de dos o más, y el modo mover no las saca del grupo: Inicio y Fin van a los extremos del grupo y los anuncios cuentan dentro del grupo («Atlas Demo: posición 1 de 2 en 2023-01»).
- El `PUT` manda igual **todas** las experiencias en el orden canónico resultante (D1); el servidor no conoce los grupos y no valida fechas. Con el orden asignado por posición, los empates quedan resueltos como se ven.

Con el ejemplo (sin meses repetidos), ninguna fila muestra **Mover** y la leyenda sigue a la vista; TC-60 lo verifica. Con `docs/cv-data.json`, los pares de `2023-01` y `2021-06` sí lo muestran.

Alternativas descartadas:
- **Sacar a Experiencias del reordenamiento.** La fila 6 de la § 5 lo incluye y los empates existen en los datos del owner.
- **Que el servidor rechace permutaciones que crucen fechas.** No hay nada que proteger: `order` solo desempata; agregaría una regla sin efecto público.

### D10 — Contrato

Las ocho operaciones entran en `openapi.json` con `ReorderDto` como cuerpo y respuestas 204, 400, 401, 422 (y 404 en skills), todas con `ErrorResponseDto`. `npm run openapi:export` (backend) y `npm run api:types` (frontend) los regeneran; el test de deriva del frontend detecta un olvido. Los hooks del panel usan los tipos generados (`paths['/api/admin/…/order']['put']`).

### D11 — Una entrada nueva en `a11y:check`

`admin-mover-item`: en `/admin/formacion`, con credenciales de prueba, `prepare` da foco a **Mover** de la primera certificación, pulsa Enter, luego Flecha abajo, espera el anuncio «posición 2 de» en el `role="status"` y audita con el modo abierto (Switch, Subir, Bajar, Listo y Cancelar a la vista). Al final pulsa Escape. `setup` cuenta `POST`, `PATCH`, `PUT` y `DELETE` a `/api/admin/` y exige **cero**. Si el anuncio no aparece en 5 segundos, la entrada cuenta como problema.

### D12 — TC-60 y capturas

El manual suma **TC-60 — Ocultar y reordenar desde la fila** (sección 3, después de TC-59), con la base de ejemplo descartable:

1. En Proyectos, apagar el Switch de *Herramienta Interna de Métricas*: aparece «Oculto» sin recargar, y la home pública (perfil `all`) deja de mostrarlo. Volver a encenderlo.
2. En Formación, **Mover** *Liderazgo técnico para equipos de ingeniería*, Flecha arriba, Enter: queda primera, «Orden guardado», y la sección de certificaciones de la home la muestra primera. Repetir con Escape y comprobar que no cambió nada.
3. Con el mouse, **Mover**, **Bajar una posición** y **Cancelar**.
4. En Skills, reordenar dos skills de una categoría y una categoría.
5. En Experiencias: la leyenda a la vista y ninguna fila con **Mover** (el ejemplo no tiene meses repetidos); con `?q=cobalto`, el texto «Limpiá la búsqueda y los filtros para reordenar».

Capturas con `npm run manual:capture` contra la API de ejemplo: nueva `tc60-mover-item` (Formación con el modo mover abierto en una certificación, sin guardar) y regeneradas `tc19a-experiencias` (leyenda y Switch), `tc20-skills`, `tc26-formacion` y `tc27-proyectos`. Se actualizan B4, B5, B6 y B7 y la tabla de la suite (§ 6).

## Risks

- **Un alta en medio de un reordenamiento.** Si entre la lectura y la escritura se crea un ítem, la permutación validada no lo incluye y queda con su `order` de alta. Con un solo administrador es improbable; el siguiente reordenamiento lo corrige. Los borrados sí se detectan (D2).
- **El Switch falla con datos viejos inválidos.** El `PATCH` revalida la entidad entera (Context). Se vuelve atrás y se avisa; no se relaja la validación.
- **Filas más cargadas a 375 px.** Cada fila suma el Switch y **Mover**. En modo mover se suman cuatro controles. Se mide en `a11y:check` (dos viewports) y con la captura móvil de TC-60; si desborda, los controles del modo pasan a una segunda línea de la fila. Los 44 px son del change 16.
- **Conflictos al apilar.** Los changes 3 y 7 tocan las mismas filas (Experiencias, Skills). Este va sexto y el 7 sale de su punta. El test de código fuente del change 2 obliga a que **Mover**, **Subir una posición** y **Bajar una posición** sean `IconButton`.
- **Optimismo y reautenticación.** Con el change 5, una mutación puede quedar pendiente mucho tiempo con la lista ya movida en la caché. Los **Mover** quedan deshabilitados mientras tanto (D7) y el test del middleware cubre el reenvío del `PUT`.
- **Una sola caché para categorías y skills.** Reordenar skills mientras se guarda una categoría pisaría la copia; por eso D7 bloquea todos los **Mover** de Skills durante cualquier `PUT` de esa pantalla.

## Migration Plan

Sin migración de base: `schema.prisma` no cambia. El contrato suma ocho operaciones; ningún cliente existente las llama. Despliegue normal de `api` y `web` (Railway), en ese orden: un `web` nuevo contra un `api` viejo recibiría 404 en los `PUT` y volvería atrás con el aviso. Vuelta atrás: revertir el commit; los `order` asignados siguen siendo válidos para el código anterior.

## Open Questions

Ninguna bloqueante.

1. **[no bloqueante]** ¿Se saca el campo «Orden» de los formularios? Opciones: A) se queda como hoy; B) se saca de los ocho formularios y las altas van al final (el cliente manda `order` = máximo + 1); C) se queda solo en el alta. Recomiendo **A** en este change y **B** en uno chico después, cuando el modo mover esté probado: B modifica requisitos que los changes 1 y 3 todavía tienen sin archivar (*Gestión de skills por categoría*) y conviene no pisarlos.
2. **[no bloqueante]** ¿Las altas nuevas se ponen al final? Hoy entran con `order: 0` (o el que se tipee) y quedan empatadas con la primera. Opciones: A) sin cambios; B) que el panel proponga `order` = máximo + 1 en el formulario de alta. Recomiendo **B** junto con la pregunta 1, en el mismo change chico.
3. **[no bloqueante]** ¿Las secciones del constructor adoptan el modo mover? Opciones: A) no, Subir y Bajar siguen como las deja el change 2; B) sí, con el mismo `useMoveMode`. Recomiendo **A** ahora: el constructor guarda con su barra (change 4) y no con un `PUT` por movimiento, y conviene no mezclar los dos flujos en este change.
4. **[no bloqueante]** ¿Desempate estable en la lectura pública (`order asc, id asc`)? Opciones: A) no, el primer reordenamiento deja `order` sin repetidos; B) sí, en los seis adaptadores. Recomiendo **A**: B cambia el orden de lectura de la ruta pública, que este change no toca, y el problema desaparece con el primer uso del modo mover.
