## ADDED Requirements

### Requirement: Caso TC-63 del seguimiento de postulaciones
El manual SHALL incluir el caso TC-63 «Seguimiento de postulaciones: Para hacer hoy» (próxima acción desde la fila y desde el diálogo, bloque y filtro *Para hoy*, «La abrieron hoy», cambio de estado desde la fila con la confirmación de *Aceptada*, campo oculto en una cerrada y la sugerencia del perfil frío en Revisión) y actualizar B15 y B16 (15 reglas). La captura nueva SHALL generarse con `manual:capture` contra la base de ejemplo.

#### Scenario: Caso TC-63 alineado
- **WHEN** se ejecuta `npm run manual:check` con TC-63 en `MANUAL.md`, en `index.html` y en la tabla de la suite
- **THEN** termina con código 0 y la captura `tc63-para-hacer-hoy.jpg` figura en el inventario de `manual:capture`

#### Scenario: Reglas documentadas
- **WHEN** se lee B16
- **THEN** la tabla tiene 15 reglas, con `curated.no-recent-views` como sugerencia, y dice que esa regla no corre en `npm run cv:lint`

#### Scenario: Captura reproducible
- **WHEN** se regenera `tc63-para-hacer-hoy` dos días seguidos contra la misma base de ejemplo
- **THEN** las dos imágenes muestran *Atlas Demo* con «Hoy»
