## MODIFIED Requirements

### Requirement: Rango de fechas
El dashboard SHALL permitir elegir el rango (por defecto los últimos 30 días) y propagarlo como `from` y `to` a la API; cambiar el rango SHALL recargar los datos. El rango elegido SHALL reflejarse en `?dias=` (7, 30, 90 o 365) con `replace`, y abrir `/admin` con ese parámetro SHALL usar ese rango. Un valor ausente o desconocido SHALL usar 30 días sin reescribir la URL.

#### Scenario: Cambio de rango
- **WHEN** se elige "últimos 7 días"
- **THEN** se pide `GET /api/admin/analytics/views?from=<hace 7 días>&to=<hoy>` y las cifras se actualizan

#### Scenario: Rango en la URL
- **WHEN** se elige "últimos 90 días" y se recarga la página
- **THEN** la URL es `/admin?dias=90`, el selector muestra «Últimos 90 días» y la API recibe ese rango

#### Scenario: Valor desconocido
- **WHEN** se abre `/admin?dias=15`
- **THEN** el selector muestra «Últimos 30 días», se pide ese rango y la URL no cambia

#### Scenario: Sin entrada nueva en el historial
- **WHEN** se cambia el rango dos veces y se pulsa *Atrás* en el navegador
- **THEN** se sale del Dashboard a la pantalla anterior, sin pasar por los rangos intermedios
