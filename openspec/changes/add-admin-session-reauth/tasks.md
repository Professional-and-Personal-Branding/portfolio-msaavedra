# Tasks — add-admin-session-reauth

> Referencias: `proposal.md`, `design.md` (D1 a D11) y los deltas de `specs/`: `admin-authentication`, `admin-backoffice-shell`, `curated-profile-builder`, `api-contract-types`, `web-accessibility` y `platform-manual`. La evidencia va en `verification/`, como en los changes 1 a 4.
>
> **Precondición: existe la rama del change 4**, `add-builder-action-bar-and-preview-modes`, con `StickyActionBar` en el constructor, `SaveShortcutProvider` y el candado de guardado en vuelo. No hace falta que esté fusionada.
> - La rama de este change sale de la **punta de la rama del change 4**: `git merge-base --is-ancestor <punta de la rama del change 4> HEAD` lo confirma.
> - El PR va con base `main`, como el resto de la pila.
> - Si la rama del change 4 no existe, o no tiene `shared/save-shortcut.tsx`, no se empieza.
> - Antes de abrir el PR, si el change 4 ya entró a `main`, se rebasa sobre `main`.
> - Por la P1 = A, este change conviene fusionarlo después del deploy 1.0.0.
>
> **Orden:** 1 → 2 → 3 → 4 → 5 → 6 → 7 → 8 → 9 → 10.
> - El backend (2 y 3) va antes que el frontend, porque el contrato se regenera en 3.
> - Cada grupo de código va en el mismo commit que sus tests.
> - La documentación (9) puede escribirse en paralelo con 6 y 7, salvo las capturas, que necesitan la app de 8.
>
> **Fuera de alcance:**
> - No se tocan `frontend/src/test/setup.ts`, `frontend/src/app/query-client.ts`, `frontend/src/app/providers.tsx`, `backend/prisma`, `backend/scripts` ni `package.json`.
> - Si una tarea parece pedir un cambio en alguno de ellos, se detiene y se consulta al arquitecto.
> - Tampoco se agrega `/api/auth/refresh` ni ninguna renovación sin contraseña (P2 = B).
>
> **Bases:**
> - **`portfolio`** (la del owner, `localhost:5434`): **ninguna** tarea le escribe. Tampoco se corren contra ella `test:e2e`, `a11y:check`, `manual:capture` ni la app.
> - **`portfolio_session_reauth_e2e`**: base descartable **nueva** en el mismo contenedor, migrada y sembrada con `docs/cv-data.json`, como la del job `backend-e2e`. Es para `test:e2e` (2.6) y se borra al terminar. En PowerShell: `$env:DATABASE_URL = "postgresql://portfolio:portfolio@localhost:5434/portfolio_session_reauth_e2e?schema=public"`.
> - **`portfolio_session_reauth_check`**: base descartable **nueva**, sembrada con el ejemplo. Es para la app real (8) y se borra al terminar.
> - Antes de cada comando que escriba en una base, correr `npm run prisma:status` en `backend/` y confirmar el destino.

## 1. Punto de partida

- [x] 1.1 Confirmar en la rama lo que describe el Context de `design.md`:
  - `GET /api/auth/me` devuelve tres claves.
  - `GetCurrentAdminUseCase.execute({ id, sessionVersion })`.
  - `JwtPayload` con `exp?`.
  - `useLogin` siembra `/me` con `data.user`.
  - `RequireSession` redirige ante cualquier 401.
  - `notifyError` muestra «Unauthorized».
  - 13 `PATCH` y 2 `PUT` en el panel.
  - El change 4 con `SaveShortcutProvider` y su regla de `alertdialog`.

  Verificar: `npm run lint`, `npm run typecheck` y `npm test` verdes en `backend/` y `frontend/`, más `npm run build` en `frontend/`, y `npm run perf:budget` anotado como referencia. Salida en `verification/1.1-punto-de-partida.txt`, con los conteos de `grep`.

## 2. Backend: `expiresAt` en `/me` (D1, D2, D7)

- [x] 2.1 `domain/services/session-expiry.ts` con `parseSessionExpiry(exp: unknown): Date | null`: un entero > 0 en segundos da un `Date`; si no, `null`. Va sin imports de Nest, Prisma ni `jsonwebtoken`.

  Verificar: `session-expiry.spec.ts` cubre `1767000000` → `2025-12-29T09:20:00.000Z`, más `undefined`, `null`, `'1767000000'`, `1.5`, `0`, `-1`, `NaN` e `Infinity` → `null`. `test/architecture.spec.ts` sigue verde.
- [x] 2.2 `GetCurrentAdminUseCase.execute({ id, sessionVersion, expiresAt })`:
  - Con `parseSessionExpiry(expiresAt) === null`, devuelve `SessionRevokedError`.
  - Si no, suma `sessionExpiresAt` a `AuthenticatedAdmin`.
  - `CurrentAdminOutput` y `toCurrentAdminOutput` van en `application/`.

  Verificar: `auth.use-cases.spec.ts`, con el repositorio mockeado, cubre una sesión válida con `sessionExpiresAt`, *Token sin caducidad* (`expiresAt: undefined` → error, sin cambiar el veredicto por `sv`), `sv` distinto y admin borrado. `admin-user.mapper.spec.ts` comprueba que `toCurrentAdminOutput` da exactamente `{ id, email, name, expiresAt }` con `toEqual` y sin `sessionVersion`.
- [x] 2.3 `JwtStrategy.validate` y `JwtAdminSessionVerifier.isAdminSession` pasan `payload.exp`.

  Verificar: `jwt.strategy.spec.ts` comprueba que un payload sin `exp` da `UnauthorizedException` y que uno con `exp` deja `sessionExpiresAt` en `req.user`. `jwt-admin-session-verifier.spec.ts` comprueba que un token firmado sin `exp` da `false`.
- [x] 2.4 `AuthController.me` devuelve `toCurrentAdminOutput(admin)`. `docs/auth.response.ts` suma `CurrentAdminResponse extends AdminResponse`, con `expiresAt` (`format: 'date-time'`, requerido y con ejemplo). `@ApiOkResponse({ type: CurrentAdminResponse })` lleva una descripción que dice que el valor es el `exp` del token y que no prolonga la sesión. `LoginResponse.user` sigue en `AdminResponse`.

  Verificar: `npm run typecheck` y una revisión del diff: el controller no arma el objeto a mano.
- [x] 2.5 e2e:
  - `auth.e2e-spec.ts` pasa el caso de `/me` a cuatro claves y suma *Token sin caducidad* (`/me` y `GET /api/admin/experiences`).
  - `admin-password.e2e-spec.ts` ajusta *La sesión que cambió sigue* y suma *Cambiar la contraseña trae un vencimiento nuevo*.
  - Nuevo `test/session-reauth.e2e-spec.ts`, con administradores propios (`reauth-e2e-*`, creados y borrados ahí) y un perfil propio. Cubre:
    - *Vencimiento desde la cookie*, *Header con prioridad*, *Solo esas cuatro claves*, *Consultar no prolonga* y *Sin ruta de renovación*.
    - *PATCH con la cookie vencida* y *POST con la cookie vencida*, con tokens con `exp` vencido firmados con `JWT_SECRET`.
    - *Reintento del PATCH después de volver a entrar* y *Un POST repetido duplica*.

  Verificar: revisión del diff. La corrida va en 2.6.
- [x] 2.6 En `backend/`, contra **`portfolio_session_reauth_e2e`**:
  - Crear la base y correr `npm run prisma:deploy`, `npm run seed` (base vacía) y `npm run build`.
  - Después correr `npm run lint`, `npm run typecheck`, `npm test` y `npm run test:e2e`.

  Verificar: `npm run prisma:status` muestra `portfolio_session_reauth_e2e` antes de la siembra. Todo queda verde y la salida va en `verification/2.6-backend.txt`. La base `portfolio` del owner no se tocó: se compara el `count` de `AdminUser` y `CuratedProfile` antes y después.

## 3. Contrato (D3)

- [x] 3.1 `npm run openapi:export` en `backend/` y `npm run api:types` en `frontend/`.

  Verificar: el diff de `openapi.json` suma solo `CurrentAdminResponse` y la referencia de `/api/auth/me`, y `AdminResponse` no cambia. Correr `api:types` dos veces no deja diferencias. `api-types.spec.ts` (deriva) queda verde, y `paths` bajo `/api/auth/` son solo `login`, `logout`, `me` y `password`.

## 4. Frontend: store, middleware y sesión (D4, D6, D9)

- [x] 4.1 `auth/reauth-store.ts` (Zustand, chunk del panel) con `hadSession`, `adminId`, `email`, `status`, `reason`, la promesa compartida (`waitForReauth`, `resolveReauth`, `cancelReauth`), `skipped` (`noteSkipped` y `consumeSkipped`) y `requestDraftSnapshot`.

  Verificar: `reauth-store.spec.ts` cubre dos esperas que comparten la misma promesa, que cancelar rechaza a todas, que `consumeSkipped` vuelve a 0 y que una espera después de resolver crea una promesa nueva.
- [x] 4.2 `auth/reauth-middleware.ts` con `installReauthMiddleware()` (idempotente, `api.use`), importado por `BackofficeApp.tsx`. Hace el clon en `onRequest` (solo `PATCH` y `PUT` a `/api/admin/`, en un `WeakMap`) y la lógica de D6 en `onResponse`.

  Verificar: `reauth-middleware.spec.ts`, con MSW y el `api` real, cubre:
  - Un `PATCH` con 401 espera, se reenvía una vez y resuelve con el 200.
  - Un `PUT` lo mismo.
  - Un `POST` y un `DELETE` con 401 no se reenvían y suman `skipped`.
  - Los dos `preview` no suman.
  - Un `GET` con 401 pasa tal cual.
  - `/api/auth/password` con 401 no abre nada.
  - Cancelar devuelve el 401 original.
  - Un reenvío con 401 no vuelve a esperar.
  - Sin `hadSession`, no se espera.
  - Instalar dos veces no duplica el reenvío.

  El conteo exacto de peticiones por método se comprueba con los handlers de MSW.
- [x] 4.3 `auth/use-session.ts`:
  - Tipo `CurrentAdminResponse`.
  - `useLogin` invalida `['auth','me']` en lugar de sembrar `data.user`.
  - `useChangePassword` invalida `/me` al terminar bien.
  - `useLogout` vacía el store de reautenticación y el de borradores.
  - `shared/use-admin-api.ts`: `notifyError` no muestra nada ante un 401.
  - `frontend/src/test/fixtures/admin.ts` y `frontend/src/test/msw-admin.ts` devuelven `expiresAt`.

  Verificar: `LoginPage.test.tsx`, `AccountPage.test.tsx` y `ProfileBuilderPage.test.tsx` siguen verdes con el fixture nuevo. Un test de `notifyError` comprueba que un `HttpError(401)` no llama a `toast.error` y que un 409 sí. *Sin almacenamiento del token* sigue verde.
- [x] 4.4 `auth/use-session-expiry.ts` y `auth/SessionExpiryNotice.tsx`, montados en `AdminLayout`.

  Verificar: `use-session-expiry.test.tsx`, con temporizadores falsos y la hora del sistema fijada, cubre los escenarios de *Aviso de sesión por vencer*:
  - *Cinco minutos antes*, *Con tiempo de sobra* (sin peticiones extra) y *Llega el vencimiento* (un solo `GET /api/auth/me`).
  - *Pestaña en segundo plano* (`visibilitychange`), *Cambio de contraseña* y *API sin expiresAt*.
  - El troceo de una demora mayor que 2³¹−1 ms.

  La hora va en `HH:MM` y no hay cuenta regresiva: el texto no cambia entre dos ticks de 1 s.

## 5. Frontend: diálogo y rutas protegidas (D4, D5)

- [x] 5.1 `auth/ReauthDialog.tsx` (`AlertDialog`) con los modos `expired` y `renew`, el email en solo lectura, el foco en la contraseña, Escape bloqueado en `expired`, los mensajes de 401 y 429, el chequeo de `user.id`, la contraseña vaciada al cerrar y el mensaje de acciones sin completar en `role="status"`.

  Verificar: `ReauthDialog.test.tsx` cubre los escenarios de *Reautenticación en el lugar*: *Volver a entrar*, *Contraseña incorrecta*, *Demasiados intentos*, *Escape no cierra*, *Ir al login*, *Otra pestaña renovó la sesión*, *Otro administrador* y *Sin almacenamiento*. También cubre *Cancelar la renovación* y el texto en singular y en plural de las acciones sin completar.
- [x] 5.2 `auth/RequireSession.tsx`:
  - Con `hadSession`, un 401 no redirige y monta el diálogo.
  - Sin `hadSession`, se comporta como hoy.
  - Un 200 de `/me` marca `hadSession` con `adminId` y `email`.

  Verificar: `RequireSession.test.tsx` cubre *Sesión válida tras recargar*, *Sin sesión*, *Sesión caducada durante el uso* (la pantalla con un campo escrito sigue montada y con el mismo valor) y *Recargar con la sesión vencida*.
- [x] 5.3 Integración con el change 4.

  Verificar: un test en `ProfileBuilderPage.test.tsx` cubre *Guardar un perfil con la sesión vencida* (dos `PATCH`, «Perfil guardado» y la barra limpia), *Guardando mientras espera* y *El atajo no guarda con el diálogo abierto*. Otro test en `PortadaPage.test.tsx` cubre *PUT de la Portada*. Uno en `ShareLinks.test.tsx` cubre *Un POST se vuelve a ofrecer* (un solo `POST`, «1 acción no se completó» y el botón disponible). Uno en `ExperiencesPage.test.tsx` cubre *Un DELETE no se reintenta*. *Ir al login con un PATCH en espera* va en el test del constructor.

## 6. Frontend: borrador recuperable (D8)

- [x] 6.1 `curated-profiles/draft-recovery-store.ts` y su uso en `ProfileEditor`: copia solo si `dirty` al recibir `requestDraftSnapshot`, aviso **Recuperar / Descartar** encima de las pestañas, aviso extra si cambió el `updatedAt`, y borrado al recuperar, descartar, guardar con éxito o cerrar sesión.

  Verificar: `draft-recovery-store.spec.ts` y casos en `ProfileBuilderPage.test.tsx` con los escenarios de *Borrador recuperable después del vencimiento de la sesión*: *Recuperar*, *Descartar*, *El perfil cambió después*, *Sin cambios no hay copia*, *Volver a entrar desde el diálogo no necesita copia*, *Cerrar sesión borra la copia*, *Guardar borra la copia* y *Sin almacenamiento del navegador* (con `vi.spyOn(Storage.prototype, 'setItem')` sin llamadas). *La copia no sobrevive a una recarga* se verifica en 8.3. Los tests vigentes de *Aviso antes de descartar un borrador sin guardar* y *El fin de la sesión no se bloquea* siguen verdes sin cambios.
- [x] 6.2 Cierre del código del frontend: en `frontend/`, `npm run lint`, `npm run typecheck`, `npm test`, `npm run build` y `npm run perf:budget`.

  Verificar: todo verde. El arranque público no cambia respecto de 1.1: los módulos nuevos están en el chunk del panel. La salida va en `verification/6.2-frontend.txt` con la diferencia de `perf:budget`.

## 7. Auditoría (D10)

- [x] 7.1 `frontend/scripts/check-a11y.mjs`: entrada `admin-sesion-por-vencer` en `ERROR_ENTRIES`, en las dos pasadas.
  - `setup` intercepta solo `GET /api/auth/me`: pide la respuesta real y devuelve el mismo cuerpo con `expiresAt` en ahora + 4 min. También cuenta los `POST /api/auth/login`.
  - `prepare` espera la franja, corre axe, pulsa **Renovar sesión**, espera el `alertdialog` con la contraseña enfocada y corre axe otra vez. Exige 0 logins.

  Verificar: revisión del diff. La corrida va en 8.2.

## 8. App real sobre base descartable

- [x] 8.1 Preparar `portfolio_session_reauth_check`:
  - En `backend/`, correr `npm run prisma:deploy`, `SEED_DISPOSABLE_DB=1 npm run seed:example` y `npm run admin:bootstrap`, con credenciales de prueba generadas para la sesión (no las del owner).
  - Levantar la API en un puerto libre con `JWT_EXPIRES_IN=7m`, y la imagen de `frontend/Dockerfile` contra ella.

  Verificar: `npm run prisma:status` muestra `portfolio_session_reauth_check` y `GET /health` responde 200.
- [x] 8.2 Correr `A11Y_CHECK_DISPOSABLE_DB=1 A11Y_CHECK_PROFILE=ejemplo-backend A11Y_CHECK_ADMIN_EMAIL=… A11Y_CHECK_ADMIN_PASSWORD=… npm run a11y:check -- <base>` contra la app de 8.1, ya con `JWT_EXPIRES_IN=1d` (reiniciar la API).

  Verificar: sale con 0. `admin-sesion-por-vencer` figura en los dos viewports con 0 `serious` y 0 `critical`, y con 0 logins. `admin-login`, `admin-login-error`, `admin-builder` y las entradas de los changes 1 a 4 siguen sin violaciones bloqueantes. La salida va en `verification/8.2-a11y.txt`.
- [x] 8.3 Recorrer **TC-59** completo en Chrome (pasos del manual, 9.1) contra la app de 8.1 con `JWT_EXPIRES_IN=7m`. La sesión se abre por `fetch('/api/auth/login')` cuando el paso no pide usar el diálogo. En los pasos del diálogo se usa la contraseña de prueba de 8.1, nunca la del owner.

  Verificar: transcripción en `verification/8.3-tc59.txt` con:
  - La hora de la franja.
  - Las peticiones de cada paso (dos `PATCH`, un `POST` sin reenvío, ningún `/api/auth/refresh`).
  - El cuerpo de `/me` (cuatro claves).
  - El aviso **Recuperar** después de **Ir al login**, y su ausencia después de recargar (*La copia no sobrevive a una recarga*).
  - El cierre del diálogo al volver de otra pestaña.
  - `localStorage` y `sessionStorage` vacíos.
  - La consola sin errores.

  Si algo difiere del caso, se anota lo observado y se corrige el texto del manual.

## 9. Documentación

- [x] 9.1 `docs/MANUAL.md`:
  - **TC-59 — Volver a entrar sin perder lo que estaba editando** 🔍 en la sección 3, después de TC-58. La precondición es la base de ejemplo descartable con `JWT_EXPIRES_IN=7m`; los pasos son los de D11.
  - B1: el diálogo, Escape y el límite compartido con el login.
  - B9: **Recuperar / Descartar**.
  - B14: cambiar la contraseña reprograma el aviso.
  - § 8: la fila «Venció la sesión mientras editaba».
  - Glosario: «reautenticación».
  - § 6: la fila de TC-59 en la suite.

  Verificar: revisión del diff. El texto dice que no hay renovación sin contraseña y que una recarga pierde la copia.
- [x] 9.2 Capturas con `npm run manual:capture -- <base> --only tc59-sesion-por-vencer,tc59-reautenticar` (con `MANUAL_CAPTURE_DISPOSABLE_DB=1`) contra la app de 8.1. `capture-manual.mjs` suma las dos entradas con la interceptación de `/me` de D10. Si el script no admite `setup`, se le agrega el mismo gancho que en `check-a11y.mjs`.

  Verificar: las dos imágenes están en `docs/manual/`, cada una pesa 150 KB o menos y el total no pasa de 8 MB. No sale ningún `POST /api/auth/login` durante la captura.
- [x] 9.3 `docs/manual/index.html` alineado con `MANUAL.md`: TC-59 con su `article`, el índice lateral, las imágenes nuevas y las pantallas B actualizadas.

  Verificar: `npm run manual:check` verde en `frontend/` e `index.html` de 1 MB o menos.
- [x] 9.4 `docs/CHANGELOG.md` (entrada del change) y `docs/backoffice/PROPUESTA-BACKOFFICE.md` § 5 (fila 5 marcada como hecha).

  Verificar: revisión del diff.
- [ ] 9.5 Al archivar, la § Roadmap de `CLAUDE.md` suma esta línea: `- [x] \`add-admin-session-reauth\` — reautenticación en el lugar: con la sesión vencida, un \`alertdialog\` sin desmontar la pantalla; se reenvían una vez solo los \`PATCH\` y \`PUT\` (los \`POST\` y \`DELETE\` se vuelven a ofrecer), copia del borrador del constructor en memoria y aviso «vence a las HH:MM» con \`expiresAt\` en \`GET /api/auth/me\` (solo ese campo; sin renovación deslizante ni \`/api/auth/refresh\`; un token sin \`exp\` se rechaza) (archivado AAAA-MM-DD)`. La sección «Decisiones tomadas» suma a la viñeta del backoffice: «Una sesión vencida abre la reautenticación en el lugar; solo `PATCH` y `PUT` se reenvían (change `add-admin-session-reauth`)».

  Verificar: revisión del diff del archivado.

## 10. Cierre

- [x] 10.1 Correr de nuevo todos los checks:
  - `backend/`: `npm run lint`, `npm run typecheck`, `npm test`, `npm run test:e2e` contra `portfolio_session_reauth_e2e` y `npm run openapi:export`, sin diferencias en `openapi.json`.
  - `frontend/`: `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`, `npm run perf:budget`, `npm run manual:check` y `npm run api:types`, sin diferencias en `api.d.ts`.

  Verificar: todo verde. La salida va en `verification/10.1-cierre.txt`.
- [x] 10.2 Validar:
  - `npx --no-install openspec validate add-admin-session-reauth --strict` y `npx --no-install openspec validate --all --strict`, sin «Archive would refuse» y sin fallas nuevas respecto de `main`. Las de requisitos de más de 500 caracteres ya archivados se reportan aparte.
  - Al archivar, confirmar que *Token JWT con caducidad*, *Revocación de sesiones por versión* y *Rutas protegidas y restauración de sesión* siguen existiendo con ese nombre exacto en `openspec/specs/`: ningún change anterior de la pila los renombró.

  Verificar: salida en `verification/10.2-validacion.txt`.
- [x] 10.3 Comprobar el alcance:
  - `git diff --stat <punta de la rama del change 4> -- backend/prisma backend/scripts frontend/src/test/setup.ts frontend/src/app frontend/src/shared/lib/api-client.ts frontend/package.json backend/package.json` vacío.
  - Ninguna ruta `refresh` en `backend/src`.
  - La base `portfolio` del owner sin escrituras.
  - `portfolio_session_reauth_e2e` y `portfolio_session_reauth_check` borradas.

  Verificar: nota en `verification/10.3-alcance.txt`.
