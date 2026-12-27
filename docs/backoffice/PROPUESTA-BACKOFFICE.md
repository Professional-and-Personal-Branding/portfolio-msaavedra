# Propuesta de mejora del backoffice

> Documento para el owner, armado por el arquitecto con lo que produjo el panel multiagente. Es de solo lectura: no se creó ningún change, no se tocó código y no se corrió nada contra la base. Las rutas citadas se tomaron del relevamiento, y las que dicen «verificado» las volví a mirar al integrar.

---

## 1. Resumen ejecutivo

1. **Qué se recomienda.** Un **panel de un solo carril**: que las tres tareas que el owner repite (armar un perfil para una vacante, mantener el CV y seguir las postulaciones) se hagan con menos pantallas, menos clics y sin perder trabajo.
2. **Por qué.** El hueco más caro es que el flujo vacante → perfil → enlace → postulación está cortado. `Application` no tiene `jobPostingId` (`backend/prisma/schema.prisma:336-356`) y el diálogo de postulación arranca vacío (`ApplicationsPage.tsx:113`).
3. Le siguen tres problemas: sin edición rápida (orden y visibilidad se cambian tipeando en un formulario), borrados sin aviso del impacto en los perfiles curados y un borrador que se pierde si la sesión vence (`query-client.ts:21-29` y `RequireSession.tsx:24-27`).
4. Casi todo vive en el **chunk del panel**: `perf:budget` (155 KB) y la CSP no cambian, y no se agregan rutas públicas.
5. Lo que llega al portafolio es **mejor curaduría**: tags sin deriva, orden correcto, un chequeo «Antes de publicar», una vista previa fiel en móvil e impresión y una traducción EN completa.
6. **IA:** una sola tarea, la traducción EN asistida (la E2.4 ya decidida). Va apagada por defecto, con el humano aplicando campo por campo y dentro del `BudgetGuard` de 10 USD.
7. **Lo visual** (tema propio del panel en claro y oscuro, barra lateral, kit de componentes) va **al final**, alineado con las fases F1 a F3 del re-look, para no re-tematizar dos veces.
8. Los jueces **vetaron** siete cosas: la renovación deslizante de sesión, renombrar o fusionar tags en lote, los eventos de conversión públicos, hreflang, `cmdk`, el «Deshacer» diferido en el cliente e Integraciones en la barra (D25).
9. **El plan:** 16 changes de OpenSpec chicos y en orden, cada uno cubierto por los jobs del CI que ya existen y con su caso TC en el manual (el próximo libre es **TC-55**).
10. **Hay 10 decisiones pendientes** (P1 a P10). Solo la P1 bloquea el arranque.

---

## 2. Método

El panel aplicó cuatro patrones:

| Etapa | Patrón | Qué se hizo |
|---|---|---|
| Relevamiento | **ReAct** (Pensamiento → Acción → Observación) | Tres agentes en solo lectura (funcional, estético y oportunidades) leyeron el router, las 14 pantallas, los hooks, los 21 controllers de admin y el schema. Cada hallazgo lleva su ruta. Salieron 15 hallazgos funcionales, 15 estéticos y 14 oportunidades. |
| Propuestas | **Panel desde 3 ángulos** | Tres propuestas armadas desde productividad, impacto en el portafolio y experiencia. |
| Evaluación | **Tres jueces con lentes distintas** | Un juez técnico, uno de producto y uno de riesgo. Cada uno puntuó valor, viabilidad, riesgo (más alto = menos riesgoso) y coherencia, de 1 a 10, y además propuso injertos y vetos. |
| Decisión | **Votación por mayoría, desempate por puntaje** | Voto por la ganadora; el puntaje total se usa solo si hay empate. Los vetos con mayoría (2 de 3) o con fundamento de seguridad se aplican a la ganadora. |

**Puntajes (suma de las cuatro dimensiones por juez)**

| Propuesta | Técnico | Producto | Riesgo | Total | Votos |
|---|---|---|---|---|---|
| **A. Panel de un solo carril (productividad)** | 30 | 29 | 31 | **90** | **3** |
| C. Panel con oficio (experiencia) | 30 | 25 | 28 | 83 | 0 |
| B. Ciclo cerrado (impacto) | 27 | 24 | 25 | 76 | 0 |

Nota: el agregado del flujo registró B con dos rótulos distintos («… (foco en el impacto…)» con 27 y «Ciclo cerrado…» con 49). Son la misma propuesta y suman 76. Ganó A por unanimidad, sin necesidad de desempate.

**Correcciones que surgieron de la verificación cruzada**

- `BackofficeApp.tsx:28` sí tiene `path="*"`, pero es la ruta exterior que envuelve a `RequireSession`. El `<Routes>` interno (líneas 32 a 47) no tiene comodín, así que el hueco del 404 dentro del panel es real (verificado).
- `GET /api/auth/me` devuelve solo `{ id, email, name }` (`auth.controller.ts:148`, verificado). Un aviso de «tu sesión vence en 5 min» necesita exponer `expiresAt`.
- El relevamiento cita las notificaciones por email (3.3) como bloqueadas por la «decisión 12». En `docs/PROPUESTA-FEATURES.md` § 9, el canal de notificaciones es la **pregunta 13** (verificado).

---

## 3. Hallazgos clave del relevamiento

### Funcionales

| # | Hallazgo | Evidencia | Impacto |
|---|---|---|---|
| F1 | El flujo vacante → perfil → postulación está cortado y no hay vínculo de datos | `schema.prisma:336-356` (sin `jobPostingId`); `JobPostingIntakePage.tsx:443-445` solo navega a `/admin/perfiles/:id`; `ApplicationsPage.tsx:113` usa `openDialog({})` | alto |
| F2 | Si la sesión vence, se pierde el borrador del constructor | `auth.module.ts:37`; `query-client.ts:21-29`; `RequireSession.tsx:24-27`; borrador en `useState` (`ProfileBuilderPage.tsx:127`) | alto |
| F3 | Orden y visibilidad solo se cambian desde el formulario; no hay endpoints de reordenamiento | `ExperienceForm.tsx:146-152`, `SkillsPage.tsx:215-222` y `272-279`; los controllers solo tienen CRUD por id | alto |
| F4 | Los borrados son definitivos y no avisan el impacto en `includeIds`/`excludeIds` | `ExperiencesPage.tsx:135-148`; `admin-skill.controller.ts:100` borra en cascada; los huérfanos aparecen recién en Revisión (`curated.rule.ts:13-40`) | medio |
| F5 | Los listados no tienen búsqueda ni filtros | `ProfilesPage.tsx:77-101`; `SkillsPage.tsx`; `ApplicationsPage.tsx:122-132` (solo filtra por estado) | medio |
| F6 | No se puede cambiar una skill de categoría aunque la API lo soporta | `admin-skill.controller.ts:121-122`, `skill-admin.use-cases.ts:78-91`; el diálogo solo muestra la categoría como texto (`SkillsPage.tsx:249`) | medio |
| F7 | Validaciones silenciosas en skills y categorías | `SkillsPage.tsx:101-103` y `120-122` hacen `return` sin avisar | medio |
| F8 | Los tags son texto libre: riesgo de deriva («dotnet» frente a «.net») | `ChipListField.tsx:43-47` sin sugerencias; `tagUniverse` existe solo en `ProfileBuilderPage.tsx:164-174` | medio |
| F9 | El módulo `ai` no tiene ningún caso de uso de producto | `registry.ts:9` (solo `ai.smoke`); `admin-ai.controller.ts:53` y `:66` | medio |
| F10 | Una ruta inexistente bajo `/admin` muestra el layout vacío | `BackofficeApp.tsx:32-47` (verificado) | bajo |
| F11 | El estado de la vista no vive en la URL | `ProfileBuilderPage.tsx:283` (`defaultValue`); `DashboardPage.tsx:32` (`useState`) | bajo |
| F12 | El Dashboard no filtra por perfil ni compara períodos | `admin-analytics.controller.ts:134-151` (solo `from`/`to`) | bajo |
| F13 | Revisión no tiene contador y el nombre del admin está siempre oculto | `AdminShell.tsx:180-184`; `use-admin-api.ts:276-285` (`staleTime: 0`) | bajo |

### Estéticos (sin repetir lo que ya cubre `docs/relook/PROPUESTA-RELOOK.md`)

| # | Hallazgo | Evidencia | Impacto |
|---|---|---|---|
| E1 | El panel solo existe en oscuro y está atado al preset público | `AdminShell.tsx:51-69` (`presetSlug="modern-dark"`) | alto |
| E2 | Objetivos táctiles de 32 y 24 px; `--t-control-h` del re-look no alcanza a `sm`, `icon-sm`, `xs` ni `icon-xs` | `button.tsx:20-27`; 26 usos de `sm` y 23 de `icon-sm` | alto |
| E3 | El constructor no tiene barra de guardado ni preview sticky (Portada sí) | `ProfileBuilderPage.tsx:263-282` frente a `PortadaPage.tsx:189-190` y `255` | alto |
| E4 | El customizador permite combinaciones ilegibles | `ThemeCustomizerPanel.tsx:86-93` y `261-304` (sin contraste); `FONTS` desalineado con `themes/fonts.ts` | alto |
| E5 | La lista de secciones muestra los ids técnicos en inglés | `ProfileBuilderPage.tsx:451-457` | medio |
| E6 | El Dashboard no tiene jerarquía: tres avisos, siete tarjetas y cifras con `text-gradient` | `DashboardPage.tsx:67-69`, `256` y `286` | medio |
| E7 | Las acciones destructivas se ven igual que las demás | `ConfirmDialog.tsx:36` y `50`; `ProfilesPage.tsx:147-185` | medio |
| E8 | Botones de solo ícono sin tooltip, aunque el provider está montado | `BackofficeApp.tsx:252` | medio |
| E9 | La navegación es horizontal con 9 ítems y el activo se marca solo con color | `AdminShell.tsx:113-119` y `185-187` | medio |
| E10 | Hay un `<select>` nativo en Postulaciones y las insignias de estado no tienen ícono | `ApplicationsPage.tsx:122-133`; `application-status.ts` | medio |
| E11 | La tabla de Postulaciones no es apilable ni tiene `regionLabel` | `ApplicationsPage.tsx:159-238` | bajo |
| E12 | Se usan degradados como estado (tag activo, cifras, barras) | `ProfileBuilderPage.tsx:376`, `DashboardPage.tsx:256` y `286` | bajo |

---

## 4. Propuesta ganadora enriquecida

Base: la propuesta A. Se le injertaron ideas de B y C y se le quitó todo lo vetado (sección 8).

### 4.1 Mejoras funcionales

1. **Arreglos de fricción inmediata** (sin contrato nuevo):
   - `<Route path="*">` interno con un `EmptyState` «Esta pantalla no existe». Un perfil inexistente muestra «Volver a perfiles» en lugar de «Reintentar».
   - Select «Categoría» en el diálogo de skill: envía `categoryId` al PATCH que ya existe.
   - Los diálogos de skill y categoría pasan a React Hook Form + Zod, con `aria-invalid`, `aria-describedby` y `role=alert`.
   - `?tab=` en el constructor y `?dias=` en el Dashboard, con `replace: true`, como el `?estado=` de Postulaciones.
   - `SECTION_LABELS: Record<SectionId, string>` en español, también en los `aria-label`.
   - El nombre del admin pasa al menú de Cuenta y los `EmptyState` llevan su acción.
2. **Listados con búsqueda y filtros en la URL** (`ListToolbar`, solo cliente): `?q=&estado=&agrupar=rol`.
   - En Perfiles, los archivados quedan ocultos por defecto y se agrupa por `roleType`.
   - Skills reutiliza `filterSkillCategories`.
   - Postulaciones busca por empresa o puesto y usa el Select compartido.
3. **Edición rápida desde la fila:**
   - Un switch de visibilidad con PATCH optimista y vuelta atrás si falla.
   - Botones Subir y Bajar accesibles por teclado (se generaliza `moveSection`) y un `PUT /api/admin/<recurso>/order` con `{ ids }`.
   - Un `ReorderXUseCase` por módulo, con un solo `execute()`. Valida que la lista sea una permutación exacta (`Result` con error de dominio → 422) y aplica el orden en una transacción dentro de `infrastructure/persistence`.
   - En experiencias, la UI aclara que el orden público es cronológico (D1 de `add-curated-profile-resolution`) y que `order` solo desempata.
4. **Constructor con barra fija y Ctrl/Cmd+S:**
   - `StickyActionBar` extraída de Portada: estado en `role=status`, Guardar deshabilitado mientras no haya cambios (`dirty`) y Volver.
   - En `xl`, el preview queda sticky; por debajo, un conmutador «Editar / Vista previa».
   - Ctrl/Cmd+S con `preventDefault`, solo si hay cambios, en el constructor, en Portada y en los formularios de contenido.
5. **Reautenticación en el lugar, sin perder el borrador:**
   - Ante un 401 en una mutación, un diálogo modal de login que no desmonta la ruta.
   - Al volver, se reintentan **solo PATCH y PUT**. Los POST (ShareLink, Application, `from-job-posting`, `duplicate`) se le vuelven a ofrecer al owner para que decida (injerto de B, veto de los tres jueces al reintento automático de POST).
   - Copia del borrador en memoria (store de Zustand del chunk del panel) mientras dura la pestaña. Sin localStorage.
   - El aviso «vence en 5 min» depende de la **P2**.
6. **Borrado seguro, sin deshacer diferido:**
   - `ConfirmDialog` suma `tone: 'destructive' | 'neutral'`, con `--t-danger`, ícono y un texto con la consecuencia («Borrar categoría y sus 7 skills»).
   - El impacto se calcula **en el cliente** con los `includeIds`/`excludeIds` que ya están en caché: «Lo usan 3 perfiles: …». No hay endpoint nuevo (injerto de B y C, sugerido por el juez de riesgo).
   - «Ocultar en su lugar» como acción secundaria.
   - En las filas quedan a la vista Editar y Abrir, y Duplicar y Borrar pasan a un menú «Más».
7. **Señales del marco:**
   - Insignia en Revisión («Revisión, 3 errores») con `staleTime` de 5 min, invalidando `adminKeys.consistency` después de cada mutación de contenido.
   - Los hallazgos de Revisión enlazan a la pestaña exacta (`?tab=`) usando `issue-links.ts`.

### 4.2 Lenguaje visual del panel

Va alineado con el re-look aprobado como dirección (shadcn/ui re-tematizado) y **se ejecuta después de sus F1 a F3**. No suma librerías.

- **Tema propio del panel:** presets en código `admin-light` y `admin-dark`, elegidos por `prefers-color-scheme` y, opcionalmente, por `?panelTheme=` o una cookie (P6). El panel se desacopla de `modern-dark` (`AdminShell.tsx:69`), así que cambiar el preset público ya no lo rompe.
- **Tokens:**
  - `--t-control-h-sm`: 2rem, que pasa a 2.75rem con `pointer: coarse`, para `sm`, `icon-sm`, `xs` e `icon-xs`. Se mide a 375 px antes de fusionar (Perfiles y Postulaciones).
  - En el panel se usan `--t-danger`, `--t-danger-ink`, `--t-success-ink` y `--t-accent-tint`, emitidos en la F1.
  - Mínimo de 0.75rem: fuera los `text-[10px]`.
- **Sin degradados como estado:**
  - El tag activo lleva tinte, borde fuerte e ícono de check (se sigue viendo en `forced-colors`).
  - Cifras y barras en color sólido con `tabular-nums`.
  - El degradado queda, si acaso, solo para la marca del login.
- **Shell:**
  - Barra lateral desde `lg`, colapsable a íconos y agrupada: Contenido, Distribución, Calidad (Revisión con insignia) y Sistema (Cuenta).
  - **Integraciones no suma ítem** y se sigue llegando desde Cuenta y desde el aviso del Dashboard (D25, salvo que la P3 la reabra).
  - El activo se marca con una barra de 3 px más peso de texto. Un solo ancho de contenido.
- **Kit compartido** (`backoffice/shared/`):
  - `IconButton`: exige `label` y la muestra en un Tooltip con foco y hover.
  - `StatusBadge`: ícono y texto por estado (Circle, Send, MessagesSquare, Gift, CheckCircle2, XCircle, Undo2).
  - `ConfirmDialog` con tono.
  - `ListToolbar`, `StickyActionBar`, `EmptyState` con acción, `KpiTile` y `RankBar` (barra proporcional en `--t-accent-tint` con la cifra en texto).
  - Tabla apilable `@container` con `caption` y `regionLabel`, también en Postulaciones.
- **Dashboard:**
  - Una sola tira de alertas (Postulaciones, Integraciones, IA) y debajo «Para hacer hoy».
  - KPI sólidos: «Visitas atribuidas» reemplaza a «Idiomas».
  - «Por enlace» y «Por portal» juntas y arriba; origen, idioma y tipo en pestañas.
  - Más de 45 días se agrupa por semana.
  - Las explicaciones van en un disclosure «¿Cómo se cuenta?».
- **Customizador** (adelanto barato de la F6):
  - Una insignia de contraste por pareja crítica, calculada con `themes/contrast.ts`.
  - El radio, como Select en rem.
  - Fuentes alineadas con `themes/fonts.ts` y la etiqueta de color con `htmlFor`.
- **Feedback:**
  - El Toaster no tapa la barra fija. Personalizar sonner **espera la decisión F0 del re-look** (pregunta 2 de ese documento).
  - Transiciones de 150 ms o menos, apagadas con `prefers-reduced-motion`.
- **Accesibilidad:** cada variante del tema y cada componente nuevo suma un caso a `a11y:check`.

### 4.3 Features nuevas e impacto en el portafolio

| Feature | Qué hace en el panel | Impacto en el portafolio | Esf. |
|---|---|---|---|
| **Postular en un paso desde la vacante** | Botón «Registrar postulación» en la vacante importada y en Publicación. Abre un diálogo precargado (empresa, puesto, `applyUrl`/`sourceUrl`, portal, perfil) con «Crear enlace de seguimiento» marcado. Crea el ShareLink y la `Application` en `DRAFT` y copia el `?via=`. `Application.jobPostingId` opcional (`onDelete: SetNull`, migración aditiva). El orquestador vive en `application-tracking`, sin importar repositorios ajenos, y es idempotente ante un doble clic (`shareLinkId @unique`). | Cada envío sale atribuido, así que «Por enlace» y «Abierto el…» dicen qué perfil funcionó para qué vacante. Es la base del embudo 5.2. | M |
| **Seguimiento: «Para hacer hoy»** | `Application.nextActionAt` (opcional) con atajos «en 3 días» y «en 1 semana». Regla pura `isStale(status, statusChangedAt, now)`. Filtro «Estancadas / Para hoy». «La abrieron hace 2 días» si hubo una apertura humana después de `appliedAt`. Cambio de estado desde la fila con las transiciones válidas. Suma una regla determinística: «perfil PUBLIC y listado sin visitas en 30 días → archivar» (injerto de producto). | Las visitas al portafolio pasan a ser acciones del owner, sin email (3.3 sigue esperando la pregunta 13). | S |
| **Tags con autocompletado** | `ChipListField` pasa a ser un combobox accesible (`listbox`, `aria-activedescendant`) alimentado por `tagUniverse`, con la marca «tag nuevo: no lo usa ningún perfil». | Directo: los tags deciden qué entra en cada perfil (`select-by-tags`). Baja los `curated.unmatched-filter-tag`. | S |
| **Salud del perfil «Antes de publicar»** | Caso de uso `GetCuratedProfileHealth(id)`. Compone el reporte de consistencia filtrado por perfil, los faltantes ES/EN, las secciones visibles con menos de 2 ítems, los huérfanos, los ShareLinks activos y las visitas de 30 días. Se ve como semáforo en Perfiles y como panel no bloqueante en Publicación, con enlaces a `?tab=` y `?editar=`. | Evita publicar o enviar perfiles con secciones vacías, EN incompleto o filtros sin coincidencias. | M |
| **Vista previa fiel** (injerto de B y C) | `PreviewPanel` suma Escritorio, Móvil 375 e Impresión A4/Letter (render de `PrintableSheet` con un aviso orientativo «excede una hoja»). `print:check` sigue siendo la fuente de verdad. | El owner ve lo que ve el reclutador en el teléfono y en el PDF antes de enviar. | M |
| **Dashboard por perfil y período anterior** (injerto de B) | `ViewsRangeQueryDto` suma `profileId` opcional y el agregado devuelve `previous`. Selector `?perfil=` y un bloque «Actividad» en el constructor con aperturas por ShareLink. Solo datos de `ProfileView` que ya existen. | Se ve qué perfil rinde y cómo cambió, sin datos nuevos ni superficie pública. | S-M |
| **Defaults al crear desde una vacante** | «Partir de un perfil existente»: los 3 perfiles cuyo `filterTags` más se solapa con los `detectedTerms` (determinístico, con `computeTagCoverage`), duplicando orden, tema y overrides. Título desde `JobPosting.title`, `PRIVATE` por defecto y **slug neutro** (veto del juez de riesgo; ver P9). | Los perfiles por vacante heredan una estructura y un diseño ya probados. | S |
| **Versión enviada** (injerto de producto y riesgo) | Al pasar a `APPLIED`, se guarda `Application.sentSnapshot` (JSON Resume con el exportador existente, más idioma y fecha). Diff «qué cambió desde que lo enviaste». Retención: purga de las postulaciones cerradas a los 180 días, con el patrón de `ai-runs:purge` (simula por defecto, `-- --apply` escribe). | Cada entrevista se prepara con lo que vio esa empresa, y el perfil vivo puede seguir mejorando. | M |
| **Traducción EN asistida con IA** (reemplaza la IA de tags) | Botón «Proponer traducción» desde `MissingTranslationsNotice`, solo si `AI_ENABLED`. Si la IA está apagada, el botón no aparece. Muestra el costo estimado antes de ejecutar. **Evaluación y selección:** 2 muestras de Haiku y un juez determinístico en TS (conserva cifras, tags y nombres propios, y un largo comparable) elige la ganadora; si empatan, se muestran las dos. El owner aplica campo por campo con los PATCH existentes. Caché por `inputHash`, frontera de datos, cassettes y `ai:eval` antes de habilitarla. | Las versiones EN quedan completas para las vacantes internacionales. Concreta la E2.4 ya decidida. | M |

---

## 5. Plan por changes de OpenSpec (en orden)

Cada change se archiva solo, suma su TC en `docs/MANUAL.md` (desde **TC-55**, reservado por change para que no choquen al apilar) y queda cubierto por los jobs que ya existen en `.github/workflows/ci.yml`: `backend` (lint, tipos, unitarios, `cv:lint`, contrato OpenAPI), `backend-e2e`, `frontend` (lint, tipos, tests, build, `manual:check`, `perf:budget`) y `web-quality` (`a11y:check` y `perf:check`).

| # | Change | Contenido | Esf. | Depende de | Check del CI |
|---|---|---|---|---|---|
| 1 | `fix-admin-quick-frictions` | §4.1 ítem 1 — **hecho** (TC-55). MODIFIED: Rango de fechas, Login del backoffice, Gestión de skills por categoría, Tema, layout y secciones. ADDED: Pantalla inexistente dentro del panel, Menú Cuenta del encabezado, Estados vacíos con su acción, Validación en línea de los diálogos de categoría y skill, Pestaña del constructor en la URL, Perfil inexistente en el constructor, Caso TC-55 y la auditoría de las tres entradas nuevas. `EmptyState` con acción (`action`) ya quedó en este change para las listas vacías, de modo que el ítem 2 solo suma el resto del kit | S | — | `frontend`, `web-quality` (a11y: 404 y formularios con errores) |
| 2 | `add-admin-ui-kit` | **hecho** (TC-56). `IconButton`+Tooltip en los 30 botones de solo ícono (con un test que impide el botón suelto), `StatusBadge` con ícono en Postulaciones, Integraciones, IA, enlaces de seguimiento y Experiencias, `ConfirmDialog` con `tone` obligatorio (18 confirmaciones; «Cambiar el tema base» es destructiva), `StickyActionBar` adoptada en Portada con los avisos por encima, y `ListToolbar` presentacional **sin cablear** (la conecta el change 3; la barra fija del constructor y Ctrl/Cmd+S, el 4; el impacto del borrado, el 7). `EmptyState` con acción ya venía del change 1. **Sobre los tokens actuales** (sin re-tematizar) | S-M | 1 | `frontend`, `web-quality` |
| 3 | `add-admin-list-toolbar` | **hecho** (TC-57). Búsqueda, filtros y agrupación en la URL (Perfiles con archivados ocultos por defecto y `?agrupar=rol`, Skills, Experiencias, Postulaciones con `Select` compartido), «Ningún resultado» con **Limpiar filtros**; filtrado en el cliente y **Exportar CSV** por estado | S | 2 | `frontend`, `web-quality` |
| 4 | `add-builder-action-bar-and-preview-modes` | **hecho** (TC-58). Barra fija (**Guardar** deshabilitado sin cambios), Ctrl/Cmd+S también en Portada y en los diez diálogos, preview fijo desde `xl` con conmutador Editar/Vista previa por debajo, modos Móvil (iframe de 375 px) e Impresión (A4/Carta con aviso aproximado) en `?vista=` y `?papel=` | M | 2 | `frontend`, `web-quality` (`perf:budget` confirma que no cambia lo público). `print:check` sigue siendo manual, sobre una base descartable |
| 5 | `add-admin-session-reauth` | **hecho** (TC-59). `alertdialog` de reautenticación sin desmontar la pantalla, reintento una sola vez de `PATCH` y `PUT` (los `POST` y `DELETE` se vuelven a ofrecer), borrador del constructor en memoria con **Recuperar / Descartar**, franja «vence a las HH:MM» 5 minutos antes y `expiresAt` en `GET /api/auth/me` según la P2 (solo ese campo; sin `/api/auth/refresh`; un token sin `exp` se rechaza) | S-M | — | `backend`, `backend-e2e`, `frontend` (contrato OpenAPI si cambia `/me`) |
| 6 | `add-inline-visibility-and-reorder` | **hecho** (TC-60). Switch de visibilidad en la fila (`PATCH` con solo `visible`, optimista) y modo **Mover** accesible por teclado con un `PUT …/order` por lista (ocho rutas, un `Reorder*UseCase` por lista, permutación exacta → 422 y transacción); en Experiencias solo entre las del mismo mes, con la leyenda del orden cronológico | M | 2 | `backend` (unitarios por caso de uso), `backend-e2e`, `frontend`, OpenAPI |
| 7 | `add-safe-delete-with-impact` | **hecho** (TC-61). Impacto calculado en el cliente con `GET /api/admin/curated-profiles` (qué perfiles incluyen o excluyen el ítem a mano, la cascada de la categoría en el botón y, en Perfiles, las visitas, los enlaces activos y las postulaciones que se pierden), «Ocultar en su lugar» y «Archivar en su lugar», y **Borrar** (con **Duplicar** en Perfiles) en un menú «Más» no modal con el foco en la fila siguiente; sin endpoint nuevo | S | 2 | `frontend`, `web-quality` |
| 8 | `add-application-from-job-posting` | **hecho** (TC-62). `Application.jobPostingId` y `registrationKey` (migración aditiva `add_application_job_posting`), `RegisterApplicationUseCase` idempotente (`POST /api/admin/applications/register`, 201 y luego 200) que emite el enlace por el puerto `SHARE_LINK_ISSUER` de `curated-profile` y compensa si falla, precarga `?nueva=1&vacante=&perfil=` y paso «Listo» con **Copiar enlace**; la captura y los pasos 4 a 7 a mano quedaron parciales | M | 2 | `backend` (incluye el test de arquitectura), `backend-e2e`, `frontend`, OpenAPI |
| 9 | `add-application-follow-up` | **hecho** (TC-63). `Application.nextActionAt` (`DATE`, migración aditiva `add_application_next_action`), `isStale` con umbrales por estado, bloque «Para hacer hoy», filtro `?seguimiento=`, menú de la fila para pasar de estado y agendar, y la regla `curated.no-recent-views` solo en la Revisión | S | 8 | `backend`, `backend-e2e`, `frontend` |
| 10 | `add-tag-autocomplete` | **hecho** (TC-64). `TagComboboxField` con el vocabulario de tags del panel (`buildTagVocabulary`), sugerencias con evidencia, aviso de tag nuevo y Escape que cierra primero la lista y no el diálogo | S | — | `frontend`, `web-quality` (teclado del combobox) |
| 11 | `add-curated-profile-health` | **hecho** (TC-65). `GetCuratedProfileHealth` y `ListCuratedProfileHealth` en `cv-consistency` con el puerto `CURATED_PROFILE_INSPECTOR`, semáforo en Perfiles, bloque «Antes de publicar» en Publicación, contador de Revisión y enlaces a `?tab=`; sin migraciones | M | 1, 2 | `backend`, `backend-e2e`, `frontend`, `web-quality` |
| 12 | `add-dashboard-profile-filter` | **hecho** (TC-66). `profileId` y `previous` en el agregado de visitas (404 si el perfil no existe), `?perfil=` con franja y «Solo este», comparación con el período anterior sin porcentajes y bloque «Actividad» en Publicación; sin migraciones | S-M | 1 | `backend-e2e`, `frontend`, OpenAPI |
| 13 | `add-intake-smart-defaults` | **hecho (TC-67)**. Perfil base sugerido (`GET /api/admin/curated-profiles/base-candidates`, hasta 3 por tags en común, y `baseProfileId` en `from-job-posting` que copia selección, tema y secciones), slug neutro sin la empresa (`neutralSlugBase`), `CuratedProfile.sourceJobPostingId` (migración aditiva `add_curated_profile_source_job_posting`, `SET NULL`) con «Perfiles creados desde esta vacante», «Creado desde la vacante» y `?perfil=` en Registrar postulación; borrador siempre `PRIVATE`. | S | 8 | `backend`, `frontend` |
| 14 | `add-sent-profile-snapshot` | **hecho (TC-68)**. `sentSnapshot`, diff, comando de purga a 180 días | M | 8; P7 | `backend`, `backend-e2e`, `frontend` |
| 15 | `add-ai-translation-assist` | **hecho (TC-69)**. Primera tarea de IA (E2.4): módulo `translation-assist`, tarea `translation.propose-en` (2 muestras más juez determinístico), botón y diálogo en el aviso de faltantes; `ai:eval` real queda para el owner | M | P5; con `AI_ENABLED` apagado no cambia nada visible | `backend` (cassettes y test de botón oculto), `frontend`. `ai:eval` queda manual, con la clave del workspace de evals |
| 16 | `restyle-admin-shell-and-components` | Tema `admin-light`/`admin-dark`, barra lateral, `--t-control-h-sm`, sin degradados, Dashboard con jerarquía, tabla apilable, insignias de contraste en el customizador | L | **F1 a F3 del re-look**, 2; P6 y P3 | `web-quality` con una pierna por variante del tema; `frontend` (reescribir `AdminLayout.responsive.test` y `AdminShell.a11y.test`) | **Hecha (TC-70, 2026-12-27).** Entregado: temas `admin-light` y `admin-dark` en código con la preferencia en la cookie `admin_theme` (nunca `localStorage`), barra lateral agrupada y colapsable (cookie `admin_nav`) sin Integraciones, `--t-control-h-sm` y `-xs` (44 px en táctil), Dashboard con jerarquía y serie semanal, Postulaciones apilable, insignias de contraste en vivo y fuentes y radio del tema en el customizador, y la pierna `a11y-admin-light` de `web-quality`. **No entregado tal cual:** las pestañas del Dashboard se reemplazaron por el bloque «Detalle» (D6) y Postulaciones no lleva `regionLabel` (D7: la tabla apilada no es una región con desplazamiento). |

Los changes 1 a 4 pueden entrar antes del deploy 1.0.0 porque son solo cliente. Del 5 en adelante tocan backend o migraciones y conviene que entren después del deploy. Las migraciones de 8, 9 y 14 son aditivas, para el `preDeployCommand`.

---

## 6. Riesgos y mitigaciones

| Riesgo | Mitigación |
|---|---|
| El reintento después de reautenticar duplica escrituras | Solo se reintentan PATCH y PUT; los POST se vuelven a ofrecer. Test e2e de un doble envío. |
| Exponer de más en `/me` | Si la P2 lo aprueba, solo `expiresAt`: nunca `sv` ni el JWT (hoy `/me` los oculta a propósito, `auth.controller.ts:148`). |
| El reordenamiento promete un orden que la ruta pública no respeta (D1 cronológico) | Leyenda en la UI de Experiencias: `order` solo desempata. Escenario en la spec. |
| El orquestador de postulación cruza tres módulos | Llama a los casos de uso existentes; no importa repositorios ajenos (test de arquitectura). Es idempotente por `shareLinkId @unique`. |
| Un slug con el nombre de la empresa revela a qué empresa se postuló | Slug neutro por defecto (P9). |
| El snapshot hace crecer `Application` | Retención de 180 días con un comando que simula por defecto. Medir el tamaño en el e2e. |
| La IA genera una traducción semánticamente errónea | El humano aplica campo por campo y el juez determinístico revisa cifras, tags y nombres. Apagada por defecto, con tope de 10 USD y `ai:eval` antes de habilitarla. |
| Re-tematizar dos veces o romper los tests de layout dos veces | El change 16 va después de las F1 a F3 del re-look. El kit (change 2) no toca tokens. |
| Los 44 px desbordan las filas a 375 px | Medirlo en el change 16 con `a11y:check` y las capturas antes de fusionar. |
| La personalización de sonner queda obsoleta | Esperar la F0 del re-look antes de tocar el Toaster. |
| Conflictos al apilar (`ProfileBuilderPage`, `ApplicationsPage`, manual) | Respetar el orden de la tabla, reservar el TC por change y revisar `main` antes de cada uno. |
| El preview de impresión difiere del PDF real | El aviso es orientativo y `print:check` sigue siendo la fuente de verdad. |

---

## 7. Decisiones pendientes del owner

**P1. Alcance y orden de esta ronda.** **[bloqueante]**
- A) Los 16 changes en el orden propuesto.
- B) Solo los changes 1 a 9 (flujo y fricciones) y el resto después.
- C) Otro recorte.

Recomiendo **A**, con los changes 1 a 4 antes del deploy 1.0.0 y del 5 en adelante después.

**P2. Vencimiento de la sesión.** **[bloqueante para el change 5]**
- A) Solo la reautenticación modal y el borrador en memoria.
- B) A más el aviso «vence en 5 min», exponiendo solo `expiresAt` en `/me`.
- C) B más la renovación deslizante (`POST /api/auth/refresh`) con un tope absoluto desde el `iat` original.

Recomiendo **B**. C reabre la superficie que cerró `add-admin-password-change` y los tres jueces la vetaron.

**P3. Integraciones en la navegación.** **[no bloqueante]**
- A) Mantener D25: sin ítem, se llega por Cuenta y por el aviso del Dashboard.
- B) Reabrir D25 y sumarla al grupo Sistema de la barra lateral.

Recomiendo **A**.

**P4. Paleta Ctrl/Cmd+K.** **[no bloqueante]**
- A) No hacerla por ahora.
- B) Hacerla con el `Dialog` y un `listbox` propios, sin dependencias nuevas.
- C) Hacerla con `cmdk`, una dependencia nueva en el chunk del panel.

Recomiendo **A**. Si después hace falta, B. Dos jueces vetaron sumar `cmdk`.

**P5. Primera tarea de IA de producto.** **[bloqueante para el change 15]**
- A) Traducción EN asistida (E2.4).
- B) Sugerencia de tags con vocabulario cerrado.
- C) Ninguna hasta tener el deploy y el gasto real.

Recomiendo **A**: tiene valor directo para las vacantes internacionales, y el autocompletado ya cubre los tags.

**P6. Tema del panel.** **[bloqueante para el change 16]**
- A) `admin-light` y `admin-dark` por `prefers-color-scheme`, con conmutador por cookie.
- B) Solo `admin-dark` propio.
- C) Seguir con `modern-dark`.

Recomiendo **A**. Nunca localStorage.

**P7. Versión enviada por postulación.** **[no bloqueante]**
- A) Incluirla con una retención de 180 días.
- B) Diferirla.

Recomiendo **A**.

**P8. Temas guardables y «Aplicar tema de otro perfil».** **[no bloqueante]**
- A) Diferirlos.
- B) Incluirlos, sin guardar temas que no pasen AA y sin borrar los que estén en uso.

Recomiendo **A**: el juez de producto no ve retorno y los perfiles ya comparten presets.

**P9. Slug de los perfiles creados desde una vacante.** **[no bloqueante]**
- A) Neutro (por rol o tecnología).
- B) Empresa más rol, pidiendo confirmación al publicar.

Recomiendo **A**.

**P10. Eventos de conversión públicos** (clic en contacto, PDF, JSON Resume, credencial, repo). **[no bloqueante]**
- A) Fuera hasta después del deploy, con volumen real y en un change propio.
- B) Planificarlos ahora.

Recomiendo **A**. Además, cuando llegue el momento: límite de peticiones propio, un enum cerrado, solo HUMAN, sin datos personales y `perf:budget` medido en el mismo PR.

Siguen abiertas, y condicionan el change 16, las preguntas 1 (dirección) y 2 (F0) de `docs/relook/PROPUESTA-RELOOK.md`.

---

## 8. Qué queda fuera y por qué

| Fuera | Motivo |
|---|---|
| Renovación deslizante de la sesión (`/api/auth/refresh`) | Vetada por los tres jueces: alarga la ventana de una cookie robada en un panel con un solo admin. Queda como opción C de la P2. |
| Renombrar o fusionar tags en lote (5 módulos más `filterTags`) | Vetado por los tres: un fallo parcial deja el vocabulario inconsistente y cambia los perfiles públicos. El autocompletado alcanza. |
| Reintento automático de POST después de reautenticar | Duplica ShareLinks y postulaciones. |
| Eventos de conversión públicos | Ruta anónima nueva para un tráfico que todavía no da señal. P10. |
| hreflang y sitemap bilingüe | Obliga a redefinir la URL canónica (`?lang=` o `/en/:slug`), el head del servidor y del cliente (`profile-head.consistency.spec`) y los enlaces ya enviados. Retorno bajo para quien entrega enlaces directos. |
| IA de tags con votación de 3 muestras | Triplica el costo para un problema que resuelve el autocompletado. La traducción EN usa 2 muestras y un juez determinístico. |
| «Deshacer» con el borrado diferido 8 s en el cliente | Se pierde al cerrar la pestaña y agrega estados raros. Lo reemplazan el tono destructivo, el impacto visible y «Ocultar». |
| `GET /api/admin/curated-profiles/references` | Superficie innecesaria: el impacto se calcula en el cliente con la caché. |
| `cmdk` y la paleta de comandos | Dependencia no decidida. P4. |
| Integraciones en la barra | Contradice D25. P3. |
| Temas guardables | Diferidos. P8. |
| Re-look del panel antes de las F1 a F3 | Se re-tematizaría dos veces. Va al final (change 16). |
| Notificaciones por email (3.3) | Siguen esperando la pregunta 13 (canal) de `docs/PROPUESTA-FEATURES.md` § 9. «Para hacer hoy» cubre la necesidad dentro del panel. |
| Historial de versiones del contenido (`ContentRevision`) | Impacto bajo frente a su costo. Se reevalúa después del snapshot por postulación. |
| Disponibilidad y CTA por perfil curado | Impacto bajo. Sin pedido del owner. |
| Mapa de demanda de las vacantes | Valor real, pero ruidoso con pocas vacantes. Candidato para la ronda siguiente, determinístico y sin IA. |
| Formulario de contacto, A/B de titulares, testimonios | Descartados en el relevamiento: spam y datos personales, falta de significancia estadística y un 11.º id del catálogo con poco retorno. |

---

*Archivos: ninguno creado ni modificado. Fuentes verificadas al integrar: `frontend/src/features/backoffice/BackofficeApp.tsx`, `backend/src/modules/auth/infrastructure/controllers/auth.controller.ts`, `docs/relook/PROPUESTA-RELOOK.md`, `docs/PROPUESTA-FEATURES.md`, `docs/MANUAL.md` (el último caso es TC-54), `openspec/changes/archive/*add-integrations-foundation*/design.md` (D25) y `.github/workflows/ci.yml`. No hay changes abiertos que choquen: solo `openspec/changes/migrate-railway-iac`.*

---

## 9. Decisiones del owner (2026-12-23)

El owner aceptó todas las recomendaciones:

| Decisión | Elegida |
|---|---|
| P1. Alcance y orden | **A**: los 16 changes en el orden de la § 5 |
| P2. Vencimiento de la sesión | **B**: reautenticación modal, borrador en memoria y aviso «vence en 5 min» con solo `expiresAt` en `/me`; sin renovación deslizante |
| P3. Integraciones en la navegación | **A**: se mantiene D25 |
| P4. Paleta Ctrl/Cmd+K | **A**: no por ahora |
| P5. Primera tarea de IA | **A**: traducción EN asistida (E2.4) |
| P6. Tema del panel | **A**: `admin-light` y `admin-dark` por `prefers-color-scheme`, con conmutador por cookie; nunca localStorage |
| P7. Versión enviada | **A**: incluida, con retención de 180 días |
| P8. Temas guardables | **A**: diferidos |
| P9. Slug desde una vacante | **A**: neutro |
| P10. Eventos de conversión públicos | **A**: fuera hasta después del deploy |

El change 16 (`restyle-admin-shell-and-components`) dependía de las fases F1 a F3 de `docs/relook/PROPUESTA-RELOOK.md` y de sus preguntas 1 y 2. El owner las decidió el 2026-12-26 (dirección aprobada y F0 como change aparte, después) y el change 16 se implementó el 2026-12-27 (§ 5, fila 16).
