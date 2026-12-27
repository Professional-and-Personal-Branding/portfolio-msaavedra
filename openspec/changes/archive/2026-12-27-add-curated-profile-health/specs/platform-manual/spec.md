## ADDED Requirements

### Requirement: Caso TC-65 de la salud del perfil
El manual SHALL incluir el caso TC-65 «Revisar un perfil antes de publicarlo» (semáforo en Perfiles, bloque «Antes de publicar», **Abrir** a la pestaña exacta, nota de lo guardado, visitas de 30 días y contador de Revisión) y actualizar B8, B12 y B16. La captura nueva SHALL generarse con `manual:capture` contra la base de ejemplo.

#### Scenario: Caso TC-65 alineado
- **WHEN** se ejecuta `npm run manual:check` con TC-65 en `MANUAL.md`, en `index.html` y en la tabla de la suite
- **THEN** termina con código 0 y la captura `tc65-antes-de-publicar.jpg` figura en el inventario de `manual:capture`

#### Scenario: Chequeos documentados
- **WHEN** se lee B12
- **THEN** explica los niveles, los dos chequeos de secciones con su severidad, la ventana de visitas de 30 días y que el bloque refleja lo guardado

#### Scenario: Captura reproducible
- **WHEN** se regenera `tc65-antes-de-publicar` dos veces seguidas contra la misma base de ejemplo
- **THEN** las dos imágenes muestran el hallazgo del tag `cobol` y el script hizo como mucho un `PATCH`
