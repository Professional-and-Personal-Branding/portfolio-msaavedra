## 1. Tema y componentes base

- [x] 1.1 `theme.css`: `--t-font-mono` y `--font-mono`, `--color-popover: var(--t-surface-raised)`, `chip` en mono y el bloque `@media (forced-colors: active)` de D8. Verificar: `npm run build` y revisión del diff; `theme-css.spec.ts` (de la F1) sigue verde.
- [x] 1.2 `badge.tsx`: variante `tint` (D3). Verificar: test de `Badge` que comprueba la variante por `data-variant` y el ícono por rol `img` oculto (`aria-hidden`).
- [x] 1.3 `tabs.tsx`: subrayado de 2 px por borde en la pestaña activa de las dos variantes (D2). Verificar: test por rol (`tab` con `aria-selected="true"`) que comprueba la clase de borde inferior en la activa y su ausencia en las demás.
- [x] 1.4 `dialog.tsx`, `alert-dialog.tsx` y `sheet.tsx`: `bg-surface-raised`, overlay por modo, `overscroll-behavior: contain` y `closeLabel` («Cerrar» por defecto, también en `DialogFooter`) (D7); clave `nav.close` en `shared/i18n/messages.ts` (es/en) y el panel móvil de `ProfileMenu` la pasa. Verificar: `dialog.test.tsx` busca el botón por rol y nombre «Cerrar»; un test del menú móvil con `?lang=en` encuentra «Close».
- [x] 1.5 `card.tsx` con `@container` (D5). Verificar: test que comprueba la clase `@container` en `data-slot="card"`.

## 2. Tabla responsive

- [x] 2.1 `table.tsx`: `caption`/`captionHidden`, `stickyHeader` (con `max-block-size`), `stickyFirstColumn` y `stackBelow` con `data-label` por contexto y roles explícitos (D6); sin las props, el marcado queda como hoy. Verificar: `table.test.tsx` (roles `table`, `row`, `columnheader`, `cell`; nombre de la tabla igual al `caption`; `data-label` en cada celda con `stackBelow`; sin props, igual que antes).
  - Desvío: el rótulo de cada celda se declara con `data-label` explícito en la celda y no por contexto desde `TableHead`; con `stackBelow` el `thead` sigue en el árbol (`sr-only`) y el encabezado fijo solo rige desde 36rem.
- [x] 2.2 `DashboardPage.tsx`: **Por enlace** y **Por portal** con `caption` oculto, `stickyHeader` y `stackBelow`, conservando `regionLabel`. Verificar: `DashboardPage.test.tsx` por rol (tabla «Visitas por enlace», orden de filas y «Sin enlace» como hoy).

## 3. Vista pública

- [x] 3.1 `ProfileMenu.tsx`: ítem activo con `bg-brand-tint`, `border-border-strong`, `Check` decorativo y `techFocus` en `text-text-dim` (D1); ítems con `min-h-(--t-control-h)`. Verificar: `ProfileMenu.test.tsx` por rol (`link` con `aria-current="page"` que contiene un ícono oculto) y sin `bg-brand-gradient` en el código del menú.
  - Desvío: `ProfileLink` reenvía `role` y manejadores al `Link` (antes el menú exponía `role="menuitem"` solo en el contenedor y `axe` marcaba `aria-required-children`); la prop `onClick` pasó a llamarse `onNavigate`.
- [x] 3.2 `Hero.tsx`, `Stats.tsx`, `Presence.tsx` y `NotFound.tsx` en color sólido con la línea de acento y el brillo solo en el CTA (D4); `themes/gradient-usage.spec.ts`. Verificar: el test estático pasa y falla con un caso sintético que agregue `text-gradient` a `Stats.tsx`.
- [x] 3.3 `ExperienceTimeline.tsx`, `Projects.tsx`, `Repositories.tsx` y `Certifications.tsx` con `@container` y grilla por container queries; sin `hover:translate-*` ni barra con degradado; borde que se resalta con el puntero y con `:has(a:focus-visible)` (D5). Verificar: `ExperienceTimeline.test.tsx`, `Repositories.test.tsx` y `Certifications.test.tsx` por rol; `git grep -n "hover:translate" frontend/src/shared/components/portfolio` vacío.
- [x] 3.4 «Actual» y la insignia de educación con ícono y texto (D3). Verificar: test por rol de la insignia «Actual» con el ícono oculto.

## 4. Auditoría

- [x] 4.1 `check-a11y.mjs`: `admin-dashboard-tablas` exige en móvil **Por enlace** apilada (`scrollWidth` igual a `clientWidth`, rótulo visible en las celdas) y la región enfocable; entradas `home-menu-colores-forzados` y `admin-pestanas-colores-forzados` con `page.emulateMediaFeatures([{ name: 'forced-colors', value: 'active' }])` (D8); comentario de cabecera actualizado. Verificar: la corrida de 5.2 las lista; un caso forzado sin el `Check` en el ítem activo sale con 1 (salida en `verification/4.1-forzado.txt`).

## 5. App real sobre base descartable

- [x] 5.1 Preparar `portfolio_relook_f3_check` (`prisma:deploy`, `SEED_DISPOSABLE_DB=1 npm run seed:example`, `admin:bootstrap` con credenciales de prueba generadas para la sesión), la API en un puerto libre y la imagen de `frontend/Dockerfile` contra ella. Verificar: `npm run prisma:status` y `GET /health` 200.
  - Desvío: se sirvió el mismo `dist/` con `vite preview` en vez de la imagen de `frontend/Dockerfile`; la API corrió con `node dist/main.js`.
- [x] 5.2 `a11y:check` con panel y `A11Y_CHECK_PROFILE=ejemplo-backend` contra 5.1, y otra corrida sobre una base sembrada con `npm run seed`. Verificar: salen con 0; `admin-dashboard-tablas` con las dos tablas con filas y **Por enlace** apilada en móvil; `admin-experiencias-error`, `admin-login-error` y los demás formularios con errores sin violaciones `serious`/`critical`; las dos entradas de colores forzados en verde; salidas en `verification/5.2-a11y-*.txt`.
  - Desvío en el diseño de F1 hallado al medir: `--t-border-strong` se deriva también contra la superficie elevada y los campos inválidos usan `--t-danger-ink` en el borde (dentro de un diálogo bajaban de 3:1); valores nuevos de TC-71 en el manual.
- [x] 5.3 `perf:check` (`PERF_CHECK_RUNS=5`, `PERF_CHECK_MIN_PERFORMANCE=85`) y `print:check` A4 y Letter contra una base sembrada con `npm run seed`. Verificar: salen con 0, CLS ≤ 0,1; salidas en `verification/5.3-perf-print.txt`.
- [x] 5.4 Recorrer **TC-73** en Chrome contra 5.1, en escritorio y a 375 × 812, incluida la emulación de colores forzados de DevTools (Rendering → «Emulate CSS media feature forced-colors»). Verificar: transcripción en `verification/5.4-tc73.txt`; si algo difiere del caso, corregir el manual.

## 6. Documentación

- [x] 6.1 `docs/MANUAL.md`: **TC-73** (sección 2, después de TC-72), B2 (tablas apiladas en el teléfono), TC-05 (ítem activo con check) y TC-18 (tablas con encabezado fijo); fila de TC-73 en la suite (§ 6). Verificar: revisión del diff.
- [x] 6.2 `capture-manual.mjs` suma `tc73-tabla-apilada` (`/admin` a 375 px con **Por enlace** a la vista, sesión de ejemplo); regenerar con `--only` esa captura, `tc18-dashboard`, la del menú de TC-05 y las de la vista pública. Verificar: imágenes en `docs/manual/`, cada una ≤ 150 KB y el total ≤ 8 MB.
- [x] 6.3 `docs/manual/index.html` alineado. Verificar: `npm run manual:check` verde e `index.html` ≤ 1 MB.
- [x] 6.4 `docs/CHANGELOG.md` (entrada del change). Verificar: revisión del diff.

## 7. Cierre

- [x] 7.1 `frontend/`: `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`, `npm run perf:budget` (≤ 155 KB gzip, un solo JS de módulo) y `npm run manual:check`; `backend/`: `npm run openapi:export` sin diferencias. Verificar: todo verde; salida en `verification/7.1-cierre.txt`.
- [x] 7.2 `npx --no-install openspec validate relook-components --strict` y `npx --no-install openspec validate --all --strict`, sin «Archive would refuse» (los dos `MODIFIED` de `web-accessibility` existen con ese nombre en `openspec/specs/`) y sin fallas nuevas respecto de la base. Verificar: salida en `verification/7.2-validacion.txt`.
- [x] 7.3 `git diff --stat <base> -- backend frontend/package.json frontend/Caddyfile .github` vacío (D9), la base `portfolio` del owner sin escrituras y `portfolio_relook_f3_check` borrada. Verificar: nota en `verification/7.3-alcance.txt`.
- [x] 7.4 `docs/relook/PROPUESTA-RELOOK.md`: marcar la fila **F3** del «Plan por fases» como hecha (con el change y la fecha) y confirmar en «Decisiones del owner (2026-12-26)» las respuestas registradas por la F1 (pregunta 1 aprobada con F1 a F3; pregunta 2, F0 aparte y después; preguntas 3 a 5 abiertas), agregándolas si todavía no están. Verificar: revisión del diff.
- [ ] 7.5 Al archivar, `CLAUDE.md` § Roadmap suma la línea: `- [x] \`relook-components\` — F3 del re-look: ítem activo del menú con tinte, borde y check, pestaña activa con subrayado, insignias mono con ícono, hero y cifras sin degradado, tarjetas con \`@container\`, tabla con \`caption\`, encabezado fijo y versión apilada (Por enlace y Por portal), superficies elevadas, cierre localizado y \`forced-colors\` auditado; solo frontend (archivado AAAA-MM-DD)`. Verificar: revisión del diff del archivado.
