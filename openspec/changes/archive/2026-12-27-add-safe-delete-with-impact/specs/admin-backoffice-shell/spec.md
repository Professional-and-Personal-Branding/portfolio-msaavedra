## ADDED Requirements

### Requirement: Confirmación con detalle y acción alternativa
`ConfirmDialog` SHALL aceptar un detalle debajo de la descripción, que se lee al abrir el diálogo junto con ella, una acción secundaria entre **Cancelar** y el botón de confirmar, y un estado que deshabilita confirmar. La acción secundaria SHALL cerrar el diálogo y MUST NOT llamar al borrado. El foco inicial SHALL seguir en **Cancelar** y las confirmaciones que no usan estas opciones MUST NOT cambiar.

#### Scenario: Detalle leído al abrir
- **WHEN** se abre una confirmación con detalle
- **THEN** el detalle queda dentro de la descripción enlazada por `aria-describedby` y el foco está en **Cancelar**

#### Scenario: Acción secundaria
- **WHEN** se pulsa la acción secundaria de una confirmación de borrado
- **THEN** el diálogo se cierra, se ejecuta esa acción y no se envía ningún `DELETE`

#### Scenario: Confirmar deshabilitado
- **WHEN** la confirmación se abre con confirmar deshabilitado
- **THEN** el botón de confirmar no responde al clic ni a Enter y **Cancelar** sigue disponible

#### Scenario: Sin opciones nuevas
- **WHEN** se abre «Duplicar perfil curado»
- **THEN** el diálogo se ve y se comporta como lo deja el change del kit del panel

### Requirement: Menú «Más» en las filas
Las filas de Perfiles, Experiencias, Skills (categorías y skills), Formación y Proyectos SHALL agrupar **Borrar**, y en Perfiles también **Duplicar**, en un menú abierto por un botón de ícono «Más acciones de <nombre>». **Borrar** SHALL ir último, separado y con color de peligro con contraste AA. Elegir una acción SHALL abrir su confirmación con el foco en **Cancelar**; cerrarla sin confirmar SHALL devolver el foco a «Más».

#### Scenario: Acciones a la vista en Perfiles
- **WHEN** se abre `/admin/perfiles`
- **THEN** cada fila muestra **Abrir**, **Editar** y «Más acciones de <slug>», y no muestra **Duplicar** ni **Borrar** fuera del menú

#### Scenario: Abrir el menú con el teclado
- **WHEN** se da foco a «Más acciones de Herramienta Interna de Métricas» y se pulsa Enter
- **THEN** se abre un `role="menu"` con el foco en su primer ítem, las flechas lo recorren y Escape lo cierra dejando el foco en «Más»

#### Scenario: Borrar desde el menú
- **WHEN** se elige **Borrar** en el menú de una experiencia
- **THEN** se abre la confirmación «Borrar experiencia» con el foco en **Cancelar** y el menú cerrado

#### Scenario: Cancelar vuelve a «Más»
- **WHEN** se cancela la confirmación abierta desde el menú
- **THEN** no se llama a la API y el foco vuelve al botón «Más» de esa fila

#### Scenario: Borrado en curso
- **WHEN** el `DELETE` de una fila está pendiente
- **THEN** el ítem **Borrar** de su menú está deshabilitado
