# Design — add-safe-delete-with-impact

## Context

Verificado en `main` (`fd04b15`) y en las specs de los changes 1 a 6 (`openspec/changes/`):

- **Qué referencian los perfiles curados.** `CuratedProfile.includeIds` y `excludeIds` (`schema.prisma`) guardan ids cuid de experiencias, skills, proyectos y repositorios destacados, mezclados en los mismos dos arreglos (`selection-overrides.ts`, D2 de `add-builder-skill-project-overrides`; los repositorios desde `add-featured-repositories`). Formación, certificaciones, enlaces sociales e idiomas no se referencian.
- **Qué hace el servidor al borrar.** Cada `DELETE /api/admin/<recurso>/:id` borra solo la fila; `includeIds`/`excludeIds` de los perfiles no se tocan, así que el id queda huérfano. `SkillCategory` → `Skill` es `onDelete: Cascade` (`prisma-skill-category.repository.ts:59`, ruta en `admin-skill.controller.ts:98`). `FeaturedRepository` → `RepositoryEvidence` también es cascada. Al borrar un `CuratedProfile`: `ProfileView`, `ShareLink` y `CuratedProfileSlugAlias` en cascada, y `Application.curatedProfileId` en `SetNull`.
- **Dónde se ven hoy los huérfanos.** En **Revisión** (`curated.rule.ts`: `curated.orphan-reference` contra todos los ítems, sin contar perfiles archivados) y en la pestaña Selección del constructor, que los cuenta y ofrece **Quitar** (requisito *Ítems ocultos y referencias huérfanas en la selección*).
- **Qué hay en la caché.** `useCuratedProfilesAdmin` (`adminKeys.curatedProfiles`, `GET /api/admin/curated-profiles`) trae todos los perfiles, archivados incluidos, con `includeIds`, `excludeIds`, `archivedAt`, `title` (`{ es, en }`) y `views`. El `staleTime` por defecto es de 5 minutos (`app/query-client.ts`). `useShareLinks(id)` (`adminKeys.shareLinks(id)`) trae los enlaces de un perfil con `revoked`. Las postulaciones se listan con `GET /api/admin/applications` (sin `status`, clave `adminKeys.applicationList('todas')`) y cada una trae `curatedProfileId`.
- **Confirmaciones.** Después del change 2, `ConfirmDialog` exige `tone` (`'destructive' | 'neutral'`); el destructivo pinta un ícono en el título y el botón con `variant="destructive"`; el foco inicial queda en **Cancelar**. `description` es un `string` que va en `AlertDialogDescription` (un `<p>`, enlazado con `aria-describedby`).
- **Visibilidad desde la fila.** Después del change 6, `shared/use-visibility-mutation.ts` hace el `PATCH { visible }` optimista con vuelta atrás y `VisibilitySwitch` lo usa en Experiencias, Formación (formación y certificaciones) y Proyectos (proyectos, repositorios y enlaces). Skills y categorías no tienen `visible`. El change 6 también define el foco cuando una fila sale de un filtro (al Switch de la fila siguiente).
- **Acciones de la fila.** En Perfiles: **Abrir**, **Editar**, **Duplicar** (confirmación neutral) y **Borrar** (destructiva), todos `IconButton` después del change 2. En Experiencias, Skills (encabezado de categoría y chip de skill), Formación y Proyectos: Switch y **Mover** (change 6), **Editar** y **Borrar**. `FormacionPage.tsx` ya usa un único `ConfirmDialog` controlado para sus dos listas.
- **Menú.** `shared/components/ui/dropdown-menu.tsx` (Radix, del paquete `radix-ui` ya instalado) acepta `variant="destructive"` en `DropdownMenuItem`, que pinta `text-destructive`; el menú público (`features/navigation/ProfileMenu.tsx`) ya lo usa, así que no suma peso al arranque. El panel es un chunk aparte (`React.lazy`).
- **Auditoría y manual.** El change 2 suma `admin-confirm-destructive`, que pulsa «el primer botón Borrar …» de `/admin/experiencias`; con el menú de este change ese botón ya no está a la vista. La base de ejemplo tiene un perfil, `ejemplo-overrides` («Backend con ajustes manuales»), que incluye a mano el proyecto *Herramienta Interna de Métricas*, las experiencias de *Brújula Demo* y *Terracota Demo* y el repositorio *experimento-oculto*, y excluye *Atlas Demo* y la skill *Kotlin* (de la categoría *Lenguajes*). El change 6 reserva TC-60; este, **TC-61**.

## Goals / Non-Goals

**Goals:** que antes de confirmar un borrado se vea qué perfiles curados lo usan a mano y qué más se lleva; que ocultar o archivar esté a un clic desde ese mismo diálogo; que **Borrar** no quede al lado del Switch y de **Mover**; que el foco no se pierda al borrar. Todo en el cliente, sin endpoints, sin migraciones y sin tocar el arranque público.

**Non-Goals:** deshacer, papelera, limpieza automática de referencias, impacto por tags, cambios de contrato y el re-look (ver `proposal.md`).

## Decisions

### D1 — El impacto se calcula en el cliente con la lista de perfiles

```ts
type DeleteImpactKind = 'experience' | 'skill' | 'skill-category' | 'project' | 'repository';
interface DeleteImpact {
  including: ProfileRef[];        // perfiles vivos con algún id en includeIds (y no en excludeIds)
  excluding: ProfileRef[];        // perfiles vivos con algún id en excludeIds
  archived: number;               // perfiles archivados con alguna referencia
}
function computeDeleteImpact(ids: readonly string[], profiles: readonly AdminCuratedProfile[]): DeleteImpact;
```

`shared/delete-impact.ts`, puro. Un perfil cuenta en `excluding` si alguno de los `ids` está en `excludeIds` y en `including` si alguno está en `includeIds` y no en `excludeIds` (`excludeIds` gana, como en `selectByTags`); un perfil con ids en los dos (por ejemplo, una categoría con una skill incluida y otra excluida) cuenta en los dos. Los archivados no se nombran (Revisión tampoco los mira) y se suman en `archived`. `ProfileRef` es `{ id, title }` con `title.es`, en el orden de la API.

Alternativas descartadas:
- **`GET /api/admin/curated-profiles/references?ids=`** — descartado por la § 8: superficie nueva para algo que la caché ya tiene.
- **Reusar el linter de consistencia (`GET /api/admin/consistency`).** Solo ve huérfanos ya existentes, no lo que pasaría al borrar, y no mira los archivados.

### D2 — Frescura: se vuelve a pedir al abrir; sin datos, Borrar espera

`use-delete-impact.ts` monta `useCuratedProfilesAdmin` con `staleTime: 0` solo mientras el diálogo está abierto, así que abrirlo dispara un `GET /api/admin/curated-profiles` aunque la caché sea reciente:

- **Con caché:** el impacto se muestra al instante con lo que hay y se recalcula al llegar la respuesta. **Borrar** está habilitado.
- **Sin caché** (por ejemplo, el owner entró directo a `/admin/proyectos`): «Buscando qué perfiles curados lo usan…» y **Borrar** deshabilitado (`confirmDisabled`) hasta la respuesta.
- **Si falla:** «No se pudo comprobar qué perfiles curados lo usan.» con **Reintentar**; **Borrar** se habilita igual. El owner decide; el borrado no depende de una lectura.

El bloque de impacto es una región `aria-live="polite"` para que el cambio se anuncie.

Alternativa descartada: **usar la caché tal cual (5 minutos).** Un perfil editado en otra pestaña quedaría fuera del aviso, que es justo lo que este change quiere evitar.

### D3 — Textos del impacto, sin depender del género del ítem

`describeDeleteImpact(impact, kind)` (puro, en el mismo archivo) arma las líneas con un sustantivo por tipo: *esta experiencia*, *esta skill*, *este proyecto*, *este repositorio* y, para la categoría, *alguna de sus skills*.

| Caso | Texto |
|---|---|
| Incluido | «1 perfil curado incluye este proyecto a mano: Backend con ajustes manuales. Dejará de verse ahí.» / «3 perfiles curados incluyen esta experiencia a mano: A, B y C. Dejará de verse ahí.» |
| Excluido | «1 perfil curado excluye esta skill: Backend con ajustes manuales. No cambia lo que muestra.» (plural: «No cambia lo que muestran.») |
| Archivados | «Además lo referencia 1 perfil archivado.» / «Además lo referencian 2 perfiles archivados.» |
| Ninguno | «Ningún perfil curado elige este proyecto a mano.» |
| Con alguna referencia | «Esas referencias quedan huérfanas: Revisión las marca y el constructor ofrece quitarlas.» |
| Siempre (salvo error) | «También deja de verse donde entraba por sus tags.» |

Con más de 5 perfiles en una línea, se nombran 5 y se agrega «y N más». Los títulos se muestran en español, como el resto del panel.

### D4 — `ConfirmDialog` suma `details`, `secondaryAction` y `confirmDisabled`

```ts
interface ConfirmDialogExtras {
  details?: ReactNode;                                   // debajo de la descripción
  secondaryAction?: { label: string; onSelect: () => void; disabled?: boolean };
  confirmDisabled?: boolean;
}
```

- `AlertDialogDescription asChild` envuelve un `<div>` con el párrafo de `description` y `details`, así el impacto queda dentro de `aria-describedby` y se lee al abrir. Sin `details`, el marcado no cambia.
- El pie queda **Cancelar** · `secondaryAction` (variante `outline`, sin ícono) · **confirmar**. La acción secundaria cierra el diálogo y llama a `onSelect`; nunca llama al `DELETE`.
- El foco inicial sigue en **Cancelar** (regla del change 2) y Escape cancela.
- `tone` sigue obligatorio; las extras son opcionales, así que las 18 confirmaciones del change 2 no cambian.

Alternativas descartadas:
- **Un `DeleteDialog` aparte.** Duplicaría el tono, el foco y los tests del change 2.
- **Meter el impacto en `description` como texto.** No admite lista, ni región viva, ni el estado de carga.

### D5 — «Ocultar en su lugar» reusa la mutación del change 6

Se ofrece si el ítem tiene `visible` y está visible: experiencias, formación, certificaciones, proyectos, repositorios y enlaces sociales. Llama a `use-visibility-mutation` con `{ visible: false }`, la misma del Switch: optimista, con vuelta atrás y «No se pudo cambiar la visibilidad de <nombre>» si falla. Al confirmar se anuncia «<nombre> quedó oculto. No se borró nada; volvé a mostrarlo con su interruptor.» (con «oculta» para experiencia y certificación, como `HiddenBadge feminine`). Si el ítem ya está oculto, el botón no aparece y la descripción suma «Ya está oculto en el portafolio.». Skills y categorías no lo ofrecen.

Ocultar un ítem incluido a mano saca al ítem de esos perfiles igual que borrarlo (los `includeIds` solo fuerzan ítems visibles), pero sin huérfanos y con vuelta atrás.

Alternativa descartada: **un `PATCH` propio desde el diálogo.** Dos caminos para lo mismo y dos tratamientos de error.

### D6 — «Archivar en su lugar» en Perfiles

Si el perfil no está archivado, el diálogo de borrado ofrece **Archivar en su lugar**, que llama a la mutación existente (`POST /api/admin/curated-profiles/:id/archive`, `useArchiveCuratedProfile`) sin otra confirmación: el diálogo ya explica el efecto («El link deja de funcionar y las visitas, los enlaces y las postulaciones se conservan; se puede desarchivar.»). Al terminar se avisa «<título> quedó archivado.». Si el perfil ya está archivado, no se ofrece.

Alternativa descartada: **abrir la confirmación neutral de archivar encima.** Dos diálogos apilados para una acción reversible.

### D7 — La consecuencia en el botón y en el texto

- **Categoría:** el botón dice «Borrar categoría y sus N skills» (singular «y su skill»; sin skills, «Borrar categoría»). El impacto se calcula con los ids de todas sus skills (`kind: 'skill-category'`).
- **Perfil curado:** el texto suma, con datos que el panel ya lee, «Se pierden N visitas registradas y N enlaces de seguimiento activos; N postulaciones quedan sin perfil vinculado.» Las cifras en cero se omiten. Los enlaces salen de `useShareLinks(id)` (no revocados) y las postulaciones de `GET /api/admin/applications` sin filtro (`curatedProfileId` igual al perfil), ambos pedidos solo con el diálogo abierto. Si alguno falla: «No se pudo comprobar los enlaces y las postulaciones.» y **Borrar** sigue habilitado (D2).
- **Repositorio:** el texto actual suma «También se borra su evidencia de GitHub.» cuando tiene evidencia (`RepositoryEvidence`, cascada).
- Los demás conservan su texto actual («Esta acción no se puede deshacer.») más el bloque de impacto cuando corresponde (experiencias, skills, proyectos y repositorios).

### D8 — Menú «Más» en las filas

`shared/RowActionsMenu.tsx`: un `IconButton` (`MoreHorizontal`, `label` «Más acciones de <nombre>») como `DropdownMenuTrigger asChild` y un `DropdownMenuContent` alineado al final.

| Pantalla | A la vista | En «Más» |
|---|---|---|
| Perfiles | Abrir, Editar | Duplicar, Borrar |
| Experiencias | Switch, Mover, Editar | Borrar |
| Skills (categoría y skill) | Mover, Editar | Borrar |
| Formación (formación y certificación) | Switch, Mover, Editar | Borrar |
| Proyectos (proyecto, repositorio, enlace) | Switch, Mover, Editar | Borrar |

- Cada acción del menú abre su `ConfirmDialog` **controlado** (`open` en el estado de la página). El ítem cierra el menú con `onSelect` y el diálogo se abre en el siguiente ciclo, para que Radix no devuelva el foco al disparador del menú encima del diálogo.
- Al cerrar el diálogo sin borrar, el foco vuelve al botón «Más» de esa fila (`onCloseAutoFocus` con la ref del disparador).
- El ítem «Borrar» va último, separado con `DropdownMenuSeparator`, con `Trash2` y `className="text-danger-ink"` (el `text-destructive` por defecto no tiene contraste AA garantizado en todos los presets; `--t-danger-ink` sí, desde `fix-error-contrast-and-date-modified`).
- Con una mutación de borrado en vuelo para esa fila, el ítem está deshabilitado.
- El test de código fuente del change 2 (`icon-button-usage.spec.ts`) sigue valiendo: el disparador es un `IconButton`.

Un menú con un solo ítem se acepta a cambio de separar el borrado del Switch y de **Mover** en filas que, después del change 6, ya tienen cuatro controles a 375 px.

Alternativas descartadas:
- **Menú solo en Perfiles.** Deja **Borrar** a un toque del Switch en las demás filas.
- **Borrar solo dentro del formulario de edición.** Esconde demasiado la acción y obliga a abrir el formulario para descartar un ítem.

### D9 — Foco después de borrar u ocultar

`use-row-focus-after-removal.ts`: cuando la fila desaparece (borrado con éxito, u ocultado que la saca de un filtro), el foco pasa al «Más» de la fila siguiente; si no hay, al de la anterior; si la lista quedó vacía, a la acción del `EmptyState` (change 1). Se anuncia «<nombre> se borró.» en la región de estado de la barra de la lista (change 3) o, donde no hay barra, por el aviso existente. Si el ocultado no saca la fila de la lista, el foco vuelve al «Más» de la misma fila. Cuando el change 6 ya mueve el foco al Switch (ocultar desde el Switch), no se pisa: este hook solo actúa sobre lo que dispara el diálogo.

### D10 — Auditoría

- `admin-menu-mas` → `/admin/perfiles`: `prepare` da foco al primer «Más acciones de …», pulsa Enter y espera `[role="menu"]`; audita con el menú abierto. `setup` cuenta `POST`, `PATCH`, `PUT` y `DELETE` a `/api/admin/` y exige cero.
- `admin-borrar-con-impacto` → `/admin/proyectos`: abre el «Más» del primer proyecto, elige **Borrar**, espera `[role="alertdialog"]` con el bloque de impacto ya calculado (sin «Buscando…») y audita. Cero escrituras.
- `admin-confirm-destructive` (change 2) pasa a abrir el diálogo desde el «Más» de la primera experiencia; su requisito no cambia.
- Si el menú, el diálogo o el impacto no aparecen en 5 segundos, la entrada cuenta como problema.

Alternativa descartada: **una entrada por pantalla.** El menú y el diálogo son los mismos componentes; los tests de Vitest cubren cada pantalla.

### D11 — TC-61 y capturas

El manual suma **TC-61 — Borrar sabiendo qué se pierde** (sección 3, después de TC-60), sobre la base de ejemplo descartable:

1. En Proyectos, «Más acciones de Herramienta Interna de Métricas» → **Borrar**: el diálogo dice «1 perfil curado incluye este proyecto a mano: Backend con ajustes manuales. Dejará de verse ahí.», la línea de huérfanas y la de tags, y ofrece **Ocultar en su lugar**. Pulsarlo: el proyecto queda «Oculto», nada se borró y `ejemplo-overrides` deja de mostrarlo. Volver a encenderlo con el Switch.
2. En Skills, «Más acciones de Lenguajes» → **Borrar**: el botón dice «Borrar categoría y sus 5 skills» y el texto, «1 perfil curado excluye alguna de sus skills: Backend con ajustes manuales. No cambia lo que muestra.». Cancelar: el foco vuelve a «Más» y no hubo petición.
3. En Perfiles, «Más acciones de ejemplo-dirigido» → **Borrar**: el texto detalla las visitas (el ejemplo no siembra enlaces de seguimiento ni postulaciones, así que esas cifras se omiten; con un enlace creado antes desde Publicación, aparece «1 enlace de seguimiento activo»); **Archivar en su lugar** lo archiva y la fila sale de *Activos*. Desarchivarlo desde la pestaña Publicación.
4. En Experiencias, borrar *Faro Demo* (ningún perfil la elige a mano): el foco pasa al «Más» de la fila siguiente y **Revisión** no suma huérfanos.
5. Con el teclado: Tab hasta «Más», Enter, flechas, Escape cierra el menú y deja el foco en «Más».

Capturas con `npm run manual:capture -- <base> --only …` contra la API de ejemplo: nuevas `tc61-menu-mas` (Perfiles con el menú abierto) y `tc61-borrar-con-impacto` (el diálogo del paso 1, sin confirmar); regeneradas `tc12a-perfiles-lista`, `tc19a-experiencias`, `tc20-skills`, `tc26-formacion`, `tc27-proyectos`, `tc50-repositorios` (filas con «Más») y `tc56-confirmar-borrado` (abierta desde el menú y con el bloque de impacto). Se actualizan B4, B5, B6, B7 y B8, el paso de TC-56 que abre «Borrar experiencia» y la tabla de la suite (§ 6). El paso 4 borra una fila de la base descartable: el caso lo dice y la corrida se hace después de las capturas.

## Risks

- **Impacto desactualizado entre la lectura y el `DELETE`.** Con un solo administrador y la lista pedida al abrir (D2), el margen es de segundos. Si otra pestaña agrega una referencia en ese intervalo, queda un huérfano que Revisión marca como hoy.
- **Diálogo abierto desde un menú de Radix.** Si el menú y el diálogo pelean por el foco, el diálogo puede abrir sin foco en **Cancelar**. D8 abre el diálogo después de cerrar el menú y un test con teclado lo fija.
- **Más peticiones al abrir un borrado.** Un `GET` de perfiles (y en Perfiles, uno de enlaces y uno de postulaciones) por diálogo. Son lecturas chicas del panel, sin impacto en la ruta pública ni en el límite de peticiones (global de la API, holgado para un solo admin).
- **Tests que buscan «Borrar …» como botón.** Los tests de las pantallas y la entrada `admin-confirm-destructive` del change 2 abren ahora el menú primero. Se ajustan en este change; el nombre accesible de los diálogos no cambia.
- **Conflictos al apilar.** Las mismas filas que tocan los changes 3 y 6. Este sale de la punta de la rama del change 6 y se rebasa sobre `main` si los anteriores ya entraron.
- **Capturas y tope del manual.** Dos imágenes nuevas (≤ 150 KB cada una) y siete regeneradas; `manual:check` controla el total de 8 MB.

## Migration Plan

Sin migración ni cambios de contrato: solo el servicio `web`. Despliegue normal. Vuelta atrás: revertir el commit; nada queda guardado distinto en la base.

## Open Questions

Ninguna bloqueante.

1. **[no bloqueante]** ¿El diálogo debería ofrecer «Borrar y quitar las referencias»? Opciones: A) no, se limpian desde Revisión o el constructor; B) sí, con un `PATCH` por perfil afectado después del `DELETE`. Recomiendo **A**: B son varias escrituras sin transacción (un fallo a mitad deja perfiles distintos), el mismo motivo por el que la § 8 vetó el renombrado de tags en lote. Una limpieza atómica sería un caso de uso de backend en un change propio.
2. **[no bloqueante]** ¿Mostrar también en qué perfiles aparece el ítem **por sus tags**? Opciones: A) no, solo la línea general (D3); B) sí, replicando `selectByTags` en el cliente; C) sí, con el reporte de salud del change 11 (`GetCuratedProfileHealth`). Recomiendo **A** ahora y evaluar **C** al cerrar el change 11: B duplica una regla del dominio que el servidor podría cambiar (por ejemplo, la selección de skills por categoría).
3. **[no bloqueante]** ¿El menú «Más» llega también a Postulaciones, enlaces de seguimiento, idiomas y credenciales? Opciones: A) no en este change; B) sí, por consistencia. Recomiendo **A**: sus filas no tienen Switch ni **Mover** y el change 9 rehace las de Postulaciones; si después se quiere uniformar, el change 16 (re-look) es el lugar.
