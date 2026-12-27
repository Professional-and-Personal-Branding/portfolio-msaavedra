## MODIFIED Requirements

### Requirement: Sin recursos nuevos en el borde
La hoja y el botón MUST NOT agregar scripts inline, estilos inline, recursos de otros orígenes ni dependencias de runtime. La hoja SHALL funcionar con la CSP vigente del sitio sin cambiarla, y el sitio SHALL imprimir sin violaciones de CSP en la consola.

#### Scenario: Impresión en el contenedor web
- **WHEN** se abre un perfil en el contenedor `web` con la CSP activa y se usa el botón de imprimir
- **THEN** la hoja se imprime y la consola no registra violaciones de CSP

#### Scenario: `print:check` vigila la política
- **WHEN** `print:check` corre contra la imagen de `frontend/Dockerfile`
- **THEN** sale con 1 si alguna página impresa registra una violación de CSP, y con el resultado de sus demás criterios si no
