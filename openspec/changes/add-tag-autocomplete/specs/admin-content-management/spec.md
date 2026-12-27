## ADDED Requirements

### Requirement: Vocabulario de tags en los formularios de contenido
El campo Tags de experiencias, skills, proyectos y repositorios SHALL sugerir los tags de las cuatro listas y de los `filterTags` de los perfiles no archivados, sin distinguir mayúsculas ni acentos, primero los que empiezan con lo escrito, sin los ya elegidos. Lo escrito que coincide con un tag existente salvo mayúsculas SHALL agregarse con la forma existente. Sin alguna de las cinco listas, el campo SHALL funcionar sin sugerencias ni marcas.

#### Scenario: Sugerencias del vocabulario
- **WHEN** en una skill se escribe «spr» y existe `spring-boot` en una experiencia
- **THEN** `spring-boot` aparece entre las sugerencias aunque ninguna skill lo use

#### Scenario: Reusar el existente
- **WHEN** existe el tag `java` y en una experiencia sin él se escribe «JAVA» y se pulsa Enter
- **THEN** se agrega `java` y no se ofrece la opción de crear «JAVA»

#### Scenario: Ya elegido
- **WHEN** el ítem ya tiene `java` y se escribe «ja»
- **THEN** `java` no aparece entre las sugerencias

#### Scenario: Una lista falla
- **WHEN** `GET /api/admin/curated-profiles` responde con error
- **THEN** el campo agrega lo escrito con Enter, sin lista ni marcas, y el formulario se guarda normalmente

#### Scenario: Otros campos de lista sin cambios
- **WHEN** se edita Tecnologías, Sector o Logros
- **THEN** el campo no ofrece sugerencias y se comporta como antes de este change

### Requirement: Marca de tag que ningún perfil filtra
En el campo Tags de un ítem, lo escrito que no está en el vocabulario SHALL ofrecerse como última opción con el texto «Agregar "<texto>" — tag nuevo: no lo usa ningún perfil». Una sugerencia existente que ningún perfil curado no archivado tiene en `filterTags` SHALL mostrar «ningún perfil lo filtra» como texto visible dentro del nombre accesible de la opción.

#### Scenario: Tag nuevo
- **WHEN** en una experiencia se escribe «kafka-streams» y ningún ítem ni perfil lo usa
- **THEN** la última opción dice «Agregar "kafka-streams" — tag nuevo: no lo usa ningún perfil»

#### Scenario: Solo lo filtra un perfil archivado
- **WHEN** `python` está en `filterTags` solo de un perfil archivado y se abre la lista en una skill
- **THEN** la opción `python` muestra «ningún perfil lo filtra»

#### Scenario: Lo filtra un perfil activo
- **WHEN** `microservices` está en `filterTags` de un perfil no archivado
- **THEN** la opción `microservices` no muestra ninguna marca
