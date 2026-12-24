## MODIFIED Requirements

### Requirement: Listado y ficha de perfiles curados
`/admin/perfiles` SHALL listar los perfiles de `GET /api/admin/curated-profiles` con slug, título en español, tipo de rol, visibilidad y visitas, y permitir crear uno nuevo, abrir su ficha en `/admin/perfiles/{id}` y borrarlo con confirmación que advierta que también se borran sus visitas. Por defecto SHALL ocultar los archivados, que se ven eligiendo *Archivados* o *Todos* en **Mostrar**.

#### Scenario: Listado
- **WHEN** la API devuelve 14 perfiles, ninguno archivado
- **THEN** se listan los 14 con su slug, visibilidad y número de visitas

#### Scenario: Crear
- **WHEN** se pulsa "Nuevo perfil"
- **THEN** se abre la ficha en blanco con los valores por defecto (layout `classic`, visibilidad `PUBLIC`, secciones por defecto)

#### Scenario: Archivados ocultos por defecto
- **WHEN** la API devuelve 9 perfiles, uno de ellos archivado, y se abre `/admin/perfiles`
- **THEN** se listan 8, el archivado no aparece y la barra dice «Mostrando 8 de 9 perfiles»

#### Scenario: Ver los archivados
- **WHEN** se elige *Archivados* en **Mostrar**
- **THEN** la URL lleva `?estado=archivados` y se lista solo el archivado, con su marca «Archivado»

## ADDED Requirements

### Requirement: Búsqueda, filtro y agrupación de perfiles
`/admin/perfiles` SHALL buscar por título (ES y EN), slug, tipo de rol y tecnología destacada, con **Mostrar** (`?estado=activos|archivados|todos`, *Activos* por defecto). El Switch «Agrupar por tipo de rol» (`?agrupar=rol`) SHALL agrupar por tipo de rol en orden de primera aparición, con «Sin tipo de rol» primero, un `h2` con nombre y cantidad por grupo y sin grupos vacíos. Sin agrupar, el orden SHALL ser el de la API.

#### Scenario: Buscar por tipo de rol
- **WHEN** se busca «fullstack»
- **THEN** se listan los perfiles con tipo de rol *Fullstack* y ningún otro

#### Scenario: Buscar por slug
- **WHEN** se busca «dirigido»
- **THEN** se lista solo `ejemplo-dirigido`

#### Scenario: Agrupar
- **WHEN** se activa «Agrupar por tipo de rol» con los perfiles activos del ejemplo
- **THEN** la URL lleva `?agrupar=rol`, el primer grupo es «Sin tipo de rol · 1» con `all` y hay un grupo «Backend · 2»

#### Scenario: Agrupar con búsqueda
- **WHEN** con `?agrupar=rol` se busca «backend»
- **THEN** solo se pinta el grupo «Backend» y no hay encabezados de grupos sin filas

#### Scenario: Desactivar la agrupación
- **WHEN** se apaga el Switch
- **THEN** la URL queda sin `agrupar` y la lista vuelve al orden de la API, sin encabezados de grupo
