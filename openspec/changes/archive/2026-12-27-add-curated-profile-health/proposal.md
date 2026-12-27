# add-curated-profile-health — Salud del perfil «Antes de publicar»

> Change **11 de 16** del plan del backoffice (`docs/backoffice/PROPUESTA-BACKOFFICE.md`: § 3, hallazgo F13; § 4.1, ítem 7, «Señales del marco»; § 4.3, «Salud del perfil "Antes de publicar"»; § 5, fila 11). El owner aceptó todas las recomendaciones el 2026-12-23 (§ 9). Por la P1 = A entra después del deploy 1.0.0, como todos los changes del 5 en adelante. Funcionalmente depende de los changes 1 y 2 (`?tab=` y `StatusBadge`), pero se apila después de los changes 1 a 10. **Precondición: la rama del change 10**, `add-tag-autocomplete`, no su merge. Caso de prueba reservado: **TC-65**.

## Why

Hoy no hay forma de saber, antes de mandar un perfil curado, si ese perfil está listo. Lo verificamos en `main` (`fd04b15`) y en las specs de los changes 1 a 10:

- **Revisión mira todo el CV, no un perfil.** `GET /api/admin/consistency` devuelve los hallazgos de todo el contenido. Para saber si `ejemplo-dirigido` tiene un tag sin coincidencias, una experiencia sin traducir que **ese** perfil muestra o una referencia huérfana, el owner tiene que recorrer la lista entera y cruzarla a mano con la selección del perfil.
- **El aviso de faltantes cubre solo el borrador y un idioma.** `MissingTranslationsNotice` (pestaña Publicación) informa los faltantes del preview en el idioma que está a la vista. Si el owner nunca pasa el preview a EN, el perfil sale con el inglés incompleto y nada se lo avisa.
- **Las secciones flacas pasan desapercibidas.** Un perfil filtrado por tags puede terminar mostrando **una** experiencia o **un** proyecto. Una sección pedida en `sectionsOrder` que no tiene datos desaparece sin aviso (`completeSections`), igual que Repositorios con menos de 2.
- **La lista de perfiles no distingue los sanos de los rotos.** `/admin/perfiles` muestra visibilidad y visitas, pero ninguna señal de calidad.
- **Revisión no tiene contador** (F13). El ítem de la barra (`AdminShell.tsx:180-184`) no dice si hay algo pendiente. `useCvConsistency` (`use-admin-api.ts:276-285`) usa `staleTime: 0`, pensado solo para la pantalla, y ninguna escritura invalida su caché.
- **«Abrir» en Revisión deja al owner en la pestaña equivocada.** Un hallazgo de un perfil curado lleva a `/admin/perfiles/<id>` (Identidad), aunque el problema esté en Selección. El change 1 dejó `?tab=` listo para esto.

Impacto en el portafolio: el owner deja de publicar o enviar perfiles con secciones vacías o de un solo ítem, con el EN incompleto o con filtros sin coincidencias. Es el chequeo «Antes de publicar» de la propuesta, con los datos que el sitio ya tiene. No agrega superficie pública.

## What Changes

- **Caso de uso `GetCuratedProfileHealthUseCase`** (D1 a D6), en `cv-consistency`. Arma la salud de un perfil guardado con piezas que ya existen:
  - los hallazgos del reporte de consistencia (con la regla de actividad del change 9) que tocan al perfil o a lo que el perfil **muestra**: su selección, en las secciones visibles;
  - los faltantes de traducción **ES y EN**, contados desde los mismos hallazgos `i18n.missing-translation`, que usan el mismo predicado que el aviso del constructor;
  - dos chequeos nuevos de secciones, solo de la salud: `section.single-item` (aviso) y `section.empty` (sugerencia);
  - los huérfanos (`curated.orphan-reference`, ya en el reporte), los enlaces de seguimiento activos y las visitas `HUMAN` de 30 días.
- **Nivel** (D6): `error`, `warning` u `ok` según el peor hallazgo; las sugerencias no lo cambian. Un archivado da `archived`.
- **Composición sin cruzar repositorios** (D2, D3, D15):
  - `curated-profile` exporta el puerto de lectura `CURATED_PROFILE_INSPECTOR`, con la selección, las secciones y los enlaces activos de cada perfil. Es el espejo de `SHARE_LINK_ISSUER` (change 8).
  - El inspector usa `CuratedProfileComposer`, que separa la lectura de la composición para leer **una vez** por pedido. `compose` y `composeWithResolution` devuelven lo mismo que antes.
  - Las visitas salen de `countHumanViewsByProfileSince` (change 9), con la ventana de 30 días calendario UTC de `rangeOfDays(30)`, la misma que el bloque «Actividad» del change 12 (D8).
  - El test de arquitectura suma la regla «`cv-consistency` importa de `curated-profile` solo dominio y puertos».
- **API** (D7): `GET /api/admin/consistency/curated-profiles` (nivel y conteos de todos, para el semáforo) y `GET /api/admin/consistency/curated-profiles/{id}` (el detalle). Las dos son de solo lectura, con `no-store`, `?locale=` y una cantidad fija de consultas.
- **Semáforo en Perfiles** (D9): cada fila no archivada muestra «Listo», «Con avisos» o «Con errores» con `StatusBadge` (change 2) y enlaza a `?tab=publicacion`. Es una sola petición para toda la lista.
- **Panel «Antes de publicar» en Publicación** (D10):
  - muestra el nivel, los conteos, los faltantes por idioma, las visitas y los enlaces activos;
  - cada hallazgo tiene **Abrir**, que lleva a `?tab=` del mismo perfil o a `?editar=` del ítem;
  - es informativo y nunca bloquea;
  - con cambios sin guardar, aclara que refleja lo guardado.
- **Revisión con contador y enlaces exactos** (D11, D12):
  - el ítem **Revisión** muestra errores más avisos, con el nombre accesible «Revisión, 2 errores y 3 avisos»;
  - comparte la caché de Revisión con una vigencia de 5 minutos y se invalida después de cada escritura de contenido;
  - **Abrir** en un hallazgo de un perfil curado lleva a la pestaña donde se corrige (`issue-links.ts`).
- **El diálogo de borrado del change 7 no cambia** (D13): este change no expone en qué perfiles entra un ítem por sus tags.
- **Contrato** (D14): dos respuestas y dos enums nuevos en `openapi.json`; `api.d.ts` regenerado.
- **Auditoría y manual** (D16, D17):
  - `a11y:check` suma `admin-builder-salud`;
  - el manual suma **TC-65 — Revisar un perfil antes de publicarlo** y actualiza B8, B12 y B16, con una captura nueva y dos regeneradas.

## Non-goals

- **Bloquear el guardado o la publicación.** La salud es informativa, como el aviso de faltantes (*Publicar con faltantes*).
- **Corregir desde el panel de salud** (quitar huérfanos, archivar, traducir). Cada hallazgo enlaza a donde se corrige. La traducción asistida es del change 15.
- **Salud del borrador sin guardar.** El panel evalúa lo guardado. El borrador ya tiene el preview y el aviso de faltantes.
- **Chequeos nuevos en `npm run cv:lint`.** Los de secciones necesitan el composer y la base. `backend/scripts` no se toca.
- **Filtro o columna de salud en la barra de Perfiles** (`?salud=`). Ver la pregunta abierta 3.
- **Mostrar en el diálogo de borrado los perfiles que toman el ítem por sus tags** (pregunta 2 del change 7). Ver D13.
- **Notificaciones** (pregunta 13 de `docs/PROPUESTA-FEATURES.md`), **rutas públicas** (P10 = A) y **re-tematizar** el semáforo o la insignia (change 16).

## Capabilities

### New Capabilities

- `curated-profile-health`: salud de un perfil curado guardado por la API del panel (detalle y listado), con hallazgos filtrados por lo que el perfil muestra, faltantes por idioma, chequeos de secciones, nivel, visitas, enlaces activos y la separación de módulos que la sostiene.

### Modified Capabilities

- `curated-profile-builder`: ADDED *Semáforo de salud en Perfiles* y *Panel Antes de publicar en Publicación*.
- `admin-backoffice-shell`: ADDED *Contador de pendientes en Revisión* y *Hallazgos de Revisión abren la pestaña exacta*.
- `api-contract-types`: ADDED *Salud de los perfiles en el contrato generado*.
- `web-accessibility`: ADDED *La auditoría ve la salud del perfil*.
- `platform-manual`: ADDED *Caso TC-65 de la salud del perfil*.

## Impact

- **Backend (`backend/src/modules/`):**
  - `curated-profile/`:
    - `application/services/curated-profile.composer.ts` (`loadSources()` y `composeFrom(...)`, sin cambio de salida);
    - `application/ports/curated-profile-inspector.ts` (nuevo, `CURATED_PROFILE_INSPECTOR`);
    - `infrastructure/adapters/composer-curated-profile-inspector.ts` (nuevo);
    - `ShareLinkRepository.countActiveByProfile(ids)` y su implementación Prisma;
    - `curated-profile.module.ts` (provee y exporta el puerto).
  - `cv-consistency/`:
    - `domain/health/` (nuevo y puro): `curated-health.ts` (códigos, severidades y nivel), `section-checks.ts` y `filter-issues-for-profile.ts`;
    - `application/load-cv-content.ts` (la lectura que hoy hace `RunCvConsistencyCheckUseCase`, extraída para compartirla);
    - `application/build-curated-profile-health.ts` (puro), `curated-profile-health.output.ts` y los mensajes de los dos códigos nuevos en `cv-issue-messages.ts`;
    - `application/use-cases/get-curated-profile-health.use-case.ts` y `list-curated-profile-health.use-case.ts`;
    - `infrastructure/controllers/admin-curated-profile-health.controller.ts` y su `docs/*.response.ts`.
  - Tests: los unitarios de cada pieza, `test/curated-profile-health.e2e-spec.ts` (nuevo) y una regla nueva en `test/architecture.spec.ts`.
- **Contrato:** `backend/openapi.json` y `frontend/src/shared/types/api.d.ts`, regenerados.
- **Frontend (`frontend/src/features/backoffice/`):**
  - `shared/use-admin-api.ts`: claves de salud bajo `adminKeys.consistency`, `useCuratedProfilesHealth`, `useCuratedProfileHealth`, `useReviewBadge` e `invalidate` que invalida la revisión para las claves de contenido;
  - `shared/AdminShell.tsx` (insignia en **Revisión**) y `shared/admin-types.ts`;
  - `revision/issue-links.ts` (`issueHref` con pestaña por código) y `revision/RevisionPage.tsx`;
  - `curated-profiles/HealthBadge.tsx` y `curated-profiles/HealthPanel.tsx` (nuevos), `curated-profiles/health-text.ts` (nuevo, puro), `ProfilesPage.tsx` y `ProfileBuilderPage.tsx` (pestaña Publicación).
- **Scripts:** `frontend/scripts/check-a11y.mjs` (una entrada) y `frontend/scripts/capture-manual.mjs` (una captura nueva).
- **Docs:**
  - `docs/MANUAL.md` y `docs/manual/index.html`: TC-65, B8, B12, B16 y la suite § 6;
  - `docs/CHANGELOG.md`;
  - `docs/backoffice/PROPUESTA-BACKOFFICE.md` § 5 (fila 11) y la línea del roadmap en `CLAUDE.md`, al archivar.
- **Sin cambios** en:
  - `schema.prisma` y las migraciones;
  - `backend/scripts` (`cv:lint` y su salida), el seed y los datos de ejemplo;
  - la ruta pública, el head, el sitemap y el JSON Resume (la salida del composer no cambia);
  - `perf:budget` (todo en el chunk del panel), `frontend/src/test/setup.ts`, `frontend/src/app/`, Caddy, la CSP y `package.json` (sin dependencias nuevas).
