## 1. Destino de navegadores

- [ ] 1.1 `frontend/package.json`: `"browserslist": ["baseline widely available", "not firefox < 128"]` y `browserslist` como `devDependency` directa, con la versión que ya resuelve el lockfile (4.28.x); `npm install` actualiza `package-lock.json` (D1). Verificar: `npx --no-install browserslist` desde `frontend/` lista Chrome/Edge ≥ 125, Firefox ≥ 128 y Safari/iOS ≥ 17.5, y el diff del lockfile solo mueve `browserslist` a directa.
- [ ] 1.2 `frontend/vite.config.ts`: `build.target: 'baseline-widely-available'` con un comentario que remite a la política de `CLAUDE.md` (D2). Verificar: `npm run build` sin cambios en el tamaño de `dist/` (mismo destino que el default) y `npm run perf:budget` en verde.
- [ ] 1.3 `frontend/src/themes/browser-support.spec.ts`: la consulta declarada, el piso contra `VITE_WIDELY_TARGET` y `TAILWIND_FLOOR` y la major 8 de Vite, con `BROWSERSLIST_IGNORE_OLD_DATA` y `BASELINE_BROWSER_MAPPING_IGNORE_OLD_DATA` (D2). Verificar: el test pasa; con una consulta sintética `chrome >= 100` (dentro del test, en un caso aparte que llama a la función de comparación) señala Chrome por debajo de 111.

## 2. Check de Newly available

- [ ] 2.1 Confirmar en webstatus.dev el estado de cada entrada inicial (scroll-driven, view transitions, `light-dark()`, `font-size-adjust`, `content-visibility`) y de los usos que quedan como Widely o Limited (D4); si alguna ya es Widely available, sale de la lista. Verificar: comentario de la lista con la fecha y el estado de cada una.
- [ ] 2.2 `frontend/src/themes/browser-support-usage.spec.ts`: escáner de CSS por llaves (sin comentarios), de clases arbitrarias en `.tsx` y de `startViewTransition`, con la lista de D3 y los casos sintéticos (D3). Verificar: el test pasa sobre `src/` después de 2.3 y los cinco casos sintéticos de la spec dan lo esperado.
- [ ] 2.3 `frontend/src/themes/motion-section.tsx`: `OFFSCREEN_SKIP` con `supports-[content-visibility:auto]:` en las dos clases (D4); `motion-section.test.tsx` ajusta las dos aserciones de la clase. Verificar: `npm run test` en verde y `npm run build` genera la regla dentro de `@supports (content-visibility:auto)` (buscar en el CSS de `dist/`).
- [ ] 2.4 Caso negativo real: quitar temporalmente el `@supports` de `font-size-adjust` en `theme.css`. Verificar: `browser-support-usage.spec.ts` falla nombrando `font-size-adjust` y la línea; se restaura.

## 3. Documentación

- [ ] 3.1 `CLAUDE.md`: subsección «Política de navegadores» en «Convenciones de código» con el texto de D5 y la línea en «Decisiones tomadas». Verificar: revisión del diff; la tabla coincide con la de `docs/relook/PROPUESTA-RELOOK.md`.
- [ ] 3.2 `docs/relook/PROPUESTA-RELOOK.md`: confirmar que la sección «Decisiones del owner (2026-12-28)» y el estado (escritos junto con la propuesta) siguen vigentes; marcar la política como hecha al archivar. Verificar: revisión del diff.
- [ ] 3.3 `docs/CHANGELOG.md`: entrada del change. Verificar: revisión del diff.

## 4. Criterios de aceptación

- [ ] 4.1 `npm run lint`, `npm run typecheck`, `npm run test` y `npm run build` en `frontend/`, más `npm run perf:budget`. Verificar: todos con código 0.
- [ ] 4.2 `npx --no-install openspec validate adopt-browser-support-policy --strict` y `npx --no-install openspec validate --all --strict`. Verificar: los dos en verde.
