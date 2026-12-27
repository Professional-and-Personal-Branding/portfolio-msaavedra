## ADDED Requirements

### Requirement: Próxima acción de una postulación
Una postulación SHALL poder tener `nextActionAt`, una fecha `AAAA-MM-DD` real o nula, que puede estar en el pasado y MUST NOT superar en más de 365 días el día UTC del reloj. Solo SHALL admitirse en estados activos: con `ACCEPTED`, `REJECTED` o `WITHDRAWN` y una fecha, la respuesta SHALL ser 400. Un cambio efectivo a uno de esos estados SHALL dejarla nula en la misma escritura. El alta y el `PATCH` la aceptan.

#### Scenario: Fecha válida
- **WHEN** con el reloj en 2026-12-23 se hace `PATCH` de una postulación `APPLIED` con `nextActionAt: "2026-12-26"`
- **THEN** la respuesta es 200 con `nextActionAt: "2026-12-26"` y su `statusChangedAt` no cambia

#### Scenario: Fecha vencida
- **WHEN** se hace `PATCH` con `nextActionAt: "2026-12-01"` y el reloj en 2026-12-23
- **THEN** la respuesta es 200 y la fecha queda guardada

#### Scenario: Fecha inválida o lejana
- **WHEN** con el reloj en 2026-12-23 se envía `nextActionAt: "2026-02-30"` o `"2028-01-10"`
- **THEN** la respuesta es 400 y la postulación no cambia

#### Scenario: Cerrar la vacía
- **WHEN** una postulación `INTERVIEWING` con `nextActionAt: "2026-12-26"` pasa a `REJECTED`
- **THEN** la respuesta es 200 con `status: "REJECTED"` y `nextActionAt: null`

#### Scenario: Cerrada con fecha
- **WHEN** un `PATCH` pide `status: "WITHDRAWN"` y `nextActionAt: "2026-12-30"`, o se crea una postulación `ACCEPTED` con fecha
- **THEN** la respuesta es 400 y no se escribe nada

#### Scenario: Otro cambio de estado la conserva
- **WHEN** una postulación `APPLIED` con `nextActionAt: "2026-12-26"` pasa a `INTERVIEWING`
- **THEN** sigue con `nextActionAt: "2026-12-26"`

#### Scenario: Sin campo
- **WHEN** se crea una postulación sin `nextActionAt`
- **THEN** la respuesta es 201 con `nextActionAt: null`

### Requirement: Postulación estancada
`isStale(status, statusChangedAt, now)` SHALL ser una función pura del dominio, verdadera si el estado es activo y pasaron al menos 7 días (`DRAFT`), 14 (`APPLIED`), 10 (`INTERVIEWING`) o 5 (`OFFER`) desde `statusChangedAt`, y siempre falsa en `ACCEPTED`, `REJECTED` y `WITHDRAWN`. Cada postulación de la API SHALL traer `stale` calculado con el reloj inyectado.

#### Scenario: Justo en el umbral
- **WHEN** una postulación `APPLIED` tiene `statusChangedAt` 2026-12-01T10:00:00Z y el reloj está en 2026-12-15T10:00:00Z
- **THEN** `stale` es verdadero

#### Scenario: Un minuto antes
- **WHEN** el reloj está en 2026-12-15T09:59:00Z con la misma postulación
- **THEN** `stale` es falso

#### Scenario: Cerrada
- **WHEN** una postulación `REJECTED` no cambia de estado hace 90 días
- **THEN** `stale` es falso

#### Scenario: Cambiar de estado la reinicia
- **WHEN** una postulación `APPLIED` estancada pasa a `INTERVIEWING`
- **THEN** la respuesta trae `stale: false`

### Requirement: Columna Seguimiento en Postulaciones
La lista SHALL sumar la columna **Seguimiento** después de **Estado**, con, según aplique: la próxima acción («Hoy», «Vencida el DD/MM/AAAA» o la fecha, contra el día local), la insignia **Estancada** si `stale` y no hay una próxima acción futura, y «La abrieron hoy», «ayer» o «hace N días» si `lastOpenedAt` es igual o posterior a `appliedAt` a las 00:00 UTC. Sin nada, «—». Las demás columnas MUST NOT cambiar.

#### Scenario: Vencida
- **WHEN** con el día local 2026-12-23 una postulación activa tiene `nextActionAt: "2026-12-20"`
- **THEN** su celda dice «Vencida el 20/12/2026»

#### Scenario: Agendada pospone la estancada
- **WHEN** una postulación tiene `stale: true` y `nextActionAt` dos días después del día local
- **THEN** su celda muestra la fecha y no muestra **Estancada**

#### Scenario: La abrieron después de postular
- **WHEN** con el día local 2026-12-23 una postulación tiene `appliedAt: "2026-12-10"` y su enlace `lastOpenedAt` del 2026-12-21
- **THEN** su celda dice «La abrieron hace 2 días» y la columna Enlace sigue diciendo «Abierto el…» con la primera apertura

#### Scenario: Apertura anterior a la postulación
- **WHEN** el enlace tiene `lastOpenedAt` del 2026-12-05 y `appliedAt` es `"2026-12-10"`
- **THEN** la celda no dice «La abrieron…»

### Requirement: Filtro de seguimiento en la URL
Postulaciones SHALL ofrecer en la barra el filtro «Seguimiento» (*Todas*, *Para hoy*, *Estancadas*) en `?seguimiento=hoy|estancadas`, aplicado en el cliente junto con `?q=` sobre la respuesta de `?estado=`. *Para hoy* deja las activas con `nextActionAt` hasta el día local y ordena por esa fecha ascendente; *Estancadas*, las que muestran la insignia, por `statusChangedAt` ascendente. **Limpiar filtros** SHALL quitar también `seguimiento`, y el CSV MUST NOT cambiar.

#### Scenario: Para hoy en la URL
- **WHEN** se elige *Para hoy* y se recarga la página
- **THEN** la URL lleva `?seguimiento=hoy`, la lista muestra solo las que vencen hoy o antes, la más vencida primero, y el filtro sigue elegido

#### Scenario: Valor desconocido
- **WHEN** se abre `/admin/postulaciones?seguimiento=mañana`
- **THEN** el filtro muestra *Todas* y la URL no se reescribe

#### Scenario: Limpiar filtros
- **WHEN** en `/admin/postulaciones?q=zzz&estado=todas&seguimiento=hoy` se pulsa **Limpiar filtros**
- **THEN** la URL queda sin `q`, `estado` ni `seguimiento`

#### Scenario: CSV por estado
- **WHEN** con `?seguimiento=estancadas` se pulsa **Exportar CSV**
- **THEN** se pide el export por el estado elegido, sin `seguimiento`, igual que sin el filtro

### Requirement: Bloque Para hacer hoy
Postulaciones SHALL mostrar, sobre la barra, una región «Para hacer hoy» con los conteos de las activas para hoy y estancadas («2 para hoy · 1 estancada»), calculados sobre las activas sea cual sea el filtro, y los botones **Ver para hoy** y **Ver estancadas**, que escriben `seguimiento` y quitan `estado` en una escritura. Con los dos conteos en cero o si la consulta falla, la región MUST NOT mostrarse.

#### Scenario: Conteos
- **WHEN** hay dos postulaciones activas con la próxima acción para hoy o vencida y una estancada sin próxima acción
- **THEN** la región «Para hacer hoy» dice «2 para hoy · 1 estancada»

#### Scenario: Independiente del filtro
- **WHEN** con `?estado=rejected` hay una activa vencida
- **THEN** la región sigue diciendo «1 para hoy» y **Ver para hoy** lleva a `?seguimiento=hoy` sin `estado`

#### Scenario: Nada pendiente
- **WHEN** ninguna activa vence hoy ni está estancada
- **THEN** la región no aparece

### Requirement: Seguimiento desde la fila
Cada fila no `ACCEPTED` SHALL tener, entre **Editar** y **Borrar**, el botón «Seguimiento de <empresa>» con un menú: **Pasar a** con cada estado de `nextStatuses` (`PATCH { status }`) y, en activas, **En 3 días**, **En 1 semana** y **Quitar próxima acción** (`PATCH { nextActionAt }`, contra el día local). **Pasar a Aceptada** SHALL pedir confirmación. Un 422 SHALL avisar «Ese cambio de estado no está permitido. Elegí uno de la lista.» y refrescar la lista.

#### Scenario: Pasar de estado
- **WHEN** en *Cobalto Ejemplo* (`INTERVIEWING`) se elige **Pasar a** → *Oferta*
- **THEN** se envía `PATCH` con solo `{ "status": "OFFER" }`, se ve «Cobalto Ejemplo: Oferta» y la fila muestra la insignia *Oferta*

#### Scenario: Posponer
- **WHEN** con el día local 2026-12-23 se elige **En 1 semana**
- **THEN** se envía `PATCH` con solo `{ "nextActionAt": "2026-12-30" }` y se ve «Próxima acción: 30/12/2026»

#### Scenario: Confirmar Aceptada
- **WHEN** en una postulación `OFFER` se elige **Pasar a** → *Aceptada* y después **Cancelar**
- **THEN** se vio «Es un estado final: después no se puede cambiar.» y no se envió ningún `PATCH`

#### Scenario: Cerradas y final
- **WHEN** se abre el menú de una postulación `REJECTED` y se mira la fila de una `ACCEPTED`
- **THEN** el primero ofrece solo **Pasar a** → *Postulada*, sin **Próxima acción**, y la segunda no tiene el botón

#### Scenario: Otra pestaña cambió el estado
- **WHEN** el `PATCH` de la fila responde 422
- **THEN** se ve «Ese cambio de estado no está permitido. Elegí uno de la lista.» y la lista se vuelve a pedir

#### Scenario: La fila sale del filtro
- **WHEN** con *Para hoy* se elige **En 3 días** en la única fila
- **THEN** el foco pasa al campo «Buscar postulaciones» y la barra anuncia «Mostrando 0 de …»

### Requirement: Próxima acción en el diálogo
El diálogo SHALL tener el campo **Próxima acción** (fecha) con **En 3 días**, **En 1 semana** y **Quitar**, oculto con *Aceptada*, *Rechazada* o *Retirada*, en cuyo caso SHALL enviar `nextActionAt: null`. Zod SHALL rechazar una fecha inválida con «Usá una fecha válida» y una a más de un año del día local con «Elegí una fecha dentro del próximo año», sin llamar a la API.

#### Scenario: Atajo
- **WHEN** con el día local 2026-12-23 se pulsa **En 3 días** y se guarda
- **THEN** el cuerpo lleva `nextActionAt: "2026-12-26"`

#### Scenario: Estado cerrado
- **WHEN** al editar una postulación con próxima acción se elige *Retirada*
- **THEN** el campo desaparece y el cuerpo lleva `nextActionAt: null`

#### Scenario: Demasiado lejos
- **WHEN** con el día local 2026-12-23 se elige 2028-01-10 y se guarda
- **THEN** se ve «Elegí una fecha dentro del próximo año» y no se llama a la API
