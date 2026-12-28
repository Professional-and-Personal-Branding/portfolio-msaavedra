> Sale de la rama de `adopt-browser-support-policy` después de su merge (usa su check de Newly available). TC reservado: **TC-75**.

## 1. Tokens

- [ ] 1.1 `theme.css`: tokens `--t-dur-fast`, `--t-dur-base`, `--t-dur-slow`, `--t-ease-out` y `--t-ease-in-out` en `:root, [data-theme]`, y `--ease-theme-out` y `--ease-theme-in-out` en `@theme inline` (D3). Verificar: `theme-css.spec.ts` suma los casos «Tokens en el contenedor del tema» y «Curvas como utilidades» y pasa.
- [ ] 1.2 `surface-card` con `transition: border-color var(--t-dur-fast) var(--t-ease-out)` (D3). Verificar: `npm run build` y revisión del CSS generado; `panel-motion.spec.ts` sigue en verde.

## 2. Entrada scroll-driven

- [ ] 2.1 `motion-attributes.ts`: `supportsScrollDrivenEntrance()` con la condición de D1, a prueba de `CSS` ausente. Verificar: test unitario con `CSS` ausente (falso), `supports` que devuelve falso y que devuelve verdadero.
- [ ] 2.2 `motion-section.tsx`: `data-motion` en `off`, `scroll` u `on` (D1); con `scroll` no se importa `entrance-animation`. Comentario de cabecera actualizado. Verificar: `motion-section.test.tsx` cubre las tres ramas (con `vi.stubGlobal('CSS', …)` para `scroll`): «Entrada con CSS donde hay soporte», «Sin remontaje», «Animaciones desactivadas» y «Módulo inaccesible»; los casos de `content-visibility` siguen verdes.
- [ ] 2.3 `theme.css`: `@keyframes t-enter` con `from` y `to`, el bloque `@supports (animation-timeline: view())` → `@media screen and (prefers-reduced-motion: no-preference)` → `[data-motion='scroll']` (D2), y la regla oculta de `[data-motion='on']` sin cambios. Verificar: `theme-css.spec.ts` suma el escenario «Keyframe con final explícito» (bloque condicionado, `to` con `opacity: 1` y `translate: none`, y ninguna regla fuera de `@keyframes` que dé `opacity: 0` a `[data-motion='scroll']`); `browser-support-usage.spec.ts` acepta el bloque.
- [ ] 2.4 `@media print` cubre `[data-motion='on'], [data-motion='scroll']` con `opacity`, `transform`, `translate` y `animation` en `!important` (D4). Verificar: `theme-css.spec.ts` lo comprueba sobre el texto, y `npm run print:check` (base descartable) sigue con una hoja por perfil.
- [ ] 2.5 `entrance-animation.ts`: `ENTRANCE_DURATION = 0.45` y `ease: [0.2, 0.8, 0.2, 1]` (D3). Verificar: `entrance-animation.test.ts` actualizado; `theme-css.spec.ts` compara la constante y la curva con `--t-dur-slow` y `--t-ease-out` leídos de `theme.css` («Motion alineado al token»).

## 3. Medición

- [ ] 3.1 `npm run build`; anotar el gzip del chunk de `entrance-animation` y de los chunks de `motion` que importa (D5, paso 1). Verificar: `verification/3.1-chunks.txt`.
- [ ] 3.2 Chrome con `puppeteer-core` contra el `dist/` servido: `/tech-lead-dotnet` hasta el pie, sin petición al chunk de la entrada; con `CSS.supports` forzado a falso, una petición (D5, paso 2). Verificar: `verification/3.2-red.txt` con las dos listas de peticiones.
- [ ] 3.3 `docs/relook/PROPUESTA-RELOOK.md`: «Supuestos sin verificar» con el ahorro medido y la F4 marcada como hecha en el plan por fases (D5). Verificar: revisión del diff.

## 4. App real sobre base descartable

- [ ] 4.1 Preparar una base descartable con el ejemplo (`prisma:deploy`, `SEED_DISPOSABLE_DB=1 npm run seed:example`, `admin:bootstrap` con credenciales de prueba generadas para la sesión), la API y la imagen de `frontend/Dockerfile` (o, si no se puede, el `dist/` con `vite preview`, anotado como desvío). Verificar: `GET /health` 200.
- [ ] 4.2 `A11Y_CHECK_DISPOSABLE_DB=1 A11Y_CHECK_PROFILE=ejemplo-backend npm run a11y:check -- <base>` con panel. Verificar: 0 `serious`/`critical` y «Violaciones de CSP: ninguna»; si alguna medición de contraste cae a mitad del fundido, el script desplaza hasta pasar el rango y se corrige en este change.
- [ ] 4.3 `PERF_CHECK_RUNS=5 PERF_CHECK_MIN_PERFORMANCE=85 npm run perf:check -- <base>`. Verificar: mediana de Performance ≥ 85 y CLS ≤ 0,1 en las tres páginas públicas, con la tabla en `verification/4.3-perf.txt` (es la línea base de LCP que usa la F5).
- [ ] 4.4 Recorrer TC-75 (D6), incluido el paso 5 en Firefox si está disponible (si no, anotarlo) y el paso 6 en el constructor. Verificar: transcripción en `verification/4.4-tc75.txt`.

## 5. Manual y cierre

- [ ] 5.1 `docs/MANUAL.md` y `docs/manual/index.html`: TC-75 con su bloque «Ejecutado», el índice lateral y la tabla de la suite (D6). Verificar: `npm run manual:check` con código 0.
- [ ] 5.2 `docs/CHANGELOG.md`. Verificar: revisión del diff.

## 6. Criterios de aceptación de la fase

- [ ] 6.1 `npm run lint`, `npm run typecheck`, `npm run test`, `npm run build` y `npm run perf:budget` en `frontend/`. Verificar: todos con código 0; `motion-section` y `entrance-animation` cubren las dos ramas.
- [ ] 6.2 `npx --no-install openspec validate relook-motion --strict` y `npx --no-install openspec validate --all --strict`. Verificar: los dos en verde.
