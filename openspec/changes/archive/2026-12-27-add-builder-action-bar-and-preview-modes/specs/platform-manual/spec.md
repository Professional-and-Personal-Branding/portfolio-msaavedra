## ADDED Requirements

### Requirement: Caso TC-58 de la barra del constructor y los modos de la vista previa
El manual SHALL incluir el caso TC-58 «Guardar desde la barra y ver el perfil en el teléfono y en papel» (barra, Ctrl/Cmd+S con y sin cambios y con el aviso abierto, preview fijo, conmutador a 375 px, modos Móvil e Impresión y Ctrl/Cmd+S en Portada y en un diálogo) y actualizar B3, B4 a B7, B9, B12, B13 y B15. SHALL decir que el aviso de una hoja es aproximado y que `print:check` es la fuente de verdad.

#### Scenario: Caso TC-58 alineado
- **WHEN** se ejecuta `npm run manual:check` con TC-58 en `MANUAL.md`, en `index.html` y en la tabla de la suite
- **THEN** termina con código 0 y las capturas `tc58-vista-movil.jpg` y `tc58-vista-impresion.jpg` figuran en el inventario de `manual:capture`

#### Scenario: Capturas del constructor al día
- **WHEN** se regeneran con `manual:capture` las capturas del constructor contra la base de ejemplo
- **THEN** ninguna muestra **Guardar** en el encabezado y cada una pesa 150 KB o menos

#### Scenario: Aviso de una hoja explicado
- **WHEN** se lee B13
- **THEN** describe los modos Escritorio, Móvil e Impresión, el aviso «Puede ocupar más de una hoja» como cálculo aproximado y remite a `npm run print:check`
