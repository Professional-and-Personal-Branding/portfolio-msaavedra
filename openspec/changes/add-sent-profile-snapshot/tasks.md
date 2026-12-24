# Tasks — add-sent-profile-snapshot

> Referencias: `proposal.md`, `design.md` (D1–D15) y los deltas de `specs/`: `application-tracking`, `json-resume-export`, `data-persistence-seed`, `api-contract-types`, `web-accessibility` y `platform-manual`. La evidencia va en `verification/`, como en los changes 1 a 13.
>
> **Precondición.** Tiene que existir la rama del change 13, `add-intake-smart-defaults`. No hace falta su merge.
> - La rama de este change sale de la **punta de la rama del change 13**. Se comprueba con `git merge-base --is-ancestor <punta de la rama del change 13> HEAD`.
> - No se empieza si falta cualquiera de estas cosas:
>   - la rama del change 13;
>   - `CuratedProfile.sourceJobPostingId` en su `schema.prisma`;
>   - `Application.jobPostingId` y `Application.nextActionAt` (changes 8 y 9);
>   - el puerto `SHARE_LINK_ISSUER` (change 8);
>   - `CLOSED_APPLICATION_STATUSES` (change 9);
>   - `ApplicationRowMenu.tsx` (change 9).
> - El PR va con base `main`, como el resto de la pila. Si los changes anteriores ya entraron a `main`, se rebasa sobre `main` antes de abrir el PR.
>
> **Orden:** 1 → 2 → 3 → 4 → 5 → 6 → 7 → 8 → 9 → 10 → 11 → 12. Cada grupo de código va en el mismo commit que sus tests. La documentación (11) puede escribirse en paralelo con el 9, salvo las capturas, que necesitan la app de 10.
>
> **Límites.** No se toca:
> - `frontend/src/test/setup.ts`;
> - las dependencias de los dos `package.json`: solo se suma el script `sent-snapshots:purge` en `backend/package.json`;
> - en `backend/scripts`, nada salvo el archivo nuevo `sent-snapshots-purge.ts`;
> - la ruta pública, el composer, el mapper JSON Resume, el head, el sitemap, el CSV de postulaciones, `/summary` ni el Dashboard;
> - los modelos `CuratedProfile`, `ShareLink`, `ProfileView` y `JobPosting` de `schema.prisma`;
> - `frontend/src/app/` ni `frontend/src/features/navigation/`.
>
> Si una tarea parece pedir alguno, se detiene y se consulta al arquitecto.
>
> **Bases:**
> - `portfolio` (la del owner, `localhost:5434`): **ninguna** tarea le escribe ni corre `test:e2e`, migraciones, la purga, `a11y:check`, `manual:capture` o la app contra ella.
> - `portfolio_snapshot_e2e`: base descartable **nueva** en el mismo contenedor, migrada y sembrada con `docs/cv-data.json`, solo para `test:e2e` y la purga (6.3). Se borra al terminar. En PowerShell: `$env:DATABASE_URL = "postgresql://portfolio:portfolio@localhost:5434/portfolio_snapshot_e2e?schema=public"`.
> - `portfolio_snapshot_migrate`: base descartable **nueva** para probar la migración sobre datos existentes (2.2). Se borra al terminar.
> - `portfolio_snapshot_check`: base descartable **nueva**, sembrada con el ejemplo, para la app real (10). Se borra al terminar.
>
> Antes de cada comando que escriba en una base, correr `npm run prisma:status` en `backend/` y confirmar el destino.

## 1. Punto de partida

- [ ] 1.1 Confirmar en la rama lo que describe el Context de `design.md`:
  - 18 migraciones, con la del change 13 última;
  - `APPLICATION_TRANSITIONS` y el orden de `UpdateApplicationUseCase`, con la próxima acción del change 9;
  - `CreateApplicationUseCase` y `RegisterApplicationUseCase` (siempre `DRAFT`);
  - `ApplicationReferenceReader.findJobPosting` con `{ id, title }`;
  - `ExportCuratedProfileResumeForAdminUseCase` y `CuratedProfileNotFoundError extends NotFoundError`;
  - las exportaciones de `CuratedProfileModule`, con `SHARE_LINK_ISSUER`;
  - las tres reglas del change 8 en `test/architecture.spec.ts`;
  - `PurgeAiRunOutputsUseCase` y `scripts/ai-runs-purge.ts`;
  - `ApplicationDialog.tsx` y `ApplicationRowMenu.tsx`.

  Verificar:
  - en `backend/`: `npm run lint`, `npm run typecheck` y `npm run test`;
  - en `frontend/`: `npm run lint`, `npm run typecheck`, `npm test` y `npm run build`;
  - `npm run perf:budget` anotado como referencia;
  - salida en `verification/1.1-punto-de-partida.txt`.

## 2. Esquema y migración (D10)

- [ ] 2.1 `schema.prisma`: `sentSnapshot Json?`, `sentSnapshotAt DateTime?` y `sentSnapshotPurgedAt DateTime?` en `Application`, con los comentarios de D10. Después:
  - `npx prisma migrate dev --create-only --name add_application_sent_snapshot` contra `portfolio_snapshot_e2e` (confirmado antes con `npm run prisma:status`);
  - `npm run prisma:generate`.

  Verificar:
  - `migration.sql` contiene solo un `ALTER TABLE "Application"` con los tres `ADD COLUMN` (`JSONB` y dos `TIMESTAMP(3)`), sin `UPDATE`, `DELETE`, `DROP` ni `CREATE INDEX` (escenario *SQL revisado*);
  - `npm run typecheck` verde.
- [ ] 2.2 Migración sobre datos, en `portfolio_snapshot_migrate`:
  1. aplicar las migraciones **hasta la del change 13**;
  2. crear tres postulaciones con `psql`: una `APPLIED` con perfil, una `REJECTED` y una con `jobPostingId`;
  3. aplicar `npm run prisma:deploy` y comparar las filas.

  Después, `npm run seed` y `npm run seed:verify` sobre una base descartable vacía y migrada.

  Verificar:
  - escenarios *Base con postulaciones* y *Seed sin cambios*;
  - salida en `verification/2.2-migracion.txt`;
  - `portfolio_snapshot_migrate` borrada.

## 3. Puerto del exportador en `curated-profile` (D5)

- [ ] 3.1 Puerto y adaptador:
  - `curated-profile/application/ports/curated-profile-resume-exporter.ts`: `CURATED_PROFILE_RESUME_EXPORTER`, `CuratedProfileResumeExporter`, `ExportedProfileResume` y el tipo `ExportedResumeDocument` (re-export de `JsonResumeOutput`), con el `NotFoundError` base;
  - `curated-profile/infrastructure/adapters/use-case-resume-exporter.ts`, que delega en `ExportCuratedProfileResumeForAdminUseCase` con `baseUrl` de `APP_CONFIG.frontendUrl`;
  - `curated-profile.module.ts` provee y exporta el token.

  Verificar:
  - `use-case-resume-exporter.spec.ts` con el caso de uso mockeado: éxito (`{ slug, document }`) y perfil inexistente (`NotFoundError`, escenario *Perfil inexistente*);
  - `test/architecture.spec.ts` verde sin reglas nuevas (escenario *Solo el puerto*).

## 4. Dominio y aplicación de `application-tracking` (D1 a D4, D6, D12)

- [ ] 4.1 Dominio:
  - `domain/services/sent-snapshot.ts` (puro), con `shouldTakeSentSnapshot(before, after)` y `resolveSentLocale(sentLocale, jobPostingLanguage)`;
  - en la entidad `Application`, `sentSnapshotAt`, `sentSnapshotPurgedAt` y `withSentSnapshotTaken(now)`, que pone `purgedAt` en `null`.

  Verificar:
  - `sent-snapshot.spec.ts` con:
    - alta en `APPLIED` con y sin perfil;
    - alta en `INTERVIEWING`;
    - `DRAFT → APPLIED`, `APPLIED → APPLIED` y `REJECTED → APPLIED` con versión vigente (no) y purgada (sí);
    - `WITHDRAWN → APPLIED` sin versión;
    - idioma elegido, idioma de la vacante (`en`), `language` nulo o `fr` (da `es`);
  - `application.entity.spec.ts` verde.
- [ ] 4.2 Sobre y comparación:
  - `application/services/sent-snapshot-envelope.ts`: `buildSentSnapshotEnvelope` con exactamente `v`, `locale`, `curatedProfileId`, `slug` y `document`, y `parseSentSnapshotEnvelope(unknown)` con narrowing;
  - `application/services/diff-sent-resume.ts`, con las identidades y exclusiones de D6 y las etiquetas de los ítems.

  Verificar:
  - `sent-snapshot-envelope.spec.ts`: claves exactas, sobre con `v: 2` o sin `document` (ausente);
  - `diff-sent-resume.spec.ts` con documentos armados con `toJsonResume` sobre vistas de prueba:
    - *Encabezado cambiado*, *Experiencia quitada*, *Logro editado* y *Solo el orden o la fecha de modificación*;
    - una skill con un `keyword` nuevo;
    - un idioma agregado;
    - el cambio de `startDate`, que se ve como quitado más agregado;
    - secciones ausentes en uno de los dos documentos.
- [ ] 4.3 Casos de uso:
  - `CreateApplicationUseCase` y `UpdateApplicationUseCase` capturan según D1 a D4, después de los vínculos y antes de la única escritura. Con `NotFoundError` del exportador guardan sin versión y registran un `warn`. Cualquier otro error se propaga sin escribir;
  - `findJobPosting` lee también `language`, y se llama solo si hay que capturar y falta `sentLocale`;
  - `GetSentSnapshotUseCase` (nuevo) lee el sobre, exporta lo de hoy del `curatedProfileId` del sobre en su `locale`, arma el diff y resuelve `profile` actual, `profileGone` y los tres 404;
  - el mapper y `ApplicationOutput` suman `sentSnapshot`.

  Verificar, en `application.use-cases.spec.ts` y `get-sent-snapshot.use-case.spec.ts` con repositorio, lector y exportador mockeados:
  - el exportador se llama una vez al entrar en `APPLIED` con perfil y ninguna en los demás casos;
  - `update` recibe el sobre en la misma llamada que el estado;
  - con `NotFoundError` se guarda sin versión;
  - con un error inesperado no se llama a `update`;
  - `sentLocale` inválido da 400 sin escrituras;
  - la lista no pide el documento;
  - `GET` con el perfil borrado da `diff: null` y `profileGone: true`.

## 5. Persistencia y API (D7)

- [ ] 5.1 `prisma-application.repository.ts`:
  - `list`, `findById`, `create` y `update` leen solo `sentSnapshotAt` y `sentSnapshotPurgedAt`; el `select` excluye `sentSnapshot`;
  - `update` y `create` escriben el sobre cuando el caso de uso lo pasa;
  - `findSentSnapshot(id)` lee el sobre.

  DTO y respuestas:
  - `CreateApplicationDto` y `UpdateApplicationDto` con `sentLocale?` (`@IsIn(['es', 'en'])`);
  - `ApplicationResponse` con `sentSnapshot`;
  - `SentSnapshotResponse`, `SentResumeDiffResponse` y el enum de secciones en `docs/`, con `document` declarado con el schema de `resume.json`;
  - la ruta `@Get(':id/sent-snapshot')` con `Cache-Control: private, no-store`.

  Verificar: `npm run lint`, `npm run typecheck` y `npm run test` verdes en `backend/`.
- [ ] 5.2 `test/admin-applications-sent-snapshot.e2e-spec.ts` (nuevo) contra `portfolio_snapshot_e2e`:
  - los escenarios de *Versión enviada al pasar a Postulada*, *Idioma de la versión enviada*, *Una sola versión enviada por postulación*, *Consulta de la versión enviada y su comparación*, *Versión enviada en la respuesta de una postulación* y *Sobre de la versión enviada sin datos de terceros*;
  - para el sobre, un perfil `PROTECTED` y un enlace creados en el test;
  - *Paridad con la ruta del panel* de `json-resume-export`;
  - cada `document` validado con `validateJsonResume`;
  - *Tamaño acotado* (D13), con el `octet_length` del sobre de `all` en `es` y en `en` escrito en la salida y la falla por encima de 64 KB;
  - la latencia del `PATCH` con captura frente a uno sin captura, anotada;
  - 401 sin sesión.

  Cada caso borra en `afterAll` lo que creó y restaura el perfil que edita.

  Verificar:
  - `npm run test:e2e` verde con `DATABASE_URL` apuntando a `portfolio_snapshot_e2e` (confirmado antes con `npm run prisma:status`);
  - los e2e vigentes de postulaciones, registro (change 8), seguimiento (change 9) y JSON Resume siguen verdes;
  - salida en `verification/5.2-e2e.txt` con los tamaños y la latencia.

## 6. Purga (D8, D9)

- [ ] 6.1 Caso de uso y repositorio:
  - `PurgeSentSnapshotsUseCase` con `SENT_SNAPSHOT_RETENTION_DAYS = 180`;
  - `ApplicationRepository.purgeSentSnapshots(cutoff, now, apply)`: sin `apply`, un `count`; con `apply`, un `UPDATE` crudo (`$executeRaw`) sobre `CLOSED_APPLICATION_STATUSES`, `statusChangedAt < cutoff`, `sentSnapshotAt IS NOT NULL` y `sentSnapshotPurgedAt IS NULL`, que pone `sentSnapshot = NULL` y `sentSnapshotPurgedAt = now` sin tocar `updatedAt`.

  Verificar: `purge-sent-snapshots.use-case.spec.ts` con el repositorio mockeado (cutoff exacto a 180 días y `apply` pasado tal cual).
- [ ] 6.2 Comando:
  - `backend/scripts/sent-snapshots-purge.ts`, con la forma de `ai-runs-purge.ts` y los mensajes de D9;
  - `"sent-snapshots:purge": "tsx scripts/sent-snapshots-purge.ts"` en `backend/package.json`.

  Verificar:
  - `test/sent-snapshots-purge.spec.ts` (nuevo), contra `portfolio_snapshot_e2e`, con los escenarios *Simulación*, *Con --apply*, *Activas nunca* e *Idempotente* de *Purga de las versiones enviadas de postulaciones cerradas*. Las fechas se mueven con Prisma en la base descartable, a 181 y 179 días del reloj y a 400 días para la activa;
  - `updatedAt` igual antes y después.
- [ ] 6.3 Corrida real del comando sobre `portfolio_snapshot_e2e`, con datos preparados como en 6.2:
  1. `npm run sent-snapshots:purge`;
  2. `npm run sent-snapshots:purge -- --apply`;
  3. otra vez `npm run sent-snapshots:purge -- --apply`.

  Verificar:
  - código 0 en las tres;
  - la simulación no cambia la base (conteo de `sentSnapshot` no nulo igual antes y después);
  - la primera con `--apply` informa N y la segunda 0;
  - con la base detenida, sale con 1;
  - salida en `verification/6.3-purga.txt`.

## 7. Contrato (D7)

- [ ] 7.1 `npm run openapi:export` en `backend/` y `npm run api:types` en `frontend/`.

  Verificar:
  - el diff de `openapi.json` suma solo `sentSnapshot` en `ApplicationResponse`, `sentLocale` en los dos DTO, la ruta `GET /api/admin/applications/{id}/sent-snapshot` y sus schemas;
  - `api.d.ts` cumple el escenario *Respuesta tipada*;
  - el test de deriva del frontend pasa.

## 8. Frontend (D11)

- [ ] 8.1 `applications/sent-snapshot-labels.ts` (puro): los nombres de las secciones (Encabezado, Experiencia, Educación, Certificaciones, Skills, Idiomas, Proyectos), de los campos (`label` → «titular», `summary` → «resumen», `highlights` → «logros», `keywords` → «tecnologías», etc., y el nombre crudo si no está en la tabla) y `sentSnapshotFileName(slug, locale, takenAt)`.

  Verificar: `sent-snapshot-labels.spec.ts` con cada sección, un campo desconocido y el nombre `ejemplo-backend.en.enviado-2027-01-12.resume.json`.
- [ ] 8.2 `use-applications-api.ts` (`useSentSnapshot(id, { enabled })`) y `SentSnapshotDialog.tsx`, sobre el `Dialog` del kit.

  Verificar: tests con MSW de *Cambios listados*, *Sin cambios*, *Perfil borrado*, *Descarga* (sin otra petición, con el nombre del archivo y el contenido) y *Error* con **Reintentar**.
- [ ] 8.3 `application-form.ts`, `ApplicationDialog.tsx` y `ApplicationRowMenu.tsx`:
  - en el diálogo, **Idioma de lo enviado** y las notas al elegir *Postulada*, más la línea de la versión enviada, purgada o ausente;
  - en el menú de la fila, **Ver versión enviada**.

  Verificar:
  - tests de *Elegir el idioma*, *Automático*, *Sin perfil*, *Purgada* y *Menú de la fila*;
  - la nota de reapertura con versión vigente;
  - los tests vigentes del diálogo y del menú, de los changes 8 y 9, siguen verdes.
- [ ] 8.4 Cierre del código del frontend: `npm run lint`, `npm run typecheck`, `npm test` y `npm run build` en `frontend/`, y `npm run perf:budget`.

  Verificar:
  - el resultado de `perf:budget` es igual al de 1.1, con 0 bytes de diferencia en el arranque público;
  - salida en `verification/8.4-frontend.txt`.

## 9. Auditoría (D14)

- [ ] 9.1 `frontend/scripts/check-a11y.mjs`:
  - `seedApplications` crea la postulación `APPLIED` de prueba con `curatedProfileId` de `ejemplo-backend`, de forma idempotente;
  - la entrada `admin-version-enviada` cuenta las escrituras a `/api/admin/` en el `setup`; en `prepare` abre **Editar** de esa postulación, pulsa **Ver qué cambió** y espera «Enviada el»; exige 0 escrituras y cierra con Escape.

  Verificar: revisión del diff. La corrida va en 10.2.

## 10. App real sobre base descartable

- [ ] 10.1 Preparar `portfolio_snapshot_check`. En `backend/`:
  1. `npm run prisma:deploy`;
  2. `SEED_DISPOSABLE_DB=1 npm run seed:example`;
  3. `npm run admin:bootstrap` con credenciales de prueba generadas para la sesión, no las del owner.

  Después, levantar la API en un puerto libre y la imagen de `frontend/Dockerfile` contra ella.

  Verificar: `npm run prisma:status` muestra `portfolio_snapshot_check`, y `GET /health` responde 200.
- [ ] 10.2 Correr `A11Y_CHECK_DISPOSABLE_DB=1 A11Y_CHECK_PROFILE=ejemplo-backend A11Y_CHECK_ADMIN_EMAIL=… A11Y_CHECK_ADMIN_PASSWORD=… npm run a11y:check -- <base>` contra la app de 10.1.

  Verificar:
  - sale con 0;
  - `admin-version-enviada` figura en los dos viewports con 0 violaciones `serious` o `critical` y 0 escrituras;
  - salida en `verification/10.2-a11y.txt`.
- [ ] 10.3 Recorrer **TC-68** completo en Chrome contra la app de 10.1, con los pasos del manual (11.1), en escritorio y a 375 × 812. La sesión se abre con `fetch('/api/auth/login')`, sin escribir la contraseña en un campo. El paso 8 corre la purga contra `portfolio_snapshot_check`.

  Verificar:
  - transcripción en `verification/10.3-tc68.txt` con:
    - el cuerpo del `PATCH` con `sentLocale: "en"`;
    - el diff con el encabezado y la experiencia;
    - el archivo descargado con el `headline` anterior en inglés;
    - la misma fecha tras reabrir;
    - el aviso sin perfil;
    - la salida de la purga;
  - el diálogo sin desbordar a 375 px y la consola sin errores.

  Si algo difiere del caso, anotar lo observado y corregir el texto del manual.

## 11. Documentación (D9, D15)

- [ ] 11.1 `docs/MANUAL.md`:
  - **TC-68 — Ver la versión enviada de una postulación**, en la sección 3 después de TC-67, con precondición en la base de ejemplo descartable y los pasos y resultados de D15;
  - B15: versión enviada, **Idioma de lo enviado**, el diálogo, la descarga, la retención de 180 días, el aviso de que cambiar la fecha de inicio de una experiencia se ve como quitada y agregada, y los mensajes nuevos en la tabla;
  - la fila de TC-68 en la suite (§ 6).

  Verificar: revisión del diff.
- [ ] 11.2 Capturas con `npm run manual:capture -- <base> --only tc68-version-enviada` (con `MANUAL_CAPTURE_DISPOSABLE_DB=1`) contra la app de 10.1:
  - `capture-manual.mjs` crea *Atlas Demo* en `APPLIED` con perfil;
  - si ya existe sin versión, no la recrea y la captura muestra el aviso. La tarea se detiene en ese caso y se recrea la base;
  - suma `tc68-version-enviada`: abre **Editar** de *Atlas Demo*, luego **Ver qué cambió**, y espera «No cambió nada desde que lo enviaste.».

  Verificar:
  - escenario *Captura reproducible*;
  - la imagen en `docs/manual/`, de 150 KB o menos, con el total en 8 MB o menos.
- [ ] 11.3 `docs/manual/index.html` alineado con `MANUAL.md`: el caso TC-68 con su `article`, el índice lateral, la imagen nueva y B15.

  Verificar: `npm run manual:check` verde en `frontend/`, e `index.html` de 1 MB o menos.
- [ ] 11.4 Operación y despliegue:
  - `CLAUDE.md`, «Comandos esperados», después de `ai-runs:purge`: `npm run sent-snapshots:purge   # vacía la versión enviada de las postulaciones cerradas hace más de 180 días (simulación; \`-- --apply\` escribe)`;
  - `docs/DEPLOY-RAILWAY.md`:
    - paso 3, tabla de migraciones y checklist, de 18 a 19, con `add_application_sent_snapshot` aditiva;
    - en la tabla de operación, la fila mensual de `sent-snapshots:purge`, con efecto 180 días después del primer cierre posterior al deploy;
    - las dos líneas en el bloque de comandos;
  - `docs/DEPLOY-ARCHITECTURE.md` § 10, fila 19;
  - `docs/CHANGELOG.md`, la entrada del change.

  Verificar:
  - revisión del diff;
  - `ls backend/prisma/migrations` coincide con la lista de la guía.
- [ ] 11.5 Al archivar:
  - `docs/backoffice/PROPUESTA-BACKOFFICE.md` § 5 marca la fila 14 como hecha;
  - `CLAUDE.md` § Roadmap suma la línea: `- [x] \`add-sent-profile-snapshot\` — versión enviada de cada postulación: al entrar en \`APPLIED\` con perfil se guarda \`Application.sentSnapshot\` (JSON Resume por el puerto \`CURATED_PROFILE_RESUME_EXPORTER\`, idioma elegido, de la vacante o \`es\`; reabrir conserva la primera), diff por sección en el servidor (\`GET /api/admin/applications/:id/sent-snapshot\`), descarga de lo enviado y \`npm run sent-snapshots:purge\` (180 días desde el cierre, simula por defecto); migración aditiva \`add_application_sent_snapshot\` (archivado AAAA-MM-DD)`.

  Verificar: revisión del diff del archivado.

## 12. Cierre

- [ ] 12.1 Corrida final.
  - En `backend/`: `npm run lint`, `npm run typecheck`, `npm run test`, `npm run cv:lint` (código 0), `npm run test:e2e` (contra `portfolio_snapshot_e2e`) y `npm run openapi:export`, sin diferencias en `openapi.json`.
  - En `frontend/`: `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`, `npm run perf:budget`, `npm run manual:check` y `npm run api:types`, sin diferencias en `api.d.ts`.

  Verificar: todo verde; salida en `verification/12.1-cierre.txt`.
- [ ] 12.2 `npx --no-install openspec validate add-sent-profile-snapshot --strict` y `npx --no-install openspec validate --all --strict`.

  Verificar:
  - sin «Archive would refuse»;
  - sin fallas nuevas respecto de `main` (las de requisitos de más de 500 caracteres ya archivados se reportan aparte);
  - salida en `verification/12.2-validacion.txt`.
- [ ] 12.3 Alcance. `git diff --stat <punta de la rama del change 13> -- frontend/src/test/setup.ts frontend/src/app frontend/src/features/navigation frontend/package.json` vacío.

  Verificar, con una nota en `verification/12.3-alcance.txt`:
  - en `backend/package.json`, solo la línea del script;
  - en `backend/scripts`, solo `sent-snapshots-purge.ts`;
  - en `schema.prisma`, solo las tres columnas y sus comentarios;
  - la base `portfolio` del owner sin escrituras;
  - `portfolio_snapshot_e2e` y `portfolio_snapshot_check` borradas.
