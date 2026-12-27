## ADDED Requirements

### Requirement: Caso TC-74 de la política estricta
El manual SHALL incluir el caso TC-74 «La política estricta no rompe el sitio ni el panel» (cabeceras en modo bloqueo y solo-reporte, perfil público, una familia alojada en el customizador y en el modo Móvil, diálogos, menús, selects y avisos del panel, impresión y los checks) y actualizar la lista de fuentes del constructor, la fila de diagnóstico de la CSP y § 5.1. TC-74 MUST NOT sumar capturas.

#### Scenario: Caso alineado
- **WHEN** se ejecuta `npm run manual:check` con TC-74 en `MANUAL.md`, en `index.html`, en el índice lateral y en la tabla de la suite
- **THEN** termina con código 0 y `index.html` sigue en 1 MB o menos

#### Scenario: Diagnóstico con la vuelta atrás
- **WHEN** se lee la fila «El sitio dejó de cargar algo (fuente, script) tras un deploy» en los dos formatos
- **THEN** remite a la vuelta atrás con `CSP_HEADER` en `.railway/railway.ts` (`plan` y `apply`) y a `DEPLOY.md` § 9.5
