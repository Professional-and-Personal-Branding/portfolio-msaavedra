## MODIFIED Requirements

### Requirement: Barra de acciones fija
`StickyActionBar` SHALL quedar fija al pie del contenido mientras se recorre la página, con el estado en `role="status"` («Cambios sin guardar» si hay cambios, vacío si no) y **Guardar**, deshabilitado sin cambios o mientras guarda. Mientras haya una barra montada, los avisos del panel SHALL ubicarse por encima de ella.

#### Scenario: Sin cambios
- **WHEN** se monta la barra con `dirty` en falso
- **THEN** **Guardar** está deshabilitado y la región de estado está vacía

#### Scenario: Con cambios
- **WHEN** `dirty` pasa a verdadero
- **THEN** la región de estado dice «Cambios sin guardar» y **Guardar** está habilitado

#### Scenario: Guardando
- **WHEN** `saving` es verdadero
- **THEN** el botón dice «Guardando…» y está deshabilitado

#### Scenario: El aviso no tapa la barra
- **WHEN** con una barra montada aparece un aviso de éxito
- **THEN** los avisos quedan a `calc(var(--admin-action-bar-h) + 24px)` del borde inferior (16 px en lugar de 24 en móvil) y, sin barras montadas, a 24 px (16 en móvil)

## ADDED Requirements

### Requirement: Avisos del panel accesibles y sin estilos en línea
Los avisos SHALL salir de `shared/components/ui/toast.tsx`, sin `sonner`: éxito en una región `role="status"` y error en una `role="alert"`, presentes desde que se monta el panel. Cada aviso SHALL mostrar texto, descripción opcional y **Cerrar aviso**, y cerrarse solo (éxito a los 5 s, error a los 10 s) salvo mientras el puntero o el foco estén encima. Habrá como mucho 3 a la vez. El componente MUST NOT insertar `<style>`.

#### Scenario: Aviso de éxito anunciado
- **WHEN** se llama a `toast.success('Perfil guardado')`
- **THEN** el texto aparece dentro de la región `role="status"`, que ya existía vacía antes del aviso

#### Scenario: Error con descripción
- **WHEN** se llama a `toast.error('No se pudo cambiar la visibilidad de X', { description: 'Abrí el formulario para revisar sus datos.' })`
- **THEN** el texto y la descripción aparecen dentro de la región `role="alert"` con el botón **Cerrar aviso**

#### Scenario: Pausa con el foco
- **WHEN** el foco está en **Cerrar aviso** de un aviso de éxito y pasan más de 5 s
- **THEN** el aviso sigue visible y se cierra a los 5 s de que el foco sale

#### Scenario: Cerrar todos
- **WHEN** se llama a `toast.dismiss()` con avisos visibles
- **THEN** no queda ninguno y las dos regiones siguen en el documento

#### Scenario: Tope de avisos
- **WHEN** se disparan cuatro avisos seguidos
- **THEN** se ven los tres últimos

#### Scenario: Sin elementos de estilo
- **WHEN** se monta el `Toaster` y se muestra un aviso
- **THEN** el documento no tiene ningún `<style>` nuevo
