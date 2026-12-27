# Tasks — fix-admin-duplicate-analytics-request

> Referencias: `proposal.md`, `design.md` (D1 a D4) y el delta de `specs/admin-analytics-dashboard`. La evidencia va en `verification/`.
>
> **Base de la rama:** `main`. No hace falta esperar a #97: la prueba va en un archivo nuevo.
>
> **Manual:** sin caso nuevo.

## 0. Restricciones operativas (valen para todas las tareas)

- Nunca correr `seed`, `seed:example`, `admin:bootstrap`, checks ni migraciones contra la base del owner `portfolio` (Postgres en el puerto 5434). Solo bases **descartables** con otro nombre (por ejemplo `portfolio_dup_check`), que se borran al cerrar.
- No usar ni matar los procesos que escuchan en 3300 y 5173: la API de prueba y el contenedor van en puertos libres (por ejemplo 3312 y 8093).
- No tocar `frontend/src/test/setup.ts`: `fetch`, `matchMedia` y el ancho se simulan en el propio archivo de test.
- Sin llamadas reales a terceros, Anthropic incluida, salvo instalar paquetes npm.
- Sin cambios en `backend/`, `openapi.json`, la base ni `.railway/`.

## 1. Reproducción (D1)

- [x] 1.1 Preparar la base descartable `portfolio_dup_check` (migraciones, `SEED_DISPOSABLE_DB=1 npm run seed:example`, `admin:bootstrap` con credenciales de prueba), la API en 3320 (con `NODE_ENV=development`: en producción exige `FRONTEND_URL` https y la cookie sería Secure sobre http local) y la imagen de `frontend/Dockerfile` en 4320 (contenedor `csp-dup-web`) apuntando a esa API. Verificar: `curl -fsS http://localhost:4320/api/profile` devuelve el perfil ficticio.
- [x] 1.2 Script de Puppeteer de un solo uso, en el scratchpad (no se versiona): inicia sesión, abre `/admin`, `/admin?dias=7`, `/admin?perfil=<id de ejemplo-backend>&dias=7` y `/admin?perfil=no-existe`, cada una una vez y sin recargar, en 375 × 812 táctil y en 1280 × 800, y registra cada `GET /api/admin/analytics/views` con query y estado. Verificar: tabla URL × viewport × combinación × cantidad × estados en `verification/1-reproduccion.txt`.
- [x] 1.3 Decidir con la tabla (criterio de cierre de D1: un pedido con estado 200 por combinación, ninguno sin `profileId` en la URL filtrada). Verificar: la conclusión, con la causa si la hay (archivo:línea), queda escrita al final de `verification/1-reproduccion.txt`.

## 2. Corrección (solo si 1.3 encuentra un defecto en la app; D2)

- [x] 2.1 (No aplica: la reproducción no encontró defecto, ver `verification/1-reproduccion.txt`.) Corregir en el origen y agregar D5 al `design.md` con la causa, la corrección y la alternativa descartada. Verificar: el script de 1.2 vuelve a correr y cumple el criterio en las cuatro URLs y los dos viewports.
- [x] 2.2 Si 1.3 no encuentra defecto, marcar esta tarea como no aplicable y dejar escrita la explicación (recarga del arnés, reintento o reautenticación). Verificar: la nota en `verification/1-reproduccion.txt`.

## 3. Prueba de regresión (D4)

- [x] 3.1 `frontend/src/features/backoffice/dashboard/DashboardPage.requests.test.tsx`: monta la pantalla en `AdminLayout` con `StrictMode`, cuenta las llamadas de `fetch` al agregado por combinación y cubre los tres escenarios del requisito en 375 y en 1280 de ancho. Verificar: `npx vitest run src/features/backoffice/dashboard/DashboardPage.requests.test.tsx` en verde.
- [x] 3.2 Autocontrol: con un cambio temporal que monta `DashboardPage` dos veces o que hace inestable la clave (por ejemplo `rangeOfDays` sin `useMemo` con la hora incluida), el test falla. Verificar: salida del fallo en `verification/3.2-autocontrol.txt` y el cambio temporal revertido (`git diff` sin él).
- [x] 3.3 `npm test`, `npm run lint` y `npm run typecheck` del frontend. Verificar: los tres en verde.

## 4. Documentación y cierre

- [x] 4.1 `docs/CHANGELOG.md`: la regla y, si hubo, la corrección. Verificar: revisión del diff.
- [x] 4.2 `npx --no-install openspec validate fix-admin-duplicate-analytics-request --strict` y `validate --all --strict`. Verificar: el change pasa y no hay fallas nuevas ni «Archive would refuse».
- [x] 4.3 Borrar `portfolio_dup_check` y detener solo la API y el contenedor de prueba. Verificar: `psql -l` sin la base; 3300 y 5173 como estaban.
- [ ] 4.4 Al archivar: sincronizar `openspec/specs/admin-analytics-dashboard/spec.md`, mover el change a `openspec/changes/archive/` y marcar `fix-admin-duplicate-analytics-request` en el Roadmap de `CLAUDE.md` con la fecha. Verificar: el ítem del Roadmap en el diff y `validate --all --strict` sin fallas nuevas.
