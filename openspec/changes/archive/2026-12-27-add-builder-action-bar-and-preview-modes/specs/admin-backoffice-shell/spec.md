## ADDED Requirements

### Requirement: Atajo de guardado del panel
El panel SHALL ofrecer Ctrl+S y Cmd+S a las pantallas y diálogos que lo registran. Con al menos un registro montado, el atajo SHALL cancelar siempre el «Guardar como» del navegador y SHALL atenderlo solo el último registro montado. MUST NOT guardar si el foco está en una confirmación (`role="alertdialog"`), si la tecla se repite o si va con Alt o Shift. Sin registros, el panel MUST NOT interceptar la tecla.

#### Scenario: El diálogo de encima gana
- **WHEN** en la Portada con cambios se abre el diálogo de un idioma, se lo edita y se pulsa Ctrl+S
- **THEN** se guarda el idioma y no se llama a `PUT /api/admin/profile`

#### Scenario: Confirmación abierta
- **WHEN** con un registro habilitado el foco está en una confirmación abierta y se pulsa Ctrl+S
- **THEN** el evento queda con `defaultPrevented` y no se llama al guardado

#### Scenario: Pantalla sin atajo
- **WHEN** en el Dashboard se pulsa Ctrl+S
- **THEN** el panel no cancela el evento

#### Scenario: Tecla repetida o con Shift
- **WHEN** con un registro habilitado llega un `keydown` de Ctrl+S con `repeat` verdadero, o uno de Ctrl+Shift+S
- **THEN** no se llama al guardado

#### Scenario: Al cerrar un diálogo vuelve la pantalla
- **WHEN** se cierra el diálogo de un idioma sobre la Portada con cambios y se pulsa Ctrl+S
- **THEN** se llama a `PUT /api/admin/profile`
