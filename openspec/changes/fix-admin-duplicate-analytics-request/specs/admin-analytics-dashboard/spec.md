## ADDED Requirements

### Requirement: Un pedido del agregado por combinación de filtros
En una carga de `/admin`, en cualquier ancho de pantalla, el Dashboard SHALL pedir `GET /api/admin/analytics/views` una sola vez por combinación de `from`, `to` y `profileId`. Volver a una combinación vista en los últimos 5 minutos MUST NOT pedirla de nuevo. No cuentan el reintento tras un error distinto de 401 y 404, el reenvío después de reautenticarse ni **Reintentar**.

#### Scenario: Carga en un teléfono
- **WHEN** se abre `/admin` en un viewport de 375 × 812 táctil
- **THEN** sale un solo pedido al agregado, con el rango de 30 días y sin `profileId`

#### Scenario: Carga en escritorio con filtros
- **WHEN** se abre `/admin?perfil=<id>&dias=7` en un viewport de escritorio
- **THEN** sale un solo pedido al agregado, con ese `profileId` y el rango de 7 días, y ninguno sin `profileId`

#### Scenario: Volver a un rango ya visto
- **WHEN** en `/admin` se pasa de 30 días a 7 y enseguida de vuelta a 30
- **THEN** hay un pedido para 30 días y uno para 7, y el regreso a 30 no pide de nuevo
