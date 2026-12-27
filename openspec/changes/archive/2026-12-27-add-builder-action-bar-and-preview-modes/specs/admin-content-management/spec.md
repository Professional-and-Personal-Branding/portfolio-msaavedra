## ADDED Requirements

### Requirement: Guardar con Ctrl/Cmd+S en la Portada y en los formularios en diálogo
La Portada y los diez formularios en diálogo con aviso de descarte (experiencia, formación, certificación, proyecto, repositorio, enlace social, categoría, skill, idioma y postulación) SHALL enviar su formulario con Ctrl+S o Cmd+S si tienen cambios y no están guardando, por el mismo camino y con la misma validación que su botón. Sin cambios MUST NOT llamar a la API.

#### Scenario: Portada con cambios
- **WHEN** en la Portada se edita el titular y, con el foco en ese campo, se pulsa Ctrl+S
- **THEN** se llama una vez a `PUT /api/admin/profile` con el borrador y aparece el aviso de éxito por encima de la barra

#### Scenario: Portada sin cambios
- **WHEN** se abre la Portada y se pulsa Cmd+S
- **THEN** no sale ninguna petición y el evento queda con `defaultPrevented`

#### Scenario: Nueva experiencia
- **WHEN** en el diálogo **Nueva experiencia** completo y válido se pulsa Ctrl+S
- **THEN** sale un solo `POST /api/admin/experiences` y el diálogo se cierra como al pulsar **Guardar**

#### Scenario: Diálogo inválido
- **WHEN** en el diálogo **Nueva categoría** con el nombre en inglés escrito y el español vacío se pulsa Ctrl+S
- **THEN** no sale ningún `POST` y se ve el error en línea del nombre en español

#### Scenario: Diálogo sin cambios
- **WHEN** se abre **Editar** de una experiencia y se pulsa Ctrl+S sin tocar nada
- **THEN** no sale ninguna petición y el diálogo sigue abierto
