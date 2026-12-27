## REMOVED Requirements

### Requirement: Tipografía por defecto desde el propio origen
**Reason**: Dejaba a Google Fonts como origen de las demás familias de los temas («Google Fonts SHALL quedar solo para las demás familias», escenario *Otra familia sigue en Google Fonts*) y prohibía cambiar la CSP. El change `enforce-strict-site-csp` aloja esas familias y endurece la política, así que el requisito ya no puede cumplirse tal como está escrito.
**Migration**: Lo reemplazan *Tipografía desde el propio origen* (Inter, sin cambios de comportamiento: mismo archivo, `preload` y caché) y *Familias de los temas alojadas y bajo demanda* (las cinco familias). La CSP queda en `site-security-policy`.

## ADDED Requirements

### Requirement: Tipografía desde el propio origen
Inter SHALL servirse desde el propio origen como woff2 bajo `/fonts/`, con su licencia junto al archivo y un nombre que cambia con su contenido; `index.html` SHALL precargarla (`rel="preload" as="font"`). `index.html` MUST NOT referenciar `fonts.googleapis.com` ni `fonts.gstatic.com`, y ninguna familia de los temas SHALL pedirse a Google Fonts.

#### Scenario: Una sola petición de la fuente
- **WHEN** se abre `/` con el tema por defecto
- **THEN** el woff2 de Inter se pide una sola vez, al propio origen, y no hay peticiones a `fonts.googleapis.com` ni a `fonts.gstatic.com`

#### Scenario: Caché larga con nombre versionado
- **WHEN** se pide el woff2 de Inter al contenedor `web`
- **THEN** la respuesta trae `Cache-Control: public, max-age=31536000, immutable`

#### Scenario: Otra familia también desde el propio origen
- **WHEN** el tema activo usa `Playfair Display`
- **THEN** su hoja y sus woff2 se piden al propio origen bajo `/assets/`, no hay peticiones a Google y la consola no registra violaciones de CSP

### Requirement: Familias de los temas alojadas y bajo demanda
Poppins, Playfair Display, JetBrains Mono, Lora y Merriweather SHALL salir de paquetes `@fontsource/*` (subconjunto latino, estilo normal, los pesos de 400 a 800 que publica cada una), servirse bajo `/assets/` con hash y llevar su licencia OFL en `/fonts/licenses/`. La hoja de una familia SHALL pedirse una sola vez y solo si el tema activo la usa, como `<link rel="stylesheet">` del propio origen. El arranque público MUST NOT incluir sus bytes.

#### Scenario: Tema por defecto
- **WHEN** se abre `/tech-lead-dotnet` con un tema que solo usa Inter
- **THEN** no se pide ninguna hoja ni woff2 de las cinco familias

#### Scenario: Una familia, una sola vez
- **WHEN** `ensureFontLoaded('Lora')` se llama dos veces
- **THEN** su cargador corre una sola vez y `ensureFontLoaded('Inter')` y `ensureFontLoaded('Georgia')` no cargan nada

#### Scenario: Caché inmutable
- **WHEN** se pide al contenedor `web` un woff2 de una familia alojada
- **THEN** sale de `/assets/` con `Cache-Control: public, max-age=31536000, immutable`

#### Scenario: Licencias junto a las fuentes
- **WHEN** corre `fonts.spec.ts`
- **THEN** hay un `public/fonts/licenses/<familia>-OFL.txt` por familia, igual al `LICENSE` del paquete instalado, y los pesos declarados existen en el paquete

#### Scenario: Arranque sin crecer
- **WHEN** corre `npm run perf:budget` después del build
- **THEN** el JS del arranque sigue en 155 KB gzip o menos, con un solo JS de módulo, y ningún CSS ni woff2 de esas familias forma parte del arranque
