## MODIFIED Requirements

### Requirement: Panel de visitas
`/admin` SHALL mostrar, desde `GET /api/admin/analytics/views`, el total de visitas de personas (`HUMAN`) del rango y los desgloses por idioma (`byLocale`) y por día (`byDay`); sin un perfil elegido, también el desglose por perfil (`byProfile`), de mayor a menor. Sin visitas de personas, el estado vacío SHALL convivir con la tabla **Por tipo** cuando hay visitas propias o de bots.

#### Scenario: Dashboard con datos
- **WHEN** la API devuelve `total: 12`, dos perfiles y dos idiomas
- **THEN** se muestra 12 como total, los dos perfiles ordenados de mayor a menor y los dos idiomas con su cantidad

#### Scenario: Sin visitas
- **WHEN** la API devuelve `total: 0`, listas vacías y `byKind` en cero
- **THEN** se muestra un estado vacío explicando que todavía no hay visitas, sin errores

#### Scenario: Solo visitas propias o de bots
- **WHEN** la API devuelve `total: 0` y `byKind` con 3 `OWNER` y 2 `BOT`
- **THEN** se muestra el estado vacío de las visitas de personas y, debajo, la tabla **Por tipo** con esos conteos

#### Scenario: Con un perfil elegido
- **WHEN** se abre `/admin?perfil=<id de all>` y la API devuelve `total: 5` para ese perfil
- **THEN** se muestra 5 como total, la sección **Por perfil** y la tarjeta «Perfiles vistos» no aparecen y las demás secciones muestran los datos de `all`

## ADDED Requirements

### Requirement: Filtro por perfil en el Dashboard
El Dashboard SHALL ofrecer un selector **Perfil** («Todos los perfiles» y cada perfil, los archivados al final y marcados) reflejado en `?perfil=<id>` con `replace`, conservando `?dias=`, y SHALL pedir la API con ese `profileId`. Con un perfil, SHALL mostrar «Mostrando solo <slug>» con **Editar**, **Ver** (si no está archivado) y **Quitar filtro**. Un id desconocido SHALL mostrar «Todos los perfiles» sin reescribir la URL. Cada fila de **Por perfil** SHALL enlazar a **Solo este**.

#### Scenario: Elegir un perfil
- **WHEN** en `/admin?dias=90` se elige `tech-lead-dotnet` en **Perfil**
- **THEN** la URL pasa a `/admin?dias=90&perfil=<id>` sin sumar una entrada al historial, la API recibe `profileId=<id>` con el rango de 90 días y aparece «Mostrando solo tech-lead-dotnet»

#### Scenario: Solo este
- **WHEN** en **Por perfil** se pulsa **Solo este** en la fila de `all`
- **THEN** la URL suma `?perfil=<id de all>`, conserva `?dias=` y el selector muestra `all`

#### Scenario: Quitar filtro
- **WHEN** con un perfil elegido se pulsa **Quitar filtro**
- **THEN** la URL queda sin `?perfil=`, el selector muestra «Todos los perfiles» y vuelve la sección **Por perfil**

#### Scenario: Recargar
- **WHEN** se recarga `/admin?perfil=<id>&dias=7`
- **THEN** se pide la API una sola vez, con ese `profileId` y el rango de 7 días, y no antes sin el filtro

#### Scenario: Id desconocido
- **WHEN** se abre `/admin?perfil=no-existe`
- **THEN** el selector muestra «Todos los perfiles», la API se pide sin `profileId` y la URL no cambia

#### Scenario: Perfil borrado mientras se mira
- **WHEN** la API responde 404 a la consulta con `profileId`
- **THEN** se muestra «Ese perfil ya no existe.» con **Ver todos los perfiles**, que quita `?perfil=`

#### Scenario: Perfil archivado
- **WHEN** se elige un perfil archivado
- **THEN** la franja lo marca `archivado`, ofrece **Editar** y no ofrece **Ver**

#### Scenario: Perfil sin visitas en el rango
- **WHEN** el perfil elegido tiene `total: 0` y `byKind` en cero
- **THEN** se muestra «Este perfil no tuvo visitas de personas en el rango.»

### Requirement: Comparación con el período anterior en el Dashboard
Bajo la cifra «Visitas en el rango», el Dashboard SHALL mostrar la diferencia con `previous.total` como texto, con signo y el total anterior, nombrando el período por su largo (los N días anteriores o el año anterior), sin porcentajes y sin depender del color. Con `previous.total` en 0 SHALL decir que no hubo visitas de personas en ese período.

#### Scenario: Sube
- **WHEN** con 30 días la API devuelve `total: 12` y `previous.total: 8`
- **THEN** se lee «+4 frente a los 30 días anteriores (8)»

#### Scenario: Baja
- **WHEN** con 7 días la API devuelve `total: 3` y `previous.total: 5`
- **THEN** se lee «−2 frente a los 7 días anteriores (5)»

#### Scenario: Igual
- **WHEN** la API devuelve `total: 6` y `previous.total: 6` con 90 días
- **THEN** se lee «Igual que los 90 días anteriores (6)»

#### Scenario: Sin período anterior
- **WHEN** la API devuelve `previous.total: 0` con 30 días
- **THEN** se lee «Sin visitas de personas en los 30 días anteriores»

#### Scenario: Último año
- **WHEN** con «Último año» la API devuelve `total: 40` y `previous.total: 25`
- **THEN** se lee «+15 frente al año anterior (25)»

#### Scenario: Con un perfil elegido
- **WHEN** con `?perfil=<id>` la API devuelve `total: 2` y `previous.total: 0`
- **THEN** la comparación usa esas cifras del perfil
