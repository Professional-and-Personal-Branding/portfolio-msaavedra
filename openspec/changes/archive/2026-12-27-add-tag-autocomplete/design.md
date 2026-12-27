# Design — add-tag-autocomplete

## Context

Verificado en `main` (`fd04b15`) y en las specs de los changes 1 a 9 (`openspec/changes/`):

- **Cómo selecciona el sitio.** `matchesAnyTag(tags, filterTags)` (`backend/src/modules/curated-profile/domain/services/select-by-tags.ts`) usa `includes`: comparación exacta, sensible a mayúsculas y sin normalizar. `filterTags` vacío deja pasar todo. Solo se seleccionan ítems visibles; las skills no tienen `visible` y siempre cuentan.
- **Qué marca Revisión.** `curated.unmatched-filter-tag` (`cv-consistency/domain/rules/curated.rule.ts`) se emite por cada tag de `filterTags` de un perfil **no archivado** que ningún ítem visible lleva (experiencias y proyectos y repositorios visibles, más todas las skills). `shared/domain/tag-vocabulary.ts` aplica el mismo criterio en el servidor para la creación desde una vacante.
- **Dónde se escriben tags.** `ChipListField` (`shared/fields/ChipListField.tsx`) se usa en diez campos: **Tags** de `ExperienceForm` (junto a Tecnologías y Sector, en una grilla de tres columnas), de la skill (`SkillsPage.tsx`), de `ProjectForm` y de `RepositoryForm` (con Tecnologías al lado), **Tags de filtrado** del constructor (`ProfileBuilderPage.tsx`, pestaña Selección, fuera de un diálogo), y además Logros ES y EN (multilínea). Enter agrega lo escrito; un valor repetido se descarta en silencio.
- **El vocabulario.** `tagUniverse(experiences, categories, projects, extra, repositories)` (`profile-draft.ts:173-188`) une todos los tags, **incluidos los de ítems ocultos**, más `extra` (en el constructor, los `filterTags` del borrador), en orden `localeCompare`. Solo lo usa el constructor, para la fila de chips «Tags disponibles en los datos».
- **La caché.** `useExperiences`, `useSkillCategories`, `useCuratedProfilesAdmin` (`shared/use-admin-api.ts`) y `useProjects`, `useRepositories` (`proyectos/use-proyectos-api.ts`), con el `staleTime` global de 5 minutos (`app/query-client.ts`). Cada página de contenido carga su propia lista; el constructor carga las cinco. `AdminCuratedProfileResponse` trae `filterTags` y `archivedAt`; experiencias, proyectos y repositorios traen `visible`.
- **Diálogos.** Los formularios de contenido viven en un `Dialog` de Radix con `onOpenChange={(open) => !open && guard.requestClose()}` (`useDialogDiscardGuard`, change 1): Escape pide cerrar y, con cambios, abre «Tenés cambios sin guardar». Radix escucha Escape con `addEventListener('keydown', …, { capture: true })` en el documento (`useEscapeKeydown`) y llama al `onEscapeKeyDown` del contenido **antes** que el `onKeyDown` del campo; si ese callback hace `preventDefault()`, no descarta (`DismissableLayer`).
- **Lo que dejan los changes previos.** El change 2 pasó el **+** y la **X** multilínea de `ChipListField` a `IconButton` (con Tooltip). El change 4 registra Ctrl/Cmd+S en una pila global (`SaveShortcutProvider`, escucha en `window`) que el constructor, la Portada y los diez formularios en diálogo (vía `useDialogDiscardGuard`) usan con `requestSubmit()`; el atajo no actúa dentro de un `[role="alertdialog"]`. El change 5 reintenta PATCH y PUT tras reautenticar; las lecturas no cambian. El change 9 reserva TC-63; este, **TC-64**.
- **Base de ejemplo.** Tags de ítems: `java`, `spring-boot`, `microservices`, `leadership`, `nodejs`, `react`, `fullstack`, `devops`, `cloud`, `data`, `python`. `python` solo lo filtra `ejemplo-archivado` (archivado): para el panel, ningún perfil lo filtra. *Terracota Demo* está oculta y lleva `fullstack`, que también llevan skills visibles.

## Goals / Non-Goals

**Goals:** que al escribir un tag se vean los que ya existen y se reuse el mismo, con la misma mayúscula; que se note, antes de guardar, cuando un tag no lo filtra ningún perfil o cuando un tag de filtrado no trae ningún ítem; todo con el teclado y con lector de pantalla, sin cerrar el diálogo por error, sin dependencias y sin tocar el backend.

**Non-Goals:** renombrado o fusión en lote, sinónimos, normalización al guardar, autocompletado de Tecnologías y Sector, IA y endpoints (ver `proposal.md`).

## Decisions

### D1 — Un campo nuevo, `TagComboboxField`, y `ChipListField` sin cambios

```ts
interface TagComboboxFieldProps {
  label: string;
  value: string[];
  onChange: (value: string[]) => void;
  context: 'item' | 'filter';   // D7: qué marca se muestra
  vocabulary: TagVocabulary | null; // null mientras carga o si falla una lista (D5)
  placeholder?: string;
  description?: string;
}
```

Reusa el marcado de los chips (con su **Quitar x**) y el **+** (`IconButton` «Agregar <label>») de `ChipListField`. Los cinco campos de tags pasan a `TagComboboxField`; Tecnologías, Sector y Logros siguen en `ChipListField`.

Alternativas descartadas:
- **Agregar `suggestions` opcional a `ChipListField`.** Mezcla en un mismo componente la rama multilínea (Textarea, sin lista) con el combobox y su teclado; un campo aparte se prueba solo y deja `ChipListField` igual para los cinco que no cambian.
- **`cmdk`.** Vetado (§ 8, P4 = A).

### D2 — Patrón combobox de la APG, lista en línea sin portal

- El `Input` lleva `role="combobox"`, `aria-expanded`, `aria-controls` (id del `listbox`), `aria-autocomplete="list"` y `aria-activedescendant` (id de la opción activa, o ausente). El `Label` sigue enlazado por `htmlFor`.
- El `listbox` (`role="listbox"`, `aria-label="Sugerencias de <label>"`) se pinta **debajo del campo, en el mismo árbol** (posición absoluta, ancho del campo, alto máximo con scroll), dentro del `DialogContent` cuando hay diálogo. Cada `option` tiene id estable, `aria-selected` en la activa y el texto de su marca dentro de su nombre accesible.
- Un `role="status"` con `aria-live="polite"` anuncia «N sugerencias» o «Sin sugerencias» al abrir o cambiar el filtro, sin repetir si no cambió.

Alternativas descartadas:
- **Radix Popover con portal.** El foco debe quedarse en el campo, la lista quedaría fuera del `DialogContent` (otra capa para el foco atrapado y el clic afuera) y suma código al chunk del panel. La lista en línea no necesita nada de eso.
- **`<datalist>`.** Sin control del teclado, de las marcas ni del anuncio, y su presentación cambia por navegador.

### D3 — Teclado y mouse

- **Abrir:** al escribir (con al menos un carácter) o con flecha abajo (con el campo vacío muestra las más usadas, D6). Alt+flecha abajo abre sin mover la opción activa.
- **Flechas arriba y abajo:** mueven la opción activa, sin salir de la lista (no da la vuelta). El foco real queda siempre en el campo.
- **Enter:** con opción activa, agrega esa opción; sin opción activa, agrega lo escrito, como hoy (pasando por D6). Siempre `preventDefault()`, así que no envía el formulario. Después vacía el campo y cierra la lista.
- **Escape:** con la lista abierta, la cierra y deja el texto (D9). Con la lista cerrada, no hace nada propio: el diálogo sigue el camino de hoy.
- **Tab:** cierra la lista sin agregar nada y sigue el orden de foco normal.
- **Mouse:** `onMouseDown` con `preventDefault()` en cada opción (el foco no sale del campo) y el clic agrega. Perder el foco cierra la lista.
- Las teclas con Ctrl, Meta o Alt (salvo Alt+flecha abajo) no se interceptan ni se detienen: Ctrl/Cmd+S llega a la escucha del change 4 (D8).

Alternativa descartada: **Tab acepta la opción activa** (variante permitida por la APG). Agrega un tag sin que el owner lo confirme al salir del campo.

### D4 — Vocabulario puro y compartido

`shared/tags/tag-vocabulary.ts`:

```ts
interface TagEvidence { items: number; visibleItems: number; profiles: number }
interface TagVocabulary { tags: string[]; evidence: Map<string, TagEvidence> }
function buildTagVocabulary(input: {
  experiences: readonly AdminExperience[]; categories: readonly AdminSkillCategory[];
  projects: readonly AdminProject[]; repositories: readonly AdminRepository[];
  profiles: readonly AdminCuratedProfile[]; extraFilterTags?: readonly string[];
}): TagVocabulary;
```

- `tags` = `tagUniverse(experiences, categories, projects, filterTags de los perfiles no archivados ∪ extraFilterTags, repositories)`. `tagUniverse` se mueve a `shared/tags/` con la misma firma y el mismo resultado, y `profile-draft.ts` lo re-exporta: la fila del constructor no cambia.
- `items`: ítems que llevan el tag (un ítem cuenta una vez). `visibleItems`: los mismos con `visible` (las skills, siempre). `profiles`: perfiles con `archivedAt === null` que lo tienen en `filterTags`, **cualquiera sea su visibilidad**, como `curated.rule.ts`. En el constructor, el perfil que se edita cuenta con su borrador (`extraFilterTags` y su id excluido de `profiles`), no con lo guardado.
- Comparación de tags **exacta**, como el servidor; las variantes de mayúsculas son tags distintos en `tags`.

Alternativas descartadas:
- **`GET /api/admin/tags`.** Endpoint, contrato y tests e2e para datos que ya están en la caché (el mismo motivo por el que la § 8 descartó `…/references`).
- **Repetir `collectTagVocabulary` del backend.** Solo cuenta visibles y no conoce los perfiles; el panel necesita las dos cuentas.

### D5 — `useTagVocabulary()`: las cinco consultas de siempre

`shared/tags/use-tag-vocabulary.ts` llama a `useExperiences`, `useSkillCategories`, `useProjects`, `useRepositories` y `useCuratedProfilesAdmin` y devuelve `TagVocabulary | null`: `null` hasta que las cinco tienen datos o si alguna falla. Con `null`, `TagComboboxField` funciona como `ChipListField` (agrega lo escrito, sin lista ni marcas): un error de red nunca impide etiquetar. Se llama dentro de cada formulario (se monta al abrir el diálogo); con el `staleTime` de 5 minutos son, como mucho, cuatro `GET` más por pantalla y una vez cada 5 minutos. Las mutaciones ya invalidan su lista, así que un tag recién guardado aparece en la próxima apertura.

Alternativa descartada: **marcas con listas parciales.** Con una lista ausente, «ningún perfil lo filtra» o «ningún ítem lo usa» podrían ser falsos; es el mismo criterio que las referencias huérfanas del constructor (D7 de `add-builder-skill-project-overrides`).

### D6 — Sugerencias y reuso del tag existente

`suggestTags(vocabulary, query, chosen, limit = 8)` y `findExistingTag(vocabulary, text)`:

- Se comparan sin mayúsculas ni acentos (`toLocaleLowerCase('es')` y `normalize('NFD')` sin marcas diacríticas). Primero los que **empiezan** con lo escrito, después los que lo **contienen**; dentro de cada grupo, más `items` primero y luego alfabético. Con el campo vacío (flecha abajo), los 8 con más `items`. Nunca se ofrecen los ya elegidos en `value`.
- `findExistingTag` busca un tag del vocabulario igual a lo escrito (`trim`) **salvo mayúsculas**. Si lo hay, Enter sin opción activa y **+** agregan el existente con su forma, y no se ofrece la opción de crear. Si hay varias variantes (deriva previa), gana la de más `items`.
- Lo escrito que no está en el vocabulario se ofrece como **última** opción: «Agregar "<texto>"» con la marca de D7.
- Agregar un valor que ya está en `value` (exacto o salvo mayúsculas) no hace nada, como hoy.

Alternativas descartadas:
- **Pasar todo a minúsculas al guardar.** Cambia tags existentes y con ellos la selección pública; está cerca del renombrado en lote vetado.
- **Permitir crear la variante con un aviso.** Es justo la deriva que el change quiere frenar; si hace falta, queda la pregunta abierta 3.

### D7 — Qué marca cada campo

| Campo | Opción de crear | Sugerencia existente |
|---|---|---|
| Tags de un ítem (`context="item"`) | «Agregar "x" — tag nuevo: no lo usa ningún perfil» | «ningún perfil lo filtra» si `profiles === 0` |
| Tags de filtrado (`context="filter"`) | «Agregar "x" — tag nuevo: ningún ítem lo usa» | «ningún ítem lo usa» si `items === 0` (lo filtra otro perfil); «solo en ítems ocultos» si `items > 0` y `visibleItems === 0` |

- En `item`, lo que no está en el vocabulario tampoco está en ningún `filterTags` (D4 los incluye), así que «no lo usa ningún perfil» es exacto. Un perfil con `filterTags` vacío (como `all`) incluye el ítem igual: la marca no dice que el ítem no se vea, dice que ningún perfil lo **selecciona por ese tag**. El texto de ayuda del campo lo aclara: «Deciden en qué perfiles curados aparece. Los perfiles sin tags de filtrado muestran todo».
- En `filter`, las dos marcas anticipan `curated.unmatched-filter-tag`. Un tag de filtrado ya elegido muestra junto a su chip «ningún ítem lo usa» (`items === 0`) o «solo en ítems ocultos» (texto visible, no solo color), así se ve antes de guardar y sin abrir **Revisión**.
- Las marcas son texto con `text-text-dim` (contraste AA del change `fix-admin-contrast`) y forman parte del nombre accesible de la opción.

Alternativa descartada: **una sola marca «tag nuevo» para los dos campos.** En `filter` lo que importa es si el filtro trae ítems, no si otro perfil lo usa.

### D8 — Ctrl/Cmd+S y el texto sin agregar

El campo no detiene las teclas con modificador (D3), así que Ctrl/Cmd+S guarda desde el campo, con la lista abierta o cerrada, por el mismo `requestSubmit()` del change 4. El texto escrito y no agregado **no** se guarda, igual que hoy con **Guardar** (pregunta abierta 4). Escribir en el campo no ensucia el formulario: `dirty` cambia al agregar o quitar un chip, como hoy.

### D9 — Escape cierra la lista y no el diálogo

`DialogContent` (`shared/components/ui/dialog.tsx`) compone su `onEscapeKeyDown`: si `event.target` es un elemento con `role="combobox"` y `aria-expanded="true"`, hace `preventDefault()` (Radix no descarta) y después llama al `onEscapeKeyDown` recibido. El `onKeyDown` del campo ve la tecla después, cierra la lista y **no** mira `defaultPrevented`. Con la lista cerrada, Escape cierra el diálogo como hoy (con el aviso si hay cambios).

Alternativas descartadas:
- **`stopPropagation()` en el campo.** No alcanza: Radix escucha en fase de captura sobre el documento y ya corrió.
- **Una escucha propia en `window` en captura.** Depende del orden de registro de las escuchas globales y suma una por campo; la regla en `DialogContent` es una y se prueba sin DOM real.
- **Pasar `onEscapeKeyDown` en cada uno de los cuatro diálogos.** Fácil de olvidar en el próximo formulario con tags.

### D10 — Auditoría con recorrido de teclado

`check-a11y.mjs` suma `admin-tags-combobox` (móvil y escritorio, con credenciales de prueba): abre **Nueva experiencia** en `/admin/experiencias`, enfoca **Tags**, pulsa flecha abajo y espera el `listbox`. Con la lista abierta corre axe. Después verifica con el teclado: `aria-expanded="true"`, que `aria-activedescendant` apunte a un `[role="option"]` existente tras una segunda flecha abajo, que Escape deje `aria-expanded="false"` con el `role="dialog"` todavía abierto, y que un segundo Escape cierre el diálogo sin `alertdialog` (formulario limpio). Ninguna petición `POST`, `PATCH`, `PUT` ni `DELETE` a `/api/admin/`. Si el `listbox` no aparece en 5 segundos, la entrada cuenta como problema.

### D11 — Manual

**TC-64 — Agregar tags sin inventar variantes** (sección 3, después de TC-63), sobre la base de ejemplo descartable:

1. En una experiencia, escribir «Jav»: aparece `java` primero; flecha abajo y Enter agrega `java` (Enter sin opción activa agregaría lo escrito, D3).
2. Escribir «JAVA» y Enter: no se agrega una variante (ya está elegido); en otra experiencia sin `java`, «JAVA» + Enter agrega `java`.
3. Escribir «kafka-streams»: la última opción dice «Agregar "kafka-streams" — tag nuevo: no lo usa ningún perfil».
4. Flecha abajo con el campo vacío en una skill: `python` lleva «ningún perfil lo filtra» (solo lo filtra un perfil archivado).
5. Escape con la lista abierta: se cierra la lista y el diálogo sigue abierto; un segundo Escape cierra el diálogo (o pide confirmación si hubo cambios).
6. Ctrl/Cmd+S con la lista abierta y un chip agregado: se guarda.
7. En el constructor, **Tags de filtrado**: «kafka» ofrece «tag nuevo: ningún ítem lo usa».

Se actualizan B4, B5 y B7 (campo Tags con sugerencias y marcas) y B10 (Tags de filtrado como combobox, marcas, la fila de chips sigue), la tabla de la suite (§ 6) y dos capturas nuevas: `tc64-tags-sugerencias.jpg` y `tc64-tag-nuevo.jpg`, con `manual:capture` sin guardar nada.

## Risks / Trade-offs

- **Lista recortada por el scroll del diálogo.** La lista en línea vive dentro del contenido con scroll; cerca del borde inferior obliga a bajar. Mitigación: alto máximo de 8 opciones (unos 16 rem) y `scrollIntoView({ block: 'nearest' })` de la opción activa; se mide a 375 px en `admin-tags-combobox`.
- **Cuatro `GET` más al abrir un formulario.** Una vez cada 5 minutos por lista y en el chunk del panel. Con caché fría la lista tarda; el campo funciona igual sin ella (D5).
- **La regla de mayúsculas sorprende.** Quien quiera «AWS» con «aws» ya existente obtiene «aws». Es la intención (la selección compara exacto); queda la pregunta abierta 3.
- **Marcas que cambian al guardar otros formularios.** El vocabulario sale de la caché; un perfil guardado en otra pestaña se ve al vencer el `staleTime`. Las marcas orientan, no bloquean.
- **Escape en `DialogContent` afecta a todos los diálogos.** Solo actúa con un combobox expandido como origen; hoy no hay otro. Test que fija que, sin combobox, Escape sigue cerrando.

## Migration Plan

Sin migraciones ni cambios de contrato. Se despliega con el frontend; volver atrás es revertir el PR. Los tags guardados no cambian: el change solo afecta cómo se escriben los nuevos.

## Open Questions

1. **[no bloqueante]** ¿Se retira la fila «Tags disponibles en los datos» del constructor? A) Mantenerla (un clic por tag, ya conocida). B) Retirarla, porque el combobox la cubre. Recomiendo **A** en este change y revisarla en el change 16 (re-look).
2. **[no bloqueante]** ¿Autocompletado también en **Tecnologías**? A) No: no deciden la selección. B) Sí, con un vocabulario de tecnologías sin marcas. Recomiendo **A**; B es barato después porque `TagComboboxField` acepta cualquier vocabulario.
3. **[no bloqueante]** ¿Se puede crear una variante que difiere solo en mayúsculas? A) No, se reusa la existente (D6). B) Sí, con la marca «ya existe "x"». Recomiendo **A**: la selección compara exacto y cada variante parte un perfil en dos.
4. **[no bloqueante]** ¿El texto escrito y no agregado se agrega al guardar? A) No, como hoy (D8). B) Sí, al enviar el formulario. Recomiendo **A**: agregar sin Enter crearía tags a medio escribir; el chip a la vista es la confirmación.
