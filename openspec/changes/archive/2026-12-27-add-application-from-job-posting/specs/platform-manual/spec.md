## ADDED Requirements

### Requirement: Caso TC-62 de la postulación desde la vacante
El manual SHALL incluir TC-62 «Registrar la postulación desde la vacante»: importar una vacante pegada, **Registrar postulación**, la precarga, el registro con enlace, copiarlo, abrirlo en una ventana privada y ver «Abierto el…», la vacante en la edición, borrarla sin perder la postulación y la entrada desde Publicación. SHALL actualizar B12, B15 y B17. La captura nueva SHALL salir de `manual:capture` contra la base de ejemplo, sin escrituras.

#### Scenario: Caso TC-62 alineado
- **WHEN** se ejecuta `npm run manual:check` con TC-62 en `MANUAL.md`, en `index.html` y en la tabla de la suite
- **THEN** termina con código 0 y la captura `tc62-registrar-postulacion.jpg` figura en el inventario de `manual:capture`

#### Scenario: Captura sin escrituras
- **WHEN** se genera `tc62-registrar-postulacion` contra la API de ejemplo
- **THEN** la imagen muestra el diálogo con el perfil `ejemplo-backend` y la casilla marcada, y la base no tiene postulaciones ni enlaces nuevos

#### Scenario: Mensajes literales
- **WHEN** se lee B15
- **THEN** cita «No encontramos esa vacante: completá los datos a mano.», «Copiamos el enlace al portapapeles.» y «No se pudo copiar: usá Copiar enlace.» tal como están en `application-form.ts`
