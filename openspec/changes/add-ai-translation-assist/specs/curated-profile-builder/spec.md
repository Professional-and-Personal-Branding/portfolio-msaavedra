## ADDED Requirements

### Requirement: Proponer traducción desde el aviso de faltantes
El aviso de faltantes SHALL mostrar **Proponer traducción** solo si `GET /api/admin/ai/usage` responde `enabled: true`, el preview está en EN, ya cargó y hay faltantes. Con la IA apagada, la consulta cargando o con error, el botón MUST NOT renderizarse y el aviso SHALL quedar igual que antes. Con cambios sin guardar o el tope agotado, SHALL estar deshabilitado con su motivo.

#### Scenario: IA apagada
- **WHEN** el preview está en EN con faltantes y el uso de IA responde `enabled: false`
- **THEN** no existe ningún botón «Proponer traducción» y el texto del aviso es el mismo que sin el change

#### Scenario: IA encendida
- **WHEN** el preview está en EN con faltantes y el uso responde `enabled: true` con `state: "OK"`
- **THEN** aparece **Proponer traducción** habilitado

#### Scenario: Preview en español
- **WHEN** el preview está en ES, aunque la IA esté encendida
- **THEN** no hay botón

#### Scenario: Cambios sin guardar
- **WHEN** el constructor tiene cambios sin guardar
- **THEN** el botón está deshabilitado y su descripción accesible dice «Guardá los cambios para proponer traducciones»

#### Scenario: Tope agotado
- **WHEN** el uso responde `state: "EXHAUSTED"`
- **THEN** el botón está deshabilitado con «Se alcanzó el tope de IA del mes»

### Requirement: Costo estimado antes de proponer
Al abrir, el diálogo de traducción SHALL pedir la estimación y mostrar «Hasta {x} USD por 2 muestras», lo que queda del tope y los ítems omitidos con su motivo, antes de cualquier llamada facturable. **Proponer** SHALL quedar deshabilitado si la estimación no entra en el tope. Con más de 25 faltantes, SHALL proponer los primeros 25 y decirlo.

#### Scenario: Estimación a la vista
- **WHEN** se abre el diálogo con tres faltantes
- **THEN** se ve «Hasta» seguido del monto en USD y «por 2 muestras», y todavía no salió ningún `POST`

#### Scenario: No alcanza el tope
- **WHEN** la estimación responde `fits: false`
- **THEN** **Proponer** está deshabilitado con «No alcanza el tope del mes»

#### Scenario: Ya propuesto
- **WHEN** la estimación responde `cachedSamples: 2`
- **THEN** el diálogo dice «Sin costo: estas propuestas ya están guardadas»

### Requirement: Aplicar una propuesta de traducción campo por campo
El diálogo SHALL mostrar por ítem el original, la propuesta editable (las dos como opciones si hay empate) y los avisos del juez como texto. **Aplicar** SHALL escribir solo ese campo por su `PATCH` existente, o por el `PUT` del perfil base, con `{ es, en }`. Después SHALL refrescar el preview y el aviso. MUST NOT haber «Aplicar todas» ni escrituras sin una acción del owner.

#### Scenario: Aplicar un resumen
- **WHEN** se aplica la propuesta del resumen de una experiencia
- **THEN** sale un solo `PATCH /api/admin/experiences/{id}` con `summary: { es, en }`, el ítem dice «Aplicado» y el aviso cuenta un faltante menos

#### Scenario: Empate
- **WHEN** un ítem llega con `outcome: "tie"`
- **THEN** se ven «Muestra 1» y «Muestra 2» en un grupo de opciones, y elegir una carga su texto en el campo editable

#### Scenario: Aviso del juez
- **WHEN** la candidata no conserva `2019`
- **THEN** junto a ella se lee «Revisá las cifras» con `2019`, y se puede editar y aplicar igual

#### Scenario: Perfil base
- **WHEN** se aplica el `headline` del perfil base
- **THEN** sale un `GET /api/admin/profile` y un `PUT /api/admin/profile` que cambia solo `headline.en`

#### Scenario: Proponer no escribe
- **WHEN** se propone y se cierra el diálogo sin aplicar
- **THEN** no salió ningún `PATCH` ni `PUT`
