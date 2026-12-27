## ADDED Requirements

### Requirement: La auditoría ve el aviso de sesión por vencer y el diálogo de reautenticación
Con credenciales de prueba, `a11y:check` SHALL auditar en móvil y escritorio `admin-sesion-por-vencer`: responde `GET /api/auth/me` desde el navegador con `expiresAt` a 4 minutos, audita con la franja a la vista, pulsa **Renovar sesión** y audita con el `alertdialog` abierto. MUST NOT enviar `POST /api/auth/login` ni escribir en los campos. Sin la franja o el diálogo en 5 segundos, SHALL contar como problema.

#### Scenario: Franja y diálogo auditados
- **WHEN** se corre `a11y:check` con panel contra la imagen de producción y una base descartable
- **THEN** el reporte incluye `admin-sesion-por-vencer` en los dos viewports, con 0 violaciones `serious` y 0 `critical` en las dos pasadas

#### Scenario: Sin login enviado
- **WHEN** termina la entrada `admin-sesion-por-vencer`
- **THEN** el script contó 0 peticiones `POST /api/auth/login` durante la entrada

#### Scenario: El diálogo no aparece
- **WHEN** a los 5 segundos de pulsar **Renovar sesión** no hay un `role="alertdialog"` con un campo de contraseña enfocado
- **THEN** el script lo informa como problema y sale con código 1
