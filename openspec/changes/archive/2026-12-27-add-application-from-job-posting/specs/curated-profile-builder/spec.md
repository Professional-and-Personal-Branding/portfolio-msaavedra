## ADDED Requirements

### Requirement: Registrar la postulación desde Publicación
La pestaña Publicación SHALL ofrecer **Registrar postulación**, un enlace a `/admin/postulaciones?nueva=1&perfil={id}` del perfil guardado. Sin perfil guardado SHALL estar deshabilitado con «Guardá el perfil primero para registrar una postulación.». Con cambios sin guardar, la navegación SHALL pasar por el aviso de borrador sin guardar.

#### Scenario: Perfil guardado
- **WHEN** en `/admin/perfiles/{id}?tab=publicacion` se pulsa **Registrar postulación**
- **THEN** se navega a `/admin/postulaciones?nueva=1&perfil={id}` con el perfil elegido y la casilla «Crear enlace de seguimiento» marcada

#### Scenario: Perfil nuevo
- **WHEN** se abre Publicación de un perfil que todavía no se guardó
- **THEN** **Registrar postulación** está deshabilitado y su descripción es «Guardá el perfil primero para registrar una postulación.»

#### Scenario: Cambios sin guardar
- **WHEN** hay cambios sin guardar y se pulsa **Registrar postulación**
- **THEN** aparece «Tenés cambios sin guardar» y **Seguir editando** conserva el borrador sin navegar
