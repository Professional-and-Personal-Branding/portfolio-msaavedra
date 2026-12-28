## ADDED Requirements

### Requirement: La transición entre perfiles no degrada el arranque
Con la transición entre perfiles, `perf:check` con `PERF_CHECK_RUNS=5` y `PERF_CHECK_MIN_PERFORMANCE=85` SHALL dar una mediana de Performance de 85 o más en las tres páginas públicas, y la mediana de LCP de cada una MUST NOT superar en más de 100 ms la de la línea base medida sin la transición. Si no se cumple, la transición SHALL retirarse y el foco al título se conserva.

#### Scenario: Dentro de la regla
- **WHEN** se corre `perf:check` sobre la rama con la misma base y máquina que la línea base de `relook-motion`
- **THEN** las tres páginas tienen mediana de Performance ≥ 85 y LCP ≤ línea base + 100 ms, y el script sale con código 0

#### Scenario: Regla de descarte
- **WHEN** alguna página da mediana de Performance < 85 o LCP > línea base + 100 ms
- **THEN** el change se archiva sin el CSS de la transición, sin la espera y sin `viewTransition`, con el foco al título, y la medición queda en `verification/`

#### Scenario: Presupuesto del arranque
- **WHEN** se corre `npm run build` y `npm run perf:budget`
- **THEN** el arranque sigue en 155 KB gzip o menos, con un solo JS de módulo
