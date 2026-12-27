## ADDED Requirements

### Requirement: Tope de CLS en perf:check
`perf:check` SHALL fallar con código 1 si la mediana de Cumulative Layout Shift de una página pública supera `PERF_CHECK_MAX_CLS` (0,1 por defecto) y SHALL informar el CLS y el LCP de cada página. Con `PERF_CHECK_SCREEN_WIDTH` SHALL emular esa anchura de pantalla móvil; sin ella, la emulación por defecto de Lighthouse.

#### Scenario: CLS dentro del tope
- **WHEN** se corre `perf:check` contra la imagen de producción y una base descartable y la home mide CLS 0,02
- **THEN** la home no hace fallar el script por CLS

#### Scenario: CLS por encima
- **WHEN** una página pública da una mediana de CLS de 0,15
- **THEN** el script la informa con su valor y sale con código 1

#### Scenario: Corrida a 375 px
- **WHEN** se corre con `PERF_CHECK_SCREEN_WIDTH=375`
- **THEN** el reporte indica 375 px de ancho y lista el LCP y el CLS de cada página
