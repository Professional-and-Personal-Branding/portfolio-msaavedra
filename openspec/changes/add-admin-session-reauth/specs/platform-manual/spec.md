## ADDED Requirements

### Requirement: Caso TC-59 de la reautenticación en el lugar
El manual SHALL incluir el caso TC-59 «Volver a entrar sin perder lo que estaba editando» (franja a 5 minutos, `PATCH` reenviado, `POST` que se vuelve a ofrecer, **Ir al login** con **Recuperar** y otra pestaña), con la API en `JWT_EXPIRES_IN=7m` sobre una base descartable. SHALL actualizar B1, B9, B14, la § 8 y el glosario, y decir que no hay renovación sin contraseña.

#### Scenario: Caso TC-59 alineado
- **WHEN** se ejecuta `npm run manual:check` con TC-59 en `MANUAL.md`, en `index.html` y en la tabla de la suite
- **THEN** termina con código 0 y las capturas `tc59-sesion-por-vencer.jpg` y `tc59-reautenticar.jpg` figuran en el inventario de `manual:capture`, cada una de 150 KB o menos

#### Scenario: Capturas sin login real
- **WHEN** se regeneran con `manual:capture` las capturas de TC-59 contra la base de ejemplo
- **THEN** salen de una respuesta de `/me` interceptada en el navegador, sin enviar `POST /api/auth/login`

#### Scenario: Qué falla y por qué
- **WHEN** se lee la § 8 del manual
- **THEN** tiene una fila «Venció la sesión mientras editaba» que explica el diálogo, qué se reintenta (`PATCH` y `PUT`), qué se vuelve a ofrecer (`POST` y `DELETE`) y que una recarga pierde la copia del borrador
