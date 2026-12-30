## 1. Fundido más corto

- [x] 1.1 `theme.css`: `animation-range: entry 0% entry 20%` (D1). Verificar: `theme-css.spec.ts` ata el nuevo rango y la regla sigue dentro de `@supports` y `no-preference`.
- [x] 1.2 Medir el rango (barrido de alturas con axe) y `perf:check` con 5 corridas antes y después; guardar en `verification/`. Verificar: Accessibility 100 en las tres páginas y Performance, LCP y CLS sin empeorar.

## 2. Espera compartida

- [x] 2.1 `features/navigation/pending-profile-store.ts` (Zustand) con `start` y `finish` por intento (D2). Verificar: `pending-profile-store.test.ts` (espera inicial, numeración, limpieza, intento viejo que no pisa al nuevo).
- [x] 2.2 `profile-navigation.ts` usa el store en lugar de `useState` y del contador de módulo. Verificar: los tests existentes de `profile-navigation.test.tsx` siguen verdes (un segundo clic gana, `aria-busy` del panel móvil).

## 3. Indicio en la barra superior

- [x] 3.1 `ProfileLoadingBar.tsx`, clave `nav.loadingProfile` (ES/EN), `<ProfileLoadingBar />` y `aria-busy` en `TopBar` (D3 y D4). Verificar: `ProfileLoadingBar.test.tsx` (aparece a los 150 ms, no con respuesta rápida, desaparece al terminar, un clic nuevo reinicia el retardo, sin `style`).
- [x] 3.2 `theme.css`: `.t-progress` con `--t-accent-ink`, animación solo con `no-preference`, oculta en impresión (D5). Verificar: `theme-css.spec.ts` (sin color literal, animación solo en `no-preference`, `display: none` en `@media print`).
- [x] 3.3 Test de integración en `profile-navigation.test.tsx`: menú de escritorio cerrado con la barra a la vista y respuesta rápida sin barra. Verificar: ambos verdes.

## 4. Documentación y verificación

- [x] 4.1 `docs/MANUAL.md` (TC-76), `docs/CHANGELOG.md` y `docs/relook/PROPUESTA-RELOOK.md` (nota del rango). Verificar: `npm run manual:check` en verde.
- [x] 4.2 Verificar: lint, `tsc -b`, tests, build, `perf:budget`, `manual:check`, `a11y:check` con panel, `perf:check` (5 corridas) y `openspec validate --all --strict`.
