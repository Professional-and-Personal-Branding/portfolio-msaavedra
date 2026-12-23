## ADDED Requirements

### Requirement: Caso TC-56 del kit del panel
El manual SHALL incluir el caso TC-56 «Kit del panel» (tooltip de un botón de ícono con mouse y teclado, confirmación destructiva frente a neutral, insignias de Postulaciones con ícono y barra fija de Portada con un aviso que no la tapa) y actualizar B3, B4, B5, B15 y B18. La captura nueva SHALL generarse con `manual:capture` contra la base de ejemplo, sin confirmar ningún borrado.

#### Scenario: Caso TC-56 alineado
- **WHEN** se ejecuta `npm run manual:check` con TC-56 en `MANUAL.md`, en `index.html` y en la tabla de la suite
- **THEN** termina con código 0 y la captura `tc56-confirmar-borrado.jpg` figura en el inventario de `manual:capture`

#### Scenario: Captura sin escrituras
- **WHEN** se genera `tc56-confirmar-borrado` contra la API de ejemplo
- **THEN** el diálogo «Borrar experiencia» queda abierto en la imagen y la experiencia sigue en la base

#### Scenario: Barra de Portada documentada
- **WHEN** se lee B3
- **THEN** describe la barra fija con «Guardar portada» y «Cambios sin guardar», y que los avisos aparecen por encima de ella
