## ADDED Requirements

### Requirement: Caso TC-67 de los defaults desde una vacante
El manual SHALL incluir TC-67 «Partir de un perfil existente con slug neutro»: el punto de partida sugerido, el slug neutro y el aviso de empresa, el borrador con la estructura del perfil base, «Creado desde la vacante» y **Registrar postulación** con las dos puntas, el segundo borrador con sufijo y el borrado de la vacante. SHALL actualizar B12, B17 y el paso 6 de TC-51, y regenerar `bo-desde-vacante` con `manual:capture`.

#### Scenario: Caso TC-67 alineado
- **WHEN** se ejecuta `npm run manual:check` con TC-67 en `MANUAL.md`, en `index.html` y en la tabla de la suite
- **THEN** termina con código 0

#### Scenario: Sin la empresa en el slug
- **WHEN** se leen B17 y el paso 6 de TC-51
- **THEN** dicen que el slug se arma con el puesto o la tecnología y nunca con la empresa, y ya no dicen que el perfil no guarda ningún vínculo con la vacante

#### Scenario: Mensajes literales
- **WHEN** se lee B17
- **THEN** cita «Ningún perfil comparte tags con esta vacante.», «No se pudieron cargar los perfiles sugeridos.» y «Este slug nombra a la empresa: quien lo vea sabrá dónde te postulaste.» tal como están en el código

#### Scenario: Captura regenerada
- **WHEN** se regenera `bo-desde-vacante` contra la API de ejemplo
- **THEN** la imagen muestra el grupo «Punto de partida» con `ejemplo-backend` marcado, pesa 150 KB o menos y la base no tiene perfiles nuevos
