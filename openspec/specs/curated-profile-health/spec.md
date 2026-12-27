# curated-profile-health Specification

## Purpose
Antes de publicar un perfil curado el owner necesita saber si está listo: hallazgos de consistencia que afectan lo que el perfil muestra, traducciones faltantes por idioma, secciones vacías o con un solo ítem, visitas recientes y enlaces activos. La salud se calcula en el servidor con la misma selección que la ruta pública, resume un semáforo por perfil y no corrige nada por su cuenta.

## Requirements

### Requirement: Salud de un perfil curado por la API del panel
`GET /api/admin/consistency/curated-profiles/{id}` SHALL exigir sesión de administrador, no escribir nada y responder 200 con `id`, `slug`, `level`, `asOf`, `summary`, `checks`, `translations` (`es` y `en`), `activeShareLinks` y `humanViews30d`, con mensajes en el idioma pedido y `Cache-Control: no-store`. Un id inexistente SHALL responder 404.

#### Scenario: Sin sesión
- **WHEN** se pide la salud de un perfil sin cookie ni Bearer
- **THEN** la respuesta es 401

#### Scenario: Perfil inexistente
- **WHEN** se pide la salud de un id que no corresponde a ningún perfil curado
- **THEN** la respuesta es 404

#### Scenario: Mensajes en inglés
- **WHEN** se pide con `?locale=en` la salud de un perfil con un tag sin coincidencias
- **THEN** el `message` de ese hallazgo está en inglés y su `code` sigue siendo `curated.unmatched-filter-tag`

#### Scenario: Sin escrituras
- **WHEN** el caso de uso arma la salud con los repositorios simulados
- **THEN** ningún repositorio recibe una llamada de escritura

### Requirement: Hallazgos de Revisión que tocan lo que el perfil muestra
`checks` SHALL incluir los hallazgos de `GET /api/admin/consistency` sobre el perfil curado, sobre el perfil base y sus idiomas, y sobre los ítems que su selección resuelve en las secciones que se pintan, con el mismo `message`, `entityLabel` y orden que en Revisión. MUST NOT incluir hallazgos de ítems fuera de su selección ni de secciones ocultas o sin pintar.

#### Scenario: Tag sin coincidencias
- **WHEN** el perfil guardado tiene el `filterTag` `cobol` y ningún ítem visible lo lleva
- **THEN** `checks` tiene un `curated.unmatched-filter-tag` con `params.tag` `cobol`, severidad `warning`

#### Scenario: Experiencia que el perfil no muestra
- **WHEN** una experiencia visible sin `summary.en` queda fuera de la selección del perfil
- **THEN** su `i18n.missing-translation` está en Revisión pero no en `checks` del perfil

#### Scenario: Sección oculta
- **WHEN** el perfil oculta `education` y una formación visible no tiene `degree.en`
- **THEN** `checks` no tiene ese hallazgo

#### Scenario: Referencia huérfana
- **WHEN** el perfil tiene en `excludeIds` un id que no existe
- **THEN** `checks` tiene el `curated.orphan-reference` de ese id

### Requirement: Faltantes de traducción por idioma en la salud
`translations.es` y `translations.en` SHALL contar los hallazgos `i18n.missing-translation` de `checks` en cada idioma (`params.locale`). Usan el mismo predicado y los mismos campos que el aviso de faltantes del constructor, sin contar dos veces un campo.

#### Scenario: Falta el inglés de un logro
- **WHEN** el perfil muestra una experiencia con `highlights.es` y `highlights.en` vacío, y no falta nada más
- **THEN** `translations` es `{ es: 0, en: 1 }` y `checks` tiene un solo `i18n.missing-translation`, con `field` `highlights`

### Requirement: Chequeos de secciones de la salud
Sobre lo guardado, SHALL emitirse `section.single-item` (warning) por cada sección Experiencia, Skills o Proyectos que se pinta con un solo ítem, y `section.empty` (info) por cada sección de `sectionsOrder` no oculta que no se pinta por falta de datos (Repositorios, con menos de 2). Con `sectionsOrder` vacío MUST NOT emitirse `section.empty`. Revisión y `cv:lint` MUST NOT emitirlos.

#### Scenario: Una sola experiencia
- **WHEN** la selección del perfil resuelve una experiencia y `experience` se pinta
- **THEN** hay un `section.single-item` con `params.section` `experience` y el mensaje «La sección Experiencia muestra un solo ítem.»

#### Scenario: Un solo repositorio
- **WHEN** `sectionsOrder` incluye `repositories`, no está oculta y la selección resuelve un repositorio
- **THEN** hay un `section.empty` con `params` `items` 1 y `min` 2, y el mensaje «La sección Repositorios no se muestra: tiene 1 y necesita 2.»

#### Scenario: Orden vacío
- **WHEN** el perfil tiene `sectionsOrder` vacío y no tiene proyectos seleccionados
- **THEN** no hay ningún `section.empty`

#### Scenario: Una sola formación
- **WHEN** el perfil pinta Formación con un solo título
- **THEN** no hay `section.single-item` para `education`

#### Scenario: Revisión sin cambios
- **WHEN** se pide `GET /api/admin/consistency` sobre el mismo contenido
- **THEN** ningún hallazgo tiene el código `section.single-item` ni `section.empty`

### Requirement: Nivel de salud de un perfil
`level` SHALL ser `error` si hay algún hallazgo `error`, `warning` si hay algún `warning` y `ok` en otro caso. Los `info` MUST NOT cambiarlo. Un perfil archivado SHALL dar `archived`, con `checks` vacío y `summary` en cero.

#### Scenario: Solo sugerencias
- **WHEN** los hallazgos del perfil son un `section.empty` y un `curated.no-recent-views`
- **THEN** `level` es `ok` y `summary` es `{ error: 0, warning: 0, info: 2 }`

#### Scenario: Un aviso
- **WHEN** el perfil tiene un `curated.unmatched-filter-tag`
- **THEN** `level` es `warning`

#### Scenario: Archivado
- **WHEN** se pide la salud de un perfil archivado con referencias huérfanas
- **THEN** `level` es `archived`, `checks` está vacío y `summary` está en cero

### Requirement: Salud de todos los perfiles
`GET /api/admin/consistency/curated-profiles` SHALL exigir sesión, no escribir y devolver `id`, `slug`, `level` y `summary` de cada perfil, archivados incluidos, en el orden de `GET /api/admin/curated-profiles`, con las mismas reglas que el detalle y una cantidad de consultas que no depende de cuántos perfiles haya.

#### Scenario: Igual que el detalle
- **WHEN** se piden el listado y el detalle de `ejemplo-dirigido` sobre el mismo contenido
- **THEN** su `level` y su `summary` coinciden en las dos respuestas

#### Scenario: Consultas fijas
- **WHEN** el caso de uso corre con 2 perfiles y después con 14, con los repositorios simulados
- **THEN** en las dos corridas cada repositorio y el inspector se llaman la misma cantidad de veces, y el inspector una sola vez

### Requirement: Visitas y enlaces activos de la salud
`humanViews30d` SHALL contar las visitas `HUMAN` del perfil en 30 días calendario UTC con hoy incluido: desde la medianoche UTC de hace 29 días según el reloj, la misma ventana que `rangeOfDays(30)` del Dashboard. `activeShareLinks` SHALL contar sus enlaces no revocados. Ninguno de los dos MUST cambiar `level`.

#### Scenario: Borde de la ventana
- **WHEN** el reloj marca 2026-12-23 10:00 UTC y el perfil tiene visitas `HUMAN` el 2026-11-24 a las 00:00 UTC y el 2026-11-23 a las 23:59 UTC
- **THEN** `humanViews30d` cuenta la del 24 de noviembre y no la del 23

#### Scenario: Igual que el Dashboard
- **WHEN** se comparan `humanViews30d` y las visitas del Dashboard con el rango de 30 días filtrado por el mismo perfil, el mismo día
- **THEN** las dos cifras coinciden

#### Scenario: Visitas que no cuentan
- **WHEN** en la ventana el perfil tiene 2 visitas `HUMAN`, 3 `OWNER` y 1 `BOT`
- **THEN** `humanViews30d` es 2

#### Scenario: Enlace revocado
- **WHEN** el perfil tiene tres enlaces de seguimiento y uno está revocado
- **THEN** `activeShareLinks` es 2 y `level` no cambia por eso

### Requirement: La salud usa la misma selección que la ruta pública
La selección y las secciones de la salud SHALL salir de `CuratedProfileComposer`, el mismo que la ruta pública y el preview, leyendo los datos una vez por pedido. `compose` y `composeWithResolution` MUST devolver lo mismo que antes del change.

#### Scenario: Igual que el preview
- **WHEN** se pide el preview de un perfil guardado sin cambios y su salud
- **THEN** las secciones pintadas que usa la salud son las `sections` del preview

#### Scenario: Composer sin cambios
- **WHEN** se compara `composeWithResolution(perfil, locale)` con `composeFrom(await loadSources(), perfil, locale, tema)` sobre los mismos datos
- **THEN** las dos salidas son iguales

### Requirement: cv-consistency lee curated-profile por dominio y puertos
`cv-consistency` SHALL leer la selección de `curated-profile` solo por el puerto `CURATED_PROFILE_INSPECTOR` de `application/ports/`. MUST NOT importar otras rutas de `curated-profile/application/` ni de `curated-profile/infrastructure/`, ni escribir con Prisma. `test/architecture.spec.ts` SHALL comprobarlo con autocontrol.

#### Scenario: Import prohibido
- **WHEN** el test de arquitectura recibe un archivo de prueba de `cv-consistency` que importa `curated-profile/application/services/curated-profile.composer`
- **THEN** la regla lo informa como violación

#### Scenario: Puerto permitido
- **WHEN** el archivo de prueba importa `curated-profile/application/ports/curated-profile-inspector`
- **THEN** la regla no informa nada
