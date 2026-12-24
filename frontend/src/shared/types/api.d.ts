/* eslint-disable */
// Generado por `npm run api:types` desde backend/openapi.json. NO editar a mano.
// openapi-sha256: 715630c7aec9d31deea26da14f694fedaaa8751f3bf8cf8f60522477d0083299
export interface paths {
    "/api/admin/ai/smoke": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Probar la conexión con el proveedor de IA
         * @description Corre la tarea interna de humo (texto fijo, Haiku 5.5, sin datos del usuario) y devuelve su corrida. Ignora la caché: prueba la conexión de verdad. Con `AI_PROVIDER=fake` no llama a Anthropic. Una llamada que se hizo y falló (transitorio, spend limit, rechazo) responde 201 con la corrida `FAILED` o `REFUSED`. Límite: 5 por minuto.
         */
        post: operations["AdminAiController_smoke"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/admin/ai/usage": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Gasto de IA del mes
         * @description Responde también con la IA apagada (`state: DISABLED`): solo lee la base. Nunca incluye las entradas ni las salidas de las corridas.
         */
        get: operations["AdminAiController_usage"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/admin/analytics/views": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Visitas de personas agregadas por perfil, idioma, día y origen, y conteo por tipo
         * @description El rango `from`/`to` es cerrado: `to=hoy` incluye las visitas del día en curso. El origen se normaliza al host del `referrer` guardado; las visitas desde el propio sitio cuentan como `interno`. `total` y los desgloses cuentan solo las visitas de personas (`HUMAN`); `byKind` cuenta todas las del rango, también las propias (`OWNER`) y las de bots (`BOT`). `byShareLink` y `bySource` cuentan las visitas de personas atribuidas a un enlace de seguimiento o a un portal. Con `profileId`, todo el agregado se limita a ese perfil.
         */
        get: operations["AdminAnalyticsController_views"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/admin/applications": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Listar postulaciones
         * @description Más recientemente editadas primero (`updatedAt` y `id` descendentes). `status` acepta uno o varios estados separados por coma; sin él, todas. Cada una trae las aperturas humanas de su enlace.
         */
        get: operations["AdminApplicationController_list"];
        put?: never;
        /**
         * Crear una postulación
         * @description Se puede crear en cualquier estado. No admite datos de contacto de personas.
         */
        post: operations["AdminApplicationController_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/admin/applications/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Leer una postulación */
        get: operations["AdminApplicationController_get"];
        put?: never;
        post?: never;
        /** Borrar una postulación */
        delete: operations["AdminApplicationController_remove"];
        options?: never;
        head?: never;
        /**
         * Editar una postulación
         * @description Campos parciales, incluido `status`, en una sola escritura: si la transición es inválida, 422 y nada cambia.
         */
        patch: operations["AdminApplicationController_update"];
        trace?: never;
    };
    "/api/admin/applications/{id}/sent-snapshot": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Versión enviada de una postulación y qué cambió
         * @description Lo que se guardó al pasar a Postulada (JSON Resume) y su comparación por sección con el perfil enviado de hoy, en el mismo idioma. No registra visitas. `Cache-Control: private, no-store`.
         */
        get: operations["AdminApplicationController_sentSnapshot"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/admin/applications/export": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Exportar a CSV
         * @description Mismo filtro y orden que la lista. UTF-8 con BOM, coma, CRLF, todas las celdas entre comillas y las que empiezan con `=`, `+`, `-`, `@`, tabulación o retorno de carro con un apóstrofo delante (sin fórmulas ejecutables). `Cache-Control: no-store`.
         */
        get: operations["AdminApplicationController_export"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/admin/applications/register": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Registrar una postulación en un paso
         * @description Crea la postulación en `DRAFT` y, con `createShareLink`, emite un enlace de seguimiento `MANUAL` del perfil y lo asocia. Idempotente por `registrationKey`: una clave ya registrada devuelve esa postulación con 200 y `created: false`, sin crear ni emitir nada más.
         */
        post: operations["AdminApplicationController_register"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/admin/applications/summary": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Resumen por estado
         * @description Los siete estados con ceros y `active` (DRAFT, APPLIED, INTERVIEWING y OFFER). Es el estado actual: no depende de un rango de fechas.
         */
        get: operations["AdminApplicationController_summary"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/admin/certifications": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Listar certificaciones (incluye ocultas, datos bilingües crudos) */
        get: operations["AdminCertificationController_list"];
        put?: never;
        /** Crear certificación */
        post: operations["AdminCertificationController_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/admin/certifications/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Ver certificación */
        get: operations["AdminCertificationController_find"];
        put?: never;
        post?: never;
        /** Borrar certificación */
        delete: operations["AdminCertificationController_remove"];
        options?: never;
        head?: never;
        /** Editar certificación (parcial) */
        patch: operations["AdminCertificationController_update"];
        trace?: never;
    };
    "/api/admin/certifications/order": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /** Reordenar las certificaciones (lista completa, permutación exacta) */
        put: operations["AdminCertificationController_reorder"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/admin/consistency": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Revisar la consistencia del CV
         * @description Corre las reglas de consistencia sobre todo el contenido (ocho consultas fijas, sin escrituras) y devuelve los hallazgos con el mensaje y la etiqueta resueltos en el idioma pedido. `error`: la API del panel lo rechazaría o rompe el render; `warning`: probable descuido; `info`: suele ser legítimo. Los mismos hallazgos salen de `npm run cv:lint` sobre el archivo del seed.
         */
        get: operations["AdminCvConsistencyController_run"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/admin/consistency/curated-profiles": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Salud de todos los perfiles curados
         * @description Nivel (`ok`, `warning`, `error` o `archived`) y conteos por severidad de cada perfil, archivados incluidos, en el orden de `GET /api/admin/curated-profiles`. Una cantidad fija de consultas, sin escrituras.
         */
        get: operations["AdminCuratedProfileHealthController_list"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/admin/consistency/curated-profiles/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Salud de un perfil curado «Antes de publicar»
         * @description Los hallazgos de la revisión que tocan lo que el perfil muestra, más los chequeos de secciones (`section.single-item`, `section.empty`), los faltantes de traducción por idioma, los enlaces activos y las visitas humanas de 30 días calendario UTC. Refleja lo guardado; no bloquea nada.
         */
        get: operations["AdminCuratedProfileHealthController_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/admin/curated-profiles": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Listar perfiles curados (cualquier visibilidad, datos crudos) */
        get: operations["AdminCuratedProfileController_list"];
        put?: never;
        /** Crear perfil curado */
        post: operations["AdminCuratedProfileController_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/admin/curated-profiles/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Ver perfil curado */
        get: operations["AdminCuratedProfileController_find"];
        put?: never;
        post?: never;
        /**
         * Borrar perfil curado (y sus visitas)
         * @description Borra también su analítica. Para retirar un perfil conservándola, archivarlo.
         */
        delete: operations["AdminCuratedProfileController_remove"];
        options?: never;
        head?: never;
        /** Editar perfil curado (parcial) */
        patch: operations["AdminCuratedProfileController_update"];
        trace?: never;
    };
    "/api/admin/curated-profiles/{id}/archive": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Archivar perfil curado
         * @description Deja de resolver (404) y de enumerarse; conserva sus visitas. Idempotente: archivar dos veces conserva la primera fecha.
         */
        post: operations["AdminCuratedProfileController_archive"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/admin/curated-profiles/{id}/duplicate": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Duplicar perfil curado
         * @description Copia la configuración con un slug derivado (`-2`, `-3`, …). El duplicado nace PRIVATE y no enumerado, sin token, sin visitas y sin archivar. El cuerpo no lleva nada.
         */
        post: operations["AdminCuratedProfileController_duplicate"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/admin/curated-profiles/{id}/resume.json": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Exportar un perfil curado como JSON Resume v1.0.0
         * @description Lo guardado del perfil, en el idioma pedido, con el mismo composer y el mismo mapper que la ruta pública (`GET /curated-profiles/{slug}/resume.json`) pero sin evaluar visibilidad ni archivado: el administrador exporta también perfiles PRIVATE, PROTECTED y archivados. No registra visita. `Cache-Control: private, no-store`.
         */
        get: operations["AdminCuratedProfileController_resume"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/admin/curated-profiles/{id}/share-links": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Enlaces de seguimiento del perfil
         * @description Más recientes primero, con las aperturas de personas (`opens`, `lastOpenedAt`) de toda su historia.
         */
        get: operations["AdminShareLinkController_list"];
        put?: never;
        /**
         * Crear un enlace de seguimiento
         * @description Genera un código aleatorio de 10 caracteres. El código, el portal y el perfil no cambian después.
         */
        post: operations["AdminShareLinkController_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/admin/curated-profiles/{id}/share-links/{linkId}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        /** Cambiar la etiqueta de un enlace */
        patch: operations["AdminShareLinkController_rename"];
        trace?: never;
    };
    "/api/admin/curated-profiles/{id}/share-links/{linkId}/revoke": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Revocar un enlace
         * @description Irreversible e idempotente: revocar uno revocado devuelve el mismo `revokedAt`. El link sigue abriendo el perfil; solo deja de atribuirse.
         */
        post: operations["AdminShareLinkController_revoke"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/admin/curated-profiles/{id}/share-links/linkedin": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Enlace para «Compartir en LinkedIn»
         * @description Devuelve el enlace `LINKEDIN_POST` activo más reciente del perfil (200) o crea uno con portal `linkedin` (201). Solo perfiles PUBLIC y no archivados.
         */
        post: operations["AdminShareLinkController_linkedin"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/admin/curated-profiles/{id}/unarchive": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Desarchivar perfil curado
         * @description Vuelve a resolver según su visibilidad. Idempotente.
         */
        post: operations["AdminCuratedProfileController_unarchive"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/admin/curated-profiles/base-candidates": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Perfiles base sugeridos para un borrador desde una vacante
         * @description Hasta 3 perfiles no archivados cuyos `filterTags` coinciden con los términos detectados en la vacante, de cualquier visibilidad, por tags compartidos, proporción y slug. Solo lectura.
         */
        get: operations["AdminCuratedProfileController_baseCandidates"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/admin/curated-profiles/from-job-posting": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Crear un borrador de perfil curado desde una vacante importada
         * @description Crea el perfil con los `filterTags` elegidos, que deben existir en el vocabulario de tus datos (tags de experiencias y proyectos visibles y de las skills). Nace PRIVATE, no enumerado, sin token y con el encabezado vacío (hereda el del perfil base). Con `baseProfileId` copia la estructura de ese perfil (nunca sus textos ni su visibilidad). El slug sale del puesto o la tecnología, nunca de la empresa. Guarda el id de la vacante en `sourceJobPostingId`; la vacante no se modifica.
         */
        post: operations["AdminCuratedProfileController_createFromJobPosting"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/admin/curated-profiles/preview": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Previsualizar un borrador (no persiste)
         * @description Resuelve un perfil curado sin guardarlo, con el mismo pipeline que la ruta pública: misma selección por tags, mismo tema mergeado y mismas secciones; el cuerpo es el de la ruta pública más `missingTranslations` (campos bilingües vacíos en el idioma pedido). No registra visitas y no evalúa la visibilidad.
         */
        post: operations["AdminCuratedProfileController_previewDraft"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/admin/education": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Listar formación (incluye oculta, datos bilingües crudos) */
        get: operations["AdminEducationController_list"];
        put?: never;
        /** Crear formación */
        post: operations["AdminEducationController_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/admin/education/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Ver formación */
        get: operations["AdminEducationController_find"];
        put?: never;
        post?: never;
        /** Borrar formación */
        delete: operations["AdminEducationController_remove"];
        options?: never;
        head?: never;
        /** Editar formación (parcial) */
        patch: operations["AdminEducationController_update"];
        trace?: never;
    };
    "/api/admin/education/order": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /** Reordenar la formación (lista completa, permutación exacta) */
        put: operations["AdminEducationController_reorder"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/admin/experiences": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Listar experiencias (incluye ocultas, datos bilingües crudos) */
        get: operations["AdminExperienceController_list"];
        put?: never;
        /** Crear experiencia */
        post: operations["AdminExperienceController_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/admin/experiences/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Ver experiencia */
        get: operations["AdminExperienceController_find"];
        put?: never;
        post?: never;
        /** Borrar experiencia */
        delete: operations["AdminExperienceController_remove"];
        options?: never;
        head?: never;
        /** Editar experiencia (parcial) */
        patch: operations["AdminExperienceController_update"];
        trace?: never;
    };
    "/api/admin/experiences/order": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /** Reordenar las experiencias (lista completa, permutación exacta) */
        put: operations["AdminExperienceController_reorder"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/admin/featured-repositories": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Listar repositorios destacados (incluye ocultos, descripción bilingüe cruda) */
        get: operations["AdminFeaturedRepositoryController_list"];
        put?: never;
        /** Crear repositorio destacado */
        post: operations["AdminFeaturedRepositoryController_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/admin/featured-repositories/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Ver repositorio destacado */
        get: operations["AdminFeaturedRepositoryController_find"];
        put?: never;
        post?: never;
        /** Borrar repositorio destacado */
        delete: operations["AdminFeaturedRepositoryController_remove"];
        options?: never;
        head?: never;
        /** Editar repositorio destacado (parcial) */
        patch: operations["AdminFeaturedRepositoryController_update"];
        trace?: never;
    };
    "/api/admin/featured-repositories/order": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /** Reordenar los repositorios destacados (lista completa, permutación exacta) */
        put: operations["AdminFeaturedRepositoryController_reorder"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/admin/integrations": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Estado de las integraciones
         * @description Solo aparecen los proveedores de `INTEGRATIONS_ENABLED`. Nunca incluye secretos: de la credencial solo se informa el origen.
         */
        get: operations["AdminIntegrationsController_list"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/admin/integrations/{provider}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        /**
         * Pausar o reanudar un proveedor
         * @description Pausar no cancela un trabajo en curso: impide reclamar los siguientes y que el planificador encole.
         */
        patch: operations["AdminIntegrationsController_update"];
        trace?: never;
    };
    "/api/admin/integrations/{provider}/credential": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /**
         * Guardar la credencial de un proveedor
         * @description Se cifra con AES-256-GCM y nunca se devuelve. Con el secreto definido por una variable de entorno, responde 422.
         */
        put: operations["AdminIntegrationsController_putCredential"];
        post?: never;
        /** Borrar la credencial guardada en la base (idempotente) */
        delete: operations["AdminIntegrationsController_removeCredential"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/admin/integrations/{provider}/sync": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Sincronizar ahora
         * @description Solo encola: responde 202 sin llamar al proveedor y el trabajo corre en el próximo tick del ejecutor (hasta 60 s). Si ya hay un trabajo pendiente, en curso o fallido, devuelve ese con `alreadyQueued: true`.
         */
        post: operations["AdminIntegrationsController_sync"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/admin/job-postings": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Listar vacantes importadas
         * @description Por `importedAt` descendente. Antes de leer, borra el texto de las vacantes con más de 90 días.
         */
        get: operations["AdminJobPostingController_list"];
        put?: never;
        /**
         * Importar una vacante desde una URL o desde texto
         * @description `url` **o** `text`. Con URL: Greenhouse, Lever y Ashby por su API pública y, para cualquier otra página https pública, el bloque JSON-LD `JobPosting`. Los portales cerrados (LinkedIn, Indeed, Glassdoor…) responden 422 sin ninguna petición. La política de red rechaza http, IP literales, puertos, nombres locales y direcciones no públicas en cada redirect. Con texto: extracción determinística, sin red. Reimportar la misma vacante la actualiza (200); nueva, 201. Límite: 10 por minuto por IP.
         */
        post: operations["AdminJobPostingController_import"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/admin/job-postings/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Leer una vacante importada */
        get: operations["AdminJobPostingController_get"];
        put?: never;
        post?: never;
        /**
         * Borrar una vacante importada
         * @description Los perfiles curados creados desde ella no cambian.
         */
        delete: operations["AdminJobPostingController_remove"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/admin/job-postings/{id}/suggestion": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Sugerir criterios de un perfil curado desde la vacante
         * @description Cobertura de los términos detectados contra el vocabulario **vigente** de tus datos (tags de experiencias y proyectos visibles y de las skills). Solo trae la cobertura, hasta 8 tags sugeridos, un título y una base de slug. Se calcula en cada llamada.
         */
        get: operations["AdminJobPostingController_suggestion"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/admin/languages": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Listar idiomas (datos bilingües crudos) */
        get: operations["AdminLanguageController_list"];
        put?: never;
        /** Crear idioma (en el perfil base) */
        post: operations["AdminLanguageController_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/admin/languages/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Ver idioma */
        get: operations["AdminLanguageController_find"];
        put?: never;
        post?: never;
        /** Borrar idioma */
        delete: operations["AdminLanguageController_remove"];
        options?: never;
        head?: never;
        /** Editar idioma (parcial) */
        patch: operations["AdminLanguageController_update"];
        trace?: never;
    };
    "/api/admin/profile": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Ver el perfil base (datos bilingües crudos) */
        get: operations["AdminProfileController_find"];
        /**
         * Reemplazar el perfil base
         * @description Reemplazo completo: lo opcional que no se manda queda vacío. Un campo desconocido es 400. Los idiomas no van acá: tienen su propia ruta (`/api/admin/languages`).
         */
        put: operations["AdminProfileController_update"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/admin/profile/preview": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Previsualizar el perfil base sin guardarlo
         * @description Resuelve el borrador al idioma negociado con el mismo mapper que `GET /api/profile`, sobre los idiomas ya guardados. No escribe nada.
         */
        post: operations["AdminProfileController_previewDraft"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/admin/projects": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Listar proyectos (incluye ocultos, datos bilingües crudos) */
        get: operations["AdminProjectController_list"];
        put?: never;
        /** Crear proyecto */
        post: operations["AdminProjectController_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/admin/projects/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Ver proyecto */
        get: operations["AdminProjectController_find"];
        put?: never;
        post?: never;
        /** Borrar proyecto */
        delete: operations["AdminProjectController_remove"];
        options?: never;
        head?: never;
        /** Editar proyecto (parcial) */
        patch: operations["AdminProjectController_update"];
        trace?: never;
    };
    "/api/admin/projects/order": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /** Reordenar los proyectos (lista completa, permutación exacta) */
        put: operations["AdminProjectController_reorder"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/admin/skill-categories": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Listar categorías con sus skills (datos crudos) */
        get: operations["AdminSkillController_list"];
        put?: never;
        /** Crear categoría */
        post: operations["AdminSkillController_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/admin/skill-categories/{categoryId}/skills": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Crear skill en una categoría */
        post: operations["AdminSkillController_addSkill"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/admin/skill-categories/{categoryId}/skills/order": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /** Reordenar las skills de una categoría (lista completa, permutación exacta) */
        put: operations["AdminSkillController_reorderCategorySkills"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/admin/skill-categories/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        /** Borrar categoría y sus skills */
        delete: operations["AdminSkillController_remove"];
        options?: never;
        head?: never;
        /** Editar categoría (parcial) */
        patch: operations["AdminSkillController_update"];
        trace?: never;
    };
    "/api/admin/skill-categories/order": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /** Reordenar las categorías (lista completa, permutación exacta) */
        put: operations["AdminSkillController_reorderAllCategories"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/admin/skills/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        /** Borrar skill */
        delete: operations["AdminSkillController_removeSkill"];
        options?: never;
        head?: never;
        /** Editar skill (nombre, tags, orden, categoría) */
        patch: operations["AdminSkillController_editSkill"];
        trace?: never;
    };
    "/api/admin/social-links": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Listar enlaces sociales (incluye ocultos, datos bilingües crudos) */
        get: operations["AdminSocialLinkController_list"];
        put?: never;
        /** Crear enlace social */
        post: operations["AdminSocialLinkController_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/admin/social-links/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Ver enlace social */
        get: operations["AdminSocialLinkController_find"];
        put?: never;
        post?: never;
        /** Borrar enlace social */
        delete: operations["AdminSocialLinkController_remove"];
        options?: never;
        head?: never;
        /** Editar enlace social (parcial) */
        patch: operations["AdminSocialLinkController_update"];
        trace?: never;
    };
    "/api/admin/social-links/order": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /** Reordenar los enlaces sociales (lista completa, permutación exacta) */
        put: operations["AdminSocialLinkController_reorder"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/admin/themes": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Listar temas disponibles
         * @description Catálogo para el customizador: los `id` son los que acepta `themeId` en el CRUD de perfiles curados y en el preview.
         */
        get: operations["AdminThemeController_list"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/admin/translations/estimate": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Estimar el costo de proponer traducciones al inglés
         * @description Devuelve los ítems que siguen sin inglés, los omitidos con su motivo, las muestras en caché y el peor caso en USD (suma de las reservas de las muestras sin caché) contra lo que queda del tope del mes. No reserva, no crea corridas ni llama a `messages`: solo cuenta tokens. Límite: 20 por minuto.
         */
        get: operations["AdminTranslationController_estimate"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/admin/translations/proposals": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Proponer el inglés de los campos que faltan
         * @description Lee lo guardado y corre la tarea `translation.propose-en` dos veces (muestras 1 y 2, cada una con su reserva del peor caso). Por ítem, un juez determinístico (cifras, términos y largo) elige la ganadora o marca un empate. No escribe contenido: aplicar es una acción del owner por los `PATCH` y el `PUT` existentes. Con `regenerate` ignora la caché. Límite: 5 por minuto.
         */
        post: operations["AdminTranslationController_propose"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/auth/login": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Login del backoffice
         * @description Devuelve un JWT Bearer y lo emite además como cookie de sesión `portfolio_session` (httpOnly), que usa el panel de administración.
         */
        post: operations["AuthController_doLogin"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/auth/logout": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Cierre de sesión del backoffice
         * @description Borra la cookie de sesión. No requiere una sesión válida.
         */
        post: operations["AuthController_doLogout"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/auth/me": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Administrador autenticado
         * @description Acepta el JWT por header `Authorization: Bearer` o por la cookie de sesión.
         */
        get: operations["AuthController_me"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/auth/password": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Cambiar la contraseña del administrador
         * @description Exige la contraseña actual, guarda la nueva (12 a 256 caracteres, distinta de la actual) e invalida todas las demás sesiones (`sessionVersion`). Responde como el login, con un token nuevo y la cookie `portfolio_session` reemitida para la sesión que cambió; el token con el que se hizo la petición deja de valer.
         */
        post: operations["AuthController_doChangePassword"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/certifications": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Certificaciones visibles */
        get: operations["EducationController_certifications"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/curated-profiles": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Perfiles curados públicos
         * @description Listado para el menú de navegación (solo PUBLIC), agrupable por `roleType`.
         */
        get: operations["CuratedProfileController_list"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/curated-profiles/{slug}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Perfil curado resuelto
         * @description Experiencias y skills filtradas por intersección de tags con overrides, orden cronológico, tema resuelto y secciones. Perfiles PROTECTED requieren el token por header `X-Access-Token` o query `token`. Cada respuesta 200 registra una visita (analítica, IP solo como hash) con su tipo: propia si trae una sesión del panel válida, de bot según el User-Agent, o de una persona; solo estas últimas suman en `views`. Los parámetros opcionales `via` (enlace de seguimiento) y `src` (portal) solo atribuyen la visita: no cambian la respuesta. Un slug anterior (renombrado) también resuelve: el cuerpo trae el slug canónico y `Content-Location` su ruta. Un perfil archivado responde 404.
         */
        get: operations["CuratedProfileController_findBySlug"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/curated-profiles/{slug}/resume.json": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Exportar el perfil curado como JSON Resume v1.0.0
         * @description El mismo perfil que `GET /curated-profiles/{slug}` (mismos filtros, overrides, orden y secciones) traducido a JSON Resume, en el idioma pedido (un archivo por idioma). Mismos códigos que el detalle: 404 para slug inexistente, PRIVATE o archivado; 401 para PROTECTED sin token válido (`X-Access-Token` o `token`). No registra visita ni atribuye `via`/`src`. Un slug anterior resuelve con `Content-Location` al canónico. Responde como descarga (`Content-Disposition: attachment`), `X-Robots-Tag: noindex` y `Cache-Control: no-cache` (PUBLIC) o `private, no-store` (PROTECTED).
         */
        get: operations["CuratedProfileController_resume"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/education": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Formación académica visible */
        get: operations["EducationController_education"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/experiences": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Experiencias laborales visibles
         * @description Ordenadas por `order` ascendente y `startDate` descendente. Campos traducibles resueltos al locale negociado.
         */
        get: operations["ExperienceController_list"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/experiences/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Detalle de una experiencia visible */
        get: operations["ExperienceController_findById"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/featured-repositories": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Repositorios destacados visibles */
        get: operations["FeaturedRepositoryController_list"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/profile": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Perfil profesional base
         * @description Campos traducibles resueltos al locale negociado.
         */
        get: operations["ProfileController_find"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/projects": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Proyectos destacados visibles */
        get: operations["ProjectController_list"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/public/profile-head": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Fragmento de head por perfil (HTML)
         * @description Metadatos del perfil para el HTML inicial: title, description, canonical, Open Graph, Twitter Card, robots y JSON-LD. Siempre 200. Un perfil PROTECTED, PRIVATE o inexistente devuelve el fragmento genérico con `noindex, nofollow`. No acepta token ni registra visitas.
         */
        get: operations["ProfileHeadController_head"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/social-links": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Presencia pública (GitHub, LinkedIn, YouTube…) visible */
        get: operations["SocialLinkController_list"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
}
export type webhooks = Record<string, never>;
export interface components {
    schemas: {
        AdminAvailabilityResponse: {
            contractType: components["schemas"]["LocalizedTextDto"] | null;
            modality: components["schemas"]["LocalizedTextDto"] | null;
            startDate: components["schemas"]["LocalizedTextDto"] | null;
        };
        AdminCertificationResponse: {
            /** @example EJ-2023-0042 */
            credentialId: string | null;
            /**
             * @description YYYY-MM o YYYY. La vigencia la deriva el cliente.
             * @example 2029-06
             */
            expiresAt: string | null;
            id: string;
            /** @example CertifPro, Sunrise Florida, EEUU */
            issuer: string;
            name: components["schemas"]["LocalizedTextDto"];
            order: number;
            /**
             * @description URL https de la página pública de la credencial en el emisor.
             * @example https://www.credly.com/badges/00000000-0000-0000-0000-000000000000
             */
            verificationUrl: string | null;
            visible: boolean;
            /** @example 2021 */
            year: string | null;
        };
        AdminCuratedProfileResponse: {
            accessToken: string | null;
            /** @description ISO 8601 si está archivado (no resuelve: 404); null si está vivo */
            archivedAt: string | null;
            createdAt: string | null;
            description: components["schemas"]["LocalizedTextDto"] | null;
            excludeIds: string[];
            filterTags: string[];
            headline: components["schemas"]["LocalizedTextDto"];
            id: string;
            includeIds: string[];
            /** @example classic */
            layout: string;
            /** @description Se enumera en el listado público, el menú y el sitemap */
            listed: boolean;
            roleType: components["schemas"]["LocalizedTextDto"] | null;
            sectionsHidden: string[];
            sectionsOrder: string[];
            /** @example tech-lead-dotnet */
            slug: string;
            /** @description Id de la vacante desde la que se creó; null si se creó a mano, se duplicó o la vacante se borró */
            sourceJobPostingId: string | null;
            techFocus: string | null;
            themeId: string | null;
            themeOverrides: {
                [key: string]: unknown;
            } | null;
            title: components["schemas"]["LocalizedTextDto"];
            updatedAt: string | null;
            views: number;
            /** @enum {string} */
            visibility: "PUBLIC" | "PRIVATE" | "PROTECTED";
        };
        AdminEducationResponse: {
            degree: components["schemas"]["LocalizedTextDto"];
            endDate: string | null;
            id: string;
            inProgress: boolean;
            /** @example UAGRM School of Engineering */
            institution: string;
            order: number;
            /** @example 2024-02 */
            startDate: string;
            visible: boolean;
        };
        AdminExperienceResponse: {
            company: string;
            createdAt: string | null;
            current: boolean;
            endDate: string | null;
            highlights: components["schemas"]["LocalizedListDto"];
            id: string;
            location: string;
            order: number;
            role: components["schemas"]["LocalizedTextDto"];
            sector: string[];
            /** @example 2025-01 */
            startDate: string;
            summary: components["schemas"]["LocalizedTextDto"];
            tags: string[];
            technologies: string[];
            updatedAt: string | null;
            visible: boolean;
        };
        AdminFeaturedRepositoryResponse: {
            description: components["schemas"]["LocalizedTextDto"];
            evidence: components["schemas"]["AdminRepositoryEvidenceResponse"] | null;
            id: string;
            /** @example Java */
            language: string | null;
            /** @example reservas-api */
            name: string;
            order: number;
            tags: string[];
            technologies: string[];
            /** @example https://github.com/octo-org/reservas-api */
            url: string;
            visible: boolean;
        };
        AdminLanguageResponse: {
            detail: components["schemas"]["LocalizedTextDto"] | null;
            id: string;
            level: components["schemas"]["LocalizedTextDto"];
            /** @example Inglés */
            name: string;
            nameI18n: components["schemas"]["LocalizedTextDto"] | null;
        };
        AdminProfileResponse: {
            availability: components["schemas"]["AdminAvailabilityResponse"];
            email: string;
            fullName: string;
            headline: components["schemas"]["LocalizedTextDto"];
            id: string;
            location: string;
            phone: string | null;
            summary: components["schemas"]["LocalizedTextDto"];
            timezone: string;
            yearsOfExperience: number;
        };
        AdminProjectResponse: {
            id: string;
            /** @example Portafolio Web Administrable */
            name: string;
            order: number;
            /** @example 2026 */
            period: string;
            role: components["schemas"]["LocalizedTextDto"];
            summary: components["schemas"]["LocalizedTextDto"];
            tags: string[];
            technologies: string[];
            url: string | null;
            visible: boolean;
        };
        AdminRepositoryEvidenceResponse: {
            archived: boolean;
            /** Format: date-time */
            changedAt: string;
            /** @description Solo referencia para curar. */
            githubDescription: string | null;
            /** @description full_name si GitHub lo movió. */
            movedTo: string | null;
            primaryLanguage: string | null;
            /** @example octo-org/reservas-api */
            repoKey: string;
            /** @description La URL cambió desde la última sincronización. */
            stale: boolean;
            stars: number | null;
            /** @enum {string} */
            status: "OK" | "NOT_FOUND" | "INACCESSIBLE" | "PRIVATE";
            topics: string[];
            /** Format: date-time */
            verifiedAt: string;
        };
        AdminResponse: {
            /** @example admin@example.com */
            email: string;
            /** @example clx0admin */
            id: string;
            /** @example Manuel Saavedra */
            name: string;
        };
        AdminSkillCategoryResponse: {
            id: string;
            name: components["schemas"]["LocalizedTextDto"];
            order: number;
            skills: components["schemas"]["AdminSkillResponse"][];
        };
        AdminSkillResponse: {
            categoryId: string | null;
            id: string;
            /** @example Kafka Streams */
            name: string;
            order: number;
            tags: string[];
        };
        AdminSocialLinkResponse: {
            description: components["schemas"]["LocalizedTextDto"] | null;
            featured: boolean;
            /** @example manuXD270516 */
            handle: string;
            id: string;
            label: components["schemas"]["LocalizedTextDto"];
            order: number;
            /** @example github */
            platform: string;
            /**
             * @example {
             *       "repos": 67,
             *       "achievements": [
             *         "Pull Shark"
             *       ]
             *     }
             */
            stats: {
                [key: string]: unknown;
            } | null;
            /** @example https://github.com/manuXD270516 */
            url: string;
            visible: boolean;
        };
        /** @enum {string} */
        AiProvider: "anthropic" | "fake";
        AiRunResponse: {
            cacheReadTokens: number | null;
            cacheWriteTokens: number | null;
            /** @description Costo real imputado, en micro-USD; `null` mientras la corrida sigue reservada */
            costMicroUsd: number | null;
            /** @description ISO 8601 */
            createdAt: string;
            durationMs: number | null;
            /** @example Transient */
            failureKind: string | null;
            /** @description Redactado y de hasta 500 caracteres */
            failureMessage: string | null;
            /** @description ISO 8601 */
            finishedAt: string | null;
            /** @description `true` si se sirvió desde la caché (sin llamada y sin costo) */
            fromCache: boolean;
            id: string;
            inputTokens: number | null;
            /** @example claude-haiku-5-5 */
            model: string;
            outputTokens: number | null;
            promptVersion: number;
            /** @description Reserva previa, en micro-USD (1 USD = 1 000 000) */
            reservedMicroUsd: number;
            status: components["schemas"]["AiRunStatus"];
            stopReason: string | null;
            /** @example ai.smoke */
            task: string;
        };
        /** @enum {string} */
        AiRunStatus: "RESERVED" | "SUCCEEDED" | "CACHED" | "REFUSED" | "FAILED" | "ABANDONED" | "BLOCKED";
        AiUsageResponse: {
            /** @description Tope mensual en USD (`AI_MONTHLY_BUDGET_USD`) */
            budgetUsd: number;
            /** @description `false` = `AI_ENABLED` apagado en este servidor */
            enabled: boolean;
            /**
             * @description Mes calendario UTC
             * @example 2026-11
             */
            month: string;
            /** @description Gastado sobre el tope, redondeado a entero */
            percentUsed: number;
            /**
             * @description Cuándo se verificó la tabla de precios
             * @example 2026-11-17
             */
            pricingVerifiedAt: string;
            provider: components["schemas"]["AiProvider"];
            /** @description ISO 8601; solo si el corte sigue vigente */
            providerBlockedUntil: string | null;
            providerBlockReason: string | null;
            /** @description Las 20 más recientes, sin entradas ni salidas */
            recentRuns: components["schemas"]["AiRunResponse"][];
            remainingUsd: number;
            reservedUsd: number;
            spentUsd: number;
            state: components["schemas"]["AiUsageState"];
        };
        /** @enum {string} */
        AiUsageState: "DISABLED" | "OK" | "NEAR_LIMIT" | "EXHAUSTED" | "PROVIDER_BLOCKED";
        ApplicationJobPostingResponse: {
            id: string;
            /** @example Backend Senior */
            title: string;
        };
        ApplicationResponse: {
            /**
             * @description AAAA-MM-DD
             * @example 2026-11-20
             */
            appliedAt: string | null;
            /** @example Globex */
            company: string;
            /** @description ISO 8601 */
            createdAt: string;
            curatedProfileId: string | null;
            id: string;
            /** @description Vacante de la que salió el registro; nula en el alta manual o si se borró */
            jobPosting: components["schemas"]["ApplicationJobPostingResponse"] | null;
            jobUrl: string | null;
            /**
             * @description AAAA-MM-DD: próxima acción del owner; nula en los estados cerrados
             * @example 2026-12-26
             */
            nextActionAt: string | null;
            /** @description Estados a los que puede pasar desde el actual (vacío si es final) */
            nextStatuses: components["schemas"]["ApplicationStatus"][];
            notes: string | null;
            /** @example linkedin */
            portal: string | null;
            /** @example ejemplo-backend */
            profileSlug: string | null;
            /** @example Backend Senior */
            role: string;
            /** @description Versión enviada al pasar a Postulada (solo fechas: el documento sale por `GET /admin/applications/{id}/sent-snapshot`) */
            sentSnapshot: components["schemas"]["ApplicationSentSnapshotResponse"] | null;
            shareLink: components["schemas"]["ApplicationShareLinkResponse"] | null;
            /** @description Proceso activo sin cambios de estado desde hace 7 (Por postular), 14 (Postulada), 10 (En entrevistas) o 5 (Oferta) días */
            stale: boolean;
            status: components["schemas"]["ApplicationStatus"];
            /** @description ISO 8601 del último cambio efectivo de estado */
            statusChangedAt: string;
            /** @description ISO 8601 */
            updatedAt: string;
        };
        ApplicationSentSnapshotResponse: {
            /** @description ISO 8601 de la purga (180 días después de cerrar); nula si sigue vigente */
            purgedAt: string | null;
            /** @description ISO 8601 de la captura (al pasar a Postulada) */
            takenAt: string;
        };
        ApplicationShareLinkResponse: {
            /**
             * @description Código de `?via=`
             * @example k7m2q9xw4t
             */
            code: string;
            /** @description ISO 8601 de la primera apertura */
            firstOpenedAt: string | null;
            id: string;
            /** @example Globex — RR. HH. */
            label: string;
            /** @description ISO 8601 de la última apertura */
            lastOpenedAt: string | null;
            /** @description Aperturas de personas (`HUMAN`) en toda la historia del enlace */
            opens: number;
            revoked: boolean;
        };
        /** @enum {string} */
        ApplicationStatus: "DRAFT" | "APPLIED" | "INTERVIEWING" | "OFFER" | "ACCEPTED" | "REJECTED" | "WITHDRAWN";
        ApplicationSummaryResponse: {
            /** @description DRAFT + APPLIED + INTERVIEWING + OFFER */
            active: number;
            /**
             * @description Los siete estados, ceros incluidos
             * @example {
             *       "DRAFT": 0,
             *       "APPLIED": 2,
             *       "INTERVIEWING": 1,
             *       "OFFER": 0,
             *       "ACCEPTED": 0,
             *       "REJECTED": 3,
             *       "WITHDRAWN": 0
             *     }
             */
            byStatus: {
                [key: string]: number;
            };
        };
        AvailabilityDto: {
            /** @description Tipo de contrato */
            contractType?: components["schemas"]["LocalizedTextDto"] | null;
            /** @description Modalidad */
            modality?: components["schemas"]["LocalizedTextDto"] | null;
            /** @description Fecha de inicio */
            startDate?: components["schemas"]["LocalizedTextDto"] | null;
        };
        AvailabilityResponse: {
            /** @example Relación de dependencia · Freelance / Contractor */
            contractType: string;
            /** @example Remoto / Presencial (Santa Cruz) */
            modality: string;
            /** @example Inmediata */
            startDate: string;
        };
        BaseProfileCandidateResponse: {
            /**
             * @description Cantidad de filterTags distintos del perfil
             * @example 3
             */
            filterTagCount: number;
            id: string;
            /** @example 2 */
            matchedCount: number;
            /** @description filterTags del perfil que la vacante detectó, por tag ascendente */
            matchedTags: string[];
            /** @example ejemplo-backend */
            slug: string;
            title: components["schemas"]["LocalizedTextDto"];
            /** @enum {string} */
            visibility: "PUBLIC" | "PRIVATE" | "PROTECTED";
        };
        BaseProfileCandidatesResponse: {
            /** @description Hasta 3, por tags compartidos, proporción y slug. Excluye archivados y perfiles sin filterTags. */
            candidates: components["schemas"]["BaseProfileCandidateResponse"][];
        };
        CertificationResponse: {
            /** @example EJ-2023-0042 */
            credentialId: string | null;
            /**
             * @description YYYY-MM o YYYY. La vigencia la deriva el cliente.
             * @example 2029-06
             */
            expiresAt: string | null;
            id: string;
            /** @example CertifPro */
            issuer: string;
            /**
             * @description Resuelto al locale.
             * @example Scrum Foundation Professional Certificate
             */
            name: string;
            order: number;
            /**
             * @description URL https de la página pública de la credencial en el emisor.
             * @example https://www.credly.com/badges/00000000-0000-0000-0000-000000000000
             */
            verificationUrl: string | null;
            /** @example 2021 */
            year: string | null;
        };
        ChangePasswordDto: {
            /**
             * @description Contraseña vigente.
             * @example la-contraseña-actual
             */
            currentPassword: string;
            /**
             * @description De 12 a 256 caracteres y distinta de la actual. No se recortan espacios.
             * @example una-contraseña-nueva-y-larga
             */
            newPassword: string;
        };
        CountByDay: {
            /** @example 2026-09-07 */
            day: string;
            views: number;
        };
        CountByKind: {
            kind: components["schemas"]["ViewKind"];
            views: number;
        };
        CountByLocale: {
            locale: string;
            views: number;
        };
        CountByReferrer: {
            /**
             * @description Host del origen sin `www.`, o `directo` / `interno`
             * @example linkedin.com
             */
            referrer: string;
            views: number;
        };
        CountByShareLink: {
            /** @example k7m2q9xw4t */
            code: string;
            /** @example Acme — RR. HH. */
            label: string;
            /** @example linkedin */
            portal: string | null;
            /** @description El enlace está revocado: sigue contando sus visitas pasadas */
            revoked: boolean;
            shareLinkId: string;
            /**
             * @description Slug vigente del perfil del enlace
             * @example tech-lead-dotnet
             */
            slug: string;
            views: number;
        };
        CountBySlug: {
            /** @description Id del perfil curado */
            profileId: string;
            slug: string;
            views: number;
        };
        CountBySource: {
            /**
             * @description Portal normalizado (`[a-z0-9-]`, hasta 32)
             * @example indeed
             */
            source: string;
            views: number;
        };
        CoveredTagResponse: {
            /**
             * @description Ítems visibles de tus datos que llevan el tag
             * @example 3
             */
            evidence: number;
            /** @example java */
            tag: string;
        };
        CreateApplicationDto: {
            /**
             * @description `AAAA-MM-DD`. Nula con `DRAFT`; si falta en otro estado, el día UTC del reloj. No puede pasar de mañana (UTC).
             * @example 2026-11-20
             */
            appliedAt?: string | null;
            /**
             * @description Empresa (1 a 120 caracteres tras recortar)
             * @example Globex
             */
            company: string;
            /** @description Id del perfil curado */
            curatedProfileId?: string | null;
            /**
             * @description URL absoluta http o https de la vacante (hasta 2048)
             * @example https://globex.example/jobs/1
             */
            jobUrl?: string | null;
            /**
             * @description `AAAA-MM-DD`: próxima acción. Solo en estados activos y hasta 365 días adelante; el pasado se admite.
             * @example 2026-12-26
             */
            nextActionAt?: string | null;
            /** @description Notas libres (hasta 5000). No guardes datos de contacto de personas. */
            notes?: string | null;
            /**
             * @description Portal (`[a-z0-9-]`, hasta 32 caracteres; se normaliza a minúsculas)
             * @example linkedin
             */
            portal?: string | null;
            /**
             * @description Puesto (1 a 160 caracteres)
             * @example Backend Senior
             */
            role: string;
            /**
             * @description Idioma de la versión enviada si el alta es en `APPLIED` con perfil; por omisión, el de la vacante o `es`
             * @enum {string}
             */
            sentLocale?: "es" | "en";
            /** @description Id de un enlace `MANUAL` de ese perfil; requiere `curatedProfileId` */
            shareLinkId?: string | null;
            /**
             * @description Estado inicial; al crear se admite cualquiera
             * @default DRAFT
             */
            status: components["schemas"]["ApplicationStatus"];
        };
        CreateCertificationDto: {
            /**
             * @description ID de la credencial en el emisor (texto plano); null para quitarlo
             * @example EJ-2023-0042
             */
            credentialId?: string | null;
            /**
             * @description Vencimiento YYYY-MM o YYYY; null si no vence
             * @example 2029-06
             */
            expiresAt?: string | null;
            /** @example CertifPro, Sunrise Florida, EEUU */
            issuer: string;
            name: components["schemas"]["LocalizedTextDto"];
            /** @default 0 */
            order: number;
            /**
             * @description URL https absoluta de la página pública de la credencial; null para quitarla
             * @example https://www.credly.com/badges/00000000-0000-0000-0000-000000000000
             */
            verificationUrl?: string | null;
            /** @default true */
            visible: boolean;
            /**
             * @description YYYY; omitir o null si no se conoce
             * @example 2021
             */
            year?: string | null;
        };
        CreateCuratedProfileDto: {
            /** @description Obligatorio si visibility = PROTECTED */
            accessToken?: string | null;
            description?: components["schemas"]["LocalizedTextDto"] | null;
            /** @default [] */
            excludeIds: string[];
            /** @default [] */
            filterTags: string[];
            /** @description Titular propio del perfil. Omitido o vacío, el hero muestra el titular del perfil base (add-profile-content-admin, D7). */
            headline?: components["schemas"]["LocalizedTextDto"];
            /** @default [] */
            includeIds: string[];
            /** @default classic */
            layout: string;
            /**
             * @description Se enumera en el listado público, el menú y el sitemap. No afecta el acceso por slug. El archivado no se escribe acá: tiene sus propios endpoints.
             * @default true
             */
            listed: boolean;
            roleType?: components["schemas"]["LocalizedTextDto"] | null;
            /** @default [] */
            sectionsHidden: components["schemas"]["SectionId"][];
            /** @default [] */
            sectionsOrder: components["schemas"]["SectionId"][];
            /**
             * @description kebab-case, único
             * @example qa-lead
             */
            slug: string;
            /** @example .NET */
            techFocus?: string | null;
            /** @description Id de Theme existente */
            themeId?: string | null;
            themeOverrides?: {
                [key: string]: unknown;
            } | null;
            title: components["schemas"]["LocalizedTextDto"];
            /**
             * @default PUBLIC
             * @enum {string}
             */
            visibility: "PUBLIC" | "PRIVATE" | "PROTECTED";
        };
        CreateCuratedProfileFromJobPostingDto: {
            /** @description Perfil del que se copia la estructura: includeIds, excludeIds, tema, overrides del tema, layout y secciones. No copia textos, filterTags ni visibilidad: el borrador nace PRIVATE. Sin él, los valores por defecto. Si ya no existe, 400. */
            baseProfileId?: string;
            /**
             * @description 1 a 20 tags, sin repetidos, todos del vocabulario de tus datos
             * @example [
             *       "java",
             *       "spring-boot"
             *     ]
             */
            filterTags: string[];
            /** @description Id de la vacante importada */
            jobPostingId: string;
            /**
             * @description Slug kebab-case. Sin él se arma con el puesto o la tecnología, nunca con la empresa, con el primer sufijo libre.
             * @example tech-lead-java
             */
            slug?: string;
            /**
             * @description Título del perfil (1 a 120). Sin él, el de la vacante.
             * @example Tech Lead Backend en Acme Ejemplo
             */
            title?: string;
        };
        CreateEducationDto: {
            degree: components["schemas"]["LocalizedTextDto"];
            /**
             * @description YYYY-MM o YYYY; omitir o null si está en curso
             * @example 2021-04
             */
            endDate?: string | null;
            /** @default false */
            inProgress: boolean;
            /** @example UAGRM School of Engineering */
            institution: string;
            /** @default 0 */
            order: number;
            /**
             * @description YYYY-MM o YYYY
             * @example 2024-02
             */
            startDate: string;
            /** @default true */
            visible: boolean;
        };
        CreateExperienceDto: {
            /** @example ACME Corp */
            company: string;
            /** @default false */
            current: boolean;
            /**
             * @description YYYY-MM; omitir o null si es actual
             * @example 2025-12
             */
            endDate?: string | null;
            highlights?: components["schemas"]["LocalizedListDto"];
            /** @example Santa Cruz, Bolivia · Remoto */
            location: string;
            /** @default 0 */
            order: number;
            role: components["schemas"]["LocalizedTextDto"];
            /** @default [] */
            sector: string[];
            /**
             * @description YYYY-MM
             * @example 2025-01
             */
            startDate: string;
            summary: components["schemas"]["LocalizedTextDto"];
            /**
             * @description Tags para el filtrado de perfiles curados
             * @default []
             */
            tags: string[];
            /** @default [] */
            technologies: string[];
            /** @default true */
            visible: boolean;
        };
        CreateFeaturedRepositoryDto: {
            description: components["schemas"]["LocalizedTextDto"];
            /** @example Java */
            language?: string | null;
            /** @example reservas-api */
            name: string;
            /** @default 0 */
            order: number;
            /**
             * @description Tags para el filtrado de perfiles curados
             * @default []
             */
            tags: string[];
            /** @default [] */
            technologies: string[];
            /**
             * @description Forma canónica https://github.com/<usuario>/<repositorio>
             * @example https://github.com/octo-org/reservas-api
             */
            url: string;
            /** @default true */
            visible: boolean;
        };
        CreateLanguageDto: {
            detail?: components["schemas"]["LocalizedTextDto"] | null;
            /** @description Nivel bilingüe; es obligatorio */
            level: components["schemas"]["LocalizedTextDto"];
            /**
             * @description Nombre canónico; fallback de nameI18n
             * @example Inglés
             */
            name: string;
            nameI18n?: components["schemas"]["LocalizedTextDto"] | null;
        };
        CreateProjectDto: {
            /** @example Portafolio Web Administrable */
            name: string;
            /** @default 0 */
            order: number;
            /** @example 2026 */
            period: string;
            role: components["schemas"]["LocalizedTextDto"];
            summary: components["schemas"]["LocalizedTextDto"];
            /**
             * @description Tags para el filtrado de perfiles curados
             * @default []
             */
            tags: string[];
            /** @default [] */
            technologies: string[];
            /**
             * @description URL http(s) absoluta; null para quitarla
             * @example https://github.com/manu/portafolio
             */
            url?: string | null;
            /** @default true */
            visible: boolean;
        };
        CreateShareLinkDto: {
            /**
             * @description Etiqueta para reconocer el enlace en el panel (1 a 80 caracteres)
             * @example Acme — María, RR. HH.
             */
            label: string;
            /**
             * @description Portal donde se publica (`[a-z0-9-]`, hasta 32 caracteres; se normaliza a minúsculas). Inmutable.
             * @example linkedin
             */
            portal?: string;
        };
        CreateSkillCategoryDto: {
            name: components["schemas"]["LocalizedTextDto"];
            /** @default 0 */
            order: number;
        };
        CreateSkillDto: {
            /** @example Kafka Streams */
            name: string;
            /** @default 0 */
            order: number;
            /**
             * @description Tags para el filtrado
             * @default []
             */
            tags: string[];
        };
        CreateSocialLinkDto: {
            /** @description null para quitarla */
            description?: components["schemas"]["LocalizedTextDto"] | null;
            /** @default false */
            featured: boolean;
            /** @example manuXD270516 */
            handle: string;
            label: components["schemas"]["LocalizedTextDto"];
            /** @default 0 */
            order: number;
            /**
             * @description Minúsculas, dígitos y guiones
             * @example github
             */
            platform: string;
            /**
             * @description Objeto JSON libre; null para quitarlo. Arrays y primitivos → 400
             * @example {
             *       "repos": 67,
             *       "achievements": [
             *         "Pull Shark"
             *       ]
             *     }
             */
            stats?: {
                [key: string]: unknown;
            } | null;
            /**
             * @description URL http(s) absoluta
             * @example https://github.com/manuXD270516
             */
            url: string;
            /** @default true */
            visible: boolean;
        };
        CredentialStatusResponse: {
            /** @description Clave del keyring que la cifró */
            keyId: string | null;
            /**
             * @description De dónde sale el secreto: variable de entorno, base cifrada o ninguna
             * @enum {string|null}
             */
            source: "env" | "db" | null;
            /** @description ISO 8601 */
            updatedAt: string | null;
        };
        /**
         * @description Los códigos de Revisión más `section.single-item` y `section.empty`, que solo existen acá
         * @enum {string}
         */
        CuratedProfileHealthCheckCode: "profile.years-mismatch" | "date.invalid-format" | "date.end-before-start" | "date.ongoing-with-end" | "experience.multiple-current" | "i18n.missing-translation" | "i18n.highlights-count-mismatch" | "url.invalid" | "url.not-https" | "certification.expired" | "curated.orphan-reference" | "curated.conflicting-reference" | "curated.unmatched-filter-tag" | "curated.no-experiences" | "curated.no-recent-views" | "section.single-item" | "section.empty";
        CuratedProfileHealthCheckResponse: {
            /**
             * @description Los códigos de Revisión más `section.single-item` y `section.empty`, que solo existen acá
             * @example curated.unmatched-filter-tag
             */
            code: components["schemas"]["CuratedProfileHealthCheckCode"];
            /** @description Id exacto del ítem */
            entityId: string;
            /**
             * @description Nombre legible del ítem
             * @example ejemplo-dirigido
             */
            entityLabel: string;
            entityType: components["schemas"]["CvEntityType"];
            /** @example filterTags */
            field: string | null;
            /** @description Resuelto en el idioma pedido */
            message: string;
            /**
             * @example {
             *       "tag": "cobol"
             *     }
             */
            params: {
                [key: string]: string | number;
            };
            severity: components["schemas"]["CvSeverity"];
        };
        /**
         * @description `error`/`warning`: el peor hallazgo que no sea una sugerencia; `ok`: solo sugerencias o nada; `archived`: no resuelve y no se revisa
         * @enum {string}
         */
        CuratedProfileHealthLevel: "ok" | "warning" | "error" | "archived";
        CuratedProfileHealthResponse: {
            /** @description Enlaces de seguimiento no revocados */
            activeShareLinks: number;
            /**
             * @description Mes de referencia (UTC)
             * @example 2026-12
             */
            asOf: string;
            /** @description En el orden de Revisión: severidad, tipo de entidad, etiqueta y código */
            checks: components["schemas"]["CuratedProfileHealthCheckResponse"][];
            /** @description Visitas humanas en 30 días calendario UTC con hoy incluido (la ventana del Dashboard) */
            humanViews30d: number;
            id: string;
            /** @description `error`/`warning`: el peor hallazgo que no sea una sugerencia; `ok`: solo sugerencias o nada; `archived`: no resuelve y no se revisa */
            level: components["schemas"]["CuratedProfileHealthLevel"];
            /** @example ejemplo-dirigido */
            slug: string;
            summary: components["schemas"]["CvSeveritySummaryResponse"];
            /** @description Los `i18n.missing-translation` de `checks`, por idioma */
            translations: components["schemas"]["CuratedProfileHealthTranslationsResponse"];
        };
        CuratedProfileHealthSummaryResponse: {
            id: string;
            /** @description `error`/`warning`: el peor hallazgo que no sea una sugerencia; `ok`: solo sugerencias o nada; `archived`: no resuelve y no se revisa */
            level: components["schemas"]["CuratedProfileHealthLevel"];
            /** @example ejemplo-dirigido */
            slug: string;
            summary: components["schemas"]["CvSeveritySummaryResponse"];
        };
        CuratedProfileHealthTranslationsResponse: {
            /** @description Textos que faltan en inglés */
            en: number;
            /** @description Textos que faltan en español */
            es: number;
        };
        CuratedProfileResponse: {
            certifications: components["schemas"]["CertificationResponse"][];
            /** @description Resuelto al locale. */
            description: string;
            education: components["schemas"]["EducationResponse"][];
            /** @description Filtradas por tags/overrides, orden cronológico. */
            experiences: components["schemas"]["ExperienceResponse"][];
            /** @description Resuelto al locale. */
            headline: string;
            /**
             * @example [
             *       "education"
             *     ]
             */
            hiddenSections: string[];
            /** @example classic */
            layout: string;
            profile: components["schemas"]["ProfileResponse"] | null;
            /** @description Seleccionados por tags/overrides. */
            projects: components["schemas"]["ProjectResponse"][];
            /** @description Repositorios destacados seleccionados por tags/overrides. Se conservan aunque haya menos de 2; la sección `repositories` solo figura en `sections` desde 2. */
            repositories: components["schemas"]["FeaturedRepositoryResponse"][];
            /**
             * @description Tipo de rol para agrupar el menú. Resuelto al locale.
             * @example Tech Lead
             */
            roleType: string;
            /**
             * @example [
             *       "hero",
             *       "stats",
             *       "experience",
             *       "skills",
             *       "contact"
             *     ]
             */
            sections: string[];
            skillCategories: components["schemas"]["SkillCategoryResponse"][];
            /** @example tech-lead-dotnet */
            slug: string;
            socialLinks: components["schemas"]["SocialLinkResponse"][];
            /** @example .NET */
            techFocus: string | null;
            theme: components["schemas"]["ResolvedThemeResponse"] | null;
            /**
             * @description Resuelto al locale.
             * @example Tech Lead · .NET
             */
            title: string;
            /**
             * Format: date-time
             * @description Última edición del perfil curado (UTC). Las visitas no la mueven; null solo en el preview de un borrador.
             * @example 2026-01-15T12:00:00.000Z
             */
            updatedAt: string | null;
            /**
             * @example PUBLIC
             * @enum {string}
             */
            visibility: "PUBLIC" | "PRIVATE" | "PROTECTED";
        };
        CuratedProfileSummaryResponse: {
            /** @description Resuelto al locale. */
            description: string;
            /** @description Resuelto al locale. */
            headline: string;
            /** @example classic */
            layout: string;
            /**
             * @description Tipo de rol para agrupar el menú. Resuelto al locale.
             * @example Tech Lead
             */
            roleType: string;
            /** @example tech-lead-dotnet */
            slug: string;
            /** @example .NET */
            techFocus: string | null;
            /**
             * @description Resuelto al locale.
             * @example Tech Lead · .NET
             */
            title: string;
        };
        CurrentAdminResponse: {
            /** @example admin@example.com */
            email: string;
            /**
             * Format: date-time
             * @description Vencimiento de la sesión: el `exp` del token presentado, en ISO 8601 UTC
             * @example 2026-12-24T09:20:00.000Z
             */
            expiresAt: string;
            /** @example clx0admin */
            id: string;
            /** @example Manuel Saavedra */
            name: string;
        };
        CvConsistencyResponse: {
            /**
             * @description Mes de referencia (UTC)
             * @example 2026-11
             */
            asOf: string;
            /** @description null si todavía no hay perfil base */
            experience: components["schemas"]["CvExperienceSummaryResponse"] | null;
            /** @description Ordenados por severidad, tipo de entidad, etiqueta y código */
            issues: components["schemas"]["CvIssueResponse"][];
            summary: components["schemas"]["CvSeveritySummaryResponse"];
        };
        /** @enum {string} */
        CvEntityType: "profile" | "language" | "experience" | "skillCategory" | "skill" | "education" | "certification" | "project" | "repository" | "socialLink" | "curatedProfile";
        CvExperienceSummaryResponse: {
            /**
             * @description `Profile.yearsOfExperience`, tal como se cargó
             * @example 10
             */
            declaredYears: number;
            /**
             * @description Meses fusionados de todas las experiencias
             * @example 103
             */
            derivedMonths: number;
        };
        /** @enum {string} */
        CvIssueCode: "profile.years-mismatch" | "date.invalid-format" | "date.end-before-start" | "date.ongoing-with-end" | "experience.multiple-current" | "i18n.missing-translation" | "i18n.highlights-count-mismatch" | "url.invalid" | "url.not-https" | "certification.expired" | "curated.orphan-reference" | "curated.conflicting-reference" | "curated.unmatched-filter-tag" | "curated.no-experiences" | "curated.no-recent-views";
        CvIssueResponse: {
            /** @example profile.years-mismatch */
            code: components["schemas"]["CvIssueCode"];
            /** @description Id exacto del ítem */
            entityId: string;
            /**
             * @description Nombre legible del ítem
             * @example Manuel Saavedra
             */
            entityLabel: string;
            entityType: components["schemas"]["CvEntityType"];
            /** @example yearsOfExperience */
            field: string | null;
            /** @description Resuelto en el idioma pedido */
            message: string;
            /**
             * @example {
             *       "declared": 10,
             *       "months": 103,
             *       "years": 8,
             *       "remainderMonths": 7
             *     }
             */
            params: {
                [key: string]: string | number;
            };
            /** @description `error`: la API la rechazaría o rompe el render; `warning`: descuido visible; `info`: suele ser legítimo */
            severity: components["schemas"]["CvSeverity"];
        };
        /**
         * @description `error`: la API la rechazaría o rompe el render; `warning`: descuido visible; `info`: suele ser legítimo
         * @enum {string}
         */
        CvSeverity: "error" | "warning" | "info";
        CvSeveritySummaryResponse: {
            error: number;
            info: number;
            warning: number;
        };
        DuplicateCuratedProfileDto: Record<string, never>;
        EducationResponse: {
            /**
             * @description Resuelto al locale.
             * @example Doctorado en Ciencias de la Computación
             */
            degree: string;
            endDate: string | null;
            id: string;
            inProgress: boolean;
            /** @example UAGRM School of Engineering */
            institution: string;
            order: number;
            /** @example 2024-02 */
            startDate: string;
        };
        EnqueueSyncResponse: {
            /** @description `true` si ya había una sincronización en cola */
            alreadyQueued: boolean;
            jobId: string;
            /** @description ISO 8601: cuándo puede reclamarse */
            runAt: string;
            status: components["schemas"]["IntegrationJobStatus"];
        };
        ErrorResponseDto: {
            /** @example Not Found */
            error: string;
            /** @example Experiencia con id "abc" no encontrado */
            message: string;
            /**
             * @description Identificador de la petición; coincide con la cabecera `X-Request-Id` y con el log.
             * @example 3f1c9a2e-5b7d-4c8e-9a10-2b3c4d5e6f70
             */
            requestId?: string;
            /** @example 404 */
            statusCode: number;
            /** @example 2026-09-08T18:45:02.446Z */
            timestamp: string;
        };
        ExperienceResponse: {
            /** @example Novacomp */
            company: string;
            /** @example false */
            current: boolean;
            /**
             * @description YYYY-MM; null si es la posición actual
             * @example 2026-08
             */
            endDate: string | null;
            /** @description Logros, resueltos al locale del request. */
            highlights: string[];
            /** @example clx0abc123 */
            id: string;
            /** @example Santa Cruz, Bolivia · Remoto */
            location: string;
            /** @example 0 */
            order: number;
            /**
             * @description Resuelto al locale del request.
             * @example Senior Fullstack Developer · Fintech
             */
            role: string;
            /**
             * @example [
             *       "fintech",
             *       "payments"
             *     ]
             */
            sector: string[];
            /**
             * @description YYYY-MM
             * @example 2026-03
             */
            startDate: string;
            /** @description Resuelto al locale del request. */
            summary: string;
            /**
             * @description Tags para el filtrado de perfiles curados.
             * @example [
             *       "java",
             *       "fintech"
             *     ]
             */
            tags: string[];
            /**
             * @example [
             *       "Java",
             *       "Spring Boot"
             *     ]
             */
            technologies: string[];
        };
        FeaturedRepositoryResponse: {
            /** @description Resuelta al locale. */
            description: string;
            /** @description Nulo si no hay evidencia válida (no verificado, privado, no encontrado o URL nueva). */
            evidence: components["schemas"]["RepositoryEvidenceResponse"] | null;
            id: string;
            /**
             * @description Lenguaje efectivo: el manual o, si falta, el principal verificado en GitHub.
             * @example Java
             */
            language: string | null;
            /** @example reservas-api */
            name: string;
            order: number;
            /** @description Tags para el filtrado de perfiles curados */
            tags: string[];
            technologies: string[];
            /** @example https://github.com/octo-org/reservas-api */
            url: string;
        };
        ImportJobPostingDto: {
            /** @description Empresa (hasta 160); solo con `text`. */
            company?: string;
            /**
             * @description URL https de referencia (hasta 2048); solo con `text`. Se guarda como `sourceUrl` y nunca se pide.
             * @example https://www.linkedin.com/jobs/view/123
             */
            referenceUrl?: string;
            /** @description Texto de la vacante (50 a 50 000 caracteres tras recortar). Excluyente con `url`. */
            text?: string;
            /** @description Título (hasta 200); solo con `text`. Sin él, la primera línea del texto. */
            title?: string;
            /**
             * @description URL https de la vacante: Greenhouse, Lever, Ashby o una página de empleo con JSON-LD. Los portales cerrados (LinkedIn, Indeed…) responden 422. Excluyente con `text`.
             * @example https://jobs.lever.co/acmeejemplo/0b1c2d3e-aaaa-bbbb-cccc-1234567890ab
             */
            url?: string;
        };
        /** @enum {string} */
        IntegrationJobStatus: "PENDING" | "RUNNING" | "DONE" | "FAILED" | "DEAD";
        IntegrationsOverviewResponse: {
            providers: components["schemas"]["IntegrationStatusResponse"][];
            /** @description `false` = este proceso no tiene timers: lo encolado espera */
            schedulerEnabled: boolean;
        };
        IntegrationStatusResponse: {
            credential: components["schemas"]["CredentialStatusResponse"];
            /** @description `false` = pausado a mano */
            enabled: boolean;
            jobs: components["schemas"]["JobCountsResponse"];
            /** @description Último error de un trabajo `DEAD` */
            lastDeadError: string | null;
            lastRun: components["schemas"]["LastRunResponse"] | null;
            /** @description ISO 8601 */
            lastSuccessAt: string | null;
            /** @description ISO 8601; solo si la pausa sigue vigente */
            pausedUntil: string | null;
            /**
             * @description `RetryAfter`, `ResetAt`, `BudgetExhausted` o `CircuitOpen`
             * @example RetryAfter
             */
            pauseReason: string | null;
            /** @example fake */
            provider: string;
            /** @description Más de 48 h sin una corrida exitosa */
            stale: boolean;
        };
        JobCountsResponse: {
            dead: number;
            failed: number;
            pending: number;
            running: number;
        };
        JobPostingResponse: {
            /** @description Solo https */
            applyUrl: string | null;
            /** @example Acme Ejemplo */
            company: string | null;
            /** @description Tal como lo da la fuente */
            compensation: string | null;
            /** @description ISO 8601 */
            createdAt: string;
            /** @description Texto plano (hasta 20 000); `null` después de la purga */
            description: string | null;
            descriptionTruncated: boolean;
            /**
             * @example [
             *       "java",
             *       "kubernetes"
             *     ]
             */
            detectedTerms: string[];
            employmentType: string | null;
            id: string;
            /** @description ISO 8601 */
            importedAt: string;
            /** @example es */
            language: string | null;
            location: string | null;
            /** @description ISO 8601 */
            postedAt: string | null;
            source: components["schemas"]["JobPostingSourceKind"];
            /** @description URL canónica pedida o de referencia */
            sourceUrl: string | null;
            /** @description ISO 8601: cuándo se borra (o se borró) el texto */
            textPurgeAt: string;
            /** @description `true` si el texto ya se borró */
            textPurged: boolean;
            /** @example Tech Lead Backend */
            title: string;
            /** @description ISO 8601 */
            updatedAt: string;
            workplaceType: components["schemas"]["WorkplaceType"] | null;
        };
        /** @enum {string} */
        JobPostingSourceKind: "GREENHOUSE" | "LEVER" | "ASHBY" | "JSON_LD" | "PASTED";
        JobPostingSuggestionResponse: {
            coverage: components["schemas"]["TagCoverageResponse"];
            /** @description Hasta 8; siempre dentro del vocabulario de tags de tus datos, sin repetidos */
            suggestedFilterTags: string[];
            /**
             * @description Base de slug neutra: el puesto sin la empresa, o el primer tag sugerido, o «perfil»
             * @example tech-lead-backend
             */
            suggestedSlugBase: string;
            /** @description Hasta 120 caracteres */
            suggestedTitle: string;
        };
        LanguageResponse: {
            /** @example Oral, escrito y lectura avanzados */
            detail: string;
            /**
             * @description Nivel resuelto al idioma pedido
             * @example Nativo
             */
            level: string;
            /** @example Español */
            name: string;
        };
        LastRunResponse: {
            /** @example Transient */
            errorClass: string | null;
            /** @description Redactado y de hasta 500 caracteres */
            errorMessage: string | null;
            /** @description ISO 8601 */
            finishedAt: string | null;
            /** @description `null` mientras el intento sigue en curso */
            outcome: components["schemas"]["SyncRunOutcome"] | null;
            /** @description ISO 8601 */
            startedAt: string;
        };
        LocalizedListDto: {
            /**
             * @example [
             *       "Design of the tokenization microservice"
             *     ]
             */
            en?: string[];
            /**
             * @example [
             *       "Diseño del microservicio de tokenización"
             *     ]
             */
            es: string[];
        };
        LocalizedTextDto: {
            /** @example Senior Software Engineer */
            en?: string;
            /** @example Ingeniero de Software Senior */
            es: string;
        };
        LoginDto: {
            /** @example admin@example.com */
            email: string;
            /** @example contraseña-segura */
            password: string;
        };
        LoginResponse: {
            /** @description JWT HS256 */
            accessToken: string;
            /**
             * @description Segundos hasta la expiración
             * @example 86400
             */
            expiresIn: number;
            /**
             * @example Bearer
             * @enum {string}
             */
            tokenType: "Bearer";
            user: components["schemas"]["AdminResponse"];
        };
        MissingTranslationResponse: {
            /**
             * @example experience
             * @enum {string}
             */
            entity: "curatedProfile" | "profile" | "experience" | "skillCategory" | "project" | "repository" | "education" | "certification" | "socialLink" | "language";
            /**
             * @description Campo bilingüe; los anidados con punto.
             * @example highlights
             */
            field: string;
            /** @description Id de la entidad (en el perfil curado en borrador: `preview`). */
            id: string;
        };
        PreviewCuratedProfileDto: {
            /** @description Obligatorio si visibility = PROTECTED */
            accessToken?: string | null;
            description?: components["schemas"]["LocalizedTextDto"] | null;
            /** @default [] */
            excludeIds: string[];
            /** @default [] */
            filterTags: string[];
            /** @description Titular propio del perfil. Omitido o vacío, el hero muestra el titular del perfil base (add-profile-content-admin, D7). */
            headline?: components["schemas"]["LocalizedTextDto"];
            /** @default [] */
            includeIds: string[];
            /** @default classic */
            layout: string;
            /**
             * @description Se enumera en el listado público, el menú y el sitemap. No afecta el acceso por slug. El archivado no se escribe acá: tiene sus propios endpoints.
             * @default true
             */
            listed: boolean;
            roleType?: components["schemas"]["LocalizedTextDto"] | null;
            /** @default [] */
            sectionsHidden: components["schemas"]["SectionId"][];
            /** @default [] */
            sectionsOrder: components["schemas"]["SectionId"][];
            /**
             * @description kebab-case, único
             * @example qa-lead
             */
            slug?: string;
            /** @example .NET */
            techFocus?: string | null;
            /** @description Id de Theme existente */
            themeId?: string | null;
            themeOverrides?: {
                [key: string]: unknown;
            } | null;
            title?: components["schemas"]["LocalizedTextDto"];
            /**
             * @default PUBLIC
             * @enum {string}
             */
            visibility: "PUBLIC" | "PRIVATE" | "PROTECTED";
        };
        PreviewCuratedProfileResponse: {
            certifications: components["schemas"]["CertificationResponse"][];
            /** @description Resuelto al locale. */
            description: string;
            education: components["schemas"]["EducationResponse"][];
            /** @description Filtradas por tags/overrides, orden cronológico. */
            experiences: components["schemas"]["ExperienceResponse"][];
            /** @description Resuelto al locale. */
            headline: string;
            /**
             * @example [
             *       "education"
             *     ]
             */
            hiddenSections: string[];
            /** @example classic */
            layout: string;
            /** @description Campos bilingües vacíos en el idioma del preview que caen al fallback. Solo existe en el preview; la ruta pública no lo expone. */
            missingTranslations: components["schemas"]["MissingTranslationResponse"][];
            profile: components["schemas"]["ProfileResponse"] | null;
            /** @description Seleccionados por tags/overrides. */
            projects: components["schemas"]["ProjectResponse"][];
            /** @description Repositorios destacados seleccionados por tags/overrides. Se conservan aunque haya menos de 2; la sección `repositories` solo figura en `sections` desde 2. */
            repositories: components["schemas"]["FeaturedRepositoryResponse"][];
            /**
             * @description Tipo de rol para agrupar el menú. Resuelto al locale.
             * @example Tech Lead
             */
            roleType: string;
            /**
             * @example [
             *       "hero",
             *       "stats",
             *       "experience",
             *       "skills",
             *       "contact"
             *     ]
             */
            sections: string[];
            skillCategories: components["schemas"]["SkillCategoryResponse"][];
            /** @example tech-lead-dotnet */
            slug: string;
            socialLinks: components["schemas"]["SocialLinkResponse"][];
            /** @example .NET */
            techFocus: string | null;
            theme: components["schemas"]["ResolvedThemeResponse"] | null;
            /**
             * @description Resuelto al locale.
             * @example Tech Lead · .NET
             */
            title: string;
            /**
             * Format: date-time
             * @description Última edición del perfil curado (UTC). Las visitas no la mueven; null solo en el preview de un borrador.
             * @example 2026-01-15T12:00:00.000Z
             */
            updatedAt: string | null;
            /**
             * @example PUBLIC
             * @enum {string}
             */
            visibility: "PUBLIC" | "PRIVATE" | "PROTECTED";
        };
        PreviewProfileDto: {
            availability?: components["schemas"]["AvailabilityDto"];
            /** @example manuel@example.com */
            email: string;
            /** @example Manuel Saavedra */
            fullName: string;
            headline: components["schemas"]["LocalizedTextDto"];
            /** @example Santa Cruz, Bolivia */
            location: string;
            /** @example +591 70000000 */
            phone?: string | null;
            summary: components["schemas"]["LocalizedTextDto"];
            /** @default GMT-4 */
            timezone: string;
            /** @default 0 */
            yearsOfExperience: number;
        };
        PreviousPeriodResponse: {
            /** @example 2026-10-25T00:00:00.000Z */
            from: string;
            /** @example 2026-11-23T23:59:59.999Z */
            to: string;
            /** @description Visitas de personas (`HUMAN`) del período anterior */
            total: number;
        };
        ProfileResponse: {
            availability: components["schemas"]["AvailabilityResponse"];
            /** @example correo@example.com */
            email: string;
            /** @example Manuel Joaquín Saavedra Severiche */
            fullName: string;
            /**
             * @description Resuelto al locale del request.
             * @example Senior Software Engineer · Backend & Cloud
             */
            headline: string;
            /** @example clx0abc123 */
            id: string;
            languages: components["schemas"]["LanguageResponse"][];
            /** @example Santa Cruz de la Sierra, Bolivia */
            location: string;
            /** @example +591 70000000 */
            phone: string | null;
            /** @description Resuelto al locale del request. */
            summary: string;
            /** @example GMT-4 */
            timezone: string;
            /** @example 10 */
            yearsOfExperience: number;
        };
        ProfileViewsResponse: {
            /** @description Solo visitas de personas (`HUMAN`) */
            byDay: components["schemas"]["CountByDay"][];
            /** @description Todas las visitas del rango por tipo, con `HUMAN`, `OWNER` y `BOT` siempre presentes y en ese orden */
            byKind: components["schemas"]["CountByKind"][];
            /** @description Solo visitas de personas (`HUMAN`) */
            byLocale: components["schemas"]["CountByLocale"][];
            /** @description Solo visitas de personas (`HUMAN`) */
            byProfile: components["schemas"]["CountBySlug"][];
            /** @description Por origen, descendente. Solo visitas de personas (`HUMAN`): su suma es `total`; solo se agrega el host */
            byReferrer: components["schemas"]["CountByReferrer"][];
            /** @description Visitas de personas (`HUMAN`) atribuidas a un enlace de seguimiento, descendente. Las visitas sin enlace no forman una fila: la suma es menor o igual que `total` */
            byShareLink: components["schemas"]["CountByShareLink"][];
            /** @description Visitas de personas (`HUMAN`) con portal (el del enlace o `?src=`), descendente. Las visitas sin portal no forman una fila: la suma es menor o igual que `total` */
            bySource: components["schemas"]["CountBySource"][];
            from: string;
            /** @description Período inmediatamente anterior, de la misma longitud que el pedido y con el mismo filtro de perfil; solo el total de visitas de personas (`HUMAN`) */
            previous: components["schemas"]["PreviousPeriodResponse"];
            to: string;
            /** @description Solo visitas de personas (`HUMAN`) del rango */
            total: number;
        };
        ProjectResponse: {
            id: string;
            /** @example Portafolio Web Administrable */
            name: string;
            order: number;
            /** @example 2026 */
            period: string;
            /** @description Resuelto al locale. */
            role: string;
            /** @description Resuelto al locale. */
            summary: string;
            /** @description Tags para el filtrado de perfiles curados */
            tags: string[];
            technologies: string[];
            url: string | null;
        };
        RegisterApplicationDto: {
            /**
             * @description Empresa (1 a 120 caracteres tras recortar)
             * @example Globex
             */
            company: string;
            /** @description Emitir un enlace de seguimiento `MANUAL` del perfil y asociarlo */
            createShareLink: boolean;
            /** @description Id del perfil curado; obligatorio con `createShareLink` */
            curatedProfileId?: string | null;
            /** @description Id de la vacante importada de la que sale la postulación */
            jobPostingId?: string | null;
            /** @description URL absoluta http o https de la vacante (hasta 2048) */
            jobUrl?: string | null;
            /** @description Notas libres (hasta 5000) */
            notes?: string | null;
            /** @description Portal (`[a-z0-9-]`, hasta 32 caracteres); también es el del enlace emitido */
            portal?: string | null;
            /**
             * Format: uuid
             * @description UUID v4 que genera el diálogo al abrirse: una clave ya registrada devuelve esa postulación (200)
             */
            registrationKey: string;
            /**
             * @description Puesto (1 a 160 caracteres)
             * @example Backend Senior
             */
            role: string;
        };
        RegisterApplicationResponse: {
            application: components["schemas"]["ApplicationResponse"];
            /** @description `true` si creó la postulación (201); `false` si repitió una registración (200) */
            created: boolean;
        };
        ReorderDto: {
            /** @description Ids de todos los ítems de la lista, en el orden nuevo (sin repetidos). */
            ids: string[];
        };
        ReplaceProfileDto: {
            availability?: components["schemas"]["AvailabilityDto"];
            /** @example manuel@example.com */
            email: string;
            /** @example Manuel Saavedra */
            fullName: string;
            headline: components["schemas"]["LocalizedTextDto"];
            /** @example Santa Cruz, Bolivia */
            location: string;
            /** @example +591 70000000 */
            phone?: string | null;
            summary: components["schemas"]["LocalizedTextDto"];
            /** @default GMT-4 */
            timezone: string;
            /** @default 0 */
            yearsOfExperience: number;
        };
        RepositoryEvidenceLanguageResponse: {
            /** @example Java */
            name: string;
            /**
             * @description Porcentaje entero por bytes (sin 0 %).
             * @example 82
             */
            percent: number;
        };
        RepositoryEvidenceResponse: {
            archived: boolean;
            /** @description Hasta 3, por bytes. */
            languages: components["schemas"]["RepositoryEvidenceLanguageResponse"][];
            /** Format: date-time */
            pushedAt: string | null;
            /** @example 12 */
            stars: number;
            /** @description Hasta 5 topics de GitHub, sin repetir las tecnologías cargadas a mano. */
            topics: string[];
            /**
             * Format: date-time
             * @description Última verificación contra GitHub.
             */
            verifiedAt: string;
        };
        ResolvedThemeResponse: {
            /** @example true */
            isPreset: boolean;
            /** @example Modern Dark */
            name: string;
            /** @example modern-dark */
            slug: string;
            /**
             * @description Design tokens ya combinados (tema base + overrides del perfil).
             * @example {
             *       "mode": "dark",
             *       "colors": {
             *         "bg": "#0a0e1a",
             *         "accent": "#38bdf8"
             *       }
             *     }
             */
            tokens: {
                [key: string]: unknown;
            };
        };
        SaveCredentialDto: {
            /** @description Secreto del proveedor (1 a 4096 caracteres, sin espacios al borde). Solo se escribe: nunca se devuelve. */
            secret: string;
        };
        /** @enum {string} */
        SectionId: "hero" | "stats" | "experience" | "skills" | "projects" | "repositories" | "education" | "certifications" | "presence" | "contact";
        SentResumeChangedItemResponse: {
            /**
             * @example [
             *       "highlights"
             *     ]
             */
            fields: string[];
            /** @example Acme — Tech Lead */
            item: string;
        };
        SentResumeDiffResponse: {
            /** @description ISO 8601 del momento de la comparación */
            comparedAt: string;
            sections: components["schemas"]["SentResumeSectionDiffResponse"][];
            /** @description Nada cambió desde el envío (`sections` vacía) */
            unchanged: boolean;
        };
        /** @enum {string} */
        SentResumeSection: "basics" | "work" | "education" | "certificates" | "skills" | "languages" | "projects";
        SentResumeSectionDiffResponse: {
            /** @description Ítems que hoy están y no se enviaron */
            added: string[];
            changed: components["schemas"]["SentResumeChangedItemResponse"][];
            /** @description Ítems enviados que hoy ya no están */
            removed: string[];
            section: components["schemas"]["SentResumeSection"];
        };
        SentSnapshotProfileResponse: {
            id: string;
            /** @example ejemplo-backend */
            slug: string;
        };
        SentSnapshotResponse: {
            /** @description Comparación con el perfil enviado de hoy, en el mismo idioma; nula si ya no existe */
            diff: components["schemas"]["SentResumeDiffResponse"] | null;
            /** @description Lo enviado: documento JSON Resume v1.0.0 (https://jsonresume.org/schema), el mismo de `resume.json` */
            document: {
                [key: string]: unknown;
            };
            /**
             * @description Idioma en que se guardó lo enviado
             * @enum {string}
             */
            locale: "es" | "en";
            /** @description El perfil vinculado hoy a la postulación (puede no ser el enviado), si existe */
            profile: components["schemas"]["SentSnapshotProfileResponse"] | null;
            /** @description El perfil enviado ya no existe: solo se puede ver lo enviado */
            profileGone: boolean;
            /**
             * @description Slug del perfil al enviar
             * @example ejemplo-backend
             */
            sentSlug: string;
            /** @description ISO 8601 de la captura */
            takenAt: string;
        };
        SetIntegrationEnabledDto: {
            /** @description `false` pausa el proveedor a mano; `true` lo reanuda */
            enabled: boolean;
        };
        /** @enum {string} */
        ShareLinkKind: "MANUAL" | "LINKEDIN_POST";
        ShareLinkResponse: {
            /**
             * @description 10 caracteres de `0123456789abcdefghjkmnpqrstvwxyz`; va en `?via=` del link
             * @example k7m2q9xw4t
             */
            code: string;
            /** @description ISO 8601 */
            createdAt: string;
            id: string;
            kind: components["schemas"]["ShareLinkKind"];
            /** @example Acme — María, RR. HH. */
            label: string;
            /** @description ISO 8601 de la última apertura */
            lastOpenedAt: string | null;
            /** @description Aperturas de personas (`HUMAN`) en toda la historia del enlace */
            opens: number;
            /** @example linkedin */
            portal: string | null;
            /** @description ISO 8601 si está revocado (irreversible); null si está activo */
            revokedAt: string | null;
        };
        SkillCategoryResponse: {
            /**
             * @description Resuelto al locale.
             * @example Lenguajes
             */
            name: string;
            /**
             * @example [
             *       "Java (8-21)",
             *       "TypeScript"
             *     ]
             */
            skills: string[];
        };
        SocialLinkResponse: {
            /** @description Resuelto al locale; vacío si no hay. */
            description: string;
            featured: boolean;
            /** @example manuXD270516 */
            handle: string;
            id: string;
            /** @description Resuelto al locale. */
            label: string;
            order: number;
            /** @example github */
            platform: string;
            /**
             * @example {
             *       "repos": 67,
             *       "achievements": [
             *         "Pull Shark"
             *       ]
             *     }
             */
            stats: {
                [key: string]: unknown;
            } | null;
            /** @example https://github.com/manuXD270516 */
            url: string;
        };
        /**
         * @description `null` mientras el intento sigue en curso
         * @enum {string}
         */
        SyncRunOutcome: "SUCCESS" | "FAILED" | "DEAD" | "INTERRUPTED" | "TIMEOUT";
        TagCoverageResponse: {
            covered: components["schemas"]["CoveredTagResponse"][];
            coveredCount: number;
            detectedCount: number;
            /** @description `coveredCount / detectedCount` a dos decimales; `null` si no se detectó nada */
            ratio: number | null;
            /** @description Detectados sin respaldo en tus datos */
            uncovered: string[];
        };
        ThemeResponse: {
            /** @example clx0theme1 */
            id: string;
            /** @example true */
            isPreset: boolean;
            /** @example Modern Dark */
            name: string;
            /** @example modern-dark */
            slug: string;
            /**
             * @description Design tokens del tema base, sin overrides.
             * @example {
             *       "mode": "dark",
             *       "colors": {
             *         "bg": "#0a0e1a",
             *         "accent": "#38bdf8"
             *       }
             *     }
             */
            tokens: {
                [key: string]: unknown;
            };
        };
        /** @enum {string} */
        TranslatableEntity: "curatedProfile" | "profile" | "language" | "experience" | "skillCategory" | "project" | "repository" | "education" | "certification" | "socialLink";
        TranslationCandidateResponse: {
            checks: components["schemas"]["TranslationChecksResponse"];
            /** @enum {number} */
            sample: 1 | 2;
            /** @description La que el juez elige; en un empate, las dos */
            selected: boolean;
            value: string | string[];
        };
        TranslationCheckResponse: {
            /** @description Lo del original que la propuesta perdió (cifras o términos), o el motivo de la forma (`count`, `length`) */
            detail: string[];
            /** @description Cifras que la propuesta agrega y el original no tiene */
            extra: string[];
            ok: boolean;
        };
        TranslationChecksResponse: {
            figures: components["schemas"]["TranslationCheckResponse"];
            present: components["schemas"]["TranslationCheckResponse"];
            shape: components["schemas"]["TranslationCheckResponse"];
            terms: components["schemas"]["TranslationCheckResponse"];
        };
        TranslationEstimateResponse: {
            /** @description Cuántas de las dos muestras ya están en caché (0, 1 o 2) */
            cachedSamples: number;
            /** @description `maxUsd` entra en `remainingUsd` */
            fits: boolean;
            items: components["schemas"]["TranslationItemRefResponse"][];
            /**
             * @description Suma de las reservas del peor caso de las muestras sin caché, en USD
             * @example 0.0102
             */
            maxUsd: number;
            /** @description Lo que queda del tope de IA del mes, en USD */
            remainingUsd: number;
            /**
             * @description Siempre dos muestras por propuesta
             * @enum {number}
             */
            samples: 2;
            skipped: components["schemas"]["TranslationSkippedItemResponse"][];
            targetLocale: components["schemas"]["TranslationTargetLocale"];
        };
        TranslationItemDto: {
            entity: components["schemas"]["TranslatableEntity"];
            /**
             * @description Campo bilingüe del catálogo de faltantes (`summary`, `highlights`, `availability.modality`…)
             * @example summary
             */
            field: string;
            /** @description Id de la entidad, tal como lo trae `missingTranslations` del preview */
            id: string;
        };
        TranslationItemRefResponse: {
            entity: components["schemas"]["TranslatableEntity"];
            /** @example summary */
            field: string;
            id: string;
            /**
             * @description `list` solo para los logros (`highlights`)
             * @enum {string}
             */
            kind: "text" | "list";
            /** @example Experiencias · Resumen */
            label: string;
            /** @example Cobalto Ejemplo — Tech Lead Backend */
            name: string;
        };
        /** @enum {string} */
        TranslationOutcome: "none" | "single" | "agree" | "winner" | "tie";
        TranslationProposalItemResponse: {
            candidates: components["schemas"]["TranslationCandidateResponse"][];
            entity: components["schemas"]["TranslatableEntity"];
            /** @example summary */
            field: string;
            id: string;
            /**
             * @description `list` solo para los logros (`highlights`)
             * @enum {string}
             */
            kind: "text" | "list";
            /** @example Experiencias · Resumen */
            label: string;
            /** @example Cobalto Ejemplo — Tech Lead Backend */
            name: string;
            outcome: components["schemas"]["TranslationOutcome"];
            /** @description El original en español, tal como está guardado */
            source: string | string[];
        };
        TranslationProposalRequest: {
            /** @description Los faltantes a proponer: solo la referencia, el texto lo lee el servidor */
            items: components["schemas"]["TranslationItemDto"][];
            /** @description «Regenerar»: las dos muestras ignoran la caché y vuelven a llamar */
            regenerate?: boolean;
            targetLocale: components["schemas"]["TranslationTargetLocale"];
        };
        TranslationProposalResponse: {
            /** @description Costo real de las dos muestras, en USD (0 si están en caché) */
            costUsd: number;
            items: components["schemas"]["TranslationProposalItemResponse"][];
            samples: components["schemas"]["TranslationSampleRunResponse"][];
            skipped: components["schemas"]["TranslationSkippedItemResponse"][];
            targetLocale: components["schemas"]["TranslationTargetLocale"];
        };
        TranslationSampleRunResponse: {
            aiRunId: string | null;
            cached: boolean;
            /** @example BudgetExhausted */
            failureKind: string | null;
            failureMessage: string | null;
            /** @enum {number} */
            sample: 1 | 2;
            /**
             * @description Estado de la corrida, o `BLOCKED` si no llegó a correr
             * @example SUCCEEDED
             */
            status: string;
        };
        TranslationSkippedItemResponse: {
            entity: components["schemas"]["TranslatableEntity"];
            field: string;
            id: string;
            /** @description `not-found`: el id no existe; `not-missing`: ya tiene inglés; `no-source`: el español está vacío; `legacy-plain`: dato plano legado */
            reason: components["schemas"]["TranslationSkipReason"];
        };
        /**
         * @description `not-found`: el id no existe; `not-missing`: ya tiene inglés; `no-source`: el español está vacío; `legacy-plain`: dato plano legado
         * @enum {string}
         */
        TranslationSkipReason: "not-found" | "not-missing" | "no-source" | "legacy-plain";
        /** @enum {string} */
        TranslationTargetLocale: "en";
        UpdateApplicationDto: {
            /** @description `AAAA-MM-DD` */
            appliedAt?: string | null;
            /** @description Empresa (1 a 120 caracteres tras recortar) */
            company?: string;
            curatedProfileId?: string | null;
            jobUrl?: string | null;
            /** @description `AAAA-MM-DD`: próxima acción; `null` la quita. Un estado cerrado con fecha da 400. */
            nextActionAt?: string | null;
            notes?: string | null;
            portal?: string | null;
            /** @description Puesto (1 a 160 caracteres) */
            role?: string;
            /**
             * @description Idioma de la versión enviada; solo cuenta si el pedido hace entrar en `APPLIED` con perfil (si no, se ignora)
             * @enum {string}
             */
            sentLocale?: "es" | "en";
            shareLinkId?: string | null;
            /** @description Estado nuevo: una transición inválida da 422 y no cambia nada */
            status?: components["schemas"]["ApplicationStatus"];
        };
        UpdateCertificationDto: {
            /**
             * @description ID de la credencial en el emisor (texto plano); null para quitarlo
             * @example EJ-2023-0042
             */
            credentialId?: string | null;
            /**
             * @description Vencimiento YYYY-MM o YYYY; null si no vence
             * @example 2029-06
             */
            expiresAt?: string | null;
            /** @example CertifPro, Sunrise Florida, EEUU */
            issuer?: string;
            name?: components["schemas"]["LocalizedTextDto"];
            /** @default 0 */
            order: number;
            /**
             * @description URL https absoluta de la página pública de la credencial; null para quitarla
             * @example https://www.credly.com/badges/00000000-0000-0000-0000-000000000000
             */
            verificationUrl?: string | null;
            /** @default true */
            visible: boolean;
            /**
             * @description YYYY; omitir o null si no se conoce
             * @example 2021
             */
            year?: string | null;
        };
        UpdateCuratedProfileDto: {
            /** @description Obligatorio si visibility = PROTECTED */
            accessToken?: string | null;
            description?: components["schemas"]["LocalizedTextDto"] | null;
            /** @default [] */
            excludeIds: string[];
            /** @default [] */
            filterTags: string[];
            /** @description Titular propio del perfil. Omitido o vacío, el hero muestra el titular del perfil base (add-profile-content-admin, D7). */
            headline?: components["schemas"]["LocalizedTextDto"];
            /** @default [] */
            includeIds: string[];
            /** @default classic */
            layout: string;
            /**
             * @description Se enumera en el listado público, el menú y el sitemap. No afecta el acceso por slug. El archivado no se escribe acá: tiene sus propios endpoints.
             * @default true
             */
            listed: boolean;
            roleType?: components["schemas"]["LocalizedTextDto"] | null;
            /** @default [] */
            sectionsHidden: components["schemas"]["SectionId"][];
            /** @default [] */
            sectionsOrder: components["schemas"]["SectionId"][];
            /**
             * @description kebab-case, único
             * @example qa-lead
             */
            slug?: string;
            /** @example .NET */
            techFocus?: string | null;
            /** @description Id de Theme existente */
            themeId?: string | null;
            themeOverrides?: {
                [key: string]: unknown;
            } | null;
            title?: components["schemas"]["LocalizedTextDto"];
            /**
             * @default PUBLIC
             * @enum {string}
             */
            visibility: "PUBLIC" | "PRIVATE" | "PROTECTED";
        };
        UpdateEducationDto: {
            degree?: components["schemas"]["LocalizedTextDto"];
            /**
             * @description YYYY-MM o YYYY; omitir o null si está en curso
             * @example 2021-04
             */
            endDate?: string | null;
            /** @default false */
            inProgress: boolean;
            /** @example UAGRM School of Engineering */
            institution?: string;
            /** @default 0 */
            order: number;
            /**
             * @description YYYY-MM o YYYY
             * @example 2024-02
             */
            startDate?: string;
            /** @default true */
            visible: boolean;
        };
        UpdateExperienceDto: {
            /** @example ACME Corp */
            company?: string;
            /** @default false */
            current: boolean;
            /**
             * @description YYYY-MM; omitir o null si es actual
             * @example 2025-12
             */
            endDate?: string | null;
            highlights?: components["schemas"]["LocalizedListDto"];
            /** @example Santa Cruz, Bolivia · Remoto */
            location?: string;
            /** @default 0 */
            order: number;
            role?: components["schemas"]["LocalizedTextDto"];
            /** @default [] */
            sector: string[];
            /**
             * @description YYYY-MM
             * @example 2025-01
             */
            startDate?: string;
            summary?: components["schemas"]["LocalizedTextDto"];
            /**
             * @description Tags para el filtrado de perfiles curados
             * @default []
             */
            tags: string[];
            /** @default [] */
            technologies: string[];
            /** @default true */
            visible: boolean;
        };
        UpdateFeaturedRepositoryDto: {
            description?: components["schemas"]["LocalizedTextDto"];
            /** @example Java */
            language?: string | null;
            /** @example reservas-api */
            name?: string;
            /** @default 0 */
            order: number;
            /**
             * @description Tags para el filtrado de perfiles curados
             * @default []
             */
            tags: string[];
            /** @default [] */
            technologies: string[];
            /**
             * @description Forma canónica https://github.com/<usuario>/<repositorio>
             * @example https://github.com/octo-org/reservas-api
             */
            url?: string;
            /** @default true */
            visible: boolean;
        };
        UpdateLanguageDto: {
            detail?: components["schemas"]["LocalizedTextDto"] | null;
            /** @description Nivel bilingüe; es obligatorio */
            level?: components["schemas"]["LocalizedTextDto"];
            /**
             * @description Nombre canónico; fallback de nameI18n
             * @example Inglés
             */
            name?: string;
            nameI18n?: components["schemas"]["LocalizedTextDto"] | null;
        };
        UpdateProjectDto: {
            /** @example Portafolio Web Administrable */
            name?: string;
            /** @default 0 */
            order: number;
            /** @example 2026 */
            period?: string;
            role?: components["schemas"]["LocalizedTextDto"];
            summary?: components["schemas"]["LocalizedTextDto"];
            /**
             * @description Tags para el filtrado de perfiles curados
             * @default []
             */
            tags: string[];
            /** @default [] */
            technologies: string[];
            /**
             * @description URL http(s) absoluta; null para quitarla
             * @example https://github.com/manu/portafolio
             */
            url?: string | null;
            /** @default true */
            visible: boolean;
        };
        UpdateShareLinkDto: {
            /**
             * @description Etiqueta nueva (1 a 80 caracteres)
             * @example Acme — Juan
             */
            label: string;
        };
        UpdateSkillCategoryDto: {
            name?: components["schemas"]["LocalizedTextDto"];
            /** @default 0 */
            order: number;
        };
        UpdateSkillDto: {
            /** @description Mover a otra categoría */
            categoryId?: string;
            /** @example Kafka Streams */
            name?: string;
            /** @default 0 */
            order: number;
            /**
             * @description Tags para el filtrado
             * @default []
             */
            tags: string[];
        };
        UpdateSocialLinkDto: {
            /** @description null para quitarla */
            description?: components["schemas"]["LocalizedTextDto"] | null;
            /** @default false */
            featured: boolean;
            /** @example manuXD270516 */
            handle?: string;
            label?: components["schemas"]["LocalizedTextDto"];
            /** @default 0 */
            order: number;
            /**
             * @description Minúsculas, dígitos y guiones
             * @example github
             */
            platform?: string;
            /**
             * @description Objeto JSON libre; null para quitarlo. Arrays y primitivos → 400
             * @example {
             *       "repos": 67,
             *       "achievements": [
             *         "Pull Shark"
             *       ]
             *     }
             */
            stats?: {
                [key: string]: unknown;
            } | null;
            /**
             * @description URL http(s) absoluta
             * @example https://github.com/manuXD270516
             */
            url?: string;
            /** @default true */
            visible: boolean;
        };
        /** @enum {string} */
        ViewKind: "HUMAN" | "OWNER" | "BOT";
        /** @enum {string} */
        WorkplaceType: "REMOTE" | "HYBRID" | "ONSITE";
    };
    responses: never;
    parameters: never;
    requestBodies: never;
    headers: never;
    pathItems: never;
}
export type $defs = Record<string, never>;
export interface operations {
    AdminAiController_smoke: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AiRunResponse"];
                };
            };
            /** @description Sin sesión de administrador */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
            /** @description La IA está apagada, se alcanzó el tope del mes o Anthropic cortó por su spend limit */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
            /** @description Más de 5 por minuto */
            429: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
            /** @description Hay demasiadas consultas de IA en curso; trae `retry-after` */
            503: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
        };
    };
    AdminAiController_usage: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AiUsageResponse"];
                };
            };
            /** @description Sin sesión de administrador */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
        };
    };
    AdminAnalyticsController_views: {
        parameters: {
            query?: {
                /** @description ISO 8601; default: hace 30 días. Una fecha sin hora empieza a su medianoche UTC */
                from?: string;
                /** @description Id del perfil curado: limita todo el agregado (también `byKind` y `previous`) a ese perfil. Un perfil archivado responde con sus visitas; un id que no existe, 404 */
                profileId?: string;
                /** @description ISO 8601; default: ahora. El rango es cerrado: una fecha sin hora incluye ese día completo */
                to?: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProfileViewsResponse"];
                };
            };
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
            /** @description El perfil de `profileId` no existe */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
        };
    };
    AdminApplicationController_list: {
        parameters: {
            query?: {
                /** @description Estados separados por coma (`DRAFT,APPLIED,…`); sin valor, todas */
                status?: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ApplicationResponse"][];
                };
            };
            /** @description Estado desconocido */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
            /** @description Sin sesión de administrador */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
        };
    };
    AdminApplicationController_create: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CreateApplicationDto"];
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ApplicationResponse"];
                };
            };
            /** @description Campo inválido, perfil o enlace inexistente, ajeno o `LINKEDIN_POST`, fecha inválida */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
            /** @description Sin sesión de administrador */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
            /** @description El enlace ya está en otra postulación */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
        };
    };
    AdminApplicationController_get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ApplicationResponse"];
                };
            };
            /** @description Sin sesión de administrador */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
        };
    };
    AdminApplicationController_remove: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Sin sesión de administrador */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
        };
    };
    AdminApplicationController_update: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["UpdateApplicationDto"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ApplicationResponse"];
                };
            };
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
            /** @description Sin sesión de administrador */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
            /** @description El enlace ya está en otra postulación */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
            /** @description Transición de estado inválida (no se cambia nada) */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
        };
    };
    AdminApplicationController_sentSnapshot: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SentSnapshotResponse"];
                };
            };
            /** @description Sin sesión de administrador */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
            /** @description La postulación no existe, no tiene versión enviada o se purgó */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
        };
    };
    AdminApplicationController_export: {
        parameters: {
            query?: {
                /** @description Estados separados por coma (`DRAFT,APPLIED,…`); sin valor, todas */
                status?: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Archivo CSV (`postulaciones-AAAA-MM-DD.csv`) */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "text/csv": string;
                };
            };
            /** @description Estado desconocido */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "text/csv": components["schemas"]["ErrorResponseDto"];
                };
            };
            /** @description Sin sesión de administrador */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
        };
    };
    AdminApplicationController_register: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["RegisterApplicationDto"];
            };
        };
        responses: {
            /** @description La clave ya estaba registrada (`created: false`) */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["RegisterApplicationResponse"];
                };
            };
            /** @description Registró una nueva */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["RegisterApplicationResponse"];
                };
            };
            /** @description Campo inválido o desconocido, `createShareLink` sin perfil, perfil o vacante inexistente */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
            /** @description Sin sesión de administrador */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
            /** @description No se pudo generar un código de enlace libre */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
        };
    };
    AdminApplicationController_summary: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ApplicationSummaryResponse"];
                };
            };
            /** @description Sin sesión de administrador */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
        };
    };
    AdminCertificationController_list: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AdminCertificationResponse"][];
                };
            };
            /** @description Sin Bearer válido */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
        };
    };
    AdminCertificationController_create: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CreateCertificationDto"];
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AdminCertificationResponse"];
                };
            };
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
            /** @description Sin Bearer válido */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
        };
    };
    AdminCertificationController_find: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AdminCertificationResponse"];
                };
            };
            /** @description Sin Bearer válido */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
        };
    };
    AdminCertificationController_remove: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Sin Bearer válido */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
        };
    };
    AdminCertificationController_update: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["UpdateCertificationDto"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AdminCertificationResponse"];
                };
            };
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
            /** @description Sin Bearer válido */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
        };
    };
    AdminCertificationController_reorder: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ReorderDto"];
            };
        };
        responses: {
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
            /** @description Sin Bearer válido */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
            /** @description `ids` no es una permutación exacta de la lista actual */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
        };
    };
    AdminCvConsistencyController_run: {
        parameters: {
            query?: {
                /** @description Alias de `locale`. */
                lang?: "es" | "en";
                /** @description Idioma de la respuesta (prioridad sobre `lang` y `Accept-Language`). */
                locale?: "es" | "en";
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CvConsistencyResponse"];
                };
            };
            /** @description Sin sesión de administrador */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
        };
    };
    AdminCuratedProfileHealthController_list: {
        parameters: {
            query?: {
                /** @description Alias de `locale`. */
                lang?: "es" | "en";
                /** @description Idioma de la respuesta (prioridad sobre `lang` y `Accept-Language`). */
                locale?: "es" | "en";
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CuratedProfileHealthSummaryResponse"][];
                };
            };
            /** @description Sin sesión de administrador */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
        };
    };
    AdminCuratedProfileHealthController_get: {
        parameters: {
            query?: {
                /** @description Alias de `locale`. */
                lang?: "es" | "en";
                /** @description Idioma de la respuesta (prioridad sobre `lang` y `Accept-Language`). */
                locale?: "es" | "en";
            };
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CuratedProfileHealthResponse"];
                };
            };
            /** @description Sin sesión de administrador */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
        };
    };
    AdminCuratedProfileController_list: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AdminCuratedProfileResponse"][];
                };
            };
            /** @description Sin Bearer válido */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
        };
    };
    AdminCuratedProfileController_create: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CreateCuratedProfileDto"];
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AdminCuratedProfileResponse"];
                };
            };
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
            /** @description Sin Bearer válido */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
            /** @description Slug ya existe */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
        };
    };
    AdminCuratedProfileController_find: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AdminCuratedProfileResponse"];
                };
            };
            /** @description Sin Bearer válido */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
        };
    };
    AdminCuratedProfileController_remove: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Sin Bearer válido */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
        };
    };
    AdminCuratedProfileController_update: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["UpdateCuratedProfileDto"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AdminCuratedProfileResponse"];
                };
            };
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
            /** @description Sin Bearer válido */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
        };
    };
    AdminCuratedProfileController_archive: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AdminCuratedProfileResponse"];
                };
            };
            /** @description Sin Bearer válido */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
        };
    };
    AdminCuratedProfileController_duplicate: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["DuplicateCuratedProfileDto"];
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AdminCuratedProfileResponse"];
                };
            };
            /** @description El cuerpo no acepta campos */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
            /** @description Sin Bearer válido */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
            /** @description Sin slug libre hasta -50 */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
        };
    };
    AdminCuratedProfileController_resume: {
        parameters: {
            query?: {
                /** @description Alias de `locale`. */
                lang?: "es" | "en";
                /** @description Idioma de la respuesta (prioridad sobre `lang` y `Accept-Language`). */
                locale?: "es" | "en";
            };
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    /** @description `no-cache` (PUBLIC) o `private, no-store` (PROTECTED y panel) */
                    "Cache-Control"?: string;
                    /** @description Descarga como `<slug canónico>.<locale>.resume.json` */
                    "Content-Disposition"?: string;
                    /** @description Locale servido */
                    "Content-Language"?: string;
                    /** @description `noindex`: lo indexable es la página */
                    "X-Robots-Tag"?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        [key: string]: unknown;
                    };
                };
            };
            /** @description Sin Bearer válido */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
        };
    };
    AdminShareLinkController_list: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                /** @description Id del perfil curado */
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ShareLinkResponse"][];
                };
            };
            /** @description Sin Bearer válido */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
        };
    };
    AdminShareLinkController_create: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                /** @description Id del perfil curado */
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CreateShareLinkDto"];
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ShareLinkResponse"];
                };
            };
            /** @description Etiqueta o portal inválidos */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
            /** @description Sin Bearer válido */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
        };
    };
    AdminShareLinkController_rename: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                /** @description Id del perfil curado */
                id: string;
                linkId: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["UpdateShareLinkDto"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ShareLinkResponse"];
                };
            };
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
            /** @description Sin Bearer válido */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
            /** @description El enlace no existe o es de otro perfil */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
        };
    };
    AdminShareLinkController_revoke: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                /** @description Id del perfil curado */
                id: string;
                linkId: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ShareLinkResponse"];
                };
            };
            /** @description Sin Bearer válido */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
            /** @description El enlace no existe o es de otro perfil */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
        };
    };
    AdminShareLinkController_linkedin: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                /** @description Id del perfil curado */
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Se reusó el enlace activo */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ShareLinkResponse"];
                };
            };
            /** @description Se creó un enlace nuevo */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ShareLinkResponse"];
                };
            };
            /** @description Sin Bearer válido */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
            /** @description El perfil no es PUBLIC o está archivado */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
        };
    };
    AdminCuratedProfileController_unarchive: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AdminCuratedProfileResponse"];
                };
            };
            /** @description Sin Bearer válido */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
        };
    };
    AdminCuratedProfileController_baseCandidates: {
        parameters: {
            query: {
                /** @description Id de la vacante importada */
                jobPostingId: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["BaseProfileCandidatesResponse"];
                };
            };
            /** @description Falta `jobPostingId` */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
            /** @description Sin Bearer válido */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
            /** @description La vacante no existe */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
        };
    };
    AdminCuratedProfileController_createFromJobPosting: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CreateCuratedProfileFromJobPostingDto"];
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AdminCuratedProfileResponse"];
                };
            };
            /** @description Tags vacíos, repetidos o fuera del vocabulario (el mensaje los nombra); slug inválido; el perfil base ya no existe */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
            /** @description Sin Bearer válido */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
            /** @description La vacante no existe */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
            /** @description Slug ocupado o sin sufijo libre */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
        };
    };
    AdminCuratedProfileController_previewDraft: {
        parameters: {
            query?: {
                /** @description Alias de `locale`. */
                lang?: "es" | "en";
                /** @description Idioma de la respuesta (prioridad sobre `lang` y `Accept-Language`). */
                locale?: "es" | "en";
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["PreviewCuratedProfileDto"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PreviewCuratedProfileResponse"];
                };
            };
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
            /** @description Sin Bearer válido */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
        };
    };
    AdminEducationController_list: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AdminEducationResponse"][];
                };
            };
            /** @description Sin Bearer válido */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
        };
    };
    AdminEducationController_create: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CreateEducationDto"];
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AdminEducationResponse"];
                };
            };
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
            /** @description Sin Bearer válido */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
        };
    };
    AdminEducationController_find: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AdminEducationResponse"];
                };
            };
            /** @description Sin Bearer válido */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
        };
    };
    AdminEducationController_remove: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Sin Bearer válido */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
        };
    };
    AdminEducationController_update: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["UpdateEducationDto"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AdminEducationResponse"];
                };
            };
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
            /** @description Sin Bearer válido */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
        };
    };
    AdminEducationController_reorder: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ReorderDto"];
            };
        };
        responses: {
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
            /** @description Sin Bearer válido */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
            /** @description `ids` no es una permutación exacta de la lista actual */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
        };
    };
    AdminExperienceController_list: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AdminExperienceResponse"][];
                };
            };
            /** @description Sin Bearer válido */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
        };
    };
    AdminExperienceController_create: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CreateExperienceDto"];
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AdminExperienceResponse"];
                };
            };
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
            /** @description Sin Bearer válido */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
        };
    };
    AdminExperienceController_find: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AdminExperienceResponse"];
                };
            };
            /** @description Sin Bearer válido */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
        };
    };
    AdminExperienceController_remove: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Sin Bearer válido */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
        };
    };
    AdminExperienceController_update: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["UpdateExperienceDto"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AdminExperienceResponse"];
                };
            };
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
            /** @description Sin Bearer válido */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
        };
    };
    AdminExperienceController_reorder: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ReorderDto"];
            };
        };
        responses: {
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
            /** @description Sin Bearer válido */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
            /** @description `ids` no es una permutación exacta de la lista actual */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
        };
    };
    AdminFeaturedRepositoryController_list: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AdminFeaturedRepositoryResponse"][];
                };
            };
            /** @description Sin Bearer válido */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
        };
    };
    AdminFeaturedRepositoryController_create: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CreateFeaturedRepositoryDto"];
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AdminFeaturedRepositoryResponse"];
                };
            };
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
            /** @description Sin Bearer válido */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
            /** @description El repositorio ya está cargado */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
        };
    };
    AdminFeaturedRepositoryController_find: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AdminFeaturedRepositoryResponse"];
                };
            };
            /** @description Sin Bearer válido */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
        };
    };
    AdminFeaturedRepositoryController_remove: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Sin Bearer válido */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
        };
    };
    AdminFeaturedRepositoryController_update: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["UpdateFeaturedRepositoryDto"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AdminFeaturedRepositoryResponse"];
                };
            };
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
            /** @description Sin Bearer válido */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
            /** @description El repositorio ya está cargado */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
        };
    };
    AdminFeaturedRepositoryController_reorder: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ReorderDto"];
            };
        };
        responses: {
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
            /** @description Sin Bearer válido */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
            /** @description `ids` no es una permutación exacta de la lista actual */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
        };
    };
    AdminIntegrationsController_list: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["IntegrationsOverviewResponse"];
                };
            };
            /** @description Sin sesión de administrador */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
        };
    };
    AdminIntegrationsController_update: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                provider: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["SetIntegrationEnabledDto"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["IntegrationStatusResponse"];
                };
            };
            /** @description Campo desconocido o inválido */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
            /** @description Sin sesión de administrador */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
            /** @description Proveedor no habilitado */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
        };
    };
    AdminIntegrationsController_putCredential: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                provider: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["SaveCredentialDto"];
            };
        };
        responses: {
            /** @description Guardada */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Secreto vacío, largo o inválido */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
            /** @description Sin sesión de administrador */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
            /** @description Proveedor no habilitado */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
            /** @description La credencial de este proveedor viene de una variable de entorno */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
        };
    };
    AdminIntegrationsController_removeCredential: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                provider: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Borrada */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Sin sesión de administrador */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
            /** @description Proveedor no habilitado */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
        };
    };
    AdminIntegrationsController_sync: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                provider: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            202: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["EnqueueSyncResponse"];
                };
            };
            /** @description Sin sesión de administrador */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
            /** @description Proveedor no habilitado */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
            /** @description Proveedor pausado a mano */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
        };
    };
    AdminJobPostingController_list: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["JobPostingResponse"][];
                };
            };
            /** @description Sin sesión de administrador */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
        };
    };
    AdminJobPostingController_import: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ImportJobPostingDto"];
            };
        };
        responses: {
            /** @description Vacante ya importada, actualizada */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["JobPostingResponse"];
                };
            };
            /** @description Vacante nueva */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["JobPostingResponse"];
                };
            };
            /** @description `url` y `text` juntos o ninguno, texto fuera de 50 a 50 000, referencia no https */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
            /** @description Sin sesión de administrador */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
            /** @description No se pudo leer la URL (portal cerrado, política de red, plazo, tamaño, tipo, sin vacante). El mensaje indica pegar el texto */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
            /** @description Más de 10 por minuto */
            429: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
        };
    };
    AdminJobPostingController_get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["JobPostingResponse"];
                };
            };
            /** @description Sin sesión de administrador */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
        };
    };
    AdminJobPostingController_remove: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Sin sesión de administrador */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
        };
    };
    AdminJobPostingController_suggestion: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["JobPostingSuggestionResponse"];
                };
            };
            /** @description Sin sesión de administrador */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
        };
    };
    AdminLanguageController_list: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AdminLanguageResponse"][];
                };
            };
            /** @description Sin Bearer válido */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
        };
    };
    AdminLanguageController_create: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CreateLanguageDto"];
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AdminLanguageResponse"];
                };
            };
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
            /** @description Sin Bearer válido */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
            /** @description No hay perfil cargado */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
        };
    };
    AdminLanguageController_find: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AdminLanguageResponse"];
                };
            };
            /** @description Sin Bearer válido */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
        };
    };
    AdminLanguageController_remove: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Sin Bearer válido */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
        };
    };
    AdminLanguageController_update: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["UpdateLanguageDto"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AdminLanguageResponse"];
                };
            };
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
            /** @description Sin Bearer válido */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
        };
    };
    AdminProfileController_find: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AdminProfileResponse"];
                };
            };
            /** @description Sin Bearer válido */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
            /** @description No hay perfil cargado */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
        };
    };
    AdminProfileController_update: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ReplaceProfileDto"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AdminProfileResponse"];
                };
            };
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
            /** @description Sin Bearer válido */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
            /** @description No hay perfil cargado */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
        };
    };
    AdminProfileController_previewDraft: {
        parameters: {
            query?: {
                /** @description Alias de `locale`. */
                lang?: "es" | "en";
                /** @description Idioma de la respuesta (prioridad sobre `lang` y `Accept-Language`). */
                locale?: "es" | "en";
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["PreviewProfileDto"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProfileResponse"];
                };
            };
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
            /** @description Sin Bearer válido */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
        };
    };
    AdminProjectController_list: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AdminProjectResponse"][];
                };
            };
            /** @description Sin Bearer válido */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
        };
    };
    AdminProjectController_create: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CreateProjectDto"];
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AdminProjectResponse"];
                };
            };
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
            /** @description Sin Bearer válido */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
        };
    };
    AdminProjectController_find: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AdminProjectResponse"];
                };
            };
            /** @description Sin Bearer válido */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
        };
    };
    AdminProjectController_remove: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Sin Bearer válido */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
        };
    };
    AdminProjectController_update: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["UpdateProjectDto"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AdminProjectResponse"];
                };
            };
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
            /** @description Sin Bearer válido */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
        };
    };
    AdminProjectController_reorder: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ReorderDto"];
            };
        };
        responses: {
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
            /** @description Sin Bearer válido */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
            /** @description `ids` no es una permutación exacta de la lista actual */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
        };
    };
    AdminSkillController_list: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AdminSkillCategoryResponse"][];
                };
            };
            /** @description Sin Bearer válido */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
        };
    };
    AdminSkillController_create: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CreateSkillCategoryDto"];
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AdminSkillCategoryResponse"];
                };
            };
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
            /** @description Sin Bearer válido */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
        };
    };
    AdminSkillController_addSkill: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                categoryId: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CreateSkillDto"];
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AdminSkillResponse"];
                };
            };
            /** @description Sin Bearer válido */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
            /** @description Categoría inexistente */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
        };
    };
    AdminSkillController_reorderCategorySkills: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                categoryId: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ReorderDto"];
            };
        };
        responses: {
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
            /** @description Sin Bearer válido */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
            /** @description Categoría inexistente */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
            /** @description `ids` no es una permutación exacta de las skills de la categoría */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
        };
    };
    AdminSkillController_remove: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Sin Bearer válido */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
        };
    };
    AdminSkillController_update: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["UpdateSkillCategoryDto"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AdminSkillCategoryResponse"];
                };
            };
            /** @description Sin Bearer válido */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
        };
    };
    AdminSkillController_reorderAllCategories: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ReorderDto"];
            };
        };
        responses: {
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
            /** @description Sin Bearer válido */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
            /** @description `ids` no es una permutación exacta de las categorías actuales */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
        };
    };
    AdminSkillController_removeSkill: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Sin Bearer válido */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
        };
    };
    AdminSkillController_editSkill: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["UpdateSkillDto"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AdminSkillResponse"];
                };
            };
            /** @description Sin Bearer válido */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
        };
    };
    AdminSocialLinkController_list: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AdminSocialLinkResponse"][];
                };
            };
            /** @description Sin Bearer válido */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
        };
    };
    AdminSocialLinkController_create: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CreateSocialLinkDto"];
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AdminSocialLinkResponse"];
                };
            };
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
            /** @description Sin Bearer válido */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
        };
    };
    AdminSocialLinkController_find: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AdminSocialLinkResponse"];
                };
            };
            /** @description Sin Bearer válido */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
        };
    };
    AdminSocialLinkController_remove: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Sin Bearer válido */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
        };
    };
    AdminSocialLinkController_update: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["UpdateSocialLinkDto"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AdminSocialLinkResponse"];
                };
            };
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
            /** @description Sin Bearer válido */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
        };
    };
    AdminSocialLinkController_reorder: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ReorderDto"];
            };
        };
        responses: {
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
            /** @description Sin Bearer válido */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
            /** @description `ids` no es una permutación exacta de la lista actual */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
        };
    };
    AdminThemeController_list: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ThemeResponse"][];
                };
            };
            /** @description Sin sesión válida */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
        };
    };
    AdminTranslationController_estimate: {
        parameters: {
            query: {
                /** @description De 1 a 25 ítems `entidad:id:campo` separados por coma */
                items: string;
                targetLocale: components["schemas"]["TranslationTargetLocale"];
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["TranslationEstimateResponse"];
                };
            };
            /** @description Idioma distinto de `en`, ítems mal formados, fuera del catálogo o más de 25 */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
            /** @description Sin sesión de administrador */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
            /** @description La IA está apagada, se alcanzó el tope, no hay nada para proponer o un texto contiene un dato que no puede salir */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
            /** @description Más de 20 por minuto */
            429: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
            /** @description Hay demasiadas consultas de IA en curso */
            503: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
        };
    };
    AdminTranslationController_propose: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["TranslationProposalRequest"];
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["TranslationProposalResponse"];
                };
            };
            /** @description Idioma distinto de `en`, campo fuera del catálogo o fuera de 1 a 25 ítems */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
            /** @description Sin sesión de administrador */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
            /** @description La IA está apagada, se alcanzó el tope o el spend limit, no hay nada para proponer o un texto contiene un dato que no puede salir */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
            /** @description Más de 5 por minuto */
            429: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
            /** @description Hay demasiadas consultas de IA en curso; trae `retry-after` */
            503: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
        };
    };
    AuthController_doLogin: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["LoginDto"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["LoginResponse"];
                };
            };
            /** @description Cuerpo inválido */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
            /** @description Credenciales incorrectas */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
            /** @description Demasiados intentos */
            429: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
        };
    };
    AuthController_doLogout: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Cookie borrada */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AuthController_me: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description El administrador y `expiresAt`: el `exp` del token presentado. Consultar no prolonga la sesión (no hay renovación sin la contraseña). */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CurrentAdminResponse"];
                };
            };
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
        };
    };
    AuthController_doChangePassword: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ChangePasswordDto"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["LoginResponse"];
                };
            };
            /** @description Cuerpo inválido o política */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
            /** @description Sin sesión, sesión revocada o contraseña actual incorrecta */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
            /** @description Demasiados intentos */
            429: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
        };
    };
    EducationController_certifications: {
        parameters: {
            query?: {
                /** @description Alias de `locale`. */
                lang?: "es" | "en";
                /** @description Idioma de la respuesta (prioridad sobre `lang` y `Accept-Language`). */
                locale?: "es" | "en";
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    /** @description Locale servido */
                    "Content-Language"?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CertificationResponse"][];
                };
            };
        };
    };
    CuratedProfileController_list: {
        parameters: {
            query?: {
                /** @description Alias de `locale`. */
                lang?: "es" | "en";
                /** @description Idioma de la respuesta (prioridad sobre `lang` y `Accept-Language`). */
                locale?: "es" | "en";
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    /** @description Locale servido */
                    "Content-Language"?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CuratedProfileSummaryResponse"][];
                };
            };
        };
    };
    CuratedProfileController_findBySlug: {
        parameters: {
            query?: {
                /** @description Alias de `locale`. */
                lang?: "es" | "en";
                /** @description Idioma de la respuesta (prioridad sobre `lang` y `Accept-Language`). */
                locale?: "es" | "en";
                /** @description Portal de origen (`[a-z0-9-]`, hasta 32 caracteres, se normaliza a minúsculas). Solo atribuye la visita; un valor inválido se descarta sin error. */
                src?: string;
                /** @description Token de acceso para perfiles PROTECTED (alternativa al header `X-Access-Token`, que tiene prioridad). */
                token?: string;
                /** @description Código de un enlace de seguimiento (10 caracteres). Solo atribuye la visita: la respuesta es idéntica con un código válido, revocado, inexistente o sin él, y un valor mal formado nunca da 400. */
                via?: string;
            };
            header?: {
                /** @description Token de acceso para perfiles PROTECTED (prioridad sobre `?token=`). */
                "X-Access-Token"?: string;
            };
            path: {
                slug: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    /** @description Locale servido */
                    "Content-Language"?: string;
                    /** @description Solo si se pidió un slug anterior: ruta del slug canónico */
                    "Content-Location"?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CuratedProfileResponse"];
                };
            };
            /** @description PROTECTED sin token válido */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
            /** @description Slug inexistente, perfil PRIVATE o archivado */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
        };
    };
    CuratedProfileController_resume: {
        parameters: {
            query?: {
                /** @description Alias de `locale`. */
                lang?: "es" | "en";
                /** @description Idioma de la respuesta (prioridad sobre `lang` y `Accept-Language`). */
                locale?: "es" | "en";
                /** @description Token de acceso para perfiles PROTECTED (alternativa al header `X-Access-Token`, que tiene prioridad). */
                token?: string;
            };
            header?: {
                /** @description Token de acceso para perfiles PROTECTED (prioridad sobre `?token=`). */
                "X-Access-Token"?: string;
            };
            path: {
                slug: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    /** @description `no-cache` (PUBLIC) o `private, no-store` (PROTECTED y panel) */
                    "Cache-Control"?: string;
                    /** @description Descarga como `<slug canónico>.<locale>.resume.json` */
                    "Content-Disposition"?: string;
                    /** @description Locale servido */
                    "Content-Language"?: string;
                    /** @description Solo si se pidió un slug anterior: ruta del slug canónico */
                    "Content-Location"?: string;
                    /** @description `noindex`: lo indexable es la página */
                    "X-Robots-Tag"?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        [key: string]: unknown;
                    };
                };
            };
            /** @description PROTECTED sin token válido */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
            /** @description Slug inexistente, perfil PRIVATE o archivado */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
        };
    };
    EducationController_education: {
        parameters: {
            query?: {
                /** @description Alias de `locale`. */
                lang?: "es" | "en";
                /** @description Idioma de la respuesta (prioridad sobre `lang` y `Accept-Language`). */
                locale?: "es" | "en";
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    /** @description Locale servido */
                    "Content-Language"?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["EducationResponse"][];
                };
            };
        };
    };
    ExperienceController_list: {
        parameters: {
            query?: {
                /** @description Alias de `locale`. */
                lang?: "es" | "en";
                /** @description Idioma de la respuesta (prioridad sobre `lang` y `Accept-Language`). */
                locale?: "es" | "en";
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    /** @description Locale servido */
                    "Content-Language"?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ExperienceResponse"][];
                };
            };
        };
    };
    ExperienceController_findById: {
        parameters: {
            query?: {
                /** @description Alias de `locale`. */
                lang?: "es" | "en";
                /** @description Idioma de la respuesta (prioridad sobre `lang` y `Accept-Language`). */
                locale?: "es" | "en";
            };
            header?: never;
            path: {
                /** @description Id de la experiencia */
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    /** @description Locale servido */
                    "Content-Language"?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ExperienceResponse"];
                };
            };
            /** @description No existe o no es visible */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
        };
    };
    FeaturedRepositoryController_list: {
        parameters: {
            query?: {
                /** @description Alias de `locale`. */
                lang?: "es" | "en";
                /** @description Idioma de la respuesta (prioridad sobre `lang` y `Accept-Language`). */
                locale?: "es" | "en";
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    /** @description Locale servido */
                    "Content-Language"?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["FeaturedRepositoryResponse"][];
                };
            };
        };
    };
    ProfileController_find: {
        parameters: {
            query?: {
                /** @description Alias de `locale`. */
                lang?: "es" | "en";
                /** @description Idioma de la respuesta (prioridad sobre `lang` y `Accept-Language`). */
                locale?: "es" | "en";
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    /** @description Locale servido */
                    "Content-Language"?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProfileResponse"];
                };
            };
            /** @description No hay perfil cargado */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponseDto"];
                };
            };
        };
    };
    ProjectController_list: {
        parameters: {
            query?: {
                /** @description Alias de `locale`. */
                lang?: "es" | "en";
                /** @description Idioma de la respuesta (prioridad sobre `lang` y `Accept-Language`). */
                locale?: "es" | "en";
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    /** @description Locale servido */
                    "Content-Language"?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProjectResponse"][];
                };
            };
        };
    };
    ProfileHeadController_head: {
        parameters: {
            query?: {
                /** @description Alias de `locale`. */
                lang?: "es" | "en";
                /** @description Idioma de la respuesta (prioridad sobre `lang` y `Accept-Language`). */
                locale?: "es" | "en";
                /** @description Slug del perfil curado */
                slug?: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Fragmento HTML para insertar dentro de <head> */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "text/html": string;
                };
            };
        };
    };
    SocialLinkController_list: {
        parameters: {
            query?: {
                /** @description Alias de `locale`. */
                lang?: "es" | "en";
                /** @description Idioma de la respuesta (prioridad sobre `lang` y `Accept-Language`). */
                locale?: "es" | "en";
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    /** @description Locale servido */
                    "Content-Language"?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SocialLinkResponse"][];
                };
            };
        };
    };
}
