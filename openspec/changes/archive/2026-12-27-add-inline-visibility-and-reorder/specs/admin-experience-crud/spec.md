## ADDED Requirements

### Requirement: Reordenamiento de experiencias
`PUT /api/admin/experiences/order` con `{ ids }` SHALL recibir los ids de todas las experiencias, ocultas incluidas, asignar `order` igual a la posición en una sola transacción y responder 204. Si `ids` no es una permutación exacta de las experiencias actuales SHALL responder 422 sin cambiar nada; un cuerpo mal formado, 400; sin sesión, 401. El orden público MUST seguir siendo el cronológico, con `order` solo como desempate.

#### Scenario: Reordenar dos experiencias del mismo mes
- **WHEN** dos experiencias empiezan en `2023-01` y se envía la lista completa con la segunda antes que la primera
- **THEN** responde 204 y `GET /api/experiences` las devuelve en el orden nuevo, sin mover ninguna otra

#### Scenario: El orden público sigue siendo cronológico
- **WHEN** se envía una lista que pone la experiencia más antigua en la posición 0
- **THEN** responde 204 y `GET /api/experiences` y los perfiles curados la siguen mostrando última

#### Scenario: Falta una experiencia
- **WHEN** se envían todos los ids menos uno
- **THEN** responde 422 y ningún `order` cambia

#### Scenario: Id desconocido
- **WHEN** la lista trae todos los ids más uno que no existe
- **THEN** responde 422 y ningún `order` cambia

#### Scenario: Ids repetidos
- **WHEN** la lista repite un id
- **THEN** responde 400

#### Scenario: Sin sesión
- **WHEN** se envía la petición sin cookie ni Bearer válidos
- **THEN** responde 401 y ningún `order` cambia
