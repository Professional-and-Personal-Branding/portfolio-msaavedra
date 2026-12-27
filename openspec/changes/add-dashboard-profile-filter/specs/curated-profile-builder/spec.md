## ADDED Requirements

### Requirement: Bloque Actividad en la pestaña Publicación
Para un perfil guardado, Publicación SHALL mostrar después de **Enlaces de seguimiento** el bloque «Actividad · últimos 30 días»: las visitas de personas con la comparación del Dashboard, las aperturas por enlace del rango con una fila «Sin enlace» y **Ver en el Dashboard** (`/admin?perfil=<id>`). SHALL usar el agregado con `profileId` y el rango de 30 días del Dashboard, mirar lo guardado y no hacer peticiones con el perfil sin guardar.

#### Scenario: Perfil con visitas
- **WHEN** se abre Publicación de un perfil guardado y la API devuelve `total: 7`, `previous.total: 3` y `byShareLink` con «Acme» 4
- **THEN** el bloque muestra 7 visitas, «+4 frente a los 30 días anteriores (3)», «Acme» con 4, «Sin enlace» con 3 y **Ver en el Dashboard** enlaza a `/admin?perfil=<id>`

#### Scenario: Misma consulta que el Dashboard
- **WHEN** se abre `/admin?perfil=<id>` con el rango por defecto y después la pestaña Publicación de ese perfil dentro de los 5 minutos
- **THEN** el bloque se muestra con los datos ya pedidos y no sale una petición nueva a `/api/admin/analytics/views`

#### Scenario: Sin visitas
- **WHEN** la API devuelve `total: 0` para el perfil
- **THEN** el bloque dice «Nadie abrió este perfil en los últimos 30 días.» y mantiene **Ver en el Dashboard**

#### Scenario: Perfil sin guardar
- **WHEN** se abre Publicación en un perfil nuevo sin guardar
- **THEN** el bloque dice «Guardá el perfil para ver su actividad.» y no se llama a `/api/admin/analytics/views`

#### Scenario: Solo al abrir la pestaña
- **WHEN** se abre el constructor en la pestaña Identidad
- **THEN** no se llama a `/api/admin/analytics/views` hasta que se abre Publicación

#### Scenario: Cambios sin guardar
- **WHEN** con el bloque cargado se edita el título del perfil sin guardar
- **THEN** el bloque no cambia ni pide datos de nuevo

#### Scenario: Falla la consulta
- **WHEN** `/api/admin/analytics/views` responde 500
- **THEN** el bloque muestra un error con **Reintentar** y el resto de la pestaña y la barra de acciones siguen operativos
