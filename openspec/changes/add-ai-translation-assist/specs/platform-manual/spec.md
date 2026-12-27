## ADDED Requirements

### Requirement: Caso TC-69 de la traducción asistida
El manual SHALL incluir el caso TC-69 «Proponer y aplicar traducciones al inglés con IA» (botón oculto con la IA apagada, costo estimado, dos muestras, ganadora y empate, avisos del juez, aplicar un campo, Regenerar, tope agotado y un email bloqueado) y actualizar B12, B13 y B18. Las capturas SHALL salir de `manual:capture` con `AI_PROVIDER=fake`, sin red ni clave real.

#### Scenario: Caso TC-69 alineado
- **WHEN** se ejecuta `npm run manual:check` con TC-69 en `MANUAL.md`, en `index.html` y en la tabla de la suite
- **THEN** termina con código 0 y las capturas `tc69-costo.jpg` y `tc69-propuesta.jpg` figuran en el inventario de `manual:capture`

#### Scenario: Mensajes literales
- **WHEN** se lee B13
- **THEN** lista literalmente «Proponer traducción», «Guardá los cambios para proponer traducciones», «No alcanza el tope del mes» y «Revisá las cifras»

#### Scenario: Paso con Anthropic real
- **WHEN** se lee TC-69
- **THEN** el paso con la clave real queda marcado como del owner, con `npm run ai:eval` y la clave del workspace de evals, y el caso no se da por verificado sin él
