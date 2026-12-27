## ADDED Requirements

### Requirement: Campo de tags con autocompletado accesible
Los campos de tags del panel SHALL ser un combobox (`role="combobox"`, `aria-expanded`, `aria-controls`, `aria-autocomplete="list"` y `aria-activedescendant`) con un `listbox` de hasta 8 opciones en el mismo árbol, sin dependencias nuevas. Las flechas SHALL mover la opción activa sin sacar el foco del campo; Enter SHALL agregar la opción activa o, sin ella, lo escrito, sin enviar el formulario; Tab SHALL cerrar la lista sin agregar nada.

#### Scenario: Elegir con las flechas
- **WHEN** el foco está en Tags, se escribe «ja» y se pulsa flecha abajo
- **THEN** la lista está abierta (`aria-expanded="true"`), `aria-activedescendant` apunta a la opción `java` y el foco sigue en el campo

#### Scenario: Enter agrega la opción activa
- **WHEN** la opción activa es `java` y se pulsa Enter
- **THEN** `java` aparece como chip, el campo queda vacío, la lista se cierra y no se envía el formulario

#### Scenario: Enter sin opción activa
- **WHEN** se escribe un texto sin mover la opción activa y se pulsa Enter
- **THEN** se agrega lo escrito como hoy, con la regla de reuso del tag existente

#### Scenario: Tab no agrega
- **WHEN** la lista está abierta con una opción activa y se pulsa Tab
- **THEN** la lista se cierra, no se agrega ningún chip y el foco pasa al control siguiente

#### Scenario: Elegir con el mouse
- **WHEN** se hace clic en una opción
- **THEN** se agrega esa opción y el foco sigue en el campo

#### Scenario: Cantidad anunciada
- **WHEN** la lista se abre o cambia el filtro
- **THEN** una región `role="status"` anuncia «N sugerencias» o «Sin sugerencias»

### Requirement: Escape en un combobox abierto dentro de un diálogo
En un diálogo del panel, Escape con un combobox expandido SHALL cerrar solo su lista, sin cerrar el diálogo ni abrir el aviso de cambios sin guardar. Con la lista cerrada, Escape SHALL cerrar el diálogo como hasta ahora. Las teclas con Ctrl o Meta MUST NOT detenerse en el campo, así que Ctrl/Cmd+S SHALL guardar el formulario también con la lista abierta.

#### Scenario: Primer Escape
- **WHEN** la lista de Tags está abierta en «Editar experiencia» con un chip agregado y se pulsa Escape
- **THEN** la lista se cierra, el diálogo sigue abierto y no aparece «Tenés cambios sin guardar»

#### Scenario: Segundo Escape
- **WHEN** a continuación se pulsa Escape otra vez
- **THEN** aparece «Tenés cambios sin guardar», como con cualquier cierre de un formulario con cambios

#### Scenario: Otro diálogo sin combobox
- **WHEN** se pulsa Escape en un diálogo cuyo foco no está en un combobox expandido
- **THEN** el diálogo se cierra o avisa igual que antes de este change

#### Scenario: Guardar con la lista abierta
- **WHEN** la lista de Tags está abierta, el formulario tiene cambios y se pulsa Ctrl/Cmd+S
- **THEN** el formulario se guarda por el mismo camino que **Guardar** y el texto escrito sin agregar no se guarda
