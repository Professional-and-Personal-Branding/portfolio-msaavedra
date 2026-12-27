## ADDED Requirements

### Requirement: La auditoría recorre el combobox de tags con el teclado
Con credenciales de prueba, `a11y:check` SHALL auditar en móvil y escritorio `admin-tags-combobox`: el campo Tags de «Nueva experiencia» en `/admin/experiencias` con la lista abierta por flecha abajo. SHALL verificar con el teclado `aria-expanded`, que `aria-activedescendant` apunte a una opción existente, que Escape cierre la lista con el diálogo abierto y que un segundo Escape lo cierre. Ninguna escritura a `/api/admin/`.

#### Scenario: Lista abierta sin violaciones
- **WHEN** se corre `a11y:check` con credenciales de prueba sobre una base descartable
- **THEN** el reporte incluye `admin-tags-combobox` en los dos viewports con 0 violaciones `serious` y 0 `critical` y el recorrido de teclado sin problemas

#### Scenario: Escape cierra solo la lista
- **WHEN** el recorrido pulsa Escape con la lista abierta
- **THEN** el campo queda con `aria-expanded="false"` y el `role="dialog"` sigue en la página; si se cierra el diálogo, la entrada cuenta como problema

#### Scenario: Sin escrituras
- **WHEN** termina la entrada `admin-tags-combobox`
- **THEN** no se envió ningún `POST`, `PATCH`, `PUT` ni `DELETE` a `/api/admin/`

#### Scenario: La lista no aparece
- **WHEN** el `listbox` no aparece a los 5 segundos de pulsar flecha abajo
- **THEN** la entrada cuenta como problema y el comando sale con código distinto de 0
