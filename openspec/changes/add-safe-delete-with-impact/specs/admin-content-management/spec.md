## ADDED Requirements

### Requirement: Impacto del borrado en los perfiles curados
Al confirmar el borrado de una experiencia, una skill, un proyecto o un repositorio, el diálogo SHALL listar los perfiles curados vivos que lo tienen en `includeIds` y los que lo tienen en `excludeIds`, contar aparte los archivados y advertir que las referencias quedan huérfanas. Lo SHALL calcular en el cliente con `GET /api/admin/curated-profiles`, pedido al abrir, sin endpoints nuevos.

#### Scenario: Proyecto incluido a mano
- **WHEN** se abre el borrado de *Herramienta Interna de Métricas* con la base de ejemplo
- **THEN** el diálogo dice «1 perfil curado incluye este proyecto a mano: Backend con ajustes manuales. Dejará de verse ahí.» y la línea de referencias huérfanas

#### Scenario: Skill excluida
- **WHEN** se abre el borrado de la skill *Kotlin* con la base de ejemplo
- **THEN** el diálogo dice «1 perfil curado excluye esta skill: Backend con ajustes manuales. No cambia lo que muestra.»

#### Scenario: Sin referencias
- **WHEN** se abre el borrado de una experiencia que ningún perfil incluye ni excluye
- **THEN** el diálogo dice «Ningún perfil curado elige esta experiencia a mano.» y «También deja de verse donde entraba por sus tags.»

#### Scenario: Perfil archivado
- **WHEN** el único perfil que referencia el ítem está archivado
- **THEN** no se nombra y el diálogo dice «Además lo referencia 1 perfil archivado.»

#### Scenario: Muchos perfiles
- **WHEN** 7 perfiles vivos incluyen el ítem
- **THEN** se nombran 5 y se agrega «y 2 más»

#### Scenario: Lista fresca al abrir
- **WHEN** se abre el diálogo con la lista de perfiles en caché
- **THEN** el impacto se muestra al instante y se envía un `GET /api/admin/curated-profiles`

#### Scenario: Sin caché
- **WHEN** se abre el diálogo sin la lista de perfiles en caché
- **THEN** se lee «Buscando qué perfiles curados lo usan…» y **Borrar** está deshabilitado hasta la respuesta

#### Scenario: La lista falla
- **WHEN** `GET /api/admin/curated-profiles` responde 500 con el diálogo abierto
- **THEN** se lee «No se pudo comprobar qué perfiles curados lo usan.» con **Reintentar** y **Borrar** queda habilitado

#### Scenario: Nada se reescribe
- **WHEN** se confirma el borrado de un ítem incluido en un perfil
- **THEN** se envía solo su `DELETE` y ningún `PATCH` a `/api/admin/curated-profiles`

### Requirement: Borrar una categoría muestra su cascada
El borrado de una categoría SHALL nombrar en el botón de confirmar cuántas skills se borran con ella («Borrar categoría y sus N skills», «y su skill» con una, «Borrar categoría» sin ninguna) y SHALL calcular el impacto en los perfiles curados con los ids de todas sus skills.

#### Scenario: Categoría con skills referenciadas
- **WHEN** se abre el borrado de *Lenguajes* con la base de ejemplo
- **THEN** el botón dice «Borrar categoría y sus 5 skills» y el diálogo dice «1 perfil curado excluye alguna de sus skills: Backend con ajustes manuales. No cambia lo que muestra.»

#### Scenario: Categoría vacía
- **WHEN** se abre el borrado de una categoría sin skills
- **THEN** el botón dice «Borrar categoría» y el diálogo dice «Ningún perfil curado elige alguna de sus skills a mano.»

### Requirement: Ocultar en lugar de borrar
El borrado de una experiencia, formación, certificación, proyecto, repositorio o enlace social visible SHALL ofrecer **Ocultar en su lugar**, que envía `PATCH` con solo `{ visible: false }` con la misma actualización optimista y vuelta atrás del Switch de la fila, y nunca el `DELETE`. Si el ítem ya está oculto, no SHALL ofrecerse. Skills y categorías MUST NOT ofrecerlo.

#### Scenario: Ocultar un proyecto incluido
- **WHEN** en el borrado de *Herramienta Interna de Métricas* se pulsa **Ocultar en su lugar**
- **THEN** se envía `PATCH /api/admin/projects/<id>` con `{ "visible": false }`, la fila muestra «Oculto», se avisa «Herramienta Interna de Métricas quedó oculto. No se borró nada; volvé a mostrarlo con su interruptor.» y no se envía ningún `DELETE`

#### Scenario: Falla al ocultar
- **WHEN** se pulsa **Ocultar en su lugar** y la API responde 500
- **THEN** la fila vuelve a visible y se muestra «No se pudo cambiar la visibilidad de <nombre>»

#### Scenario: Ya oculto
- **WHEN** se abre el borrado de una certificación oculta
- **THEN** no aparece **Ocultar en su lugar** y la descripción dice «Ya está oculto en el portafolio.»

#### Scenario: Skill
- **WHEN** se abre el borrado de una skill
- **THEN** no aparece **Ocultar en su lugar**

### Requirement: Foco después de borrar u ocultar
Cuando un borrado confirmado o un ocultado desde el diálogo saca una fila de la lista, el foco SHALL pasar al «Más» de la fila siguiente, o al de la anterior si era la última, o a la acción del estado vacío si la lista quedó sin filas, y el borrado SHALL anunciarse. Si la fila sigue en la lista, el foco SHALL volver a su «Más».

#### Scenario: Borrar una fila del medio
- **WHEN** se borra la segunda de tres experiencias
- **THEN** el foco queda en «Más acciones de» la que era tercera y se anuncia «<nombre> se borró.»

#### Scenario: Borrar la última
- **WHEN** se borra el único proyecto
- **THEN** el foco queda en la acción del estado vacío de Proyectos

#### Scenario: Ocultar sin filtro
- **WHEN** se oculta desde el diálogo una experiencia con **Mostrar** en *Todas*
- **THEN** la fila sigue en la lista marcada «Oculta» y el foco vuelve a su «Más»
