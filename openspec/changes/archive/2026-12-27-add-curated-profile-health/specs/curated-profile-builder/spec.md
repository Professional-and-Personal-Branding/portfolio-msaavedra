## ADDED Requirements

### Requirement: Semáforo de salud en Perfiles
Cada fila no archivada de `/admin/perfiles` SHALL mostrar el nivel de `GET /api/admin/consistency/curated-profiles` con ícono y texto («Listo», «Con avisos» o «Con errores»), con los conteos en su nombre accesible y un enlace a `/admin/perfiles/{id}?tab=publicacion`. La lista SHALL pedir la salud una sola vez. Si la salud no carga, la lista SHALL verse igual, sin semáforo ni error.

#### Scenario: Perfil con avisos
- **WHEN** la salud de `ejemplo-dirigido` es `warning` con 1 aviso y 2 sugerencias
- **THEN** su fila muestra «Con avisos» con un ícono y un enlace de nombre «Salud de ejemplo-dirigido: con avisos, 1 aviso y 2 sugerencias», que lleva a `/admin/perfiles/<id>?tab=publicacion`

#### Scenario: Perfil listo
- **WHEN** la salud de un perfil es `ok`
- **THEN** su fila muestra «Listo»

#### Scenario: Archivado sin semáforo
- **WHEN** se eligen los archivados en **Mostrar**
- **THEN** sus filas no muestran semáforo

#### Scenario: La salud falla
- **WHEN** `GET /api/admin/consistency/curated-profiles` responde 500
- **THEN** la lista se ve con todos sus perfiles, sin semáforos y sin mensaje de error

#### Scenario: Una sola petición
- **WHEN** se abre `/admin/perfiles` con 14 perfiles
- **THEN** se hace un solo `GET /api/admin/consistency/curated-profiles` y ningún pedido de salud por fila

### Requirement: Panel Antes de publicar en Publicación
La pestaña Publicación de un perfil guardado y no archivado SHALL mostrar «Antes de publicar» con el nivel, los conteos, los faltantes por idioma, las visitas de 30 días, los enlaces activos y cada hallazgo con su mensaje y **Abrir**. Los faltantes de un idioma SHALL agruparse en una entrada. MUST NOT impedir guardar, publicar ni copiar el link. Con cambios sin guardar SHALL aclarar que refleja lo guardado.

#### Scenario: Hallazgo de la selección
- **WHEN** el panel muestra un `curated.unmatched-filter-tag` y se pulsa su **Abrir**
- **THEN** la URL pasa a `?tab=seleccion`, se ve la pestaña Selección y el borrador conserva sus cambios

#### Scenario: Hallazgo de una experiencia
- **WHEN** se pulsa **Abrir** en un hallazgo de la experiencia `exp1`
- **THEN** se navega a `/admin/experiencias?editar=exp1`

#### Scenario: Faltantes agrupados
- **WHEN** la salud tiene 3 `i18n.missing-translation` en inglés
- **THEN** el panel muestra una entrada «Faltan 3 textos en inglés» que se despliega con los 3 hallazgos, cada uno con su **Abrir**

#### Scenario: Perfil sin guardar
- **WHEN** se abre Publicación de un perfil nuevo que todavía no se guardó
- **THEN** se ve «Guardá el perfil para revisar su salud.» y no se pide la salud

#### Scenario: Cambios sin guardar
- **WHEN** el borrador tiene cambios
- **THEN** el panel muestra «Refleja lo último guardado. Guardá para volver a revisar.»

#### Scenario: Después de guardar
- **WHEN** se quita el tag sin coincidencias y se guarda
- **THEN** la salud se vuelve a pedir sin recargar y el hallazgo desaparece

#### Scenario: Publicar con avisos
- **WHEN** la salud es `warning` y se pulsa Guardar con visibilidad `PUBLIC`
- **THEN** la operación se completa y Copiar el link sigue habilitado

#### Scenario: Error al revisar
- **WHEN** el detalle de salud responde 500
- **THEN** el panel muestra «No se pudo revisar la salud del perfil.» con **Reintentar** y el resto de la pestaña funciona
