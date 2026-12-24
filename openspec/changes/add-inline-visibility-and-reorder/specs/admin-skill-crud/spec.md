## ADDED Requirements

### Requirement: Reordenamiento de categorías y de skills
`PUT /api/admin/skill-categories/order` SHALL reordenar todas las categorías y `PUT /api/admin/skill-categories/:categoryId/skills/order` las skills de esa categoría, con `{ ids }`, `order` igual a la posición en una sola transacción y 204. Si `ids` no es una permutación exacta de lo actual SHALL responder 422 sin cambios; un cuerpo mal formado, 400; una categoría inexistente, 404; sin sesión, 401.

#### Scenario: Reordenar categorías
- **WHEN** se envían los ids de todas las categorías con la última primero
- **THEN** responde 204 y `GET /api/admin/skill-categories` y la sección de skills pública la muestran primera

#### Scenario: Reordenar las skills de una categoría
- **WHEN** se envían los ids de las skills de una categoría en otro orden
- **THEN** responde 204, la categoría las lista en ese orden y las skills de las demás categorías no cambian

#### Scenario: Skill de otra categoría
- **WHEN** la lista de una categoría incluye una skill que pertenece a otra
- **THEN** responde 422 y ningún `order` cambia

#### Scenario: Categoría inexistente
- **WHEN** se hace `PUT /api/admin/skill-categories/no-existe/skills/order`
- **THEN** responde 404
