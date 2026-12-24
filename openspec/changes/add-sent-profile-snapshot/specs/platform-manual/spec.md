## ADDED Requirements

### Requirement: Caso TC-68 de la versión enviada
El manual SHALL incluir el caso TC-68 «Ver la versión enviada de una postulación» (captura al pasar a *Postulada* con idioma, cambios por sección, descarga, reapertura que conserva la versión, postulación sin perfil y `sent-snapshots:purge` en simulación) y actualizar B15 con la versión enviada, la retención de 180 días y sus mensajes. La captura nueva SHALL generarse con `manual:capture` contra la base de ejemplo.

#### Scenario: Caso TC-68 alineado
- **WHEN** se ejecuta `npm run manual:check` con TC-68 en `MANUAL.md`, en `index.html` y en la tabla de la suite
- **THEN** termina con código 0 y la captura `tc68-version-enviada.jpg` figura en el inventario de `manual:capture`

#### Scenario: Captura reproducible
- **WHEN** se regenera `tc68-version-enviada` dos veces seguidas contra la misma base de ejemplo
- **THEN** las dos imágenes muestran el diálogo de *Atlas Demo* con «No cambió nada desde que lo enviaste.»
