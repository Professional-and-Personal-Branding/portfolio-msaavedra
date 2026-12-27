## ADDED Requirements

### Requirement: Perfil público sin visitas recientes
La regla `curated.no-recent-views` (info) SHALL emitirse sobre un perfil curado no archivado, `PUBLIC`, con `listed` verdadero, que no es la home (`all`), con `createdAt` de hace 30 días o más y sin ninguna visita `HUMAN` en los últimos 30 días según el reloj, con `field` null y `params.days` 30. Las visitas `OWNER` y `BOT` MUST NOT contar. Su mensaje SHALL sugerir archivarlo.

#### Scenario: Perfil frío
- **WHEN** un perfil `PUBLIC` y listado creado hace 40 días tiene solo una visita `HUMAN` de hace 35 días
- **THEN** hay un `curated.no-recent-views` sobre él, de severidad `info`, con el mensaje «Es público y figura en los listados, pero nadie lo visitó en 30 días: considerá archivarlo.»

#### Scenario: Una visita humana reciente
- **WHEN** el mismo perfil tiene una visita `HUMAN` de hace 3 días
- **THEN** no hay hallazgo sobre él

#### Scenario: Solo visitas del owner o de bots
- **WHEN** en los últimos 30 días el perfil tiene solo visitas `OWNER` y `BOT`
- **THEN** hay un `curated.no-recent-views` sobre él

#### Scenario: Excluidos
- **WHEN** el perfil sin visitas es la home `all`, es `PROTECTED` o `PRIVATE`, tiene `listed: false`, está archivado o se creó hace 10 días
- **THEN** no hay hallazgo sobre él

#### Scenario: En inglés
- **WHEN** se pide la revisión con `?locale=en` y hay un perfil frío
- **THEN** su `message` está en inglés y `code` sigue siendo `curated.no-recent-views`

### Requirement: Reglas de actividad solo en el panel
El catálogo SHALL distinguir las reglas de contenido (los 14 códigos que corren sobre el contenido) de las de actividad (`curated.no-recent-views`), que dependen de las visitas. `GET /api/admin/consistency` SHALL correr las dos y contar las visitas con una sola consulta de agregado, sin escribir. Las reglas de actividad SHALL ser funciones puras que reciben las visitas ya contadas.

#### Scenario: Una consulta de visitas
- **WHEN** el caso de uso corre sobre 14 perfiles curados
- **THEN** pide las visitas `HUMAN` por perfil una sola vez y ningún repositorio recibe una escritura

#### Scenario: Catálogo
- **WHEN** se lee `CvIssueCode` en `openapi.json`
- **THEN** tiene 15 valores, entre ellos `curated.no-recent-views`

## MODIFIED Requirements

### Requirement: Revisión del CV desde la línea de comandos
`npm run cv:lint` SHALL correr las reglas de contenido sobre un archivo del seed (por defecto `docs/cv-data.json`, otro con `--file`) sin abrir la base, y salir con 0 sin errores, 1 con algún `error` y 2 si el archivo no existe o el parser del seed lo rechaza. Los avisos y sugerencias MUST NOT cambiar el código de salida. Las reglas de actividad MUST NOT correr en `cv:lint`, porque el archivo no tiene visitas.

#### Scenario: Error sembrado
- **WHEN** se corre sobre una copia del ejemplo con una experiencia `current` y `endDate`
- **THEN** imprime un `date.ongoing-with-end` con la clave de esa experiencia y sale con 1

#### Scenario: Solo avisos
- **WHEN** el archivo solo produce el aviso de años
- **THEN** imprime el aviso y sale con 0

#### Scenario: Archivo inexistente
- **WHEN** se pasa `--file` con una ruta que no existe
- **THEN** sale con 2 sin correr reglas

#### Scenario: Sin reglas de actividad
- **WHEN** se corre `npm run cv:lint -- --format json` sobre `docs/cv-data.json` antes y después del change
- **THEN** las dos salidas son idénticas y ninguna tiene `curated.no-recent-views`
