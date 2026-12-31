# platform-manual Specification

## Purpose
Que el manual de la plataforma sirva para aprender a usarla y para verificarla antes de cada release. Lo hace con los conceptos en orden, tareas reales paso a paso, cada pantalla del panel con sus campos y mensajes reales, y casos de prueba con capturas al día y reproducibles. Mantiene `docs/MANUAL.md` y `docs/manual/index.html` alineados de forma comprobable.

## Requirements

### Requirement: Manual en dos formatos alineados
`docs/MANUAL.md` y `docs/manual/index.html` SHALL tener los mismos casos, con el mismo id, título y estado (✅ ↔ `ok`, 🔍 ↔ `part`, ❌ ↔ `fail`), y las mismas secciones de aprendizaje, recorridos, backoffice y glosario. `npm run manual:check` SHALL comprobarlo sin navegador ni base y terminar con código 1 ante cualquier diferencia.

#### Scenario: Estado distinto
- **WHEN** un caso figura ✅ en `MANUAL.md` y `data-status="part"` en `index.html`, y se ejecuta `npm run manual:check`
- **THEN** termina con código 1 nombrando el caso

#### Scenario: Índice y suite completos
- **WHEN** se ejecuta `npm run manual:check` con el manual al día
- **THEN** termina con código 0, y el índice lateral y la tabla de la suite listan exactamente los casos del documento

### Requirement: Ruta de aprendizaje
El manual SHALL empezar con una ruta de aprendizaje de ocho conceptos, en este orden: perfil base, perfil curado, tags y overrides, secciones, tema, visibilidad, enumeración y archivo, idiomas, y analítica. Cada concepto SHALL explicar qué es y enlazar el dato del ejemplo que lo muestra, la pantalla que lo edita y los casos que lo verifican.

#### Scenario: Concepto enlazado
- **WHEN** se abre el concepto *tags y overrides* en `index.html`
- **THEN** enlaza la pestaña Selección del manual del backoffice y los casos TC-03, TC-13 y TC-20

### Requirement: Recorridos por objetivo
El manual SHALL incluir nueve recorridos: preparar un perfil para una vacante, mandarlo a una sola empresa, retirarlo, renombrar el slug, ajustar el tema y el acento, editar el contenido base, traducir y revisar faltantes, imprimir o guardar en PDF, y leer la analítica. Cada uno SHALL tener pasos numerados por pantalla, el resultado esperado, los errores típicos y sus casos.

#### Scenario: Recorrido ejecutable sobre el ejemplo
- **WHEN** se sigue *Mandarlo a una sola empresa* sobre la base de ejemplo
- **THEN** el perfil queda fuera de la home y del sitemap, y su link responde 200

### Requirement: Manual del backoffice por pantalla
El manual SHALL recorrer cada pantalla del panel: login, dashboard, portada con idiomas, experiencias, skills, formación, proyectos y enlaces, perfiles, el constructor con sus cuatro pestañas, la vista previa, la cuenta, las postulaciones, la revisión del CV y las integraciones. Cada campo SHALL tener su etiqueta visible, tipo, obligatoriedad, validación y un ejemplo del archivo de ejemplo, según el código vigente del panel y de la API.

#### Scenario: Campo con validación
- **WHEN** se lee la fila de *Plataforma* en la pantalla Proyectos y enlaces
- **THEN** dice que es obligatoria, que admite solo minúsculas, dígitos y guiones, y da `github` como ejemplo

#### Scenario: Override fuera del constructor
- **WHEN** se lee la pestaña Selección
- **THEN** aclara que incluir y excluir en el panel cubre solo experiencias, y que skills y proyectos se editan por la API

#### Scenario: Pantalla Cuenta
- **WHEN** se lee la pantalla Cuenta
- **THEN** describe los tres campos de contraseña con su regla, cita sus mensajes literales y aclara que el cambio cierra las sesiones de otros dispositivos y que `admin:bootstrap` es la vía de recuperación

#### Scenario: Pantalla Postulaciones
- **WHEN** se lee la pantalla Postulaciones
- **THEN** describe cada campo del diálogo con su regla y sus mensajes literales, la tabla de transiciones de estado, qué significa «Abierto el…», el aviso de no guardar datos de contacto y cómo abrir el CSV en una planilla

#### Scenario: Pantalla Revisión
- **WHEN** se lee la pantalla Revisión
- **THEN** explica las tres severidades, que `yearsOfExperience` se carga a mano y la revisión solo avisa si contradice las fechas, que nada se corrige solo y que `npm run cv:lint` corre las mismas reglas sobre el archivo del seed

#### Scenario: Pantalla Integraciones
- **WHEN** se lee la pantalla Integraciones
- **THEN** explica que **Sincronizar ahora** solo encola y el trabajo corre en el próximo minuto, qué significa cada estado y el aviso de más de 48 h, que la credencial nunca se vuelve a mostrar y que el scheduler y los proveedores se encienden con variables del servidor

### Requirement: Mensajes de validación literales
Los mensajes de error del manual del backoffice SHALL citarse literales, en una columna *Mensaje* en Markdown y en `td.msg` en el HTML. `npm run manual:check` SHALL terminar con código 1 si alguno no aparece literal en `frontend/src`.

#### Scenario: Mensaje desactualizado
- **WHEN** el manual cita "La empresa es requerida" y el código dice "La empresa es obligatoria"
- **THEN** `npm run manual:check` termina con código 1 citando el mensaje

### Requirement: Casos de los datos de ejemplo
El manual SHALL incluir TC-36, *Cargar los datos de ejemplo en una base descartable*, y TC-37, *El seed de ejemplo se niega contra una base con otros datos*. Su precondición, sus pasos en PowerShell y en bash, el resultado esperado y la salida transcrita salen de la base de ejemplo. Todos los casos SHALL tener esa base como precondición.

#### Scenario: TC-37 ejecutado
- **WHEN** se sigue TC-37 contra una base sembrada con `docs/cv-data.json`
- **THEN** la salida transcrita muestra el código 2, el motivo y los conteos sin cambios

### Requirement: Capturas reproducibles
`npm run manual:capture -- <base>` SHALL generar todas las capturas del manual desde un manifiesto, con `puppeteer-core` y el Chrome del sistema, en JPEG de calidad 78: 1280×800 en escritorio y 390×844 en móvil, con movimiento reducido. Fuera de iniciar sesión, MUST NOT guardar datos. `--only <ids>` SHALL limitar la corrida.

#### Scenario: Corrida parcial
- **WHEN** se ejecuta `npm run manual:capture -- http://localhost:8080 --only tc19b-formulario`
- **THEN** solo cambia `docs/manual/tc19b-formulario.jpg` y los conteos de la base no cambian

### Requirement: Capturas solo contra la base de ejemplo
`manual:capture` MUST exigir `MANUAL_CAPTURE_DISPOSABLE_DB=1` y comprobar que `GET /api/profile` devuelve el `fullName` del archivo de ejemplo antes de abrir ninguna página. Si no, SHALL salir con código 2. Entra al panel con `fetch('/api/auth/login')` y credenciales de prueba por variables de entorno, y MUST NOT escribir la contraseña en un campo.

#### Scenario: Base del owner
- **WHEN** se ejecuta `manual:capture` con la variable puesta contra una API que sirve `docs/cv-data.json`
- **THEN** termina con código 2 sin abrir páginas públicas ni registrar visitas

### Requirement: Inventario de capturas al día
Cada imagen referenciada por el manual SHALL existir en `docs/manual/` y figurar en el manifiesto de `manual:capture`. Ninguna imagen de esa carpeta MUST quedar sin referencia. Las capturas SHALL mostrar el panel y la vista pública vigentes sobre la base de ejemplo, sin notas de limitaciones ya resueltas.

#### Scenario: TC-19 al día
- **WHEN** se abre TC-19 en `index.html`
- **THEN** la captura del formulario muestra *Logros (en)* y no queda la nota de *Limitación actual*

#### Scenario: Imagen huérfana
- **WHEN** queda en `docs/manual/` una imagen que el manual no referencia y se ejecuta `npm run manual:check`
- **THEN** termina con código 1 nombrando el archivo

### Requirement: Tope de tamaño del manual
Cada imagen de `docs/manual/` MUST pesar hasta 150 KB, el total de imágenes hasta 8 MB e `index.html` hasta 1 MB, para que el manual se pueda publicar como artifact con margen y un peso anómalo (por ejemplo, una imagen embebida) se detecte. `npm run manual:check` SHALL terminar con código 1 si se supera algún tope.

#### Scenario: Captura pesada
- **WHEN** una captura pesa 186 KB y se ejecuta `npm run manual:check`
- **THEN** termina con código 1 nombrando el archivo y su tamaño

#### Scenario: Imágenes dentro del tope
- **WHEN** las imágenes de `docs/manual/` suman 5 MB, ninguna pasa de 150 KB y se ejecuta `npm run manual:check`
- **THEN** no informa un error por el total de imágenes

#### Scenario: Imágenes que superan el total
- **WHEN** las imágenes de `docs/manual/` suman 8,5 MB y se ejecuta `npm run manual:check`
- **THEN** termina con código 1 informando el total y el tope de 8 MB

#### Scenario: HTML dentro del tope
- **WHEN** `index.html` pesa 320 KB y se ejecuta `npm run manual:check`
- **THEN** no informa un error de tamaño para `index.html`

#### Scenario: HTML pesado
- **WHEN** `index.html` pesa 1,2 MB y se ejecuta `npm run manual:check`
- **THEN** termina con código 1 nombrando `index.html`, su tamaño y el tope de 1 MB

### Requirement: Filtros por área y por change
`index.html` SHALL filtrar los casos por área (pública, backoffice, datos) y por el change que los introdujo, además de por estado y texto, combinando todos los filtros. Un contador con `aria-live="polite"` SHALL anunciar cuántos casos quedan, y todos los controles SHALL tener nombre accesible y funcionar con teclado.

#### Scenario: Filtros combinados
- **WHEN** se elige el área backoffice y el change `add-curated-profile-lifecycle`
- **THEN** quedan visibles TC-21 a TC-24 y el contador anuncia 4 casos

### Requirement: Registro de una corrida
Cada caso SHALL admitir un resultado (pasa, falla u omitido) y una nota opcional, guardados en `localStorage` con `try/catch`. *Copiar resultado* SHALL copiar un Markdown con fecha, base, totales y una fila por caso. Si el portapapeles falla, SHALL mostrar el texto seleccionado, y la página MUST funcionar sin almacenamiento.

#### Scenario: Copiar el resultado
- **WHEN** se marca TC-01 como pasa y TC-08 como falla con una nota, y se pulsa *Copiar resultado*
- **THEN** el texto copiado tiene la fecha, los totales y las filas de TC-01 y TC-08 con su resultado y la nota

#### Scenario: Sin almacenamiento
- **WHEN** se abre `index.html` con `localStorage` bloqueado
- **THEN** los filtros, los resultados y *Copiar resultado* funcionan durante la sesión, sin errores en la consola

### Requirement: Glosario
El manual SHALL incluir un glosario con al menos estos términos: slug, perfil base, perfil curado, `filterTags`, `includeIds`/`excludeIds`, sección, preset, token de diseño, `themeOverrides`, visibilidad, `listed`, archivado, alias de slug, `LocalizedText`, faltante de traducción y `ProfileView`. Cada término SHALL enlazar el concepto o la pantalla donde se usa.

#### Scenario: Término enlazado
- **WHEN** se abre el término *alias de slug* en el glosario
- **THEN** enlaza el recorrido *Renombrar el slug* y TC-24

### Requirement: Sin dependencias nuevas en el manual
`index.html` MUST NOT cargar recursos externos además de las fuentes de Google Fonts que ya usa. Su JavaScript SHALL ser inline y sin bibliotecas, y la página SHALL respetar `prefers-reduced-motion` y mantener el foco visible.

#### Scenario: Recursos externos
- **WHEN** se listan los `src` y `href` externos de `index.html`
- **THEN** solo aparecen `fonts.googleapis.com` y `fonts.gstatic.com`

### Requirement: Pantalla Crear desde una vacante en el manual
El manual SHALL describir la pantalla Crear desde una vacante (B17): fuentes admitidas y portales cerrados, cada campo con su regla y sus mensajes literales, cómo leer la cobertura, que el borrador nace privado y no enumerado, y que el texto de la vacante se borra a los 90 días. SHALL incluir el caso TC-51 con su captura generada por `manual:capture` sin red.

#### Scenario: Portales cerrados explicados
- **WHEN** se lee B17
- **THEN** nombra LinkedIn e Indeed entre los portales que no se pueden leer y explica cómo pegar el texto

#### Scenario: Caso TC-51 alineado
- **WHEN** se ejecuta `npm run manual:check` con TC-51 en `MANUAL.md` e `index.html`
- **THEN** termina con código 0 y la captura `bo-desde-vacante.jpg` figura en el inventario

### Requirement: Caso TC-52 de la evidencia de GitHub
El manual SHALL incluir el caso TC-52 «Verificar los repositorios contra GitHub» y ampliar B7 (estados de verificación y aviso del bloque Repositorios) y B18 Integraciones (proveedor `github`, `GITHUB_SYNC_TOKEN` y cómo crear el token fine-grained), con capturas generadas por `manual:capture` contra la base de ejemplo con `GITHUB_TRANSPORT=fixture`, sin red ni token real.

#### Scenario: Caso TC-52 alineado
- **WHEN** se ejecuta `npm run manual:check` con TC-52 en `MANUAL.md` e `index.html`
- **THEN** termina con código 0 y las capturas nuevas figuran en el inventario

#### Scenario: Mensajes literales
- **WHEN** se lee B7
- **THEN** lista literalmente «Sin verificar», «No encontrado en GitHub», «GitHub no da acceso», «Privado: no se publica» y «La última sincronización con GitHub falló»

### Requirement: Caso TC-53 de las tablas del Dashboard con teclado
El manual SHALL incluir el caso TC-53: a 375 px, con al menos una visita atribuida a un enlace y otra a un portal, llegar con Tab a las tablas **Por enlace** y **Por portal** del Dashboard y desplazarlas con las flechas, con el contorno de foco visible. La pantalla B2 SHALL mencionar que las tablas desplazables se recorren con el teclado.

#### Scenario: Caso TC-53 alineado
- **WHEN** se ejecuta `npm run manual:check` con TC-53 en `MANUAL.md`, en `index.html` y en la tabla de la suite
- **THEN** termina con código 0

#### Scenario: Pasos reproducibles
- **WHEN** se siguen los pasos de TC-53 sobre la base de ejemplo descartable después de TC-41
- **THEN** el foco llega a la región «Visitas por enlace», la flecha derecha la desplaza y el contorno se ve

### Requirement: Caso TC-54 de la base de IA
El manual SHALL incluir el caso TC-54 «Ver el gasto de IA y probar la conexión» y ampliar B18 Integraciones con el bloque «Inteligencia artificial», las variables `AI_*`, la clave, el tope y el spend limit de la Console, con capturas generadas por `manual:capture` con `AI_PROVIDER=fake`, sin red ni clave real.

#### Scenario: Caso TC-54 alineado
- **WHEN** se ejecuta `npm run manual:check` con TC-54 en `MANUAL.md` e `index.html`
- **THEN** termina con código 0 y las capturas nuevas figuran en el inventario

#### Scenario: Mensajes literales
- **WHEN** se lee B18
- **THEN** lista literalmente «La IA está apagada», «Se alcanzó el tope de IA del mes» y «Anthropic cortó por el spend limit»

### Requirement: Caso TC-55 de los arreglos rápidos del panel
El manual SHALL incluir el caso TC-55 «Arreglos rápidos del panel» (pantalla y perfil inexistentes, mover una skill de categoría, error en línea de una categoría vacía, `?tab=` y `?dias=` al recargar, secciones en español y menú Cuenta) y actualizar B1, B2, B5, B9, B11 y B14. B5 SHALL citar literalmente los mensajes de los diálogos de categoría y skill. La captura nueva SHALL generarse con `manual:capture` contra la base de ejemplo.

#### Scenario: Caso TC-55 alineado
- **WHEN** se ejecuta `npm run manual:check` con TC-55 en `MANUAL.md`, en `index.html` y en la tabla de la suite
- **THEN** termina con código 0 y la captura `tc55-pantalla-inexistente.jpg` figura en el inventario de `manual:capture`

#### Scenario: Mensajes literales de Skills
- **WHEN** se lee B5
- **THEN** lista literalmente «El nombre en español es obligatorio», «El nombre es obligatorio», «El orden debe ser un entero» y «El orden no puede ser negativo», y no dice que **Guardar** no hace nada

#### Scenario: Mover de categoría documentado
- **WHEN** se lee B5
- **THEN** describe el campo **Categoría** del diálogo de skill y que guardar con otra categoría mueve la skill

### Requirement: Caso TC-56 del kit del panel
El manual SHALL incluir el caso TC-56 «Kit del panel» (tooltip de un botón de ícono con mouse y teclado, confirmación destructiva frente a neutral, insignias de Postulaciones con ícono y barra fija de Portada con un aviso que no la tapa) y actualizar B3, B4, B5, B15 y B18. La captura nueva SHALL generarse con `manual:capture` contra la base de ejemplo, sin confirmar ningún borrado.

#### Scenario: Caso TC-56 alineado
- **WHEN** se ejecuta `npm run manual:check` con TC-56 en `MANUAL.md`, en `index.html` y en la tabla de la suite
- **THEN** termina con código 0 y la captura `tc56-confirmar-borrado.jpg` figura en el inventario de `manual:capture`

#### Scenario: Captura sin escrituras
- **WHEN** se genera `tc56-confirmar-borrado` contra la API de ejemplo
- **THEN** el diálogo «Borrar experiencia» queda abierto en la imagen y la experiencia sigue en la base

#### Scenario: Barra de Portada documentada
- **WHEN** se lee B3
- **THEN** describe la barra fija con «Guardar portada» y «Cambios sin guardar», y que los avisos aparecen por encima de ella

### Requirement: Caso TC-57 de la búsqueda en los listados
El manual SHALL incluir el caso TC-57 «Buscar y filtrar en los listados» (búsqueda sin tildes, archivados ocultos por defecto, agrupación por tipo de rol, filtro de experiencias ocultas, búsqueda con estado en Postulaciones, **Limpiar filtros** y la URL al recargar y con Atrás) y actualizar B4, B5, B8 y B15. La captura nueva SHALL generarse con `manual:capture` contra la base de ejemplo.

#### Scenario: Caso TC-57 alineado
- **WHEN** se ejecuta `npm run manual:check` con TC-57 en `MANUAL.md`, en `index.html` y en la tabla de la suite
- **THEN** termina con código 0 y la captura `tc57-perfiles-agrupados.jpg` figura en el inventario de `manual:capture`

#### Scenario: Lista de perfiles regenerada
- **WHEN** se regenera `tc12a-perfiles-lista` contra la API de ejemplo
- **THEN** la imagen muestra la barra de búsqueda y no muestra `ejemplo-archivado`

#### Scenario: CSV documentado
- **WHEN** se lee B15
- **THEN** dice que **Exportar CSV** exporta por estado y no tiene en cuenta la búsqueda

### Requirement: Caso TC-58 de la barra del constructor y los modos de la vista previa
El manual SHALL incluir el caso TC-58 «Guardar desde la barra y ver el perfil en el teléfono y en papel» (barra, Ctrl/Cmd+S con y sin cambios y con el aviso abierto, preview fijo, conmutador a 375 px, modos Móvil e Impresión y Ctrl/Cmd+S en Portada y en un diálogo) y actualizar B3, B4 a B7, B9, B12, B13 y B15. SHALL decir que el aviso de una hoja es aproximado y que `print:check` es la fuente de verdad.

#### Scenario: Caso TC-58 alineado
- **WHEN** se ejecuta `npm run manual:check` con TC-58 en `MANUAL.md`, en `index.html` y en la tabla de la suite
- **THEN** termina con código 0 y las capturas `tc58-vista-movil.jpg` y `tc58-vista-impresion.jpg` figuran en el inventario de `manual:capture`

#### Scenario: Capturas del constructor al día
- **WHEN** se regeneran con `manual:capture` las capturas del constructor contra la base de ejemplo
- **THEN** ninguna muestra **Guardar** en el encabezado y cada una pesa 150 KB o menos

#### Scenario: Aviso de una hoja explicado
- **WHEN** se lee B13
- **THEN** describe los modos Escritorio, Móvil e Impresión, el aviso «Puede ocupar más de una hoja» como cálculo aproximado y remite a `npm run print:check`

### Requirement: Caso TC-59 de la reautenticación en el lugar
El manual SHALL incluir el caso TC-59 «Volver a entrar sin perder lo que estaba editando» (franja a 5 minutos, `PATCH` reenviado, `POST` que se vuelve a ofrecer, **Ir al login** con **Recuperar** y otra pestaña), con la API en `JWT_EXPIRES_IN=7m` sobre una base descartable. SHALL actualizar B1, B9, B14, la § 8 y el glosario, y decir que no hay renovación sin contraseña.

#### Scenario: Caso TC-59 alineado
- **WHEN** se ejecuta `npm run manual:check` con TC-59 en `MANUAL.md`, en `index.html` y en la tabla de la suite
- **THEN** termina con código 0 y las capturas `tc59-sesion-por-vencer.jpg` y `tc59-reautenticar.jpg` figuran en el inventario de `manual:capture`, cada una de 150 KB o menos

#### Scenario: Capturas sin login real
- **WHEN** se regeneran con `manual:capture` las capturas de TC-59 contra la base de ejemplo
- **THEN** salen de una respuesta de `/me` interceptada en el navegador, sin enviar `POST /api/auth/login`

#### Scenario: Qué falla y por qué
- **WHEN** se lee la § 8 del manual
- **THEN** tiene una fila «Venció la sesión mientras editaba» que explica el diálogo, qué se reintenta (`PATCH` y `PUT`), qué se vuelve a ofrecer (`POST` y `DELETE`) y que una recarga pierde la copia del borrador

### Requirement: Caso TC-60 de la visibilidad y el orden desde la fila
El manual SHALL incluir el caso TC-60 «Ocultar y reordenar desde la fila» (Switch de un proyecto reflejado en la home, una certificación movida con el teclado y cancelada con Escape, el mouse con **Bajar una posición**, skills y categorías, y la leyenda de Experiencias sin **Mover** con el ejemplo) y actualizar B4, B5, B6 y B7. La captura nueva SHALL generarse con `manual:capture` contra la base de ejemplo, sin guardar ningún orden.

#### Scenario: Caso TC-60 alineado
- **WHEN** se ejecuta `npm run manual:check` con TC-60 en `MANUAL.md`, en `index.html` y en la tabla de la suite
- **THEN** termina con código 0 y la captura `tc60-mover-item.jpg` figura en el inventario de `manual:capture`

#### Scenario: Captura sin escrituras
- **WHEN** se genera `tc60-mover-item` contra la API de ejemplo
- **THEN** la imagen muestra una certificación en modo mover con **Listo** y **Cancelar**, y el orden de las certificaciones en la base no cambió

#### Scenario: Leyenda documentada
- **WHEN** se lee B4
- **THEN** explica que el portafolio ordena las experiencias por fecha de inicio y que **Mover** solo aparece entre las que empiezan el mismo mes

### Requirement: Caso TC-61 del borrado con impacto
El manual SHALL incluir el caso TC-61 «Borrar sabiendo qué se pierde» (impacto de un proyecto incluido a mano, cascada de una categoría, **Ocultar en su lugar**, **Archivar en su lugar**, foco después de borrar y el menú «Más» con el teclado), actualizar B4 a B8 y el paso de TC-56 que abre «Borrar experiencia». Sus capturas SHALL generarse con `manual:capture` contra la base de ejemplo, sin confirmar ningún borrado.

#### Scenario: Caso TC-61 alineado
- **WHEN** se ejecuta `npm run manual:check` con TC-61 en `MANUAL.md`, en `index.html` y en la tabla de la suite
- **THEN** termina con código 0 y `tc61-menu-mas.jpg` y `tc61-borrar-con-impacto.jpg` figuran en el inventario de `manual:capture`

#### Scenario: Capturas sin escrituras
- **WHEN** se generan `tc61-menu-mas` y `tc61-borrar-con-impacto` contra la API de ejemplo
- **THEN** no se envía ningún `DELETE`, `PATCH` ni `POST` a `/api/admin/` y los proyectos de la base siguen iguales

#### Scenario: TC-56 con el menú
- **WHEN** se sigue el paso de TC-56 que abre «Borrar experiencia»
- **THEN** el manual indica abrir primero «Más acciones de <empresa>» y la captura `tc56-confirmar-borrado` muestra el diálogo con su bloque de impacto

### Requirement: Caso TC-62 de la postulación desde la vacante
El manual SHALL incluir TC-62 «Registrar la postulación desde la vacante»: importar una vacante pegada, **Registrar postulación**, la precarga, el registro con enlace, copiarlo, abrirlo en una ventana privada y ver «Abierto el…», la vacante en la edición, borrarla sin perder la postulación y la entrada desde Publicación. SHALL actualizar B12, B15 y B17. La captura nueva SHALL salir de `manual:capture` contra la base de ejemplo, sin escrituras.

#### Scenario: Caso TC-62 alineado
- **WHEN** se ejecuta `npm run manual:check` con TC-62 en `MANUAL.md`, en `index.html` y en la tabla de la suite
- **THEN** termina con código 0 y la captura `tc62-registrar-postulacion.jpg` figura en el inventario de `manual:capture`

#### Scenario: Captura sin escrituras
- **WHEN** se genera `tc62-registrar-postulacion` contra la API de ejemplo
- **THEN** la imagen muestra el diálogo con el perfil `ejemplo-backend` y la casilla marcada, y la base no tiene postulaciones ni enlaces nuevos

#### Scenario: Mensajes literales
- **WHEN** se lee B15
- **THEN** cita «No encontramos esa vacante: completá los datos a mano.», «Copiamos el enlace al portapapeles.» y «No se pudo copiar: usá Copiar enlace.» tal como están en `application-form.ts`

### Requirement: Caso TC-63 del seguimiento de postulaciones
El manual SHALL incluir el caso TC-63 «Seguimiento de postulaciones: Para hacer hoy» (próxima acción desde la fila y desde el diálogo, bloque y filtro *Para hoy*, «La abrieron hoy», cambio de estado desde la fila con la confirmación de *Aceptada*, campo oculto en una cerrada y la sugerencia del perfil frío en Revisión) y actualizar B15 y B16 (15 reglas). La captura nueva SHALL generarse con `manual:capture` contra la base de ejemplo.

#### Scenario: Caso TC-63 alineado
- **WHEN** se ejecuta `npm run manual:check` con TC-63 en `MANUAL.md`, en `index.html` y en la tabla de la suite
- **THEN** termina con código 0 y la captura `tc63-para-hacer-hoy.jpg` figura en el inventario de `manual:capture`

#### Scenario: Reglas documentadas
- **WHEN** se lee B16
- **THEN** la tabla tiene 15 reglas, con `curated.no-recent-views` como sugerencia, y dice que esa regla no corre en `npm run cv:lint`

#### Scenario: Captura reproducible
- **WHEN** se regenera `tc63-para-hacer-hoy` dos días seguidos contra la misma base de ejemplo
- **THEN** las dos imágenes muestran *Atlas Demo* con «Hoy»

### Requirement: Caso TC-64 del autocompletado de tags
El manual SHALL incluir el caso TC-64 «Agregar tags sin inventar variantes» (sugerencias, reuso del tag existente salvo mayúsculas, las marcas de tag nuevo y de perfil o ítem ausente, Escape con la lista abierta y Ctrl/Cmd+S) y actualizar B4, B5, B7 y B10. Sus capturas SHALL generarse con `manual:capture` contra la base de ejemplo, sin guardar ningún formulario.

#### Scenario: Caso TC-64 alineado
- **WHEN** se ejecuta `npm run manual:check` con TC-64 en `MANUAL.md`, en `index.html` y en la tabla de la suite
- **THEN** termina con código 0 y `tc64-tags-sugerencias.jpg` y `tc64-tag-nuevo.jpg` figuran en el inventario de `manual:capture`

#### Scenario: Capturas sin escrituras
- **WHEN** se generan `tc64-tags-sugerencias` y `tc64-tag-nuevo` contra la API de ejemplo
- **THEN** no se envía ningún `POST`, `PATCH`, `PUT` ni `DELETE` a `/api/admin/` y los tags de la base siguen iguales

### Requirement: Caso TC-65 de la salud del perfil
El manual SHALL incluir el caso TC-65 «Revisar un perfil antes de publicarlo» (semáforo en Perfiles, bloque «Antes de publicar», **Abrir** a la pestaña exacta, nota de lo guardado, visitas de 30 días y contador de Revisión) y actualizar B8, B12 y B16. La captura nueva SHALL generarse con `manual:capture` contra la base de ejemplo.

#### Scenario: Caso TC-65 alineado
- **WHEN** se ejecuta `npm run manual:check` con TC-65 en `MANUAL.md`, en `index.html` y en la tabla de la suite
- **THEN** termina con código 0 y la captura `tc65-antes-de-publicar.jpg` figura en el inventario de `manual:capture`

#### Scenario: Chequeos documentados
- **WHEN** se lee B12
- **THEN** explica los niveles, los dos chequeos de secciones con su severidad, la ventana de visitas de 30 días y que el bloque refleja lo guardado

#### Scenario: Captura reproducible
- **WHEN** se regenera `tc65-antes-de-publicar` dos veces seguidas contra la misma base de ejemplo
- **THEN** las dos imágenes muestran el hallazgo del tag `cobol` y el script hizo como mucho un `PATCH`

### Requirement: Caso TC-66 del Dashboard por perfil
El manual SHALL incluir el caso TC-66 «Ver cómo rinde un perfil» (**Solo este**, la franja y la comparación con el período anterior, cambiar el rango conservando el perfil, recargar, un `?perfil=` desconocido, **Quitar filtro** y el bloque **Actividad** en Publicación, también sin guardar) y actualizar B2 y B12. Las capturas nuevas SHALL generarse con `manual:capture` contra la base de ejemplo, sin escrituras.

#### Scenario: Caso TC-66 alineado
- **WHEN** se ejecuta `npm run manual:check` con TC-66 en `MANUAL.md`, en `index.html` y en la tabla de la suite
- **THEN** termina con código 0 y las capturas `tc66-dashboard-perfil.jpg` y `tc66-actividad.jpg` figuran en el inventario de `manual:capture`

#### Scenario: Dos períodos de aperturas explicados
- **WHEN** se lee B12
- **THEN** dice que las aperturas de **Enlaces de seguimiento** son de toda la historia y las del bloque **Actividad**, de los últimos 30 días

#### Scenario: Cifras que no dependen del día
- **WHEN** se lee TC-66
- **THEN** no fija cantidades de visitas que cambien con el día del seed, salvo la comparación de un seed del mismo día

### Requirement: Caso TC-67 de los defaults desde una vacante
El manual SHALL incluir TC-67 «Partir de un perfil existente con slug neutro»: el punto de partida sugerido, el slug neutro y el aviso de empresa, el borrador con la estructura del perfil base, «Creado desde la vacante» y **Registrar postulación** con las dos puntas, el segundo borrador con sufijo y el borrado de la vacante. SHALL actualizar B12, B17 y el paso 6 de TC-51, y regenerar `bo-desde-vacante` con `manual:capture`.

#### Scenario: Caso TC-67 alineado
- **WHEN** se ejecuta `npm run manual:check` con TC-67 en `MANUAL.md`, en `index.html` y en la tabla de la suite
- **THEN** termina con código 0

#### Scenario: Sin la empresa en el slug
- **WHEN** se leen B17 y el paso 6 de TC-51
- **THEN** dicen que el slug se arma con el puesto o la tecnología y nunca con la empresa, y ya no dicen que el perfil no guarda ningún vínculo con la vacante

#### Scenario: Mensajes literales
- **WHEN** se lee B17
- **THEN** cita «Ningún perfil comparte tags con esta vacante.», «No se pudieron cargar los perfiles sugeridos.» y «Este slug nombra a la empresa: quien lo vea sabrá dónde te postulaste.» tal como están en el código

#### Scenario: Captura regenerada
- **WHEN** se regenera `bo-desde-vacante` contra la API de ejemplo
- **THEN** la imagen muestra el grupo «Punto de partida» con `ejemplo-backend` marcado, pesa 150 KB o menos y la base no tiene perfiles nuevos

### Requirement: Caso TC-68 de la versión enviada
El manual SHALL incluir el caso TC-68 «Ver la versión enviada de una postulación» (captura al pasar a *Postulada* con idioma, cambios por sección, descarga, reapertura que conserva la versión, postulación sin perfil y `sent-snapshots:purge` en simulación) y actualizar B15 con la versión enviada, la retención de 180 días y sus mensajes. La captura nueva SHALL generarse con `manual:capture` contra la base de ejemplo.

#### Scenario: Caso TC-68 alineado
- **WHEN** se ejecuta `npm run manual:check` con TC-68 en `MANUAL.md`, en `index.html` y en la tabla de la suite
- **THEN** termina con código 0 y la captura `tc68-version-enviada.jpg` figura en el inventario de `manual:capture`

#### Scenario: Captura reproducible
- **WHEN** se regenera `tc68-version-enviada` dos veces seguidas contra la misma base de ejemplo
- **THEN** las dos imágenes muestran el diálogo de *Atlas Demo* con «No cambió nada desde que lo enviaste.»

### Requirement: Caso TC-69 de la traducción asistida
El manual SHALL incluir el caso TC-69 «Proponer y aplicar traducciones al inglés con IA» (botón oculto con la IA apagada, costo estimado, dos muestras, ganadora y empate, avisos del juez, aplicar un campo, Regenerar, tope agotado y un email bloqueado) y actualizar B12, B13 y B18. Las capturas SHALL salir de `manual:capture` con `AI_PROVIDER=fake`, sin red ni clave real.

#### Scenario: Caso TC-69 alineado
- **WHEN** se ejecuta `npm run manual:check` con TC-69 en `MANUAL.md`, en `index.html` y en la tabla de la suite
- **THEN** termina con código 0 y las capturas `tc69-costo.jpg` y `tc69-propuesta.jpg` figuran en el inventario de `manual:capture`

#### Scenario: Mensajes literales
- **WHEN** se lee B13
- **THEN** lista literalmente «Proponer traducción», «Guardá los cambios para proponer traducciones», «No alcanza el tope del mes» y «Revisá las cifras»

#### Scenario: Paso con Anthropic real
- **WHEN** se lee TC-69
- **THEN** el paso con la clave real queda marcado como del owner, con `npm run ai:eval` y la clave del workspace de evals, y el caso no se da por verificado sin él

### Requirement: Caso TC-71 de los campos visibles
El manual SHALL incluir el caso TC-71 «Los campos se ven con cualquier tema» (formulario de token de un perfil `PROTECTED` del ejemplo con `modern-light` y `modern-dark`, login del panel y un diálogo de alta, con la medición de contorno de `a11y:check`) y actualizar B1 y R5. La captura `tc71-campos-visibles` SHALL salir de `manual:capture` contra la base de ejemplo.

#### Scenario: Caso alineado
- **WHEN** se ejecuta `npm run manual:check` con TC-71 en `MANUAL.md`, en `index.html` y en la tabla de la suite
- **THEN** termina con código 0 y `tc71-campos-visibles.jpg` figura en el inventario de `manual:capture`, con 150 KB o menos

#### Scenario: Evidencia de la medición
- **WHEN** se lee TC-71
- **THEN** el resultado esperado cita la línea de `a11y:check` sin problemas de contorno y no pide medir el borde a mano

### Requirement: Caso TC-72 de la tipografía fluida y los controles táctiles
El manual SHALL incluir el caso TC-72 «El texto crece con el sistema y los controles se tocan con el dedo» (zoom al 200 % sin recortes, barra de 44 px a 375 px con emulación táctil, escala `large` desde el customizador y la hoja impresa sin cambios) y actualizar C5 y R8. La captura `tc72-zoom-200` y las capturas regeneradas de la vista pública SHALL salir de `manual:capture` contra la base de ejemplo.

#### Scenario: Caso alineado
- **WHEN** se ejecuta `npm run manual:check` con TC-72 en `MANUAL.md`, en `index.html` y en la tabla de la suite
- **THEN** termina con código 0 y `tc72-zoom-200.jpg` figura en el inventario de `manual:capture`, con 150 KB o menos

#### Scenario: Topes del manual
- **WHEN** se regeneran las capturas de la vista pública
- **THEN** cada imagen pesa 150 KB o menos y el total sigue en 8 MB o menos

### Requirement: Caso TC-73 de los estados sin color y las tablas apiladas
El manual SHALL incluir el caso TC-73 «Estados que se ven sin color y tablas que se leen en el teléfono» (ítem activo del menú, también con colores forzados; hero sin degradado; «Actual» con ícono; pestañas del constructor; **Por enlace** apilada a 375 px) y actualizar B2, TC-05 y TC-18. La captura `tc73-tabla-apilada` y las regeneradas SHALL salir de `manual:capture` contra la base de ejemplo.

#### Scenario: Caso alineado
- **WHEN** se ejecuta `npm run manual:check` con TC-73 en `MANUAL.md`, en `index.html` y en la tabla de la suite
- **THEN** termina con código 0 y `tc73-tabla-apilada.jpg` figura en el inventario de `manual:capture`, con 150 KB o menos

#### Scenario: Capturas regeneradas
- **WHEN** se regeneran `tc18-dashboard`, la del menú de TC-05 y las de la vista pública
- **THEN** cada imagen pesa 150 KB o menos y el total sigue en 8 MB o menos

### Requirement: Caso TC-70 del tema y la barra lateral del panel
El manual SHALL incluir el caso TC-70 «Tema del panel y barra lateral» (Sistema, Claro y Oscuro con la cookie `admin_theme` y sin Local Storage, grupos y activo, contraer y recargar, Integraciones desde Cuenta, Dashboard con su jerarquía y la serie semanal, contraste del customizador, Postulaciones apilada) y actualizar §1, B1, B2, B11, B14 y B15. Todas las capturas del panel SHALL regenerarse con `manual:capture`.

#### Scenario: Caso alineado
- **WHEN** se ejecuta `npm run manual:check` con TC-70 en `MANUAL.md`, en `index.html` y en la tabla de la suite
- **THEN** termina con código 0 y `tc70-panel-claro.jpg` y `tc70-contraste-customizador.jpg` figuran en el inventario de `manual:capture`

#### Scenario: Capturas del panel regeneradas
- **WHEN** se regeneran todas las capturas del panel con la cookie `admin_theme=dark`
- **THEN** cada imagen pesa 150 KB o menos, el total sigue en 8 MB o menos y ninguna muestra la barra de navegación horizontal anterior

### Requirement: Caso TC-74 de la política estricta
El manual SHALL incluir el caso TC-74 «La política estricta no rompe el sitio ni el panel» (cabeceras en modo bloqueo y solo-reporte, perfil público, una familia alojada en el customizador y en el modo Móvil, diálogos, menús, selects y avisos del panel, impresión y los checks) y actualizar la lista de fuentes del constructor, la fila de diagnóstico de la CSP y § 5.1. TC-74 MUST NOT sumar capturas.

#### Scenario: Caso alineado
- **WHEN** se ejecuta `npm run manual:check` con TC-74 en `MANUAL.md`, en `index.html`, en el índice lateral y en la tabla de la suite
- **THEN** termina con código 0 y `index.html` sigue en 1 MB o menos

#### Scenario: Diagnóstico con la vuelta atrás
- **WHEN** se lee la fila «El sitio dejó de cargar algo (fuente, script) tras un deploy» en los dos formatos
- **THEN** remite a la vuelta atrás con `CSP_HEADER` en `.railway/railway.ts` (`plan` y `apply`) y a `DEPLOY.md` § 9.5

### Requirement: Caso TC-75 de la entrada de las secciones
El manual SHALL incluir el caso TC-75 «La entrada de las secciones acompaña el desplazamiento y nunca deja contenido oculto» (Chrome con `data-motion="scroll"` y sin el chunk de la entrada, movimiento reducido, tema sin animaciones, impresión, un navegador sin `animation-timeline` y el lienzo del constructor). TC-75 MUST NOT sumar capturas.

#### Scenario: Caso alineado
- **WHEN** se ejecuta `npm run manual:check` con TC-75 en `MANUAL.md`, en `index.html`, en el índice lateral y en la tabla de la suite
- **THEN** termina con código 0 y `index.html` sigue en 1 MB o menos

### Requirement: Caso TC-76 del cambio de perfil
El manual SHALL incluir el caso TC-76 «Cambiar de perfil sin perder el lugar ni el foco» (fundido con el hero ya pintado, foco en el nombre con mouse y teclado, vuelta por el nombre de la barra, una sola petición y una sola visita, el indicio de carga con el menú cerrado, movimiento reducido, red lenta, Ctrl+clic y atrás). TC-76 MUST NOT sumar capturas. Si la transición se descarta (spec `web-performance`), el caso SHALL describir solo el foco y la petición única.

#### Scenario: Caso alineado
- **WHEN** se ejecuta `npm run manual:check` con TC-76 en `MANUAL.md`, en `index.html`, en el índice lateral y en la tabla de la suite
- **THEN** termina con código 0 y `index.html` sigue en 1 MB o menos
