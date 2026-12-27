## MODIFIED Requirements

### Requirement: Borrador de perfil desde una vacante
`POST /api/admin/curated-profiles/from-job-posting` SHALL crear un perfil curado a partir de una vacante importada, que lee por el puerto de lectura de `job-posting`: título del cuerpo o de la vacante en ES y EN, titular vacío, `PRIVATE`, `listed: false`, sin token y `sourceJobPostingId` con el id de la vacante. Sin perfil base SHALL quedar sin overrides, con layout `classic` y secciones por defecto. Una vacante inexistente SHALL dar 404.

#### Scenario: Borrador privado
- **WHEN** el owner crea un borrador desde una vacante con `filterTags: ["java", "spring-boot"]`
- **THEN** responde 201 con un perfil `PRIVATE`, `listed: false`, esos `filterTags`, el título de la vacante y `sourceJobPostingId` igual al id de la vacante, y la vacante no cambia

#### Scenario: Vacante inexistente
- **WHEN** el `jobPostingId` no existe
- **THEN** la respuesta es 404 y no se crea ningún perfil

#### Scenario: No se enumera
- **WHEN** se crea el borrador y se pide `sitemap.xml` o `GET /api/curated-profiles/{slug}` del borrador
- **THEN** el sitemap no lo lista y la ruta pública responde 404

#### Scenario: Sin perfil base
- **WHEN** el cuerpo no trae `baseProfileId`
- **THEN** el borrador tiene `includeIds` y `excludeIds` vacíos, `themeId` y `themeOverrides` nulos, layout `classic` y `sectionsOrder` y `sectionsHidden` vacíos

### Requirement: Tags del borrador dentro del vocabulario
Los `filterTags` del borrador SHALL ser entre 1 y 20, sin repetidos, y cada uno SHALL existir en el vocabulario vigente (tags de experiencias y proyectos visibles y de las skills); si no, la respuesta SHALL ser 400 nombrando los desconocidos. El slug SHALL ser el dado (409 si está ocupado) o la base neutra de la vacante con el primer sufijo libre hasta `-50`.

#### Scenario: Tag inventado
- **WHEN** el cuerpo trae `filterTags: ["java", "cobol-mainframe"]` y `cobol-mainframe` no está en el vocabulario
- **THEN** la respuesta es 400 que nombra `cobol-mainframe` y no se crea ningún perfil

#### Scenario: Sin tags
- **WHEN** el cuerpo trae `filterTags: []`
- **THEN** la respuesta es 400

#### Scenario: Slug derivado ocupado
- **WHEN** la vacante «Backend Engineer» de «Acme Ejemplo» da la base `backend-engineer` y ese slug ya existe
- **THEN** el borrador se crea con `backend-engineer-2`

#### Scenario: Slug elegido ocupado
- **WHEN** el cuerpo trae un `slug` que ya usa otro perfil o un alias
- **THEN** la respuesta es 409

## ADDED Requirements

### Requirement: Perfiles base sugeridos para una vacante
`GET /api/admin/curated-profiles/base-candidates?jobPostingId={id}` SHALL devolver hasta 3 perfiles no archivados, con `filterTags` no vacío y al menos un tag entre los `detectedTerms` de la vacante, calculado con `computeTagCoverage`. El orden SHALL ser: cantidad de coincidencias desc, coincidencias sobre `filterTags` desc y `slug` asc. Cada uno SHALL traer `id`, `slug`, `title`, `visibility`, `matchedTags`, `matchedCount` y `filterTagCount`.

#### Scenario: Orden determinístico
- **WHEN** la vacante detecta `java`, `spring-boot`, `kubernetes` y `leadership`, y existen `ejemplo-backend` (`java`, `spring-boot`, `microservices`), `ejemplo-overrides` (`java`, `microservices`) y `ejemplo-protegido` (`leadership`, `microservices`)
- **THEN** los candidatos son `ejemplo-backend`, `ejemplo-overrides` y `ejemplo-protegido`, en ese orden, y `ejemplo-backend` trae `matchedTags: ["java", "spring-boot"]`, `matchedCount: 2` y `filterTagCount: 3`

#### Scenario: Descartes
- **WHEN** un perfil está archivado, otro tiene `filterTags: []` y otro no comparte ningún tag con la vacante
- **THEN** ninguno de los tres figura entre los candidatos

#### Scenario: Privados incluidos
- **WHEN** el perfil con más coincidencias es `PRIVATE` y no listado
- **THEN** figura primero entre los candidatos

#### Scenario: Errores
- **WHEN** se pide sin `jobPostingId`, con una vacante inexistente o sin sesión
- **THEN** la respuesta es 400, 404 o 401, respectivamente

#### Scenario: Ruta antes del id
- **WHEN** existe un perfil y se pide `GET /api/admin/curated-profiles/base-candidates?jobPostingId={id}`
- **THEN** responde la lista de candidatos y no se interpreta `base-candidates` como un id

### Requirement: Borrador desde un perfil base
Con `baseProfileId`, el borrador SHALL copiar del perfil base `includeIds`, `excludeIds`, `themeId`, `themeOverrides`, `layout`, `sectionsOrder` y `sectionsHidden` con la misma función de estructura que usa duplicar, y MUST NOT copiar `title`, `headline`, `description`, `roleType`, `techFocus`, `filterTags`, el token ni la visibilidad. Un `baseProfileId` inexistente SHALL dar 400 sin crear nada. El perfil base no cambia.

#### Scenario: Hereda la estructura
- **WHEN** se crea un borrador con `baseProfileId` de un perfil con `sectionsOrder`, `sectionsHidden`, `themeId`, `themeOverrides` y `excludeIds` propios
- **THEN** el borrador tiene esos cinco valores iguales a los del perfil base, los `filterTags` elegidos y el título de la vacante

#### Scenario: Nace privado aunque la base sea protegida
- **WHEN** el perfil base es `PROTECTED`, listado y con token
- **THEN** el borrador es `PRIVATE`, `listed: false`, sin token y con el titular vacío

#### Scenario: Base inexistente
- **WHEN** el `baseProfileId` no existe
- **THEN** la respuesta es 400 con el mensaje «El perfil base ya no existe» y no se crea ningún perfil

#### Scenario: Duplicar no cambia
- **WHEN** se duplica un perfil después del change
- **THEN** el duplicado copia los mismos campos que antes y tiene `sourceJobPostingId: null`

### Requirement: Slug neutro del borrador
Sin `slug` en el cuerpo, la base SHALL armarse con el puesto de la vacante sin los tokens de la empresa, ni las secuencias que juntas forman uno, ni los conectores de los bordes. Si no queda nada, SHALL ser el primer `filterTag` elegido y, si no hay, `perfil`. MUST NOT contener el nombre de la empresa cuando sale del puesto, y SHALL cumplir el formato de slug.

#### Scenario: Empresa en el título
- **WHEN** la vacante es «Tech Lead Java en Acme Ejemplo» de «Acme Ejemplo» y el cuerpo no trae `slug`
- **THEN** el borrador se crea con el slug `tech-lead-java`

#### Scenario: Solo la empresa
- **WHEN** el título de la vacante es «Globex», la empresa es «Globex» y los `filterTags` son `["java", "spring-boot"]`
- **THEN** el slug es `java`

#### Scenario: Empresa pegada
- **WHEN** el título es «Backend Mercado Libre» y la empresa es «MercadoLibre»
- **THEN** el slug es `backend`

#### Scenario: Alias ocupado
- **WHEN** la base es `tech-lead-java` y ese slug es un alias de otro perfil
- **THEN** el borrador se crea con `tech-lead-java-2`

### Requirement: Vínculo del perfil con su vacante de origen
`sourceJobPostingId` SHALL fijarse solo al crear desde una vacante y SHALL salir en la respuesta del panel. `POST /api/admin/curated-profiles` y `PATCH /:id` MUST NOT aceptarlo (400), guardar desde el constructor MUST NOT cambiarlo y duplicar MUST NOT copiarlo. Al borrar la vacante SHALL quedar en `null` sin mover `updatedAt`. La ruta pública, el head, el sitemap y el JSON Resume MUST NOT exponerlo.

#### Scenario: No se edita
- **WHEN** se hace `PATCH /api/admin/curated-profiles/{id}` con `sourceJobPostingId`
- **THEN** la respuesta es 400 y el perfil no cambia

#### Scenario: Guardar no lo pisa
- **WHEN** se edita el título de un perfil creado desde una vacante con `PATCH`
- **THEN** el perfil conserva su `sourceJobPostingId`

#### Scenario: Vacante borrada
- **WHEN** se borra la vacante de un perfil creado desde ella
- **THEN** el perfil sigue, con `sourceJobPostingId: null` y el mismo `updatedAt` que antes de borrarla

#### Scenario: No es público
- **WHEN** se publica un perfil creado desde una vacante y se pide `GET /api/curated-profiles/{slug}` y su `resume.json`
- **THEN** ninguno de los dos cuerpos contiene `sourceJobPostingId` ni el id de la vacante
