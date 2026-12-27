## ADDED Requirements

### Requirement: Estimación del costo antes de correr una tarea
`AiTaskRunner.estimate(task, source)` SHALL aplicar el guardián y la clave de caché igual que `run`. Con un `AiRun` exitoso de esa clave SHALL devolver costo 0. Si no, SHALL contar los tokens y devolver la reserva del peor caso con el mismo cálculo que `reserve`. MUST NOT tomar el semáforo, reservar, escribir `AiRun` ni llamar a `messages`. Con la IA apagada SHALL devolver `AiDisabledError`.

#### Scenario: Estimación sin efectos
- **WHEN** se estima una tarea con el proveedor fake
- **THEN** el adaptador recibe una llamada a `countInputTokens` y ninguna a `complete`, y `AiRun` y `AiBudgetMonth` no cambian

#### Scenario: Misma cifra que la reserva
- **WHEN** se estima y después se corre la misma tarea con la misma entrada
- **THEN** la reserva estimada es igual a `reservedMicroUsd` de la corrida

#### Scenario: En caché
- **WHEN** se estima una entrada que ya tiene un `AiRun` `SUCCEEDED`
- **THEN** devuelve `cached: true` y reserva 0 sin llamar a `countInputTokens`

### Requirement: Salida de prueba derivada de la entrada
Una tarea MAY declarar `fakeOutput(structured)`. Con el escenario `ok`, el proveedor `fake` SHALL usarla con los datos estructurados del mensaje y validar el resultado con el schema de la tarea. Si la tarea no la declara, SHALL devolver `fakeExample` como hasta ahora. Sigue sin red y prohibido en producción.

#### Scenario: Salida que corresponde a la entrada
- **WHEN** el proveedor fake responde a `translation.propose-en` con tres campos `c1`, `c2` y `c3`
- **THEN** la salida trae un objeto por cada uno de esos `ref` y pasa el schema

#### Scenario: Tarea sin fakeOutput
- **WHEN** el proveedor fake responde a `ai.smoke`
- **THEN** devuelve `{ "estado": "ok" }`, igual que antes del change
