# Tasks — add-application-from-job-posting

> Referencias: `proposal.md`, `design.md` (D1–D16) y los deltas de `specs/`: `application-tracking`, `share-links`, `job-posting-intake`, `curated-profile-builder`, `data-persistence-seed`, `api-contract-types`, `web-accessibility` y `platform-manual`. La evidencia va en `verification/`, como en los changes 1 a 7.
>
> **Precondición.** Tiene que existir la rama del change 7, `add-safe-delete-with-impact`; no hace falta su merge.
> - La rama de este change sale de la **punta de la rama del change 7**. Se comprueba con `git merge-base --is-ancestor <punta de la rama del change 7> HEAD`.
> - El PR va con base `main`, como el resto de la pila.
> - Si la rama del change 7 no existe, no se empieza.
> - Si los changes anteriores ya entraron a `main`, se rebasa sobre `main` antes de abrir el PR.
>
> **Orden:** 1 → 2 → 3 → 4 → 5 → 6 → 7 → 8 → 9 → 10 → 11. Cada grupo de código va en el mismo commit que sus tests. El 10 (docs) puede escribirse en paralelo con el 8, salvo las capturas, que necesitan la app de 9.
>
> **Límites.** No se toca:
> - `backend/scripts` ni `package.json` (sin dependencias nuevas);
> - `frontend/src/test/setup.ts`;
> - la ruta pública, el composer, el head, el sitemap ni el JSON Resume;
> - el módulo `job-posting` en `backend/src`;
> - los modelos `CuratedProfile` y `ShareLink` de `schema.prisma`;
> - `frontend/src/app/` ni `frontend/src/features/navigation/`.
>
> En `backend/prisma` solo cambian `schema.prisma` (D6) y la migración nueva. Si una tarea parece pedir otra cosa, se detiene y se consulta al arquitecto.
>
> **Bases:**
> - `portfolio`, la del owner en `localhost:5434`: **ninguna** tarea le escribe ni corre contra ella `prisma migrate`, `test:e2e`, `a11y:check`, `manual:capture` ni la app.
> - `portfolio_register_migrate`: base descartable **nueva** en el mismo contenedor, para generar y probar la migración (2.1 y 2.2). Se borra al terminar.
> - `portfolio_register_e2e`: base descartable **nueva**, migrada y sembrada con `docs/cv-data.json`, solo para `test:e2e`. Se borra al terminar. En PowerShell: `$env:DATABASE_URL = "postgresql://portfolio:portfolio@localhost:5434/portfolio_register_e2e?schema=public"`.
> - `portfolio_register_check`: base descartable **nueva**, sembrada con el ejemplo, para la app real (9). Se borra al terminar.
>
> Antes de cada comando que escriba en una base, correr `npm run prisma:status` en `backend/` y confirmar el destino.

## 1. Punto de partida

- [x] 1.1 Confirmar en la rama lo que describe el Context de `design.md`:
  - `Application` sin referencia a `JobPosting` y con `shareLinkId @unique`;
  - 15 migraciones, la última `add_ai_foundation`, y ninguna nueva en los changes 1 a 7;
  - `CuratedProfileModule` exporta solo sus tres proveedores;
  - `PrismaApplicationReferenceReader` es de solo lectura;
  - `adminValidationPipe` en el controller de postulaciones;
  - ninguna regla de `application-tracking` en `test/architecture.spec.ts`;
  - `?q=` del change 3 en Postulaciones;
  - el `POST` sin reenvío del change 5;
  - `PostingSummary` y la confirmación de borrado en `JobPostingIntakePage.tsx`.

  Verificar:
  - en `backend/`: `npm run lint`, `npm run typecheck` y `npm run test`, verdes;
  - en `frontend/`: `npm run lint`, `npm run typecheck`, `npm test` y `npm run build`, verdes;
  - `npm run perf:budget`, anotado como referencia;
  - la salida, en `verification/1.1-punto-de-partida.txt`.

## 2. Esquema y migración (D6)

- [x] 2.1 `schema.prisma`:
  - `Application.jobPosting`/`jobPostingId` (`onDelete: SetNull`);
  - `Application.registrationKey String? @unique`;
  - `@@index([jobPostingId])`;
  - `JobPosting.applications Application[]`;
  - el comentario de `JobPosting` actualizado.

  Generar la migración con `npm run prisma:migrate -- --create-only --name add_application_job_posting` contra `portfolio_register_migrate` (vacía, con las 15 migraciones aplicadas).

  Verificar:
  - `migration.sql` contiene solo `ALTER TABLE "Application" ADD COLUMN` (dos columnas), `CREATE UNIQUE INDEX "Application_registrationKey_key"`, `CREATE INDEX "Application_jobPostingId_idx"` y la clave foránea `ON DELETE SET NULL ON UPDATE CASCADE`;
  - no hay `UPDATE`, `DELETE`, `DROP` ni `NOT NULL` sin valor por defecto;
  - `npm run prisma:generate` y `npm run typecheck`, verdes.
- [x] 2.2 Probar la migración sobre datos existentes:
  1. en `portfolio_register_migrate`, revertir al estado anterior (recrear la base y aplicar las 15 migraciones);
  2. crear tres postulaciones con `POST /api/admin/applications` (una con perfil y enlace);
  3. aplicar `npm run prisma:deploy`.

  Verificar:
  - termina sin error y `npm run prisma:status` está al día;
  - las tres filas conservan todos sus campos, con `jobPostingId` y `registrationKey` en `NULL` (consulta con `psql`);
  - `npm run seed` y `npm run seed:verify` sobre otra base vacía dan los mismos conteos que antes;
  - la salida, en `verification/2.2-migracion.txt`.

## 3. Puerto del emisor de enlaces en `curated-profile` (D2)

- [x] 3.1 `curated-profile/application/ports/share-link-issuer.ts` (`SHARE_LINK_ISSUER`, `ShareLinkIssuer`, `IssuedShareLink`, errores base) y `curated-profile/infrastructure/adapters/use-case-share-link-issuer.ts` sobre `CreateShareLinkUseCase`; exportar `SHARE_LINK_ISSUER` en `curated-profile.module.ts`.

  Verificar con `use-case-share-link-issuer.spec.ts` (caso de uso mockeado):
  - éxito → `{ id, code }`;
  - perfil inexistente → `NotFoundError`;
  - etiqueta de 81 caracteres → `ValidationError`;
  - sin código libre → `ConflictError`.

  `npm run test` en `backend/`, verde.

## 4. Dominio y casos de uso de `application-tracking` (D3, D4, D5, D8)

- [x] 4.1 `domain/services/registration-label.ts` (`registrationLabel(company, role)`). Verificar con `registration-label.spec.ts`:
  - el caso normal;
  - exactamente 80 caracteres (sin cortar);
  - 81 (79 más «…»);
  - espacios al borde;
  - un carácter compuesto (emoji) en el corte, sin partirlo.
- [x] 4.2 Puertos:
  - `ApplicationReferenceReader.findJobPosting(id)`;
  - en `ApplicationRepository`: `findByRegistrationKey(key)`, `create` con `jobPostingId` y `registrationKey` (con `RegistrationKeyTakenError` para el índice único), `jobPosting` en `ApplicationWithRefs`, y `update` para asociar el enlace;
  - `domain/errors/registration-key-taken.error.ts`.

  Implementarlos en `prisma-application-reference.reader.ts` (`select { id, title }`, solo lectura) y en `prisma-application.repository.ts` (el `select` de `list` y `findById` suma `jobPosting { id, title }` en la misma consulta).

  Verificar: revisión del diff (Prisma solo en `infrastructure/persistence/`). El comportamiento se prueba en 5.3.
- [x] 4.3 `ApplicationOutput.jobPosting` y el mapper (`build-application-outputs.ts`). Verificar: los specs vigentes del módulo siguen verdes con `jobPosting: null` en los fixtures.
- [x] 4.4 `application/use-cases/register-application.use-case.ts` (`RegisterApplicationUseCase`, un `execute()`, `Result`). Verificar con `register-application.use-case.spec.ts` (repositorio, lector, emisor y reloj mockeados):
  - alta sin enlace;
  - alta con enlace, con el orden crear → emitir → asociar comprobado con el orden de las llamadas;
  - `createShareLink` sin perfil, perfil inexistente y vacante inexistente: `ValidationError` sin ninguna escritura;
  - clave existente: 200 sin `create` ni `issue`;
  - `RegistrationKeyTakenError`: relee y devuelve `created: false`;
  - reanudación: clave existente, sin enlace y con perfil → `issue` y `update`;
  - el emisor falla: `delete` de la postulación creada y el error del emisor;
  - la etiqueta y el portal pasados al emisor.

## 5. API, módulo y arquitectura (D1, D7, D13)

- [x] 5.1 `RegisterApplicationDto`:
  - `@IsUUID('4')` en `registrationKey` y `@IsBoolean()` en `createShareLink`;
  - los mismos topes de forma que `CreateApplicationDto`, más `jobPostingId`;
  - sin `status`, `appliedAt` ni `shareLinkId`.

  `RegisterApplicationResponse` en `docs/`. `@Post('register')` en `admin-application.controller.ts`, con `@Res({ passthrough: true })` y `res.status(created ? 201 : 200)`, como `share-links/linkedin`, y Swagger con 200, 201, 400, 401 y 409. Cableado en `application-tracking.module.ts` (`imports: [AnalyticsModule, CuratedProfileModule]`).

  Verificar:
  - spec de validación del DTO: clave que no es UUID, sin `createShareLink`, con `status` (400 cada uno), cuerpo válido;
  - `npm run lint`, `npm run typecheck` y `npm run test` en `backend/`, verdes.
- [x] 5.2 `test/architecture.spec.ts`: el bloque de D13 con sus tres reglas y un autocontrol por regla (un archivo de prueba temporal que importa `job-posting/…`, otro que importa un caso de uso de `curated-profile`, otro con `.shareLink.create`, y uno que importa el puerto y pasa). Verificar: `npm run test` en `backend/`, verde, y cada autocontrol detecta su violación.
- [x] 5.3 `test/admin-applications-register.e2e-spec.ts` (nuevo), contra `portfolio_register_e2e`:
  - los escenarios de *Registro de una postulación en un paso*, *Registro idempotente* (incluida la **carrera** con dos `POST` en paralelo y la reanudación, preparada con una fila insertada por el repositorio) y *Vínculo de la postulación con su vacante* (borrar la vacante; la purga, con `textPurgeAt` vencido desde el test y una lectura de `GET /api/admin/job-postings` que dispara la purga perezosa; el alta manual con `jobPostingId` → 400);
  - borrar el perfil (la postulación queda sin perfil ni enlace);
  - el cuerpo de `GET /api/curated-profiles/:slug` idéntico antes y después.

  Las vacantes se crean por texto pegado (`POST /api/admin/job-postings` con `text`), sin red. Cada caso limpia lo que crea.

  Verificar:
  - `npm run test:e2e` verde, con `DATABASE_URL` apuntando a `portfolio_register_e2e` (confirmado antes con `npm run prisma:status`);
  - `admin-applications.e2e-spec.ts` y `share-links-admin.e2e-spec.ts` siguen verdes;
  - la salida, en `verification/5.3-e2e.txt`.
- [x] 5.4 `npm run openapi:export` en `backend/` y `npm run api:types` en `frontend/`. Verificar:
  - el diff de `openapi.json` suma solo la operación `register`, `RegisterApplicationDto`, `RegisterApplicationResponse` y `jobPosting` en la respuesta de una postulación;
  - `paths['/api/admin/applications/register']` tiene solo `post`;
  - el test de deriva del frontend pasa.

## 6. Precarga y diálogo (D10, D11, D12)

- [x] 6.1 `applications/registration-prefill.ts` (puro): `prefillFromJobPosting(posting)`, `portalFromSource(source)` y `prefillFromProfile(id, profiles)`. Verificar con `registration-prefill.spec.ts`:
  - las cinco fuentes;
  - `applyUrl` antes que `sourceUrl`;
  - sin empresa → vacío;
  - perfil inexistente → sin perfil.
- [x] 6.2 `application-form.ts`: los mensajes nuevos, como constantes literales:
  - «No encontramos esa vacante: completá los datos a mano.»
  - «Ese perfil ya no existe. Elegí otro.»
  - «Esa vacante ya no existe. Registrá la postulación sin ella.»
  - «No se pudo crear el enlace. Intentá de nuevo.»
  - «Copiamos el enlace al portapapeles.»
  - «No se pudo copiar: usá Copiar enlace.»
  - «Empieza como Por postular: copiá el enlace, postulate y cambiá el estado.»

  En `use-applications-api.ts`, `useRegisterApplication` (sin reintentos; invalida la lista y el resumen). Verificar: `application-form.spec.ts` sigue verde, y un test del hook con MSW comprueba 201 y 200 con la misma clave.
- [x] 6.3 `ApplicationDialog.tsx`:
  - modo alta con la casilla «Crear enlace de seguimiento»;
  - el Estado fijo con su nota;
  - el selector Enlace oculto con la casilla;
  - `registrationKey` por apertura (`crypto.randomUUID()` en un `useState` inicializado al montar);
  - el paso «Listo» con el campo de solo lectura, **Copiar enlace** y el `role="status"`;
  - los avisos de perfil privado o archivado;
  - «Registrada desde la vacante…» al editar.

  Verificar con `ApplicationDialog.test.tsx`: los escenarios de *Diálogo de alta precargado desde la URL* (*Casilla según el perfil*, *Nueva postulación como antes*, *Misma clave en el reintento*) y de *Enlace listo para copiar al registrar* (*Copia automática*, *El portapapeles falla*, *Perfil privado*, *Error de negocio*, *Vacante en la edición*), con `navigator.clipboard` simulado en el test, sin tocar `setup.ts`.
- [x] 6.4 `ApplicationsPage.tsx`:
  - lectura de `?nueva=1&vacante=&perfil=` con `useJobPosting`;
  - limpieza con `replace`, que conserva `estado` y `q`;
  - el paso «Listo» en lugar del toast cuando hay enlace.

  Verificar con `ApplicationsPage.test.tsx`: *Desde una vacante de Lever*, *Vacante inexistente* y *Limpieza de la URL*; recargar con `?nueva=1` reabre el diálogo sin escrituras; los tests de los changes 3 y 5 siguen verdes.

## 7. Entradas (D9, D12)

- [x] 7.1 `JobPostingIntakePage.tsx`: **Registrar postulación** en `PostingSummary` (`<Link>`) y el texto nuevo de la confirmación de borrado. Verificar con `JobPostingIntakePage.test.tsx`: *Ir a registrar* (navega sin `POST`) y el texto de *Borrar con postulaciones*; los tests vigentes siguen verdes.
- [x] 7.2 `ProfileBuilderPage.tsx`: **Registrar postulación** en Publicación, junto a `ShareLinksPanel`; deshabilitado y con su descripción sin perfil guardado. Verificar con `ProfileBuilderPage.test.tsx`: *Perfil guardado*, *Perfil nuevo* y *Cambios sin guardar*; los tests de los changes 1 y 4 siguen verdes.
- [x] 7.3 Cierre del código del frontend: `npm run lint`, `npm run typecheck`, `npm test` y `npm run build` en `frontend/`, y `npm run perf:budget` igual al de 1.1. Verificar: la salida en `verification/7.3-frontend.txt`, con la diferencia de `perf:budget` (se esperan 0 bytes en el arranque público, porque todo vive en el chunk del panel).

## 8. Auditoría (D15)

- [x] 8.1 `frontend/scripts/check-a11y.mjs`: entrada `admin-registrar-postulacion`.
  - Resuelve el `id` del perfil de `A11Y_CHECK_PROFILE` con `GET /api/admin/curated-profiles`.
  - Navega a `/admin/postulaciones?nueva=1&perfil={id}` y espera el `dialog` con la casilla marcada en 5 s.
  - El `setup` cuenta `POST`, `PATCH`, `PUT` y `DELETE` a `/api/admin/` y exige 0.
  - Al terminar, cierra con Escape.

  Verificar: revisión del diff. La corrida va en 9.2.

## 9. App real sobre base descartable

- [ ] 9.1 Preparar `portfolio_register_check`. En `backend/`: `npm run prisma:deploy` (16 migraciones), `SEED_DISPOSABLE_DB=1 npm run seed:example` y `npm run admin:bootstrap` con credenciales de prueba generadas para la sesión (no las del owner). Levantar la API en un puerto libre y la imagen de `frontend/Dockerfile` contra ella. Verificar: `npm run prisma:status` muestra `portfolio_register_check`; `GET /health` responde 200.
- [ ] 9.2 Correr `A11Y_CHECK_DISPOSABLE_DB=1 A11Y_CHECK_PROFILE=ejemplo-backend A11Y_CHECK_ADMIN_EMAIL=… A11Y_CHECK_ADMIN_PASSWORD=… npm run a11y:check -- <base>` contra la app de 9.1. Verificar:
  - sale con 0;
  - `admin-registrar-postulacion` figura en los dos viewports con 0 `serious`/`critical` y 0 escrituras;
  - `admin-postulaciones` sigue sin violaciones bloqueantes;
  - la salida, en `verification/9.2-a11y.txt`.
- [ ] 9.3 Recorrer **TC-62** completo en Chrome (los pasos del manual, 10.1) contra la app de 9.1, en escritorio y a 375 × 812. La sesión se abre con `fetch('/api/auth/login')`, sin escribir la contraseña en un campo, y la vacante se importa por texto pegado.

  Verificar en `verification/9.3-tc62.txt`:
  - la transcripción con cada petición: un solo `POST …/register` y, con un doble clic forzado, una sola fila y un solo enlace;
  - la URL copiada;
  - «Abierto el…» después de abrir el enlace en una ventana privada;
  - la vacante en la edición;
  - el borrado de la vacante sin perder la postulación;
  - la entrada desde Publicación;
  - el diálogo y el paso «Listo» sin desbordar a 375 px;
  - la consola sin errores.

  Si algo difiere del caso, anotar lo observado y corregir el texto del manual.

## 10. Documentación

- [x] 10.1 `docs/MANUAL.md`:
  - **TC-62 — Registrar la postulación desde la vacante** en la sección 3, después de TC-61, con la precondición de la base de ejemplo descartable y los pasos y resultados de D16;
  - B12: **Registrar postulación** en Publicación;
  - B15: `?nueva=1`, la casilla, el estado fijo, el paso «Listo», los mensajes literales de 6.2 y la vacante en la edición;
  - B17: **Registrar postulación** y el texto de borrado;
  - la fila de TC-62 en la suite (§ 6).

  Verificar: revisión del diff.
- [x] 10.2 Capturas con `npm run manual:capture -- <base> --only tc62-registrar-postulacion,<captura de B15>` (con `MANUAL_CAPTURE_DISPOSABLE_DB=1`) contra la app de 9.1. `capture-manual.mjs` suma `tc62-registrar-postulacion`: `/admin/postulaciones?nueva=1&perfil={id de ejemplo-backend}`, `sesion: true`, el diálogo con la casilla marcada y sin **Registrar**.

  Verificar:
  - las imágenes en `docs/manual/`, cada una de 150 KB o menos y el total de 8 MB o menos;
  - sin postulaciones ni enlaces nuevos en la base después de la captura.
- [x] 10.3 `docs/manual/index.html` alineado con `MANUAL.md`: el `article` de TC-62, el índice lateral, la imagen nueva y las pantallas B actualizadas. Verificar: `npm run manual:check` verde en `frontend/` e `index.html` de 1 MB o menos.
- [x] 10.4 Documentación de deploy y registro del change:
  - `docs/DEPLOY-RAILWAY.md`: la lista de migraciones del paso 3 y su fila del checklist pasan de 15 a 16, con `add_application_job_posting` al final;
  - `docs/DEPLOY-ARCHITECTURE.md` § 10: una fila de la migración, marcada como aditiva;
  - `docs/CHANGELOG.md`: la entrada del change;
  - `docs/backoffice/PROPUESTA-BACKOFFICE.md` § 5: la fila 8 marcada como hecha.

  Verificar: revisión del diff y `ls backend/prisma/migrations` coincide con la lista.
- [ ] 10.5 Al archivar, `CLAUDE.md` § Roadmap suma la línea: `- [x] \`add-application-from-job-posting\` — «Registrar postulación» desde la vacante y desde Publicación: \`POST /api/admin/applications/register\` (\`RegisterApplicationUseCase\`) crea la postulación \`DRAFT\` y su enlace de seguimiento por el puerto \`SHARE_LINK_ISSUER\` de \`curated-profile\`, idempotente por \`registrationKey\` y con compensación; \`Application.jobPostingId\` (\`SetNull\`) en la migración aditiva \`add_application_job_posting\`; diálogo precargado con \`?nueva=1&vacante=&perfil=\` y enlace listo para copiar (archivado AAAA-MM-DD)`. Verificar: revisión del diff del archivado.

## 11. Cierre

- [x] 11.1 Corrida completa:
  - `backend/`: `npm run lint`, `npm run typecheck`, `npm run test` (unitarios y `test/architecture.spec.ts`), `npm run test:e2e` (contra `portfolio_register_e2e`) y `npm run openapi:export`, sin diferencias en `openapi.json`;
  - `frontend/`: `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`, `npm run perf:budget`, `npm run manual:check` y `npm run api:types`, sin diferencias en `api.d.ts`.

  Verificar: todo verde; la salida, en `verification/11.1-cierre.txt`.
- [x] 11.2 `npx --no-install openspec validate add-application-from-job-posting --strict` y `npx --no-install openspec validate --all --strict`, sin «Archive would refuse» y sin fallas nuevas respecto de `main`. Las fallas por requisitos ya archivados de más de 500 caracteres se reportan aparte. Verificar: la salida, en `verification/11.2-validacion.txt`.
- [x] 11.3 Comprobaciones de alcance:
  - `git diff --stat <punta de la rama del change 7> -- backend/scripts backend/src/modules/job-posting frontend/src/test/setup.ts frontend/src/app frontend/src/features/navigation frontend/package.json backend/package.json` vacío;
  - el diff de `backend/prisma` contiene solo `schema.prisma` y la carpeta de la migración nueva;
  - el diff de `schema.prisma` no toca `CuratedProfile` ni `ShareLink`;
  - la base `portfolio` del owner sin escrituras;
  - `portfolio_register_migrate`, `portfolio_register_e2e` y `portfolio_register_check`, borradas.

  Verificar: nota en `verification/11.3-alcance.txt`.
