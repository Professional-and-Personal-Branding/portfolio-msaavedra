## ADDED Requirements

### Requirement: La Portada guarda desde la barra fija
La Portada SHALL guardar desde una `StickyActionBar` dentro de su formulario, con el botón «Guardar portada», que sigue enviando el formulario. El aviso «Cambios sin guardar», el guardián de salida y la validación MUST NOT cambiar de comportamiento.

#### Scenario: Guardar sin bajar
- **WHEN** se edita el titular y, sin desplazarse hasta el final del formulario, se pulsa **Guardar portada** en la barra
- **THEN** se llama a `PUT /api/admin/profile` con el borrador y aparece el aviso de éxito por encima de la barra

#### Scenario: Barra a la vista
- **WHEN** en un viewport de 375 × 812 se desplaza el formulario hasta la mitad
- **THEN** la barra con **Guardar portada** sigue visible al pie del contenido

#### Scenario: Sin cambios
- **WHEN** se abre la Portada sin editar nada
- **THEN** **Guardar portada** está deshabilitado y la barra no dice «Cambios sin guardar»
