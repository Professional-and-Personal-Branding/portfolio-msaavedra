## ADDED Requirements

### Requirement: La entrada scroll-driven llega a opacidad plena cerca del borde
La entrada de `[data-motion='scroll']` SHALL usar `animation-range: entry 0% entry 20%`, de modo que una sección que asoma en el pliegue llegue a opacidad 1 con poco desplazamiento y su texto atenuado no baje de 4,5:1 mientras se mide. El keyframe `t-enter` MUST conservar `from` y `to` explícitos y la regla MUST seguir dentro de `@supports (animation-timeline: view())` y de `prefers-reduced-motion: no-preference`.

#### Scenario: Tramo corto
- **WHEN** se lee `theme.css`
- **THEN** la regla de `[data-motion='scroll']` declara `animation-range: entry 0% entry 20%`, y `from` y `to` de `@keyframes t-enter` no cambian

#### Scenario: Sección en el pliegue
- **WHEN** `perf:check` con `PERF_CHECK_RUNS=5` mide `/`, un perfil y su variante `?lang=en&theme=modern-dark&layout=sidebar` con los datos de ejemplo
- **THEN** la mediana de Accessibility es 100 en las tres, la de Performance no baja de la medida antes del cambio y `color-contrast` no reporta nodos
