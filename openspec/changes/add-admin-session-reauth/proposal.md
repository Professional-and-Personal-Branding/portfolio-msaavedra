# add-admin-session-reauth — Reautenticación en el lugar, sin perder el borrador

> Change **5 de 16** del plan del backoffice (`docs/backoffice/PROPUESTA-BACKOFFICE.md` § 3 hallazgo F2, § 4.1 ítem 5, § 5 fila 5 y § 6). El owner eligió el 2026-12-23 (§ 9) **P2 = B**: reautenticación modal, borrador en memoria y aviso «vence en 5 min» exponiendo **solo** `expiresAt` en `GET /api/auth/me`, **sin** renovación deslizante ni `/api/auth/refresh`. P1 = A: del change 5 en adelante conviene entrar después del deploy 1.0.0. Se apila después de los changes 1 a 4. **Precondición: la rama del change 4**, `add-builder-action-bar-and-preview-modes`, no su merge. Caso de prueba reservado: **TC-59**.

## Why

Cuando la sesión del panel vence, el owner pierde lo que estaba editando (F2, impacto alto). Verificado en `main` (`fd04b15`):

- Cualquier 401 de una consulta o mutación invalida `['auth','me']` (`app/query-client.ts`, `onError`), `/me` responde 401, `useSession` oculta el dato y `RequireSession` hace `<Navigate to="/admin/login">`: la ruta se desmonta.
- El borrador del constructor vive en un `useState` de `ProfileEditor` (`ProfileBuilderPage.tsx`, `const [draft, setDraft]`). Al desmontarse se pierde, y el guardián de cambios sin guardar deja pasar `/admin/login` a propósito (*El fin de la sesión no se bloquea*).
- El `PATCH` que disparó el 401 no se aplicó, y nada lo vuelve a intentar. El owner ve el login sin saber que su cambio no se guardó.
- El cliente no sabe cuándo vence la sesión: `GET /api/auth/me` devuelve solo `{ id, email, name }` (`auth.controller.ts`, método `me`), y el JWT vive en una cookie httpOnly que JavaScript no lee.

## What Changes

- **Backend: `expiresAt` en `GET /api/auth/me`** (D1, D2). La respuesta pasa a `{ id, email, name, expiresAt }`, con `expiresAt` en ISO 8601 UTC tomado del `exp` del token presentado. `JwtStrategy` le pasa el `exp` a `GetCurrentAdminUseCase`, que lo valida con un servicio de dominio puro, y un mapper de aplicación arma la salida. No se exponen `sv`, `iat`, el token ni el tiempo restante. `/me` no reemite la cookie ni la prolonga. No hay `/api/auth/refresh`. Un token sin `exp` numérico pasa a rechazarse con 401; la app nunca emitió uno así.
- **Contrato** (D3): schema nuevo `CurrentAdminResponse` para `/me`. `AdminResponse` no cambia y sigue siendo el `user` del login. `backend/openapi.json` y `frontend/src/shared/types/api.d.ts` se regeneran con `openapi:export` y `api:types`.
- **Frontend: diálogo de reautenticación** (D4, D5). Con una sesión ya establecida en la pestaña, un 401 de `/api/admin/*` o de `/me` abre un `alertdialog` sobre la pantalla, que no se desmonta. Tiene el email de la sesión (solo lectura), la contraseña, **Volver a entrar** e **Ir al login**. Usa `POST /api/auth/login`, con su mismo límite de intentos, y Escape no lo cierra. Si otra pestaña renueva la sesión, el diálogo se cierra solo al volver a la pestaña.
- **Reintento solo de PATCH y PUT** (D6, D7). Un middleware de `openapi-fetch`, registrado por el chunk del panel, retiene el `PATCH` o `PUT` a `/api/admin/*` que recibió 401 hasta que el owner reautentica. Después lo reenvía **una sola vez**. `POST` y `DELETE` no se reintentan: se cuentan, y al volver el diálogo dice «N acciones no se completaron: volvé a hacerlas». Las lecturas se vuelven a pedir. Mientras el diálogo explica el 401, el panel no muestra el aviso emergente «Unauthorized».
- **Borrador recuperable en memoria** (D8). Si con cambios sin guardar en el constructor el owner elige **Ir al login**, una copia del borrador queda en un store de Zustand del chunk del panel. Al volver a la ficha del mismo perfil, en la misma pestaña, la ficha ofrece **Recuperar** o **Descartar**, y avisa si el perfil cambió desde entonces. Nada se guarda en `localStorage` ni en `sessionStorage`.
- **Aviso «vence en 5 min»** (D9). Cinco minutos antes de `expiresAt`, una franja `role="status"` dice «Tu sesión vence a las HH:MM» y ofrece **Renovar sesión**, que abre el mismo diálogo (un login nuevo, no una renovación deslizante). Al llegar `expiresAt`, o al volver a la pestaña después de esa hora, el cliente vuelve a pedir `/me`. El aviso se reprograma después de cada login, reautenticación o cambio de contraseña.
- **Compatibilidad con el change 4** (D5): el diálogo es `role="alertdialog"`, así que Ctrl/Cmd+S no guarda con el diálogo abierto (*Atajo de guardado del panel*).
- **Auditoría** (D10): `a11y:check` suma `admin-sesion-por-vencer`, con la franja y el diálogo a la vista, sin enviar ningún login.
- **Manual** (D11): **TC-59 — Volver a entrar sin perder lo que estaba editando**, más B1, B9, B14, § 8 y el glosario.

## Non-goals

- **Renovación deslizante y `POST /api/auth/refresh`**: P2 = B. Ningún endpoint prolonga una sesión sin la contraseña.
- **Reintentar `POST` o `DELETE`**: duplicaría ShareLinks, postulaciones, perfiles desde una vacante o duplicados (§ 8), o borraría algo que el owner ya no quiere borrar. Se vuelven a ofrecer.
- **Guardar el borrador fuera de la memoria de la pestaña** (`localStorage`, `sessionStorage`, IndexedDB o el servidor). Una recarga o una pestaña nueva lo pierden, como hoy.
- **Borrador recuperable en Portada y en los diálogos de contenido**: con el diálogo en el lugar no se desmontan. Solo el constructor guarda una copia (pregunta abierta 2).
- **Mostrar el vencimiento en el menú Cuenta**: ese menú es un requisito ADDED del change 1 todavía sin archivar. No se modifica (pregunta abierta 3).
- **Cambiar `JWT_EXPIRES_IN`, la cookie, `sessionVersion` o el límite del login.**
- **Re-tematizar**: es el change 16.

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `admin-authentication`: ADDED *Vencimiento de la sesión en `GET /api/auth/me`* y *Una escritura rechazada por sesión vencida no tiene efecto*. MODIFIED *Token JWT con caducidad* (escenario de `/me` con `expiresAt` y token sin `exp`) y *Revocación de sesiones por versión* (escenario *La sesión que cambió sigue* con `expiresAt`).
- `admin-backoffice-shell`: MODIFIED *Rutas protegidas y restauración de sesión* (un 401 con la sesión ya establecida abre el diálogo y no redirige). ADDED *Reautenticación en el lugar*, *Reintento de PATCH y PUT después de reautenticar* y *Aviso de sesión por vencer*.
- `curated-profile-builder`: ADDED *Borrador recuperable después del vencimiento de la sesión*.
- `api-contract-types`: ADDED *Vencimiento de la sesión en el contrato generado*.
- `web-accessibility`: ADDED *La auditoría ve el aviso de sesión por vencer y el diálogo de reautenticación*.
- `platform-manual`: ADDED *Caso TC-59 de la reautenticación en el lugar*.

## Impact

- **Backend (`backend/src/modules/auth/`):**
  - `domain/services/session-expiry.ts` (`parseSessionExpiry(exp: unknown): Date | null`) y su spec.
  - `application/use-cases/get-current-admin.use-case.ts` suma `expiresAt` a la entrada. `application/dto/auth.output.ts` suma `CurrentAdminOutput`, y `AuthenticatedAdmin` suma `sessionExpiresAt: Date`. `application/mappers/admin-user.mapper.ts` suma `toCurrentAdminOutput`.
  - `infrastructure/security/jwt.strategy.ts` y `jwt-admin-session-verifier.ts` pasan `payload.exp`.
  - `infrastructure/controllers/auth.controller.ts` (`me`) y `docs/auth.response.ts` (`CurrentAdminResponse`).
  - Tests: `auth.use-cases.spec.ts`, `jwt.strategy.spec.ts`, `jwt-admin-session-verifier.spec.ts` y los e2e `auth.e2e-spec.ts`, `admin-password.e2e-spec.ts` y `session-reauth.e2e-spec.ts` (nuevo).
- **Contrato:** `backend/openapi.json` y `frontend/src/shared/types/api.d.ts`, regenerados.
- **Frontend (`frontend/src/features/backoffice/`):**
  - Nuevos en `auth/`: `reauth-store.ts` (Zustand), `reauth-middleware.ts`, `ReauthDialog.tsx`, `SessionExpiryNotice.tsx` y `use-session-expiry.ts`, con sus tests.
  - `auth/use-session.ts`: tipo `CurrentAdminResponse`, refetch de `/me` después del login y del cambio de contraseña.
  - `auth/RequireSession.tsx`: no redirige si la sesión ya estaba establecida, y monta el diálogo.
  - `auth/LoginPage.tsx`: deja de sembrar `/me` con `data.user`.
  - `shared/use-admin-api.ts`: `notifyError` no muestra nada ante un 401.
  - Nuevo en `curated-profiles/`: `draft-recovery-store.ts`. `ProfileBuilderPage.tsx` suma el aviso **Recuperar / Descartar**.
  - `shared/AdminShell.tsx` (`AdminLayout`) monta la franja.
  - Fixtures de prueba: `frontend/src/test/fixtures/admin.ts` y `frontend/src/test/msw-admin.ts` (`/me` con `expiresAt`).
- **Sin cambios** en `frontend/src/app/query-client.ts`, `frontend/src/shared/lib/api-client.ts` (salvo que el middleware se registra desde el panel con `api.use`), `frontend/src/test/setup.ts`, `backend/prisma`, `backend/scripts`, Caddy, la CSP ni `package.json`. Tampoco cambia el arranque público: `perf:budget` lo confirma.
- **Scripts:** `frontend/scripts/check-a11y.mjs` (una entrada) y `frontend/scripts/capture-manual.mjs` (una captura).
- **Docs:** `docs/MANUAL.md` y `docs/manual/index.html` (TC-59, B1, B9, B14, § 8, glosario y suite § 6), `docs/CHANGELOG.md`, `docs/backoffice/PROPUESTA-BACKOFFICE.md` § 5 (fila 5) y la línea del roadmap en `CLAUDE.md` al archivar.
