## 0. Antes de empezar

- [x] 0.1 Confirmar que `relook-theme-tokens`, `relook-typography-and-controls` y `relook-components` están fusionados en `main` y que la rama sale de `main` actualizado (memoria del proyecto: revisar `main` antes de cada change apilado). Verificar: `git log --oneline main` muestra los tres merges; `openspec list` ya no los muestra como abiertos o los muestra archivados. **Estado al implementar (2026-12-27):** F1 y F2 están en `main`; F3 (`relook-components`) sigue en el PR #93 abierto y esta rama está apilada sobre su último commit (`c239b73`), así que la tarea queda pendiente hasta que #93 se fusione y la rama se rebase sobre `main`. **Cierre (2026-12-27):** #93 se fusionó en `main` (`8a2fa0f`) antes que #94 (`68a88e4`), así que la rama llegó a `main` con F3 debajo.

## 1. Tema del panel

- [x] 1.1 `themes/presets/admin.ts` con `ADMIN_THEMES` (D1) y `ThemeProvider` con `tokens?` y `name?` (prioridad sobre `presetSlug` y `profileTokens`). Verificar: `presets.spec.ts` comprueba que `admin-light`/`admin-dark` no están en `THEME_PRESETS` ni los resuelve `findPreset`; `contrast.spec.ts` suma los dos al recorrido de derivados (AA de texto y 3:1 de `--t-border-strong`); `theme-provider.test.tsx` cubre `tokens` y `data-theme`.
- [x] 1.2 `features/backoffice/shared/admin-theme.ts` y `useAdminTheme()` (D2): lectura y escritura de la cookie `admin_theme` (`Path=/admin`, `SameSite=Strict`, un año, `Secure` con https, borrado con «Sistema») y `matchMedia` con su listener. Verificar: tests con `document.cookie` y un `matchMedia` simulado (sigue al sistema en vivo, «Claro» persiste, «Sistema» borra, valores desconocidos = «Sistema»).
- [x] 1.3 `AdminShell` con el tema del panel y `documentColorScheme`; conmutador «Tema del panel» (`DropdownMenuRadioGroup`) en **Cuenta**. Verificar: `AdminShell.test.tsx` por rol (`menuitemradio` «Claro» marcado tras elegirlo) y un test que espía `localStorage.setItem`/`sessionStorage.setItem` y exige cero llamadas.

## 2. Barra lateral

- [x] 2.1 `admin-nav.ts` con el árbol de D3 y `AdminLayout` en dos columnas desde `lg`, el `Sheet` por debajo con el mismo árbol, un solo ancho de contenido, activo con `aria-current` y barra de 3 px, y el botón «Contraer barra»/«Expandir barra» con la cookie `admin_nav`. Verificar: revisión del diff y los tests de 2.2.
- [x] 2.2 Reescribir `AdminLayout.responsive.test.tsx` por rol: grupos («Contenido», «Distribución», «Calidad», «Sistema») con sus enlaces, diez enlaces en total y ninguno a Integraciones; `aria-current="page"` en el activo; «Abrir menú» abre el mismo árbol; contraer cambia `aria-expanded` y deja el nombre accesible de cada enlace; las acciones del encabezado conservan nombre. Verificar: `npm test -- AdminLayout` verde.
- [x] 2.3 Reescribir `AdminShell.a11y.test.tsx`: salto al contenido como primer Tab, un solo `<main>`, foco que vuelve al cerrar un diálogo, `<main>` en el login, contador de Revisión con nombre en modo expandido y en modo íconos, y axe (sin `color-contrast`, que jsdom no calcula) con `admin-light` y con `admin-dark`. Verificar: `npm test -- AdminShell` verde.

## 3. Controles y degradados

- [x] 3.1 `theme.css`: `--t-control-h-sm` y `--t-control-h-xs` (D4); `button.tsx` (`sm`, `xs`, `icon-sm`, `icon-xs`) y `select.tsx` (`sm`) con altura mínima por token. Verificar: `controls.test.tsx` (de la F2) suma los tamaños compactos y falla con `h-8`/`size-8`.
- [x] 3.2 Tag activo del constructor con tinte, borde fuerte y `Check` (D5); `KpiTile` y barras sólidas; borrar `@utility text-gradient`; `gradient-usage.spec.ts` sobre todo `src/` con `bg-brand-gradient` permitido solo en `LoginPage.tsx` y `AccessTokenForm.tsx`; transiciones del panel ≤ 150 ms con `motion-reduce:transition-none` y su test estático. Verificar: tests estáticos verdes y fallan con casos sintéticos; `ProfileBuilderPage.tags.test.tsx` por rol (`aria-pressed` y el ícono).

## 4. Dashboard y Postulaciones

- [x] 4.1 `KpiTile`, `RankBar` y el orden de D6 en `DashboardPage.tsx` (región «Avisos», «Para hacer hoy» con `filterFollowUp`, «Visitas atribuidas», **Por enlace** y **Por portal** arriba, «Detalle» visible, `<details>` «¿Cómo se cuenta?»). Verificar: `DashboardPage.test.tsx` y `DashboardPage.profile-filter.test.tsx` por rol (orden de encabezados, «Visitas atribuidas» 6 con 4 + 2, sin «Idiomas», sin región «Avisos» cuando no aplica) y los escenarios de `admin-analytics-dashboard` vigentes siguen pasando.
- [x] 4.2 Serie semanal con más de 45 días: función pura `groupByIsoWeek(byDay)` y su uso en la serie. Verificar: `group-by-week.spec.ts` (semanas parciales al inicio y al final, lunes como inicio, suma correcta) y un test del Dashboard con 90 días.
- [x] 4.3 Postulaciones con `caption` y `stackBelow`, sin `regionLabel` (D7). Verificar: `ApplicationsPage.test.tsx` por rol (tabla «Postulaciones», sin `role="region"` en el contenedor) y los tests de seguimiento y de registro siguen verdes.

## 5. Customizador

- [x] 5.1 Insignias de contraste por color (D8) con `StatusBadge` y `themes/contrast.ts`, sin bloquear **Guardar**. Verificar: tests del panel (Texto `#1f2937` → «Bajo»; Acento `#5B2C87` → «Se ajusta en texto»; cero peticiones al cambiar colores, con MSW en `onUnhandledRequest: 'error'`).
- [x] 5.2 `THEME_FONT_FAMILIES` en `themes/fonts.ts` y su uso; radio como `Select` en rem con «Actual: <valor>»; `htmlFor` en cada color; `input type="color"` con `border-input`. Verificar: `fonts.spec.ts` y `theme-draft.spec.ts` siguen verdes; tests del panel (Lora y Merriweather en la lista; «Actual: 16px» sin cambiar `themeOverrides`; `getByLabelText('Acento')` único).

## 6. Auditoría y CI

- [x] 6.1 `check-a11y.mjs` (D9): `A11Y_CHECK_PANEL_THEME` y `A11Y_CHECK_SCOPE` (salida 2 con valores desconocidos, sin abrir páginas), la cookie con `page.setCookie` antes del panel, entradas `admin-tema-claro`, `admin-nav-colapsada`, `admin-customizador-contraste` y `admin-postulaciones-movil`, y la medición de 44 px extendida al panel en móvil; comentario de cabecera actualizado. Verificar: corridas de 7.2; un caso forzado con un botón `h-8` fijo sale con 1 (salida en `verification/6.1-tactil-panel-forzado.txt`).
- [x] 6.2 `.github/workflows/ci.yml`, job `web-quality` (D10; único cambio del workflow en los cuatro changes del re-look): matriz `[a11y, a11y-example, a11y-admin-light, lighthouse]`; la siembra con `seed:example` también para `a11y-admin-light`; `A11Y_CHECK_PROFILE` de ejemplo para esa pierna; `A11Y_CHECK_PANEL_THEME` `dark` en `a11y` y `a11y-example` y `light` en `a11y-admin-light`; `A11Y_CHECK_SCOPE=admin` solo en `a11y-admin-light`; comentario de la matriz actualizado. Verificar: el PR muestra cuatro piernas en verde y `A11Y_CHECK_DISPOSABLE_DB` sigue solo en el `env` del job.

## 7. App real sobre base descartable

- [x] 7.1 Preparar `portfolio_admin_restyle_check` (`prisma:deploy`, `SEED_DISPOSABLE_DB=1 npm run seed:example`, `admin:bootstrap` con credenciales de prueba generadas para la sesión), la API en un puerto libre y la imagen de `frontend/Dockerfile` contra ella. Verificar: `npm run prisma:status` y `GET /health` 200.
- [x] 7.2 `a11y:check` tres veces contra 7.1: con `A11Y_CHECK_PANEL_THEME=dark` (completo), con `light` y `A11Y_CHECK_SCOPE=admin`, y otra con `dark` sobre una base sembrada con `npm run seed`. Verificar: las tres salen con 0, sin violaciones `serious`/`critical`, sin problemas de contorno ni de tamaño táctil; salidas en `verification/7.2-a11y-*.txt`.
- [x] 7.3 Medir a 375 × 812 con emulación táctil `/admin/perfiles` y `/admin/postulaciones` (tamaño de «Editar», «Más» y el switch; `scrollWidth` igual a `clientWidth`). Verificar: transcripción en `verification/7.3-movil.txt`.
- [x] 7.4 `perf:budget` y `perf:check` (`PERF_CHECK_RUNS=5`, `PERF_CHECK_MIN_PERFORMANCE=85`). Verificar: `perf:budget` sin cambios en el arranque público (≤ 155 KB gzip, un solo JS de módulo) y `perf:check` con 0, CLS ≤ 0,1; salida en `verification/7.4-perf.txt`.
- [x] 7.5 Recorrer **TC-70** en Chrome contra 7.1, en escritorio y a 375 × 812, con la sesión abierta por `fetch('/api/auth/login')` sin escribir la contraseña en un campo, incluida la emulación de `prefers-color-scheme` de DevTools. Verificar: transcripción en `verification/7.5-tc70.txt` con la cookie leída de DevTools (Path, SameSite) y Local Storage sin claves nuevas; si algo difiere del caso, corregir el manual.

## 8. Documentación

- [x] 8.1 `docs/MANUAL.md`: **TC-70 — Tema del panel y barra lateral** (sección 3, casos del backoffice, después de TC-69); §1 (mapa con los grupos de la barra), B1 (login con el tema del panel), B2 (Dashboard nuevo y serie semanal), B11 (insignias de contraste, fuentes y radio), B14 (tema del panel en Cuenta) y B15 (Postulaciones en el teléfono); fila de TC-70 en la suite (§ 6). Verificar: revisión del diff.
- [x] 8.2 `capture-manual.mjs`: cookie `admin_theme=dark` para todas las capturas del panel y las nuevas `tc70-panel-claro` (`/admin` con `light`) y `tc70-contraste-customizador` (`?tab=diseno` con las insignias); regenerar **todas** las del panel. Verificar: imágenes en `docs/manual/`, cada una ≤ 150 KB y el total ≤ 8 MB (si se pasa, bajar la calidad JPEG del script, no subir el tope).
- [x] 8.3 `docs/manual/index.html` alineado. Verificar: `npm run manual:check` verde e `index.html` ≤ 1 MB.
- [x] 8.4 `docs/CHANGELOG.md` (entrada del change) y `docs/DEPLOY.md` o `docs/RELEASE-1.0.0-CHECKLIST.md` si nombran los checks requeridos (sumar `a11y-admin-light` como pendiente de la pregunta 1). Verificar: revisión del diff.

## 9. Cierre

- [x] 9.1 `frontend/`: `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`, `npm run perf:budget` y `npm run manual:check`; `backend/`: `npm run openapi:export` sin diferencias. Verificar: todo verde; salida en `verification/9.1-cierre.txt`.
- [x] 9.2 `npx --no-install openspec validate restyle-admin-shell-and-components --strict` y `npx --no-install openspec validate --all --strict`, sin «Archive would refuse» (los `MODIFIED` «Estructura del panel» y «Serie diaria legible» existen con ese nombre y ningún change en curso los modifica) y sin fallas nuevas respecto de la base. Verificar: salida en `verification/9.2-validacion.txt`.
- [x] 9.3 `git diff --stat <base> -- backend frontend/package.json frontend/Caddyfile` vacío y `.github` limitado al job `web-quality` (D11); la base `portfolio` del owner sin escrituras y `portfolio_admin_restyle_check` borrada. Verificar: nota en `verification/9.3-alcance.txt`.
- [x] 9.4 `docs/backoffice/PROPUESTA-BACKOFFICE.md` § 5: marcar la **fila 16** como **hecha (TC-70)** con lo entregado y lo que no (pestañas del Dashboard reemplazadas por el bloque «Detalle», D6; Postulaciones sin `regionLabel`, D7); y en § 9 anotar que las preguntas 1 y 2 del re-look quedaron decididas el 2026-12-26. Verificar: revisión del diff.
- [x] 9.5 `docs/relook/PROPUESTA-RELOOK.md`: anotar que el change 16 del backoffice aplicó F1 a F3 al panel, y confirmar en «Decisiones del owner (2026-12-26)» las respuestas a las preguntas 1 y 2 (y 3 a 5 abiertas), agregándolas si todavía no están. Verificar: revisión del diff.
- [x] 9.6 Al archivar, `CLAUDE.md` § Roadmap suma la línea: `- [x] \`restyle-admin-shell-and-components\` — change 16 del backoffice: tema \`admin-light\`/\`admin-dark\` por \`prefers-color-scheme\` con la cookie \`admin_theme\` (nunca localStorage), barra lateral agrupada y colapsable sin Integraciones (D25), \`--t-control-h-sm\` (44 px en táctil), sin degradados como estado, Dashboard con jerarquía y serie semanal, Postulaciones apilable, contraste en vivo en el customizador y la pierna \`a11y-admin-light\` en \`web-quality\` (archivado AAAA-MM-DD)`; y en «Decisiones tomadas», la línea del backoffice suma que el panel usa su propio tema. Verificar: revisión del diff del archivado.
