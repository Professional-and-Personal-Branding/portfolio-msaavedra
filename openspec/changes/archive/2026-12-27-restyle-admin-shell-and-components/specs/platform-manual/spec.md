## ADDED Requirements

### Requirement: Caso TC-70 del tema y la barra lateral del panel
El manual SHALL incluir el caso TC-70 «Tema del panel y barra lateral» (Sistema, Claro y Oscuro con la cookie `admin_theme` y sin Local Storage, grupos y activo, contraer y recargar, Integraciones desde Cuenta, Dashboard con su jerarquía y la serie semanal, contraste del customizador, Postulaciones apilada) y actualizar §1, B1, B2, B11, B14 y B15. Todas las capturas del panel SHALL regenerarse con `manual:capture`.

#### Scenario: Caso alineado
- **WHEN** se ejecuta `npm run manual:check` con TC-70 en `MANUAL.md`, en `index.html` y en la tabla de la suite
- **THEN** termina con código 0 y `tc70-panel-claro.jpg` y `tc70-contraste-customizador.jpg` figuran en el inventario de `manual:capture`

#### Scenario: Capturas del panel regeneradas
- **WHEN** se regeneran todas las capturas del panel con la cookie `admin_theme=dark`
- **THEN** cada imagen pesa 150 KB o menos, el total sigue en 8 MB o menos y ninguna muestra la barra de navegación horizontal anterior
