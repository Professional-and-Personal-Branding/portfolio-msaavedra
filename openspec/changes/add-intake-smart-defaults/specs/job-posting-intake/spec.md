## MODIFIED Requirements

### Requirement: Separación entre job-posting y curated-profile
`job-posting` SHALL no importar nada de `curated-profile` ni escribir `CuratedProfile`; `curated-profile` SHALL importar de `job-posting` solo su puerto de lectura, y solo desde su módulo, el caso de uso del borrador y el de los perfiles base sugeridos. `test/architecture.spec.ts` SHALL verificarlo con un autocontrol por regla.

#### Scenario: Import prohibido
- **WHEN** un archivo de `modules/job-posting` importa algo de `curated-profile/`
- **THEN** el test de arquitectura falla nombrando el archivo

#### Scenario: Escritura prohibida
- **WHEN** un archivo de `modules/job-posting` contiene `.curatedProfile.create`
- **THEN** el test de arquitectura falla

#### Scenario: Consumidor permitido
- **WHEN** `suggest-base-profiles.use-case.ts` de `curated-profile` importa `job-posting/application/ports/job-posting.reader`
- **THEN** el test de arquitectura pasa

#### Scenario: Consumidor no permitido
- **WHEN** otro archivo de `curated-profile`, fuera del módulo y de los dos casos de uso permitidos, importa el mismo puerto
- **THEN** el test de arquitectura falla nombrando el archivo

## ADDED Requirements

### Requirement: Base de slug neutra en la sugerencia
`suggestedSlugBase` de `GET /api/admin/job-postings/:id/suggestion` SHALL ser la base neutra: el puesto sin los tokens de la empresa ni los conectores de los bordes, o el primer tag sugerido si no queda nada, o `perfil`. MUST NOT contener el nombre de la empresa cuando sale del puesto. El cálculo SHALL ser la misma función pura que usa el borrador, en `shared/domain`.

#### Scenario: Sugerencia sin la empresa
- **WHEN** se pide la sugerencia de la vacante «Senior Backend Engineer @ Globex» de «Globex»
- **THEN** `suggestedSlugBase` es `senior-backend-engineer`

#### Scenario: Misma base que el borrador
- **WHEN** se pide la sugerencia de una vacante y después se crea el borrador con los tags sugeridos y sin `slug`, en una base sin perfiles con ese slug
- **THEN** el slug del borrador es igual a `suggestedSlugBase`

### Requirement: Punto de partida en la pantalla
Con una vacante abierta, la pantalla SHALL mostrar el grupo de radios «Punto de partida» con **Empezar de cero** y los perfiles base sugeridos, cada uno con título, slug, tags compartidos y visibilidad, con el primero preseleccionado salvo que el owner ya haya elegido. **Crear borrador** SHALL mandar `baseProfileId` solo con un candidato elegido. El campo Slug SHALL mostrar la base neutra y avisar, sin bloquear, si el slug escrito nombra a la empresa.

#### Scenario: Preselección
- **WHEN** el owner abre una vacante con tres candidatos
- **THEN** el grupo «Punto de partida» muestra **Empezar de cero** y los tres, con el primero marcado, y **Crear borrador** manda su `baseProfileId`

#### Scenario: Empezar de cero
- **WHEN** el owner marca **Empezar de cero** y pulsa **Crear borrador**
- **THEN** el cuerpo no trae `baseProfileId`

#### Scenario: Sin candidatos
- **WHEN** ningún perfil comparte tags con la vacante
- **THEN** queda marcado **Empezar de cero** con «Ningún perfil comparte tags con esta vacante.»

#### Scenario: Error al sugerir
- **WHEN** `GET …/base-candidates` falla
- **THEN** queda marcado **Empezar de cero** con «No se pudieron cargar los perfiles sugeridos.» y **Crear borrador** sigue disponible

#### Scenario: Base neutra a la vista
- **WHEN** la sugerencia trae `suggestedSlugBase: "tech-lead-java"`
- **THEN** el campo Slug muestra `tech-lead-java` como texto de ejemplo y la ayuda dice que nunca lleva el nombre de la empresa

#### Scenario: Aviso de empresa
- **WHEN** la vacante es de «Acme Ejemplo» y el owner escribe `acme-tech-lead` en Slug
- **THEN** aparece «Este slug nombra a la empresa: quien lo vea sabrá dónde te postulaste.», asociado al campo, y **Crear borrador** sigue habilitado

### Requirement: Perfiles creados desde la vacante
La vacante abierta SHALL listar en «Perfiles creados desde esta vacante» los perfiles con su `sourceJobPostingId`, del más reciente al más antiguo, con un enlace a su ficha. **Registrar postulación** SHALL sumar `&perfil={id}` del más reciente no archivado, si hay alguno. La lista SHALL salir del listado de perfiles del panel, sin que `job-posting` lea perfiles.

#### Scenario: Perfil creado
- **WHEN** el owner creó un borrador desde la vacante y vuelve a abrirla
- **THEN** ve el perfil en «Perfiles creados desde esta vacante» con un enlace a `/admin/perfiles/{id}`

#### Scenario: Registrar con el perfil
- **WHEN** la vacante tiene un perfil creado no archivado y el owner pulsa **Registrar postulación**
- **THEN** llega a `/admin/postulaciones?nueva=1&vacante={id}&perfil={pid}` con la vacante y el perfil precargados, sin ningún `POST`

#### Scenario: Solo archivados
- **WHEN** el único perfil creado desde la vacante está archivado
- **THEN** figura en la lista con «Archivado» y **Registrar postulación** lleva solo `vacante`

#### Scenario: Sin perfiles
- **WHEN** la vacante no tiene perfiles creados desde ella
- **THEN** el bloque no aparece

### Requirement: Confirmación de borrar una vacante
La confirmación de **Borrar** de una vacante importada SHALL decir «Se borra la vacante importada y su análisis. Los perfiles curados creados desde ella se conservan sin el vínculo, y sus postulaciones también.» Borrar la vacante MUST dejar en nulo `sourceJobPostingId` de esos perfiles (clave foránea `SET NULL`) sin borrarlos.

#### Scenario: Texto de la confirmación
- **WHEN** el owner pulsa **Borrar** en una vacante importada
- **THEN** el diálogo muestra el texto de la confirmación, literal

#### Scenario: Perfiles conservados
- **WHEN** el owner confirma el borrado de una vacante con un perfil creado desde ella
- **THEN** el perfil sigue en la lista con `sourceJobPostingId` en `null`
