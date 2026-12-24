## ADDED Requirements

### Requirement: Borrador recuperable después del vencimiento de la sesión
Si con cambios sin guardar se elige **Ir al login** en la reautenticación, la ficha SHALL dejar su borrador en un store en memoria del panel. Al volver a abrir el mismo perfil (o un perfil nuevo) en la pestaña, SHALL ofrecer **Recuperar** o **Descartar** en `role="status"` y avisar si el perfil cambió desde entonces. MUST NOT usar `localStorage`, `sessionStorage` ni IndexedDB.

#### Scenario: Recuperar
- **WHEN** con el título editado se elige **Ir al login**, se vuelve a entrar y la app vuelve a `/admin/perfiles/{id}`
- **THEN** aparece «Hay cambios sin guardar de las HH:MM…» y **Recuperar** pone el título editado, con la barra en «Cambios sin guardar»

#### Scenario: Descartar
- **WHEN** en ese aviso se pulsa **Descartar**
- **THEN** la ficha muestra lo guardado, el aviso desaparece y no vuelve a aparecer al reabrir el perfil

#### Scenario: El perfil cambió después
- **WHEN** el `updatedAt` del perfil es distinto del que tenía al guardarse la copia
- **THEN** el aviso suma «El perfil cambió después; si recuperás y guardás, esos cambios se reemplazan»

#### Scenario: Sin cambios no hay copia
- **WHEN** sin cambios sin guardar se elige **Ir al login** y se vuelve a la ficha
- **THEN** no aparece el aviso de recuperación

#### Scenario: Volver a entrar desde el diálogo no necesita copia
- **WHEN** con cambios se vuelve a entrar desde el diálogo sin salir de la ficha
- **THEN** el borrador sigue en pantalla y no aparece el aviso de recuperación

#### Scenario: La copia no sobrevive a una recarga
- **WHEN** después de **Ir al login** se recarga la pestaña, se entra y se abre el perfil
- **THEN** no aparece el aviso de recuperación

#### Scenario: Cerrar sesión borra la copia
- **WHEN** con una copia pendiente se cierra la sesión desde el menú **Cuenta**, se vuelve a entrar y se abre el perfil
- **THEN** no aparece el aviso de recuperación

#### Scenario: Guardar borra la copia
- **WHEN** se recupera el borrador y se guarda con éxito, y después se vuelve a abrir el perfil
- **THEN** no aparece el aviso de recuperación

#### Scenario: Sin almacenamiento del navegador
- **WHEN** se guarda la copia del borrador
- **THEN** `localStorage` y `sessionStorage` no cambian
