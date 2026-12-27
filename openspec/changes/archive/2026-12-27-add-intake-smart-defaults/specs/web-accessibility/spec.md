## ADDED Requirements

### Requirement: La auditoría ve el punto de partida
Con credenciales de prueba, la entrada `admin-desde-vacante-analisis` de `a11y:check` SHALL esperar, hasta 5 segundos, el grupo «Punto de partida» con al menos un perfil candidato antes de auditar en móvil y escritorio, sin pulsar **Crear borrador**. Si el grupo no aparece, la entrada SHALL contar como problema.

#### Scenario: Grupo auditado
- **WHEN** se corre `a11y:check` con panel contra la imagen de producción y una base descartable sembrada con el ejemplo
- **THEN** el reporte de `admin-desde-vacante-analisis` incluye el grupo con `ejemplo-backend` y tiene 0 violaciones `serious` y 0 `critical` en los dos viewports

#### Scenario: Sin borradores nuevos
- **WHEN** termina la entrada
- **THEN** no se envió ningún `POST` a `/api/admin/curated-profiles/from-job-posting` y la cantidad de perfiles es la misma que antes

#### Scenario: El grupo no aparece
- **WHEN** después de 5 segundos no hay un grupo «Punto de partida» con un candidato
- **THEN** el script lo informa como problema y sale con código 1
