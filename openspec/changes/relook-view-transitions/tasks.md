> Se apila sobre la rama de `relook-motion` (F4); el PR va contra `main`. TC reservado: **TC-76**. Regla de descarte del owner (2026-12-28) en D5 y en la spec de `web-performance`.

## 1. Datos antes de navegar

- [x] 1.1 `use-curated-profile.ts`: extraer `curatedProfileQueryKey(slug, { locale, token, via, src })` y usarla en `useCuratedProfile` (D1). Verificar: `use-curated-profile.test.tsx` sigue verde y un test nuevo compara la clave con la que arma la navegación para un destino del menú (`token`, `via` y `src` nulos).
- [x] 1.2 `features/navigation/profile-navigation.ts`: `useProfileNavigation()` con las condiciones de D2, `fetchQuery` con tope de 1000 ms, `navigate(to, { viewTransition: true, state: { focusProfileHeading: true } })` al llegar, navegación sin transición al vencer el tope o fallar, cancelación por un segundo clic y `pendingSlug` (D1). Verificar: `profile-navigation.test.tsx` con `document.startViewTransition` simulado y MSW: «Perfil ya pintado en la transición», «Una sola petición y una sola visita», «Respuesta lenta» (temporizadores falsos), «Sin soporte o con modificadores» y un segundo clic que gana.
- [x] 1.3 `ProfileMenu.tsx` (`ProfileLink`) y `TopBar.tsx` (nombre de la barra): usan el hook; el enlace pendiente lleva `aria-busy="true"` y `cursor-progress` (D1); `TopBar` lleva la clase `vt-topbar` (D3). Verificar: `ProfileMenu.test.tsx` y `TopBar.test.tsx` por rol («Espera visible»); `DeferredMenu.test.tsx` sigue verde.

## 2. Foco

- [x] 2.1 `Hero.tsx`: `tabIndex={-1}` en `#hero-title` (D4). Verificar: test por rol de que el h1 no está en el orden de tabulación (`userEvent.tab` no lo alcanza).
- [x] 2.2 `CuratedProfileView.tsx`: efecto de foco por `location.state.focusProfileHeading` y `location.key`, al h1 con `success` y al `<main>` con `notFound`, `needsToken` o `error` (D4). Verificar: tests «Foco en el nombre», «Perfil inexistente», «Carga inicial», «Cambio de idioma después» y «Navegación con movimiento reducido» (con `matchMedia` simulado).

## 3. CSS de la transición

- [x] 3.1 `theme.css`: bloque de D3 (`@supports (view-transition-name: none)` → `@media screen and (prefers-reduced-motion: no-preference)`, raíz con `--t-dur-base` y `--t-ease-in-out`, `.vt-topbar`) y el bloque de `reduce` con `animation: none`. Verificar: `theme-css.spec.ts` cubre «Reglas condicionadas»; `browser-support-usage.spec.ts` acepta los dos bloques.

## 4. Auditoría

- [x] 4.1 `check-a11y.mjs`: entrada `home-menu-navegacion` en escritorio y móvil, con el contador de `startViewTransition` por `evaluateOnNewDocument` y la pasada con `reduce` (D6); comentario de cabecera actualizado. Verificar: la corrida de 5.3 la lista con el foco en `#hero-title`; un caso forzado (sin el `tabIndex` del h1) sale con 1 (salida en `verification/4.1-foco.txt`).

## 5. Medición y regla de descarte

- [x] 5.1 `npm run build` y `npm run perf:budget`; anotar la diferencia de gzip del arranque contra la rama de la F4. Verificar: ≤ 155 KB, un solo JS de módulo («Presupuesto del arranque»), diferencia en `verification/5.1-budget.txt`.
- [x] 5.2 Base descartable con el ejemplo, la API y la imagen de `frontend/Dockerfile` (o `vite preview`, anotado como desvío), como en `relook-motion` 4.1. Verificar: `GET /health` 200.
- [x] 5.3 `A11Y_CHECK_DISPOSABLE_DB=1 A11Y_CHECK_PROFILE=ejemplo-backend npm run a11y:check -- <base>` con panel. Verificar: 0 `serious`/`critical`, «Violaciones de CSP: ninguna» y `home-menu-navegacion` en verde en las dos pasadas.
- [x] 5.4 `PERF_CHECK_RUNS=5 PERF_CHECK_MIN_PERFORMANCE=85 npm run perf:check -- <base>` en la misma máquina y base que la línea base (`relook-motion`, `verification/4.3-perf.txt`; si cambió la máquina, medir otra vez la rama de la F4 en la misma sesión) (D5). Verificar: tabla de las dos mediciones en `verification/5.4-perf.txt` y la decisión explícita: **se queda** (Performance ≥ 85 y LCP ≤ base + 100 ms en las tres páginas) o **se descarta**.
- [x] 5.5 (no aplica: 5.4 decidió que se queda) Solo si 5.4 descarta: quitar el CSS de D3, la espera y el `viewTransition` (el `Link` vuelve a navegar directo), conservar el foco; si la regresión se atribuye a la espera, probar la variante «solo fundido» y volver a medir con la misma regla; ajustar los deltas (quitar los requisitos de transición de `public-portfolio-frontend` y el de movimiento reducido de `web-accessibility` si ya no aplica) antes de archivar. Verificar: nueva corrida de 5.3 y 5.4 en `verification/5.5-*.txt` y `openspec validate` en verde.

## 6. Manual y cierre

- [x] 6.1 Recorrer TC-76 (D7), incluidos la red limitada y el Dashboard con una sola visita por cambio. Verificar: transcripción en `verification/6.1-tc76.txt`.
- [x] 6.2 `docs/MANUAL.md` y `docs/manual/index.html`: TC-76 con su bloque «Ejecutado», el índice lateral y la tabla de la suite (si se descartó, solo foco y petición única). Verificar: `npm run manual:check` con código 0.
- [x] 6.3 `docs/relook/PROPUESTA-RELOOK.md` (F5 hecha o descartada, con la medición) y `docs/CHANGELOG.md`. Verificar: revisión del diff.

## 7. Criterios de aceptación de la fase

- [x] 7.1 `npm run lint`, `npm run typecheck`, `npm run test`, `npm run build` y `npm run perf:budget` en `frontend/`. Verificar: todos con código 0.
- [x] 7.2 `perf:check` con mediana ≥ 85 y sin regresión de LCP (5.4), o el descarte aplicado (5.5). Verificar: `verification/5.4-perf.txt` o `5.5-*.txt`.
- [x] 7.3 `npx --no-install openspec validate relook-view-transitions --strict` y `npx --no-install openspec validate --all --strict`. Verificar: los dos en verde.
