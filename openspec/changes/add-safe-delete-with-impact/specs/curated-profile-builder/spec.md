## ADDED Requirements

### Requirement: Borrar un perfil curado muestra lo que se pierde
El borrado de un perfil curado SHALL detallar sus visitas registradas, sus enlaces de seguimiento activos y las postulaciones que quedan sin perfil vinculado, omitiendo las cifras en cero, con datos de `GET …/share-links` y `GET /api/admin/applications` pedidos al abrir. Si el perfil no está archivado SHALL ofrecer **Archivar en su lugar**, que lo archiva sin otra confirmación y nunca llama al `DELETE`.

#### Scenario: Perfil con enlaces y postulaciones
- **WHEN** se abre el borrado de un perfil con 12 visitas, 2 enlaces activos, 1 revocado y 1 postulación vinculada
- **THEN** el diálogo dice «Se pierden 12 visitas registradas y 2 enlaces de seguimiento activos; 1 postulación queda sin perfil vinculado.»

#### Scenario: Archivar en su lugar
- **WHEN** en el borrado de *ejemplo-dirigido* se pulsa **Archivar en su lugar**
- **THEN** se envía `POST /api/admin/curated-profiles/<id>/archive`, ningún `DELETE`, se avisa «<título> quedó archivado.» y con **Mostrar** en *Activos* la fila sale de la lista

#### Scenario: Ya archivado
- **WHEN** se abre el borrado de un perfil archivado
- **THEN** no aparece **Archivar en su lugar**

#### Scenario: Los datos extra fallan
- **WHEN** `GET /api/admin/applications` responde 500 con el diálogo abierto
- **THEN** el diálogo dice «No se pudo comprobar los enlaces y las postulaciones.» y **Borrar** queda habilitado
