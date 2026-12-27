## MODIFIED Requirements

### Requirement: Gestión de skills por categoría
`/admin/skills` SHALL listar las categorías de `GET /api/admin/skill-categories` con sus skills, y permitir: crear y editar categorías (nombre ES/EN, orden), crear y editar skills (nombre, tags, orden y categoría, elegida de la lista) y borrar ambas. Mover una skill SHALL enviar `categoryId` en el `PATCH` solo si la categoría cambió; un alta MUST NOT enviarlo en el cuerpo. Borrar una categoría SHALL advertir que también borra sus skills.

#### Scenario: Crear skill
- **WHEN** se agrega una skill a una categoría
- **THEN** se llama a `POST /api/admin/skill-categories/{categoryId}/skills` y la skill aparece bajo esa categoría

#### Scenario: Editar skill
- **WHEN** se cambian los tags de una skill
- **THEN** se llama a `PATCH /api/admin/skills/{id}` y los nuevos tags se muestran

#### Scenario: Aviso al borrar una categoría
- **WHEN** se pide borrar una categoría con 4 skills
- **THEN** la confirmación advierte que se borrarán también sus 4 skills

#### Scenario: Mover una skill de categoría
- **WHEN** se edita la skill Docker de *Backend*, se elige la categoría *DevOps* y se guarda
- **THEN** se llama a `PATCH /api/admin/skills/{id}` con `categoryId` de *DevOps* y la skill aparece bajo *DevOps* y no bajo *Backend*

#### Scenario: Editar sin cambiar la categoría
- **WHEN** se cambian solo los tags de una skill y se guarda
- **THEN** el cuerpo del `PATCH` no incluye `categoryId`

#### Scenario: Alta en otra categoría
- **WHEN** se pulsa **Skill** en la tarjeta *Backend*, se elige *DevOps* en **Categoría** y se guarda
- **THEN** se llama a `POST /api/admin/skill-categories/{id de DevOps}/skills` con un cuerpo sin `categoryId`

#### Scenario: Cambiar la categoría cuenta como cambio
- **WHEN** solo se cambia la categoría en el diálogo y se pulsa *Escape*
- **THEN** aparece el aviso de cambios sin guardar

## ADDED Requirements

### Requirement: Validación en línea de los diálogos de categoría y skill
Los diálogos de categoría y de skill SHALL validar al pulsar *Guardar* sin llamar a la API si hay errores, y mostrar cada error junto a su campo con `role="alert"`, con el control marcado `aria-invalid` y enlazado al mensaje por `aria-describedby`. El foco SHALL ir al primer campo con error. Los mensajes SHALL ser literales: «El nombre en español es obligatorio», «El nombre es obligatorio», «El orden debe ser un entero» y «El orden no puede ser negativo».

#### Scenario: Categoría sin nombre
- **WHEN** se abre **Nueva categoría** y se pulsa *Guardar* sin escribir
- **THEN** no se llama a `POST /api/admin/skill-categories`, el campo Nombre (ES) muestra «El nombre en español es obligatorio» y recibe el foco

#### Scenario: Skill sin nombre
- **WHEN** en una skill se borra el nombre y se pulsa *Guardar*
- **THEN** no se llama a `PATCH`, se muestra «El nombre es obligatorio» con el campo marcado `aria-invalid="true"` y su `aria-describedby` apunta al mensaje

#### Scenario: Orden negativo
- **WHEN** se escribe `-1` en el orden de una categoría y se pulsa *Guardar*
- **THEN** se muestra «El orden no puede ser negativo» y no sale ninguna petición

#### Scenario: Corregir el error
- **WHEN** después del error se escribe un nombre válido
- **THEN** el mensaje desaparece y *Guardar* envía la petición

#### Scenario: Espacios al borde siguen sin contar
- **WHEN** solo se agrega un espacio al final del nombre de una skill y se pulsa *Cancelar*
- **THEN** el formulario se cierra sin aviso
