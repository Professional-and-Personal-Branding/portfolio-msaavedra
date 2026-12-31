# MANUAL — Uso de la plataforma, paso a paso y con casos de prueba

> **Versión interactiva: [`manual/index.html`](manual/index.html)** — el mismo contenido con índice lateral, filtros por estado, buscador, capturas ampliables y marcas de corrida. Abrila con doble clic o publicada como artifact; este Markdown queda como la fuente en texto plano, diffeable en el repo.
>
> Guía interactiva: cada funcionalidad está escrita como un **caso de prueba funcional** con precondición, pasos, resultado esperado y evidencia. Se puede leer como manual de uso o ejecutar como suite de regresión manual antes de cada release.
>
> Para desplegar: [`DEPLOY-RAILWAY.md`](DEPLOY-RAILWAY.md) (guía corta) y [`DEPLOY.md`](DEPLOY.md) (referencia). Este documento empieza donde terminan esos.
>
> **Base de referencia:** todos los casos, recorridos y capturas parten de la **base de ejemplo**, ficticia (`docs/examples/cv-data.example.json`, ver § 0 y [`DATA-POPULATION.md`](DATA-POPULATION.md) § 11). Nunca se ejecutan contra la base del owner.

**Leyenda de estado**

| | Significado |
|---|---|
| ✅ | Ejecutado y verificado sobre la **base de ejemplo** (`portfolio_example`), con captura o transcripción |
| 🔍 | Ejecutado y verificado contra la API, con la salida transcrita |
| 📝 | Documentado paso a paso; la captura de pantalla queda pendiente (ver § 6) |
| ❌ | Ejecutado y **falla**: el comportamiento real no es el esperado. Ver § 6.1 |

> El estado 📝 desapareció el 5 de octubre: todos los casos del backoffice tienen su captura.

---

## 0. Preparar el entorno

### Local

```bash
# 1. Base de datos
docker compose up -d                      # Postgres en 5434 y Adminer en 8080

# 2. Backend
cd backend
npm ci
npm run prisma:migrate                    # solo la primera vez
npm run seed && npm run seed:verify       # carga docs/cv-data.json (base recién migrada, vacía); con contenido se niega: TC-38
npm run admin:bootstrap                   # crea el administrador
npm run start:dev                         # API en http://localhost:3300

# 3. Frontend
cd ../frontend
npm ci && npm run dev                     # sitio en http://localhost:5173
```

### Base de ejemplo (la que usa todo el manual)

Los casos, los recorridos y las capturas corren sobre una base **aparte** (`portfolio_example`), sembrada con una persona ficticia. **Nunca contra la base `portfolio`**: crean y borran datos y cada carga pública suma una visita. El seed se niega a cargar el ejemplo sobre otra base (TC-37).

```powershell
docker exec portfolio-postgres createdb -U portfolio portfolio_example
cd backend
$env:DATABASE_URL = "postgresql://portfolio:portfolio@localhost:5434/portfolio_example?schema=public"
npm run prisma:status && npm run prisma:deploy      # tiene que decir: database "portfolio_example"
$env:SEED_DISPOSABLE_DB = "1"; npm run seed:example && npm run seed:example:verify
$env:PORT = "3310"; npm run start:dev               # API de ejemplo en otro puerto: la del owner sigue en el 3300
# en otra terminal
cd frontend; $env:VITE_PROXY_TARGET = "http://localhost:3310"; npm run dev
```

En los `curl` de este manual, `API=http://localhost:3310`. Para el panel hace falta un administrador de prueba **de esa base** (`npm run admin:bootstrap` con `ADMIN_EMAIL=capture@example.com` y una contraseña aleatoria de la sesión, que no se guarda en ningún archivo). Guía completa: [`DATA-POPULATION.md`](DATA-POPULATION.md) § 11.

### Puertos

| Servicio | Puerto | Cómo se cambia |
|---|---|---|
| Postgres | **5434** | `POSTGRES_PORT=5555 docker compose up -d` |
| Adminer | 8080 | `ADMINER_PORT=8081 docker compose up -d` |
| API (NestJS) | 3300 | `PORT` en `backend/.env` |
| API de ejemplo | 3310 | `PORT=3310` en la terminal, con `DATABASE_URL` de `portfolio_example` |
| Sitio (Vite) | 5173 | `npm run dev -- --port 5174` (con la API de ejemplo: `VITE_PROXY_TARGET=http://localhost:3310`) |

> El Postgres del portafolio **no usa el 5432** a propósito: ese puerto suele estar tomado por otro Postgres local. Si el 5434 también lo está, cambialo con `POSTGRES_PORT` y ajustá `DATABASE_URL` en `backend/.env`.

Comprobá que todo arrancó:

```bash
curl -s http://localhost:3300/health | jq
# {"status":"ok","uptime":16,"checks":{"database":{"status":"up","responseTime":12}}}
```

### Sesión para los `curl`

El panel usa una cookie httpOnly, pero la API también acepta `Authorization: Bearer`, que es más cómodo en consola:

```bash
API=http://localhost:3300          # en producción, el dominio del sitio

TOKEN=$(curl -s -X POST $API/api/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"tu@email.com","password":"tu-password"}' | jq -r '.accessToken')

AUTH="Authorization: Bearer $TOKEN"
curl -s $API/api/auth/me -H "$AUTH" | jq
```

> El login está limitado a **5 intentos por minuto y por IP**. Si ves un `429`, mirá el `Retry-After`.
>
> Cambiar la contraseña desde **Cuenta** (B14, TC-45) o correr `npm run admin:bootstrap` cierra todas las sesiones anteriores: un `TOKEN` sacado antes da `401`. Volvé a hacer el login de arriba.

---

## 1. Mapa de la plataforma

**Rutas públicas**

| Ruta | Qué es |
|---|---|
| `/` | La home. Es el perfil curado con slug `all` |
| `/:slug` | Un perfil curado. Ej. `/ejemplo-backend` |
| cualquier otra | 404 propio |
| `/robots.txt`, `/sitemap.xml` | Los genera el backend con los perfiles `PUBLIC` |

**Parámetros de URL** — viven en la URL, nunca en `localStorage`, así que se comparten:

| Parámetro | Valores | Por defecto |
|---|---|---|
| `?lang=` | `es`, `en` | `Accept-Language` y después `es`. La API también acepta `?locale=`, con prioridad |
| `?theme=` | `modern-dark`, `modern-light`, `minimal`, `elegant`, `corporate` | `modern-dark` |
| `?layout=` | `classic`, `sidebar` | `classic` |
| `?token=` | el token del perfil | — |

**Panel** — en `/admin`, detrás de la cookie de sesión. La barra lateral agrupa las pantallas en **Contenido** (Portada, Experiencias, Skills, Formación y Proyectos), **Distribución** (Perfiles curados y Postulaciones), **Calidad** (Revisión) y **Sistema** (Cuenta); el Dashboard queda suelto arriba. Integraciones no tiene ítem: se abre desde **Cuenta**. Se puede contraer a íconos y el panel tiene su propio tema, claro u oscuro (TC-70):

| Ruta | Pantalla |
|---|---|
| `/admin/login` | Entrada |
| `/admin` | Dashboard de analítica, con las tablas **Por origen**, **Por enlace**, **Por portal** y **Por tipo** |
| `/admin/portada` | Perfil base (titular, resumen, contacto, disponibilidad) e idiomas, con vista previa del hero |
| `/admin/experiencias` | CRUD de experiencias |
| `/admin/skills` | CRUD de categorías y skills |
| `/admin/formacion` | Educación y certificaciones |
| `/admin/proyectos` | Proyectos destacados, repositorios de GitHub y enlaces sociales |
| `/admin/perfiles` | Lista de perfiles curados |
| `/admin/perfiles/:id` | **El constructor**: Identidad, Selección, Diseño y Publicación, con preview en vivo |
| `/admin/postulaciones` | Postulaciones: estado de cada proceso, «Abierto el…» y export a CSV |
| `/admin/integraciones` | Integraciones: estado, cola, pausa y credencial de cada proveedor (sin ítem en la barra: se llega desde **Cuenta**) |

---

## A. Ruta de aprendizaje

Ocho conceptos, en este orden: cada uno se apoya en el anterior. Todos los ejemplos salen de la **base de ejemplo** (`docs/examples/cv-data.example.json`, ver § 0 y `docs/DATA-POPULATION.md` § 11): una persona ficticia, sin datos reales.

### C1 — Perfil base

Es tu información profesional **una sola vez**: nombre, titular, resumen, contacto, disponibilidad e idiomas (el perfil base), más las listas de experiencias, skills, formación, certificaciones, proyectos y enlaces. Todo lo que se publica sale de acá: un perfil curado nunca guarda copias, solo decide qué mostrar.

- **En el ejemplo:** Alex Rivera Duarte y su contenido: 6 experiencias (una oculta), 4 categorías con 16 skills, 3 formaciones, 3 certificaciones, 3 proyectos y 4 enlaces.
- **Dónde se edita:** B3 (Portada (con Idiomas)), B4 (Experiencias), B5 (Skills), B6 (Formación), B7 (Proyectos y enlaces)
- **Casos que lo verifican:** TC-01, TC-25, TC-26, TC-27, TC-42

### C2 — Perfil curado

Una **vista filtrada y personalizada** del perfil base, accesible por un `slug` único (`/ejemplo-backend`). Tiene su propio titular, descripción, tema, orden de secciones y reglas de selección. La home es el perfil curado `all`, que no filtra nada.

- **En el ejemplo:** `ejemplo-backend` (Java y microservicios, acento `#1A365D`) y `all` (la home con las 10 secciones).
- **Dónde se edita:** B8 (Perfiles), B9 (Constructor · Identidad)
- **Casos que lo verifican:** TC-03, TC-12, TC-21

### C3 — Tags y overrides

Cada experiencia, skill y proyecto lleva **tags**. Un perfil incluye lo que comparte al menos un tag de su `filterTags` (vacío = todo). Encima, `includeIds` fuerza la inclusión (solo de ítems visibles) y `excludeIds` fuerza la exclusión y **siempre gana**. El orden de salida es cronológico, igual para todos los perfiles.

- **En el ejemplo:** `ejemplo-overrides` fuerza una experiencia sin tags comunes (Brújula Demo), intenta forzar una oculta (se ignora), suma un proyecto y quita una experiencia y una skill que sí coincidían.
- **Dónde se edita:** B10 (Constructor · Selección)
- **Casos que lo verifican:** TC-03, TC-13, TC-20, TC-43

### C4 — Secciones

La página se arma con diez secciones: `hero`, `stats`, `experience`, `skills`, `projects`, `repositories`, `education`, `certifications`, `presence` y `contact`. Cada perfil puede **reordenarlas** y **ocultarlas**. Una sección con datos que no figura en el orden se agrega al final; una sin datos no se muestra. `repositories` necesita además **2 o más** repositorios resueltos para el perfil: con uno solo no se muestra (TC-50).

- **En el ejemplo:** `ejemplo-secciones` reordena las diez y oculta Estadísticas y Presencia. La home (`all`) muestra las diez.
- **Dónde se edita:** B11 (Constructor · Diseño)
- **Casos que lo verifican:** TC-14, TC-36

### C5 — Tema

Los colores, la tipografía y el espaciado son **tokens de diseño** guardados en la base y aplicados como variables CSS en el navegador, sin reconstruir nada. Un perfil elige un **preset** (cinco disponibles) y guarda solo sus diferencias en `themeOverrides`. El acento se deriva solo para que el texto siga siendo legible.

Los títulos usan una **escala tipográfica fluida** (`--t-step--1` a `--t-step-4`): crece con el ancho de la pantalla y con el zoom, se multiplica por la escala de texto del tema (`typography.scale`: `small`, `default` o `large`) y vale su mínimo fijo al imprimir. Los controles tienen una altura mínima de 40 px (44 px en pantallas táctiles) y ningún texto mide menos de 12 px (TC-72).

- **En el ejemplo:** `ejemplo-backend` usa `modern-dark` con acento `#1A365D`; `ejemplo-secciones` usa `elegant`, layout `sidebar` y overrides de tipografía y radio.
- **Dónde se edita:** B11 (Constructor · Diseño)
- **Casos que lo verifican:** TC-04, TC-15, TC-34, TC-72

### C6 — Visibilidad, enumeración y archivo

Tres ejes independientes. La **visibilidad** decide quién abre el link (`PUBLIC`, `PROTECTED` con token, `PRIVATE` da 404). La **enumeración** (`listed`) decide si figura en el menú, el listado y el sitemap. El **archivo** retira el perfil (404) conservando sus visitas. Renombrar un slug deja un **alias** que sigue funcionando.

- **En el ejemplo:** `ejemplo-protegido` (token `ejemplo-token-2026`), `ejemplo-borrador` (privado), `ejemplo-dirigido` (no enumerado), `ejemplo-archivado` y `ejemplo-renombrado` (alias `ejemplo-nombre-anterior`).
- **Dónde se edita:** B12 (Constructor · Publicación)
- **Casos que lo verifican:** TC-06, TC-07, TC-08, TC-10, TC-16, TC-22, TC-23, TC-24

### C7 — Idiomas

Los datos son **bilingües ES/EN en un solo registro**: cada texto traducible es `{ "es": "…", "en": "…" }`. El sitio lo resuelve con `?lang=`; si falta el inglés, muestra el español y el constructor lo **avisa** como faltante de traducción, sin bloquear nada.

- **En el ejemplo:** Todo el ejemplo está en los dos idiomas salvo `description.en` de `ejemplo-borrador`, que falta a propósito.
- **Dónde se edita:** B3 (Portada (con Idiomas)), B13 (Vista previa)
- **Casos que lo verifican:** TC-02, TC-17, TC-32

### C8 — Analítica

Cada carga de una ruta pública registra una **visita** (`ProfileView`): perfil, idioma, origen, fecha y **tipo**; la IP solo como HMAC. Las vistas previas del panel no cuentan. Cada visita se guarda con su tipo: *Personas*, *Tus visitas* (la petición trae la sesión del panel) y *Bots* (sin navegador reconocible: Googlebot, `HeadlessChrome`, `curl`…). **Solo las de personas suman** en el total y en las visitas de cada perfil; las otras se cuentan aparte, en **Por tipo**. Si abrís tu sitio sin la sesión del panel, cuenta como una persona más. El dashboard resume por día, perfil, idioma, origen, enlace, portal y tipo, y los perfiles archivados conservan su historial.

**El origen casi nunca llega.** El sitio no reenvía de dónde vino la persona (`Referrer-Policy: no-referrer`) y LinkedIn, Gmail o el chat tampoco lo mandan, así que en producción **Por origen** da casi siempre `directo`. Lo que sí viaja es el link: un **enlace de seguimiento** (`?via=<código>`, uno por destinatario o portal, con etiqueta y revocación) o un **portal** genérico (`?src=<portal>`). Cada **apertura** de una persona se cuenta en el enlace y en el portal, y se ve en **Por enlace** y **Por portal**. Un enlace revocado deja de atribuir, pero el link sigue abriendo el perfil.

- **En el ejemplo:** 105 visitas sintéticas en 5 perfiles (`all`, `ejemplo-backend`, `ejemplo-secciones`, `ejemplo-archivado`, `ejemplo-protegido`), con orígenes directo, LinkedIn, buscador y un dominio de `example.com`. Ninguna trae enlace ni portal: las tablas **Por enlace** y **Por portal** arrancan con su estado vacío.
- **Dónde se edita:** B2 (Dashboard); los enlaces se crean en B12 (Constructor · Publicación)
- **Postulaciones:** el CRM del panel (B15) usa estas aperturas para mostrar «Abierto el…» en cada postulación con enlace.
- **Casos que lo verifican:** TC-18, TC-39, TC-41, TC-46


---

## B. Recorridos por objetivo

Nueve tareas reales, con los pasos por pantalla, lo que tiene que pasar, los errores típicos y los casos que las verifican. Se ejecutaron sobre la base de ejemplo (ver `openspec/changes/add-learning-guide-and-example-data/verification/5.3-recorridos.md`).

### R1 — Preparar un perfil para una vacante

1. **Perfiles** → **Más acciones de ejemplo-backend** → **Duplicar** → confirmar (también se puede crear con **Nuevo perfil**). La copia nace privada y sin enumerar, y se abre en el constructor.
2. **Identidad**: cambiá el **Slug** (kebab-case, es la URL), el **Título** y el **Titular** en ES y EN, y el **Tipo de rol**.
3. **Selección**: activá los **Tags de filtrado** de la vacante y mirá la vista previa. Con *Incluir* o *Excluir* ajustás experiencias, skills y proyectos puntuales.
4. **Diseño**: elegí el **Tema** y el **Acento**, y ordená u ocultá las **Secciones**.
5. **Guardar**. Después, en **Publicación**, cambiá la **Visibilidad** a `Público` (o `Protegido` con token) y copiá el **Link público**.

**Variante desde una vacante:** en lugar de los pasos 1 a 3, **Perfiles** → **Desde una vacante** (B17): pegá la URL o el texto de la vacante, dejá marcados los tags con respaldo en tus datos y pulsá **Crear borrador**. El borrador nace privado y se abre en el constructor; seguí desde el paso 2.

**Resultado esperado:** El link responde 200 y muestra solo lo que pasa el filtro, con el titular y el tema del perfil nuevo. Mientras fue privado, nadie lo veía (404).

**Errores típicos:** `Ya existe un perfil con ese slug` (409) al elegir un slug tomado, o que es el alias de otro perfil. Si la vista previa queda vacía, los tags no coinciden con ninguna experiencia: mirá los tags disponibles en **Selección**.

**Casos:** TC-12, TC-13, TC-15, TC-16, TC-21, TC-51, TC-67

### R2 — Mandarlo a una sola empresa

1. En **Perfiles** abrí el perfil (por ejemplo `ejemplo-dirigido`) → pestaña **Publicación**.
2. Apagá **Enumerar en la home y el sitemap** y **Guardar**. El perfil sigue abriendo por su link pero sale del menú, del listado y del sitemap.
3. Si además querés que lo abra solo quien tiene una clave: **Visibilidad** → `Protegido` y completá el **Token de acceso** (obligatorio). Compartí el link con `?token=`.
4. Copiá el **Link público** y comprobalo en una ventana privada.

**Resultado esperado:** `ejemplo-dirigido` responde 200 por su link y no figura en `/sitemap.xml`, en `GET /api/curated-profiles` ni en el menú de la home. `ejemplo-protegido` responde 401 sin token y 200 con `?token=ejemplo-token-2026`.

**Errores típicos:** Un protegido sin token guardado: `Un perfil protegido necesita un token de acceso`. Un perfil **privado** no sirve para esto: da 404 incluso con el link (úsalo para borradores).

**Casos:** TC-16, TC-23, TC-06, TC-07

### R3 — Retirar un perfil sin perder sus visitas

1. **Perfiles** → abrí el perfil → pestaña **Publicación**.
2. Bloque **Archivado** → **Archivar** → confirmar. El perfil sale del listado, del menú y del sitemap.
3. Para volver atrás, el mismo bloque ofrece **Desarchivar**.
4. Verificá en el **Dashboard**: el perfil sigue en *Por perfil*, marcado como `archivado`, con sus visitas.

**Resultado esperado:** `ejemplo-archivado` responde 404 por su link, incluso con token, pero conserva sus 14 visitas en el dashboard.

**Errores típicos:** Borrar en lugar de archivar elimina las visitas con el perfil (el diálogo lo advierte). Un `PATCH` con `archivedAt` da 400: usá los botones.

**Casos:** TC-22, TC-18

### R4 — Renombrar el slug sin romper los links

1. Abrí el perfil en el constructor → pestaña **Identidad**.
2. Cambiá el **Slug** por el nuevo y **Guardar**.
3. Abrí el slug anterior en el navegador: el sitio resuelve el mismo perfil y corrige la URL solo.

**Resultado esperado:** `/ejemplo-nombre-anterior` responde 200 con el perfil `ejemplo-renombrado`; el sitemap y el `canonical` usan solo el slug nuevo.

**Errores típicos:** `Ya existe un perfil con ese slug` (409) si el nuevo es el de otro perfil o el alias de otro. Volver a un slug anterior propio libera el alias.

**Casos:** TC-24

### R5 — Ajustar el tema y el acento

1. Constructor → pestaña **Diseño** → **Tema base**: elegí un preset. Si ya hiciste ajustes, el panel pregunta antes de perderlos (**Cambiar el tema base**).
2. Ajustá los **Colores** (ocho controles, con su valor hexadecimal), las **Fuentes**, la **Densidad** y los efectos. La vista previa cambia al instante.
3. Para un acento oscuro (por ejemplo `#1A365D`) escribilo en **Acento**: el sitio deriva solo un tono legible para el texto, sin cambiar lo que guardás.
4. **Restablecer** vuelve al preset. **Guardar**.

No hay un color para el borde de los campos: el sitio lo deriva del tema (el borde del tema, oscurecido o aclarado hasta llegar a 3:1 contra los fondos) y no se guarda, así que los campos se ven con cualquier combinación de colores (TC-71).

**Resultado esperado:** Se guarda solo la diferencia contra el preset en `themeOverrides`. En `ejemplo-backend` el texto en acento se lee con contraste de 4,5:1 o más aunque el color de relleno sea oscuro.

**Errores típicos:** Un hexadecimal inválido se marca en el campo y no rompe la vista previa. Cambiar el preset descarta los ajustes: el aviso lo dice.

**Casos:** TC-04, TC-15, TC-34, TC-71

### R6 — Editar el contenido base

1. **Portada**: editá el titular, el resumen, el contacto y la disponibilidad (pestañas ES/EN) y **Guardar portada**.
2. **Experiencias**: **Nueva experiencia** o el lápiz de una existente. Los **Tags** deciden en qué perfiles entra; apagá **Visible en el portafolio** para ocultarla sin borrarla.
3. **Skills**: categorías y skills, con sus **Tags**.
4. **Formación** (educación y certificaciones) y **Proyectos y enlaces**: lo mismo, con **Visible** para ocultar. En cada certificación podés cargar el **Enlace de verificación** (solo `https://`), el **ID de credencial** y cuándo **Vence**: el sitio muestra «Ver credencial» y, si ya venció, «Vencida» (TC-42).
5. Recargá `/`: los cambios se ven al instante, sin correr el seed.

**Resultado esperado:** El cambio aparece en la home y en cada perfil curado que lo incluya. Lo oculto sigue en el panel con la marca *Oculto*.

**Errores típicos:** Mensajes en línea como `La empresa es obligatoria` o `Usá el formato AAAA-MM o AAAA`; ver cada pantalla. **No corras `npm run seed`** sobre una base con contenido editado: lo pisa.

**Casos:** TC-19, TC-20, TC-25, TC-26, TC-27, TC-42

### R7 — Traducir y revisar faltantes

1. Abrí el constructor del perfil (por ejemplo `ejemplo-borrador`) y elegí **EN** en el conmutador de la **Vista previa**.
2. Pestaña **Publicación**: el aviso lista cada campo sin traducir (`Falta 1 traducción en EN`).
3. Completá el inglés donde corresponda (Identidad: pestañas ES/EN de cada campo; contenido base: sus pantallas) y volvé a mirar el aviso.
4. Es solo un aviso: podés guardar y publicar igual; donde falta, el sitio muestra el español.

**Resultado esperado:** En `ejemplo-borrador` el único faltante es `Descripción` del perfil curado. Al completarlo, el aviso pasa a `Sin faltantes de traducción en EN`.

**Errores típicos:** Si el aviso muestra `Comprobando traducciones en EN…` mucho rato, la vista previa no cargó: revisá que el borrador tenga los obligatorios.

**Casos:** TC-17, TC-32, TC-02

### R8 — Imprimir o guardar en PDF

1. Abrí el perfil público (por ejemplo `/ejemplo-backend`).
2. Botón **Imprimir / Guardar PDF** de la barra superior (o **Ctrl+P**).
3. En el diálogo: papel A4 o Letter, sin encabezados ni pies, y destino *Guardar como PDF*.

**Resultado esperado:** Una sola hoja, texto oscuro sobre blanco, sin barra ni selectores, con el pie *Versión completa* y la URL del perfil sin token ni tema. La hoja usa puntos y no cambia con la escala tipográfica fluida de la pantalla (TC-72).

**Errores típicos:** En un perfil protegido el botón no aparece en la pantalla del token. Imprimir no registra una visita.

**Casos:** TC-31, TC-72

### R9 — Leer la analítica

1. **Dashboard** → elegí el **rango** (7, 30, 90 días o un año).
2. Mirá los totales (**Visitas en el rango**, **Perfiles vistos**, **Idiomas**) y **Visitas por día**.
3. En **Por perfil** abrí el constructor o la vista pública con los enlaces de cada fila; el perfil archivado lleva la marca `archivado`.
4. **Por origen** muestra de dónde llegó cada visita según el navegador: `directo`, `linkedin.com`, `google.com`… En producción casi siempre da `directo`, porque el sitio no reenvía el origen.
5. **Por enlace** muestra qué enlace de seguimiento abrió cada persona (con el perfil, el portal y la marca `revocado`) y, al final, **Sin enlace**: las visitas que no llegaron por ninguno.
6. **Por portal** muestra el portal del enlace o del link genérico (`?src=`) y, al final, **Sin portal**. No depende del referrer.
7. **Por tipo** separa *Personas*, *Tus visitas* y *Bots*: solo las de personas suman en el total.

**Resultado esperado:** Con el ejemplo y 30 días: 105 visitas, 5 perfiles vistos, 2 idiomas, y los orígenes directo, linkedin.com, google.com y empleos.example.com. **Por enlace** y **Por portal** quedan con su estado vacío hasta que se envíe un link con código. Las dos tablas llevan el encabezado fijo al desplazarse (en pantallas anchas) y, en el teléfono, se apilan: cada fila es un bloque y cada dato trae su rótulo, sin desplazamiento horizontal (TC-73).

**Errores típicos:** Las visitas de hoy cuentan (defecto D-01 corregido). La vista previa del panel y la carga de otra persona de `/admin` no suman visitas. Tus propias visitas (con la sesión del panel) y las de bots tampoco suman en el total: están en **Por tipo**. Si **Por origen** dice `directo` para todo, es lo esperado: mirá **Por enlace** y **Por portal**.

**Casos:** TC-18, TC-39, TC-41, TC-46, TC-53, TC-73


---

## C. Manual del backoffice por pantalla

Una subsección por pantalla del panel (`/admin`). Las tablas de campos usan la **etiqueta tal como se ve**; la columna *Mensaje* cita el texto **literal** del código (`npm run manual:check` lo comprueba contra `frontend/src`). Los ejemplos son del archivo de ejemplo. Cuando una lista está vacía, el estado vacío trae el mismo botón de alta que el encabezado (**Nueva experiencia**, **Nueva categoría**, **Nuevo proyecto**, **Nueva postulación**…), y una dirección del panel que no existe muestra «Esta pantalla no existe» con **Ir al Dashboard** (TC-55).

### B1 — Login

Ruta: `/admin/login`. Entrada al panel. La sesión es una cookie `httpOnly`: el navegador nunca guarda el token y el panel deriva la sesión de `GET /api/auth/me`. `/admin` redirige acá sin sesión y vuelve al destino original tras entrar.

| Campo | Tipo | Obligatorio | Validación | Ejemplo |
|---|---|---|---|---|
| Email | texto (email) | Sí | Formato de email | `capture@example.com` |
| Contraseña | texto (oculto) | Sí | No se valida el formato; la API responde 401 si no coincide | — |

Los dos campos tienen el contorno a la vista con cualquier tema (3:1 o más, derivado del tema; TC-71). El login usa el tema del panel (claro u oscuro, según la preferencia guardada o el sistema; TC-70).

| Mensaje | Cuándo |
|---|---|
| Email o contraseña incorrectos | La API respondió 401. El email escrito se conserva. |
| No pudimos contactar al servidor. Intentá de nuevo. | Cualquier otro error (red caída, API apagada). |

**Acciones y avisos:** El login está limitado a 5 intentos por minuto y por IP (429 con `Retry-After`). Ya dentro, el menú **Cuenta** de la barra superior muestra el nombre y el email del administrador conectado y ofrece **Cuenta y contraseña** (B14) y **Cerrar sesión** (TC-55).

**Cuando la sesión vence con el panel abierto (TC-59):** no te saca de la pantalla. Aparece el cuadro **Tu sesión venció**, con tu email (solo lectura) y la contraseña con el foco: **Volver a entrar** abre una sesión nueva sin desmontar la pantalla (lo que escribiste en un formulario queda como estaba) y **Ir al login** te lleva a `/admin/login` y de vuelta a donde estabas. **Escape** y un clic afuera no lo cierran; **Cancelar** solo aparece cuando lo abriste vos con **Renovar sesión**. Desde 5 minutos antes del vencimiento una franja avisa «Tu sesión vence a las HH:MM. Guardá tus cambios o renovala.» con **Renovar sesión**; no hay cuenta regresiva y **no hay renovación sin contraseña**: nada extiende la sesión por detrás. Mientras el cuadro está abierto, los guardados con **PATCH** o **PUT** (un perfil, la Portada, una credencial) esperan y se reenvían **una sola vez** al volver a entrar; los **POST** y los **DELETE** (crear un enlace, borrar una experiencia) **no** se reenvían: la franja dice «1 acción no se completó: volvé a hacerla» y se repite a mano. Si entrás con otra cuenta, el panel vuelve al Dashboard. El cuadro comparte con el login el límite de 5 intentos por minuto y por IP: con muchos fallos muestra «Demasiados intentos. Probá de nuevo en unos minutos.». Si otra pestaña ya volvió a entrar, el cuadro se cierra solo al volver a esta.

Para la guía y las capturas se usa un administrador de prueba (`npm run admin:bootstrap` con una contraseña aleatoria de la sesión). Una vez dentro, la contraseña se cambia desde **Cuenta** (B14); si se perdió, `npm run admin:bootstrap` es la recuperación.

![Login del backoffice](manual/tc11-login.jpg)

![Error de credenciales](manual/tc11-login-error.jpg)

### B2 — Dashboard

Ruta: `/admin`. Visitas de las vistas públicas. Rango: 7, 30 (por defecto), 90 días o el último año; el elegido vive en la URL como `?dias=7`, `?dias=30`, `?dias=90` o `?dias=365`, así que recargar o compartir el enlace lo conserva (un valor desconocido vuelve a 30 días sin reescribir la URL). **Perfil** (`?perfil=<id>`) limita todo el Dashboard a un solo perfil y conserva `?dias=`: una franja «Mostrando solo <slug>» ofrece **Editar**, **Ver** (si no está archivado) y **Quitar filtro**, no se muestran la tarjeta «Perfiles vistos» ni **Por perfil**, y un id que no existe se lee como «Todos los perfiles» sin reescribir la URL (TC-66). Totales (de **personas**, con la comparación con el período anterior), **Visitas por día**, **Por perfil** (con enlaces al constructor y a la vista pública, la marca `archivado` y **Solo este**), **Por idioma**, **Por origen** (con la aclaración de que casi siempre da `directo`), **Por enlace** (etiqueta, perfil, portal, marca `revocado` y visitas, más una fila final **Sin enlace**), **Por portal** (con una fila final **Sin portal**) y **Por tipo** (*Personas*, *Tus visitas* y *Bots*, con la aclaración de que solo las de personas suman). Sobre los totales hay una franja con las postulaciones activas por estado y el enlace **Ver postulaciones** (B15); muestra el estado de hoy y no cambia con el rango.

| Campo | Tipo | Obligatorio | Validación | Ejemplo |
|---|---|---|---|---|
| Rango | selector | Sí (30 días por defecto) | 7, 30, 90 días o último año; se refleja en `?dias=` | Últimos 30 días |
| Perfil | selector | No (Todos los perfiles por defecto) | Los perfiles no archivados por slug y después los archivados «<slug> (archivado)»; se refleja en `?perfil=<id>` y «Todos los perfiles» borra el parámetro | `ejemplo-backend` |

| Mensaje | Cuándo |
|---|---|
| Todavía no hay visitas | No hay visitas en el rango elegido; el texto de apoyo es «Cuando alguien abra un perfil curado en el rango elegido, aparecerá acá.» |
| Este perfil no tuvo visitas de personas en el rango. | Con un perfil elegido y sin visitas de personas en el rango; reemplaza a «Todavía no hay visitas». |
| Ese perfil ya no existe. | El perfil elegido se borró mientras se miraba (la API respondió 404); **Ver todos los perfiles** quita `?perfil=`. |

**Acciones y avisos:** Solo lectura. Las visitas se registran en la ruta pública, no en la vista previa del panel. **Comparación con el período anterior:** bajo «Visitas en el rango», una línea con la diferencia y el total del período anterior de la misma longitud, con el mismo perfil y solo visitas de personas: «+4 frente a los 30 días anteriores (8)», «−2 frente a los 7 días anteriores (5)», «Igual que los 90 días anteriores (6)», «+15 frente al año anterior (25)» o «Sin visitas de personas en los 30 días anteriores» cuando el anterior es 0. Sin porcentajes: con pocas visitas exageran. **Solo este**, en cada fila de **Por perfil**, lleva a `?perfil=<id>`; si la lista de perfiles falla, el selector queda deshabilitado y el Dashboard muestra todo. Si el rango solo tiene visitas propias o de bots, el estado vacío convive con la tabla **Por tipo**; con los tres tipos en cero, aparece solo el estado vacío. **Por enlace** y **Por portal** cuentan solo visitas de personas; sin ninguna atribuida muestran un texto que manda a la pestaña **Publicación** en lugar de una tabla de ceros. Con filas, cada una de las dos tablas es una región desplazable con nombre (**Visitas por enlace**, **Visitas por portal**) que se alcanza con Tab y se recorre con las flechas, también en el celular (TC-53).

**Jerarquía (TC-70):** arriba, la región **Avisos** (integraciones, IA y postulaciones activas) y **Para hacer hoy**, solo si hay algo; después las tres cifras clave (**Visitas**, **Perfiles vistos** y **Visitas atribuidas**, la suma de las visitas por enlace de seguimiento); las tablas **Por enlace** y **Por portal**; la serie (por día, y por semana ISO con más de 45 días de rango, con barras de color de marca), **Por perfil** con barras proporcionales y, bajo **Detalle**, **Por origen**, **Por idioma** y **Por tipo**. «¿Cómo se cuenta?» queda plegado. Ya no hay pestañas.

Con el ejemplo y 30 días: 105 visitas de personas, 5 perfiles vistos y 2 idiomas; con `?perfil=` en `ejemplo-backend`, 26 visitas de personas y 2 idiomas (las cifras del día del seed).

![Dashboard de analítica](manual/tc18-dashboard.jpg)

![Dashboard de un solo perfil](manual/tc66-dashboard-perfil.jpg)

### B3 — Portada (con Idiomas)

Ruta: `/admin/portada`. El perfil base: lo primero que se lee en todos los links. **Identidad y contacto**, **Disponibilidad**, una **Vista previa** del hero (la resuelve el backend, con el mismo mapper de la ruta pública) e **Idiomas**. El `PUT` de la Portada **reemplaza todo el perfil**: guardá siempre desde esta pantalla, no editando campos sueltos por la API.

| Campo | Tipo | Obligatorio | Validación | Ejemplo |
|---|---|---|---|---|
| Nombre completo | texto | Sí | No vacío | `Alex Rivera Duarte` |
| Titular | ES/EN | Sí (ES) | Español obligatorio | `Ingeniera de Software Senior · …` |
| Resumen | ES/EN | Sí (ES) | Español obligatorio | `Ingeniera de software con más de diez años…` |
| Email | texto | Sí | Formato de email | `alex.rivera@example.com` |
| Teléfono | texto | No | — | `+1 555 0142` |
| Ubicación | texto | Sí | No vacío | `Ciudad Ejemplo, Ejemplandia` |
| Huso horario | texto | No | — | `UTC-03:00` |
| Años de experiencia | entero | Sí | Entero mayor o igual a 0 | `11` |
| Fecha de inicio / Modalidad / Tipo de contrato | ES/EN | No | — | `A convenir` · `Remoto / Híbrido` |
| Idioma · Nombre / Nombre mostrado / Nivel / Detalle | texto / ES/EN | Nombre y Nivel (ES) | El español del nivel es obligatorio | `Inglés` · `Avanzado (C1)` / `Advanced (C1)` |

| Mensaje | Cuándo |
|---|---|
| El nombre es obligatorio | Nombre completo vacío. |
| El titular en español es obligatorio | Titular sin español. |
| El resumen en español es obligatorio | Resumen sin español. |
| El email no es válido | Email con formato inválido. |
| La ubicación es obligatoria | Ubicación vacía. |
| Los años deben ser un entero mayor o igual a 0 | Años de experiencia negativos o con decimales. |
| El nombre y el nivel son obligatorios | Diálogo de idioma sin nombre o sin nivel. |

**Acciones y avisos:** **Guardar portada** vive en una barra fija al pie de la ventana (TC-56): habilitado solo con cambios, con «Cambios sin guardar» a su izquierda, y los avisos de guardado aparecen por encima de la barra. Borrar un idioma pide confirmación: «Se borrará "…" del perfil base y de todos los links.» Salir con cambios abre **Tenés cambios sin guardar** (TC-29); cambiar el idioma de la vista previa no cuenta como cambio. **Ctrl/Cmd+S** guarda la Portada cuando tiene cambios (sin cambios no hace nada y el navegador tampoco abre su «Guardar como»); con el diálogo de idioma abierto, guarda el diálogo y no la Portada (TC-58).

El titular base lo usan la home y todo perfil curado sin titular propio.

![Portada con la vista previa del hero](manual/tc25-portada.jpg)

![Diálogo de idioma con el nivel en ES y EN](manual/bo-portada-idioma.jpg)

### B4 — Experiencias

Ruta: `/admin/experiencias`. Lista cronológica con empresa, período, tags y orden; las ocultas se atenúan y llevan la marca *Oculta*. Una leyenda lo dice: «El portafolio ordena las experiencias por fecha de inicio, de la más reciente a la más antigua. Mover solo cambia el orden entre las que empiezan el mismo mes.» Cada fila trae un interruptor **Visible en el portafolio** que oculta o muestra la experiencia al instante (un `PATCH` con solo `visible`, sin abrir el diálogo) y, solo cuando hay dos o más experiencias que empiezan el mismo mes, **Mover** (TC-60). Con una búsqueda o un filtro de **Mostrar** activos no hay **Mover** y un texto pide «Limpiá la búsqueda y los filtros para reordenar»; con una fila que sale del filtro al ocultarla, el foco pasa al interruptor de la siguiente. **Nueva experiencia** y el lápiz abren el formulario en un diálogo. Los botones de solo ícono (lápiz y «Más») muestran su nombre en un globo al recibir foco o al pasar el puntero (TC-56). **Borrar** está en el menú **Más acciones de …** de cada fila y abre una confirmación destructiva: ícono de advertencia, botón rojo y el foco en **Cancelar**, con un bloque que dice qué perfiles curados eligen la experiencia a mano («Ningún perfil curado elige esta experiencia a mano.» si ninguno) y **Ocultar en su lugar** si está visible (TC-61); la insignia *Actual* lleva un ícono. La barra **Buscar experiencias** (`?q=`) busca por empresa, rol (ES y EN), tags y tecnologías sin distinguir mayúsculas ni tildes, y **Mostrar** (`?estado=todas|visibles|ocultas`) deja ver solo las visibles o las ocultas; el orden cronológico no cambia y el conteo dice «Mostrando 1 de 6 experiencias» (TC-57). **Ctrl/Cmd+S** guarda el diálogo abierto cuando tiene cambios y no hace nada si no los tiene; el aviso de cambios sin guardar no cambia (TC-58). El campo **Tags** sugiere los tags que ya existen en experiencias, skills, proyectos, repositorios y en los `filterTags` de los perfiles no archivados (change `add-tag-autocomplete`): al escribir se abre una lista de hasta 8 opciones, sin distinguir mayúsculas ni tildes, con los que empiezan igual primero. Las flechas mueven la opción activa, **Enter** agrega la activa (o lo escrito, reusando el tag que ya existe aunque cambie la mayúscula), **Tab** cierra la lista sin agregar y **Escape** cierra solo la lista (el segundo Escape cierra el diálogo). Lo que no existe se ofrece al final como «Agregar "x" — tag nuevo: no lo usa ningún perfil» y un tag que ningún perfil curado filtra dice «ningún perfil lo filtra»; el texto escrito y no agregado no se guarda (TC-64).

| Campo | Tipo | Obligatorio | Validación | Ejemplo |
|---|---|---|---|---|
| Empresa | texto | Sí | No vacío | `Cobalto Ejemplo` |
| Ubicación | texto | Sí | No vacío | `Ciudad Ejemplo · Remoto` |
| Rol | ES/EN | Sí (ES) | Español obligatorio | `Tech Lead Backend` |
| Inicio | mes (AAAA-MM) | Sí | No vacío | `2025-02` |
| Fin | mes | No | Vacío si es **Actual** | `2025-01` |
| Actual | interruptor | No | Implica Fin vacío | activado |
| Orden | entero | No | Mayor o igual a 0; desempata el mismo inicio | `0` |
| Visible en el portafolio | interruptor | No (activado) | Apagado: no sale en ningún perfil, ni forzado con `includeIds` | Terracota Demo: apagado |
| Resumen | ES/EN | Sí (ES) | Español obligatorio | `Liderazgo técnico de un equipo…` |
| Logros (es) / Logros (en) | lista de textos | No | Un renglón por logro | `Definí los estándares…` |
| Tecnologías / Sector | chips | No | Texto libre | `React` · `fintech` |
| Tags | chips con sugerencias | No | Los **tags** alimentan `filterTags`; sugiere los existentes (TC-64) | `java` · `spring-boot` |

| Mensaje | Cuándo |
|---|---|
| La empresa es obligatoria | Empresa vacía. |
| El rol en español es obligatorio | Rol sin español. |
| La fecha de inicio es obligatoria | Inicio vacío. |
| La ubicación es obligatoria | Ubicación vacía. |
| El resumen en español es obligatorio | Resumen sin español. |
| Ningún resultado | La búsqueda y los filtros no dejan ninguna fila (la API sí devolvió ítems). **Limpiar filtros** quita `q` y el filtro de la lista y conserva los demás parámetros. |

**Acciones y avisos:** Borrar pide confirmación: «Se borrará "rol" en empresa. Esta acción no se puede deshacer.», seguida de qué perfiles la incluyen o la excluyen a mano (TC-61); al confirmar, el foco pasa al **Más** de la fila siguiente. Cerrar el diálogo con cambios abre **Tenés cambios sin guardar** (TC-30).

El formulario expone **Logros (es)** y **Logros (en)**. La traducción al inglés es opcional: si falta, la vista en inglés muestra el español.

![Lista de experiencias](manual/tc19a-experiencias.jpg)

![Formulario de experiencia](manual/tc19b-formulario.jpg)

![Errores de validación al guardar vacío](manual/bo-experiencia-errores.jpg)

### B5 — Skills

Ruta: `/admin/skills`. Las skills viven dentro de categorías. **Mover** está en el encabezado de cada categoría y en cada skill (las flechas izquierda y derecha mueven una skill dentro de su categoría); no hay interruptor de visibilidad, y con una búsqueda activa no hay **Mover** (TC-60). **Nueva categoría** (nombre ES/EN y orden) y, dentro de cada una, **Nueva skill** (nombre, tags y orden). Una skill se mueve de categoría editándola: el diálogo trae un selector **Categoría** con la actual y las demás, ordenadas por nombre; la skill aparece bajo la otra tarjeta al guardar y conserva su orden. También se elige la categoría al crear una skill. Los botones de lápiz y «Más» muestran su nombre en un globo y **Borrar**, que vive en **Más acciones de …** (en la categoría y en cada skill), pide una confirmación destructiva con el impacto sobre los perfiles curados (TC-56, TC-61): el botón de la categoría dice «Borrar categoría y sus N skills». La barra **Buscar skills** (`?q=`) filtra por **nombre de skill**, el mismo criterio que la pestaña Selección del constructor: las categorías sin coincidencias se ocultan y las que quedan conservan sus acciones y el conteo de todas sus skills (TC-57). **Ctrl/Cmd+S** guarda el diálogo abierto cuando tiene cambios y no hace nada si no los tiene; el aviso de cambios sin guardar no cambia (TC-58). El campo **Tags** sugiere los tags existentes y marca los que ningún perfil filtra, igual que en B4 (TC-64).

| Campo | Tipo | Obligatorio | Validación | Ejemplo |
|---|---|---|---|---|
| Categoría · Nombre | ES/EN | Sí (ES) | Español obligatorio | `Lenguajes` / `Languages` |
| Categoría · Orden | entero | No | Entero mayor o igual a 0 | `0` |
| Skill · Categoría | selector | Sí | Una de las categorías existentes; cambiarla mueve la skill | `Backend` |
| Skill · Nombre | texto | Sí | No vacío | `Spring Boot` |
| Skill · Tags | chips con sugerencias | No | Deciden en qué perfiles aparece; sugiere los existentes (TC-64) | `java` · `spring-boot` |
| Skill · Orden | entero | No | Entero mayor o igual a 0 | `0` |

| Mensaje | Cuándo |
|---|---|
| El nombre en español es obligatorio | Categoría sin nombre en español. |
| El nombre es obligatorio | Skill sin nombre. |
| El orden debe ser un entero | Orden vacío o con decimales. |
| El orden no puede ser negativo | Orden menor que 0. |
| Ningún resultado | La búsqueda y los filtros no dejan ninguna fila (la API sí devolvió ítems). **Limpiar filtros** quita `q` y el filtro de la lista y conserva los demás parámetros. |

**Acciones y avisos:** **Guardar** valida al pulsarlo: con errores no sale ninguna petición, el campo se marca (`aria-invalid`), su mensaje se lee con el campo y el foco va al primero inválido; el mensaje desaparece al corregirlo. Cambiar la categoría cuenta como cambio al cerrar el diálogo (**Tenés cambios sin guardar**); un espacio al borde del nombre no. Borrar una categoría borra sus skills y el diálogo de confirmación lo dice con la cuenta de skills (*«Se borrará "…" y también sus N skills. Esta acción no se puede deshacer.»*).

Una categoría entra en un perfil si alguna de sus skills comparte un tag con `filterTags`. En el ejemplo, la categoría *Backend* usa skills `{ name, tags }` y *Lenguajes* un tag por categoría.

![Skills por categoría](manual/tc20-skills.jpg)

![Diálogo de skill con sus tags](manual/bo-skills-dialogo.jpg)

### B6 — Formación

Ruta: `/admin/formacion`. Dos listas, **Educación** y **Certificaciones**, con el mismo patrón de lista y diálogo. Desmarcar **Visible en el sitio** oculta un ítem sin borrarlo; el interruptor **Visible en el portafolio** de cada fila hace lo mismo sin abrir el diálogo, y **Mover** reordena la lista con el teclado o el mouse (TC-60). **Borrar** está en **Más acciones de …** y dice qué perfiles curados usan el ítem a mano (TC-61). **Ctrl/Cmd+S** guarda el diálogo abierto cuando tiene cambios y no hace nada si no los tiene; el aviso de cambios sin guardar no cambia (TC-58).

| Campo | Tipo | Obligatorio | Validación | Ejemplo |
|---|---|---|---|---|
| Título | ES/EN | Sí (ES) | Español obligatorio | `Maestría en Ingeniería de Software` |
| Institución | texto | Sí | No vacío | `Universidad Ejemplo` |
| Inicio | AAAA-MM o AAAA | Sí | Formato AAAA-MM o AAAA | `2010` |
| Fin | AAAA-MM o AAAA | No | No anterior al inicio; vacío si está **En curso** | `2014` |
| En curso | interruptor | No | Excluye la fecha de fin | activado en la maestría |
| Certificación · Nombre | ES/EN | Sí (ES) | Español obligatorio | `Arquitecto de Soluciones en la Nube` |
| Certificación · Emisor | texto | Sí | No vacío | `Consorcio Cloud Ejemplo` |
| Certificación · Año | AAAA | No | Cuatro dígitos | `2023` (vacío en *Liderazgo técnico…*) |
| Certificación · Enlace de verificación | URL | No | Solo `https://`, hasta 2048 caracteres; vacío la quita | `https://example.org/credenciales/arquitecto-nube-2023` |
| Certificación · ID de credencial | texto | No | Hasta 100 caracteres | `EJ-2023-0042` |
| Certificación · Vence | AAAA-MM o AAAA | No | No anterior al año de la certificación; vacío si no vence | `2029-06` |
| Orden / Visible en el sitio | entero / interruptor | No | Orden mayor o igual a 0 | `0` · activado |

| Mensaje | Cuándo |
|---|---|
| El título en español es obligatorio | Formación sin título en español. |
| La institución es obligatoria | Institución vacía. |
| La fecha de inicio es obligatoria | Inicio vacío. |
| Usá el formato AAAA-MM o AAAA | Fecha de inicio, de fin o vencimiento con otro formato. |
| Una formación en curso no lleva fecha de fin | En curso con fecha de fin. |
| La fecha de fin no puede ser anterior al inicio | Fin anterior al inicio. |
| El nombre en español es obligatorio | Certificación sin nombre en español. |
| El emisor es obligatorio | Emisor vacío. |
| Usá el formato AAAA | Año de una certificación con otro formato (por ejemplo `20x`). |
| Usá una URL completa que empiece con https:// | Enlace de verificación con `http://`, sin protocolo, sin dominio o de más de 2048 caracteres. |
| El ID de credencial admite hasta 100 caracteres | ID de credencial más largo. |
| El vencimiento no puede ser anterior al año | **Vence** en un año anterior al **Año** de la certificación. |
| El orden no puede ser negativo | Orden menor que 0. |

**Acciones y avisos:** Borrar pide confirmación. Los ocultos siguen en el panel con la marca *Oculto*. El sitio no consulta al emisor ni comprueba que el enlace funcione: abrilo después de cargarlo (TC-42).

![Formación en el panel](manual/tc26-formacion.jpg)

![Certificación con los campos de credencial y el error de enlace](manual/bo-formacion-certificacion.jpg)

### B7 — Proyectos y enlaces

Ruta: `/admin/proyectos`. Proyectos destacados, repositorios de GitHub y enlaces sociales, en tres bloques, cada fila con su interruptor **Visible en el portafolio**, **Mover** (TC-60) y un menú **Más acciones de …** con **Borrar** y el impacto sobre los perfiles curados (TC-61); la página se titula «Proyectos, repositorios y enlaces» (el ítem del menú sigue diciendo **Proyectos**). Un proyecto o un repositorio con **tags** que coincidan con los `filterTags` de un perfil aparece en él; el proyecto con su **URL** como enlace y el repositorio con el nombre enlazado a GitHub. **Ctrl/Cmd+S** guarda el diálogo abierto cuando tiene cambios y no hace nada si no los tiene; el aviso de cambios sin guardar no cambia (TC-58). El campo **Tags** sugiere los tags existentes y marca los que ningún perfil filtra, igual que en B4 (TC-64).

| Campo | Tipo | Obligatorio | Validación | Ejemplo |
|---|---|---|---|---|
| Proyecto · Nombre | texto | Sí | No vacío | `Plataforma de Reservas` |
| Proyecto · Período | texto | Sí | No vacío | `2024` |
| Proyecto · Rol / Resumen | ES/EN | Sí (ES) | Español obligatorio | `Arquitecta y líder técnica` |
| Proyecto · URL | texto | No | Absoluta, con http:// o https:// | `https://reservas.example.com` |
| Proyecto · Tecnologías | chips | No | Texto libre | `NestJS` |
| Proyecto · Tags | chips con sugerencias | No | Los tags alimentan `filterTags`; sugiere los existentes (TC-64) | `java` · `microservices` |
| Proyecto · Orden / Visible en el portafolio | entero / interruptor | No | Orden entero mayor o igual a 0 | `0` · activado |
| Repositorio · URL de GitHub | texto | Sí | Exactamente `https://github.com/<usuario>/<repositorio>`; no se repite el mismo `usuario/repositorio` | `https://github.com/portafolio-ejemplo-ficticio/reservas-api` |
| Repositorio · Nombre | texto | Sí | 1 a 100 caracteres; al salir de la URL se propone el nombre del repositorio | `reservas-api` |
| Repositorio · Lenguaje | texto | No | Hasta 40 caracteres | `Java` |
| Repositorio · Descripción | ES/EN | Sí (ES) | Español obligatorio | `API de reservas con Spring Boot…` |
| Repositorio · Tecnologías | chips | No | Texto libre | `Spring Boot` |
| Repositorio · Tags | chips con sugerencias | No | Los tags alimentan `filterTags`; sugiere los existentes (TC-64) | `java` · `microservices` |
| Repositorio · Orden / Visible en el sitio | entero / interruptor | No | Orden entero mayor o igual a 0 | `0` · activado |
| Enlace · Plataforma | texto | Sí | Solo minúsculas, dígitos y guiones | `github` |
| Enlace · Usuario | texto | Sí | No vacío | `alexrivera-ejemplo` |
| Enlace · URL | texto | Sí | Absoluta, con http:// o https:// | `https://github.example.com/alexrivera-ejemplo` |
| Enlace · Etiqueta / Descripción | ES/EN | Etiqueta sí (ES) | La descripción en inglés exige la del español | `Código y proyectos abiertos` |
| Enlace · Estadísticas (JSON) | objeto JSON | No | Un objeto, no un array ni un texto | `{ "repos": 42 }` |
| Enlace · Destacado / Visible en el portafolio | interruptores | No | — | GitHub destacado |

| Mensaje | Cuándo |
|---|---|
| El nombre es obligatorio | Proyecto sin nombre. |
| El período es obligatorio | Proyecto sin período. |
| El rol en español es obligatorio | Proyecto sin rol en español. |
| El resumen en español es obligatorio | Proyecto sin resumen en español. |
| Usá una URL absoluta que empiece con http:// o https:// | URL del proyecto o del enlace sin esquema. |
| La URL tiene que ser https://github.com/<usuario>/<repositorio> | URL de un repositorio de otro host o fuera de forma (barra final, `.git`, `www.`, query). |
| Ese repositorio ya está cargado | El mismo `usuario/repositorio` ya existe (el servidor responde 409); el mensaje sale en el campo URL y se va al editarla. |
| La descripción en español es obligatoria | Repositorio sin descripción en español. |
| El nombre admite hasta 100 caracteres | Nombre de repositorio demasiado largo. |
| El lenguaje admite hasta 40 caracteres | Lenguaje demasiado largo. |
| La plataforma es obligatoria | Enlace sin plataforma. |
| Solo minúsculas, dígitos y guiones (por ejemplo, github) | Plataforma con mayúsculas, espacios u otros símbolos. |
| El usuario es obligatorio | Enlace sin usuario. |
| La URL es obligatoria | Enlace sin URL. |
| La etiqueta en español es obligatoria | Enlace sin etiqueta en español. |
| Si cargás la traducción, completá también la descripción en español | Descripción solo en inglés. |
| Las estadísticas deben ser un objeto JSON, por ejemplo {"repos": 67} | Estadísticas con un JSON que no es un objeto o con JSON roto. |
| El orden debe ser un entero | Orden con decimales. |
| Sin verificar | Repositorio que todavía no se sincronizó con GitHub, o cuya URL cambió desde la última sincronización (el servidor ya no publica la evidencia vieja). |
| No encontrado en GitHub | GitHub respondió 404 o 410 al verificarlo. |
| GitHub no da acceso | GitHub respondió 403 (que no es un límite de peticiones) o 451. |
| Privado: no se publica | GitHub informó `private: true`: no se guarda ni se publica nada de su cuerpo. |
| La última sincronización con GitHub falló | Aviso al tope del bloque Repositorios destacados, con el último error, «Se siguen mostrando los datos verificados por última vez.» y el enlace **Ver integraciones**. Solo sale si el proveedor `github` está habilitado. |

**Verificación contra GitHub** (change `add-github-code-evidence`). Bajo el enlace de cada repositorio hay una insignia de texto (con ícono, no depende del color): «Verificado el {fecha}», «Sin verificar» (con la pista «Se verifica en la próxima sincronización o con «Sincronizar ahora» en Integraciones.»), «No encontrado en GitHub», «GitHub no da acceso» o «Privado: no se publica». Si GitHub lo movió o lo renombró, además dice «GitHub lo movió a {usuario/repositorio}: actualizá la URL»: la URL curada nunca se cambia sola. En el diálogo de edición, bajo **Descripción**, aparece «Descripción en GitHub: …» (solo lectura, como referencia para curar la tuya) y, si **Lenguaje** está vacío, su placeholder dice «De GitHub: {lenguaje}»: el lenguaje que escribas manda; vacío, se usa el de GitHub. Las stars, los lenguajes con porcentaje, los topics, el último push y el archivado **no se editan acá**: los trae la sincronización (B18). El aviso del bloque no suma ningún ítem a la barra del panel.

**Acciones y avisos:** Borrar pide confirmación («Se borrará "…". Esta acción no se puede deshacer.» para un proyecto; para un repositorio aclara que el de GitHub no se toca y, si tiene evidencia de GitHub, que también se borra). Un JSON inválido en estadísticas cuenta como cambio y bloquea el envío. Los repositorios ocultos se marcan con la insignia **Oculto**; el diálogo de un repositorio avisa de los cambios sin guardar como los demás. Con menos de 2 repositorios la sección no se muestra en ningún perfil: el bloque vacío lo recuerda.

![Proyectos y enlaces sociales](manual/tc27-proyectos.jpg)

![Bloque Repositorios destacados](manual/tc50-repositorios.jpg)

![Bloque Repositorios con la insignia «Verificado el» en cada repositorio](manual/tc52-panel.jpg)

![Repositorio con una URL que no es de GitHub](manual/tc50-repositorio-dialogo.jpg)

![Enlace social con estadísticas inválidas](manual/bo-enlace-stats.jpg)

### B8 — Perfiles

Ruta: `/admin/perfiles`. Lista de perfiles curados con su slug, visibilidad, taxonomía y visitas, y las marcas `Archivado` y `No enumerado`. Cada perfil no archivado lleva su **semáforo de salud** (change `add-curated-profile-health`): **Listo**, **Con avisos** o **Con errores**, con ícono y texto además del color; es un enlace a la pestaña **Publicación** de su ficha y su nombre accesible dice «Salud de {slug}: Con avisos, 1 aviso». **Listo** significa que no hay errores ni avisos (las sugerencias no cambian el nivel); los archivados no se pintan. Sale de una sola petición para toda la lista y, si falla, las filas quedan sin semáforo y sin ningún aviso (TC-65). Por fila: abrir en el portafolio y editar a la vista, y **Duplicar** y **Borrar** en el menú **Más acciones de …** (TC-61). Por defecto la lista **oculta los archivados**: **Mostrar** (`?estado=activos|archivados|todos`) los trae, y el conteo («Mostrando 8 de 9 perfiles») avisa que hay alguno fuera de la vista. **Buscar perfiles** (`?q=`) mira título (ES y EN), slug, tipo de rol y tecnología destacada, y el interruptor **Agrupar por tipo de rol** (`?agrupar=rol`) separa la lista en grupos («Sin tipo de rol» primero, luego en el orden de la API) con un encabezado por grupo (TC-57). **Nuevo perfil** abre el constructor vacío y **Desde una vacante** abre la pantalla B17, que arma un borrador a partir de una vacante.

| Campo | Tipo | Obligatorio | Validación | Ejemplo |
|---|---|---|---|---|
| Acciones por fila | botones | — | Abrir y Editar a la vista; Duplicar y Borrar en «Más» | `ejemplo-backend` |
| Semáforo de salud | enlace con insignia | — | Listo, Con avisos o Con errores; lleva a `?tab=publicacion`; no se pinta en archivados (TC-65) | `ejemplo-dirigido` |

| Mensaje | Cuándo |
|---|---|
| Todavía no hay perfiles curados | La lista está vacía. |
| Ningún resultado | La búsqueda y los filtros no dejan ninguna fila (la API sí devolvió ítems). **Limpiar filtros** quita `q` y el filtro de la lista y conserva los demás parámetros. |

**Acciones y avisos:** **Duplicar** pide confirmar: la copia nace privada y sin enumerar, sin token ni visitas ni archivo, y se abre en el constructor. **Borrar** advierte qué se pierde (las visitas, los enlaces de seguimiento activos y las postulaciones que quedan sin perfil vinculado, omitiendo lo que vale cero) y ofrece **Archivar en su lugar** (TC-61).

Es la entrada al constructor (B9 a B13).

![Lista de perfiles curados](manual/tc12a-perfiles-lista.jpg)

![Diálogo Duplicar perfil curado](manual/tc21-duplicar.jpg)

### B9 — Constructor · Identidad

Ruta: `/admin/perfiles/:id`. Primera de las cuatro pestañas del constructor (**Identidad**, **Selección**, **Diseño**, **Publicación**), con la vista previa en vivo a la derecha. Guardar un perfil nuevo lo crea y deja el constructor abierto sobre él. La pestaña vigente vive en la URL (`?tab=identidad`, `seleccion`, `diseno` o `publicacion`): recargar o compartir el enlace abre la misma pestaña, un valor desconocido abre **Identidad** y cambiar de pestaña no cuenta como cambio del perfil. Un perfil que no existe (borrado o con el enlace mal escrito) muestra «Ese perfil no existe» con **Volver a perfiles**.

| Campo | Tipo | Obligatorio | Validación | Ejemplo |
|---|---|---|---|---|
| Slug | kebab-case | Sí | Minúsculas, números y guiones; es la URL pública | `ejemplo-backend` |
| Título | ES/EN | Sí (ES) | Español obligatorio | `Ingeniera Backend Java` |
| Titular | ES/EN | No | Vacío: el hero usa el del perfil base; con inglés exige el español | `Ingeniera Backend Java · Spring Boot…` |
| Descripción | ES/EN | No | — | `Perfil que filtra por tags…` |
| Tipo de rol | ES/EN | No | Agrupa el menú público | `Backend` |
| Tecnología destacada | texto | No | Etiqueta bajo el título en el menú | `Java` |

| Mensaje | Cuándo |
|---|---|
| El slug es obligatorio | Slug vacío. |
| Usá kebab-case: solo minúsculas, números y guiones | Slug con mayúsculas, espacios u otros símbolos. |
| El título en español es obligatorio | Título sin español. |
| Falta el titular en español | Titular con inglés y sin español. |
| Ya existe un perfil con ese slug | La API respondió 409: el slug es de otro perfil o es el alias de otro. |
| Revisá los campos marcados | Guardar con errores de validación. |

**Acciones y avisos:** Cambiar el slug de un perfil guardado deja el anterior como **alias** (R4). Salir con cambios abre **Tenés cambios sin guardar** (TC-28). El pie de la pantalla es una barra fija con **Volver** (a la izquierda) y **Guardar** (a la derecha): **Guardar** está deshabilitado mientras no haya cambios y, con cambios, la barra dice «Cambios sin guardar». **Ctrl/Cmd+S** hace lo mismo que **Guardar** desde cualquier pestaña y no hace nada sin cambios; un guardado en curso no se repite. Si la sesión venció con cambios sin guardar y elegiste **Ir al login** (B1), al volver a la ficha el aviso «Hay cambios sin guardar de las HH:MM que se interrumpieron porque venció la sesión.» ofrece **Recuperar** (devuelve el borrador, que sigue «sin guardar») o **Descartar**; si el perfil cambió mientras tanto, agrega «El perfil cambió después; si recuperás y guardás, esos cambios se reemplazan.». La copia vive solo en la memoria de la pestaña: no se guarda en `localStorage` ni `sessionStorage`, no se hace si no había cambios y **una recarga o cerrar sesión la borran** (TC-59). Desde 1280 px la vista previa queda fija a la derecha mientras se baja por la pestaña; por debajo de 1280 px un conmutador **Editar / Vista previa** muestra una columna por vez (TC-58).

![Constructor, pestaña Identidad](manual/tc12b-identidad.jpg)

### B10 — Constructor · Selección

Ruta: `/admin/perfiles/:id`. Qué entra en el perfil. Los **Tags de filtrado** son un campo con sugerencias (change `add-tag-autocomplete`): lo escrito que ningún ítem lleva se ofrece como «Agregar "x" — tag nuevo: ningún ítem lo usa», y una sugerencia o un chip elegido dice «ningún ítem lo usa» o «solo en ítems ocultos» si no lo lleva ningún ítem visible (el mismo criterio que la sugerencia de **Revisión**; las skills siempre cuentan como visibles). Debajo sigue la fila de chips con los tags disponibles en los datos, de experiencias, skills, proyectos y repositorios, que se activan con un clic (TC-64). Después vienen cuatro bloques, **Experiencias**, **Skills** (agrupadas por categoría, con un buscador), **Proyectos** y **Repositorios**, y en cada fila los botones **Incluir** y **Excluir**.

| Campo | Tipo | Obligatorio | Validación | Ejemplo |
|---|---|---|---|---|
| Tags de filtrado | chips con sugerencias y marcas | No | Sin tags entran todas las experiencias visibles; una marca avisa si ningún ítem visible lo lleva (TC-64) | `java` · `microservices` |
| Incluir (por experiencia) | botón | No | Fuerza la inclusión; solo de ítems visibles | Brújula Demo en `ejemplo-overrides` |
| Excluir (por experiencia) | botón | No | Fuerza la exclusión; siempre gana | Atlas Demo en `ejemplo-overrides` |
| Buscar skill | texto | No | Filtra las skills por nombre (sin distinguir mayúsculas ni acentos); no busca por categoría y no cambia el perfil | `kot` deja solo Kotlin |
| Incluir (por skill) | botón | No | Fuerza una skill aunque no comparta tags; su categoría aparece con esa skill | React en `ejemplo-overrides` |
| Excluir (por skill) | botón | No | Quita una skill que sí coincide; siempre gana | Kotlin en `ejemplo-overrides` |
| Incluir (por proyecto) | botón | No | Fuerza la inclusión; solo de proyectos visibles | Herramienta Interna de Métricas en `ejemplo-overrides` |
| Excluir (por proyecto) | botón | No | Fuerza la exclusión; siempre gana | Plataforma de Reservas |
| Incluir (por repositorio) | botón | No | Fuerza la inclusión; solo de repositorios visibles | `reservas-api` en `ejemplo-renombrado` |
| Excluir (por repositorio) | botón | No | Fuerza la exclusión; siempre gana | `metricas-dashboard` |
| Oculta / Oculto | insignia | — | Un ítem con `visible: false` lleva la insignia y su **Incluir** está deshabilitado | Terracota Demo, Prototipo en Pausa y `experimento-oculto` |

**Acciones y avisos:** la vista previa se recalcula con cada clic. **Incluir** y **Excluir** se apagan entre sí: pulsar uno en un ítem excluido (o al revés) lo cambia de lado, y pulsarlo de nuevo lo deja sin override. Si un perfil guardado por la API trae el mismo id en los dos arreglos, la fila lo muestra como excluido y dice «Excluida: la exclusión gana sobre la inclusión». El encabezado de cada categoría cuenta las skills forzadas o quitadas («1 excluida»). Las skills se ajustan **de a una**: no hay un botón para incluir o excluir una categoría entera.

Un ítem oculto (experiencia o proyecto con `visible: false`) se lista al final de su bloque con la insignia **Oculta** u **Oculto** y su **Incluir** deshabilitado («Oculta: no entra aunque la incluyas»), salvo que ya esté incluido: así se puede quitar esa inclusión. Si el perfil guarda ids de ítems que ya no existen, la pestaña avisa «1 referencia a un ítem que ya no existe» (o «N referencias a ítems que ya no existen») con el botón **Quitar**, que los saca del borrador; hasta que lo pulses y guardes se conservan y no cambian el resultado. Si alguna de las cuatro listas no carga, ese bloque muestra el error con **Reintentar**, no se informan referencias y **Guardar** no altera los ids. Si el preview resuelve exactamente 1 repositorio, el bloque **Repositorios** avisa «La sección Repositorios se muestra desde 2; este perfil resuelve 1» (en `ejemplo-renombrado`); la pestaña **Publicación** suma al aviso de traducciones la descripción de cada repositorio seleccionado.

Los ítems con `visible: false` nunca entran, ni forzándolos: en `ejemplo-overrides`, Terracota Demo (oculta) no aparece aunque esté en `includeRefs`.

![Constructor, pestaña Selección](manual/tc13-seleccion.jpg)

![Constructor, bloques Skills y Proyectos](manual/tc43-overrides.jpg)

### B11 — Constructor · Diseño

Ruta: `/admin/perfiles/:id`. Layout, **Secciones** (un interruptor de visibilidad y las flechas **Subir** y **Bajar** por cada una de las diez, nombradas en español: Encabezado, Estadísticas, Experiencia, Skills, Proyectos, Repositorios, Educación, Certificaciones, Presencia y Contacto; los controles se leen «Mostrar Experiencia», «Subir Experiencia» y «Bajar Experiencia») y el customizador de **Tema**: tema base, ocho colores, fuentes, densidad y efectos. Solo se guardan las diferencias contra el tema base en `themeOverrides`.

| Campo | Tipo | Obligatorio | Validación | Ejemplo |
|---|---|---|---|---|
| Layout | selector | Sí (`classic`) | `classic` o `sidebar` | `sidebar` en `ejemplo-secciones` |
| Secciones · Mostrar / Subir / Bajar | interruptor y flechas | No | Una sección con datos que no figura en el orden va al final | Estadísticas y Presencia ocultas |
| Tema base | selector | Sí | Uno de los cinco presets | `elegant` |
| Colores (8) | hexadecimal | No | Hexadecimal válido; uno inválido se marca y no rompe la vista previa | Acento `#1A365D` |
| Fuente del cuerpo / Fuente de títulos | selector | No | — | `Georgia` en `ejemplo-secciones` |
| Densidad | selector | No | Compacta, Cómoda o Amplia | Cómoda |
| Restablecer | botón | — | Vuelve al preset y descarta los ajustes | — |

| Mensaje | Cuándo |
|---|---|
| Cambiar el tema base | Título del diálogo al elegir otro preset con ajustes hechos. |
| Los ajustes de color, tipografía y espaciado que hiciste sobre el tema actual se perderán. | Texto de ese diálogo de confirmación. |

**Acciones y avisos:** Cambiar el tema base pide confirmar si había ajustes. Los colores se aplican como variables `--t-*` solo en el contenedor de la vista previa. **Contraste en vivo (TC-70):** cada color con un par que importa (Texto, Texto tenue, Acento, Acento 2 y Borde) muestra una insignia (**AA**, **Bajo**, **Se ajusta en texto** o **Decorativo**) con la razón medida y contra qué fondo; es un aviso, no impide guardar. La lista de fuentes es la del tema (Inter, las alojadas en el sitio y Georgia; TC-74) y el **Radio de bordes** es un selector en rem (0, 0.25, 0.5, 0.75, 1 y 1.5), con «Actual: 16px» para un valor guardado que no está en la lista.

Ver R5 (Ajustar el tema y el acento).

![Constructor, pestaña Diseño con las secciones](manual/tc14-secciones.jpg)

![Customizador de tema](manual/tc15-tema.jpg)

![Pestaña Diseño completa](manual/bo-constructor-diseno.jpg)

### B12 — Constructor · Publicación

Ruta: `/admin/perfiles/:id`. Los tres ejes: **Visibilidad**, **Enumerar en la home y el sitemap** y **Archivado**, más el **Link público** (copiar y abrir), el bloque **Antes de publicar** (la salud del perfil, TC-65), **Descargar JSON Resume**, **Compartir en LinkedIn**, los **Enlaces de seguimiento**, el bloque **Actividad · últimos 30 días** (TC-66), el aviso de faltantes de traducción y, en un perfil que salió de una vacante, la línea «Creado desde la vacante» con un enlace a su análisis (TC-67).

| Campo | Tipo | Obligatorio | Validación | Ejemplo |
|---|---|---|---|---|
| Visibilidad | selector | Sí | Público, Protegido o Privado | Protegido en `ejemplo-protegido` |
| Token de acceso | texto | Sí si es Protegido | No vacío | `ejemplo-token-2026` |
| Enumerar en la home y el sitemap | interruptor | No (activado) | No cambia el acceso: un no enumerado abre por su link | Apagado en `ejemplo-dirigido` |
| Archivado | botón | — | Archivar pide confirmar; Desarchivar es directo | `ejemplo-archivado` |
| Link público | solo lectura | — | Copiar y Abrir; avisa si no resuelve | `/ejemplo-borrador` |
| Descargar JSON Resume | dos enlaces (ES y EN) | — | Solo un perfil guardado, de cualquier visibilidad; baja lo guardado, no el borrador | `ejemplo-backend` |
| Compartir en LinkedIn | botón | — | Solo un perfil guardado, público y no archivado; abre la página de compartir de LinkedIn con el link y su código | `ejemplo-backend` |
| Etiqueta (enlace nuevo) | texto | Sí | De 1 a 80 caracteres; se puede cambiar después | `Cobalto — Laura, RR. HH.` |
| Portal (enlace nuevo) | texto con sugerencias | No | Letras, números y guiones, hasta 32 caracteres; no se cambia después | `linkedin` |
| Link genérico por portal | selector y botón | — | Copia `/{slug}?src=<portal>` sin crear ningún enlace | `indeed` |

| Mensaje | Cuándo |
|---|---|
| Un perfil protegido necesita un token de acceso | Visibilidad Protegido sin token. |
| Guardá el perfil primero para crear enlaces de seguimiento. | Perfil nuevo, sin guardar: todavía no hay enlaces. |
| Guardá el perfil para exportarlo | Perfil nuevo, sin guardar: los enlaces de **Descargar JSON Resume** están deshabilitados. |
| Se exporta la última versión guardada | Hay cambios sin guardar: el JSON sale de lo guardado, no del borrador. |
| Los links no resuelven: un perfil privado responde 404. | Aviso sobre los enlaces de un perfil privado. |
| Los links no resuelven: el perfil está archivado y responde 404. | Aviso sobre los enlaces de un perfil archivado. |
| El perfil es protegido: el link incluiría el token y publicarlo en LinkedIn lo expondría. | Motivo por el que **Compartir en LinkedIn** está deshabilitado en un perfil protegido. |
| Guardá el perfil para revisar su salud. | Perfil nuevo, sin guardar: **Antes de publicar** todavía no tiene qué revisar. |
| Refleja lo último guardado. Guardá para volver a revisar. | Hay cambios sin guardar: la salud sale de lo guardado, no del borrador. |
| No se pudo revisar la salud del perfil. | La consulta falló; **Reintentar** la repite. El resto de la pestaña no cambia. |
| Guardá el perfil para ver su actividad. | Perfil nuevo, sin guardar: **Actividad · últimos 30 días** todavía no tiene qué mostrar y no pide nada. |
| Nadie abrió este perfil en los últimos 30 días. | Ningún visitante de persona en los últimos 30 días; las visitas propias o de bots, si las hay, están en **Por tipo** del Dashboard. |
| No se pudo cargar la actividad del perfil. | La consulta falló; **Reintentar** la repite. El resto de la pestaña no cambia. |
| Revocar enlace de seguimiento | Título del diálogo de **Revocar**. |
| El link sigue abriendo el perfil, pero sus visitas dejan de atribuirse a este enlace. Sus aperturas pasadas se conservan. La revocación no se deshace. | Texto del diálogo de **Revocar**. |
| Este link no resuelve: un perfil privado responde 404. Usalo para borradores. | Aviso bajo el link de un perfil privado. |
| Este link no resuelve: el perfil está archivado y responde 404. | Aviso bajo el link de un perfil archivado. |
| Archivar perfil curado | Título del diálogo de **Archivar**. |
| El link deja de funcionar (responde 404) y el perfil sale del listado y del sitemap. Las visitas se conservan y siguen en el dashboard. Se puede desarchivar. | Texto del diálogo de **Archivar**. |

**Acciones y avisos:** **Archivar** → confirmar. **Desarchivar** vuelve al estado anterior. El aviso de faltantes (`Falta 1 traducción en EN`) vive acá, bajo el link. **Ctrl/Cmd+S** guarda el perfil desde esta pestaña, también con el foco en la etiqueta de un enlace de seguimiento: la etiqueta no se guarda con el atajo sino con su propio botón (TC-58).

**Antes de publicar.** Debajo del link público, el bloque muestra el nivel del perfil (**Listo**, **Con avisos** o **Con errores**), los conteos y, en una línea, las visitas humanas de los últimos 30 días y los enlaces de seguimiento activos. Los hallazgos salen de los mismos que lista **Revisión** (B16), filtrados por lo que este perfil muestra: las referencias huérfanas o en conflicto, los tags sin coincidencias, la falta de experiencias, las visitas y las traducciones faltantes **de los ítems que el perfil incluye**, más dos chequeos que solo existen acá. Se agrupan en **Errores**, **Avisos** y **Sugerencias**, cada uno con **Abrir**, que lleva a la pestaña donde se corrige (Selección, Identidad, Diseño o Publicación). Las traducciones faltantes se agrupan por idioma en un desplegable cerrado («Faltan 3 textos en inglés»). Nunca bloquea nada: **Guardar**, el link y la visibilidad funcionan igual con errores. No se pinta en un perfil archivado (no resuelve y no se revisa). El nivel es el peor entre errores y avisos; las sugerencias no lo cambian. Las **visitas en 30 días** cuentan solo las de personas (no las tuyas ni las de bots), de los 30 días calendario UTC con hoy incluido, la misma ventana que el Dashboard.

| Chequeo de secciones | Severidad | Cuándo |
|---|---|---|
| `section.single-item` | aviso | La sección **Experiencia**, **Skills** o **Proyectos** muestra un solo ítem. |
| `section.empty` | sugerencia | Una sección pedida (en el orden del perfil y no oculta) no se muestra: no tiene ítems, o **Repositorios** tiene uno y necesita dos. |

| Hallazgo | Pestaña a la que lleva **Abrir** |
|---|---|
| Referencia huérfana o en conflicto, tag sin coincidencias, sin experiencias | **Selección** |
| Traducción faltante del título, titular, descripción o tipo de rol | **Identidad** |
| `section.single-item` y `section.empty` | **Diseño** |
| Sin visitas recientes | **Publicación** |
| Cualquier otro | la ficha, sin pestaña |

**Enlaces de seguimiento** (solo con el perfil guardado; usan siempre lo guardado, no el borrador): cada fila muestra la etiqueta (se renombra en el lugar), el portal, las **aperturas** de personas, la última apertura y el estado. **Copiar link** pone en el portapapeles la URL absoluta con `?via=<código>` (con `token` antes si el perfil es protegido). **Revocar** pide confirmar y no se deshace: el link sigue abriendo, pero deja de atribuirse. Las tuyas y las de bots no cuentan como aperturas. **Compartir en LinkedIn** reusa un enlace propio mientras esté activo y solo abre la página de compartir: no publica nada.

**Actividad · últimos 30 días.** Después de los enlaces de seguimiento, para un perfil guardado: las **visitas de personas** de los últimos 30 días con la misma comparación que el Dashboard («+4 frente a los 30 días anteriores (3)»), **Aperturas por enlace** (etiqueta, portal, `revocado` y visitas, más una fila final **Sin enlace**) y **Ver en el Dashboard**, que abre `/admin?perfil=<id>`. Usa la misma consulta que el Dashboard filtrado (`/api/admin/analytics/views` con `profileId`), así que si el Dashboard filtrado se abrió hace menos de 5 minutos no sale una petición nueva. Mira lo **guardado**: los cambios sin guardar no lo mueven. Las aperturas de este bloque son **de los últimos 30 días**; las de **Enlaces de seguimiento** son **de toda la historia del enlace**, por eso pueden diferir. Sin visitas de personas muestra «Nadie abrió este perfil en los últimos 30 días.»; con el perfil sin guardar, «Guardá el perfil para ver su actividad.» y ninguna petición. Es el mismo número que **visitas humanas en 30 días** de **Antes de publicar**.

**Registrar postulación.** Debajo de los enlaces, el botón **Registrar postulación** abre `/admin/postulaciones?nueva=1&perfil={id}` con el diálogo precargado desde este perfil y la casilla del enlace marcada (TC-62). Con el perfil sin guardar está deshabilitado: «Guardá el perfil primero para registrar una postulación.»

![Constructor, pestaña Publicación](manual/tc16-publicacion.jpg)

![Actividad de un perfil en la pestaña Publicación](manual/tc66-actividad.jpg)

![Enlaces de seguimiento en Publicación](manual/tc41-enlaces.jpg)

![Publicación de un perfil archivado](manual/tc22-archivado.jpg)

![Publicación de un perfil no enumerado](manual/tc23-dirigido.jpg)

### B13 — Vista previa

Ruta: `/admin/perfiles/:id`. A la derecha del constructor, con los componentes reales del portafolio. La resuelve el backend con el mismo servicio que la ruta pública, así que no puede divergir y **no persiste ni cuenta visitas**. El conmutador **ES / EN** pide la vista previa en el otro idioma (`?locale=en`); es estado de vista y no se guarda.

| Campo | Tipo | Obligatorio | Validación | Ejemplo |
|---|---|---|---|---|
| Idioma de la vista previa | conmutador ES/EN | — | Vuelve a español al recargar | EN en `ejemplo-borrador` |
| Modo | conmutador de tres opciones | — | `?vista=escritorio` (por defecto), `movil` o `impresion`; un valor desconocido abre Escritorio | Móvil en `ejemplo-backend` |
| Papel | conmutador A4 / Carta | — | Solo en Impresión; `?papel=a4` (por defecto) o `carta` | Carta |

| Mensaje | Cuándo |
|---|---|
| Completá los campos obligatorios para ver la vista previa. | El borrador no es válido y no se pide la vista previa. |

**Acciones y avisos:** La vista previa refleja el borrador sin guardar: tocar el Slug o un tag la recalcula. Con `ejemplo-borrador` en EN, la pestaña Publicación muestra `Falta 1 traducción en EN`. **Modo** cambia cómo se ve el borrador sin volver a pedirlo al servidor: **Escritorio** es el diseño de siempre; **Móvil** lo muestra en un marco de 375 × 812 px (un `iframe` sin dirección, con los estilos del panel copiados), con las secciones de varias columnas apiladas y sin animaciones de entrada, y no pide ninguna ruta pública ni cuenta visitas; **Impresión** muestra la hoja de una página sobre papel **A4** o **Carta**, con las márgenes de 12 mm y la marca «Fin de la página 1». El aviso bajo el conmutador es un **cálculo aproximado**: «Entra en una hoja según un cálculo aproximado.» o «Puede ocupar más de una hoja. Es un cálculo aproximado: el PDF real puede variar.»; la fuente de verdad es `npm run print:check`, que genera el PDF real (TC-31 y TC-58). Cambiar de modo o de papel no se guarda en el perfil ni cuenta como cambio sin guardar; sí vive en la URL, así que recargar abre el mismo modo.

**Proponer traducción** (change `add-ai-translation-assist`). Con la vista previa en **EN** y la IA encendida, el aviso de faltantes muestra el botón **Proponer traducción**; con cambios sin guardar queda deshabilitado con «Guardá los cambios para proponer traducciones». El diálogo estima el costo antes de gastar, pide dos muestras por campo, elige la mejor con un juez que no usa IA (conserva cifras y términos protegidos, largo razonable; si no decide, muestra las dos como empate) y no guarda nada hasta que pulsás **Aplicar**. Un texto con un dato que no puede salir (por ejemplo un email) no se envía. Ver TC-69.

![Vista previa en inglés con un borrador sin guardar](manual/tc17-preview-en.jpg)

![Aviso de faltantes de traducción](manual/tc32-faltantes.jpg)

![Vista previa del perfil en Móvil](manual/tc58-vista-movil.jpg)

![Vista previa del perfil en Impresión](manual/tc58-vista-impresion.jpg)

### B14 — Cuenta

Ruta: `/admin/cuenta`. Se llega desde el menú **Cuenta** de la barra superior, con **Cuenta y contraseña**; el mismo menú tiene **Cerrar sesión**. Muestra el nombre y el email del administrador (solo lectura) y el formulario **Cambiar contraseña**. Al cambiarla se **cierran las sesiones abiertas en otros navegadores y dispositivos**; la sesión que hizo el cambio sigue, porque el servidor le emite una cookie nueva. Esa cookie nueva trae un vencimiento nuevo y el aviso «Tu sesión vence a las…» se reprograma con él (TC-59). Ninguna contraseña ni token toca `localStorage` ni `sessionStorage`.

| Campo | Tipo | Obligatorio | Validación | Ejemplo |
|---|---|---|---|---|
| Contraseña actual | texto (oculto) | Sí | No vacía; hasta 256 caracteres | — |
| Nueva contraseña | texto (oculto) | Sí | De 12 a 256 caracteres (un acento o un emoji cuentan 1) y distinta de la actual; no se recortan espacios | — |
| Repetí la nueva contraseña | texto (oculto) | Sí | Igual a la nueva | — |

| Mensaje | Cuándo |
|---|---|
| Escribí tu contraseña actual | La actual está vacía. |
| Usá al menos 12 caracteres | La nueva tiene menos de 12 caracteres. |
| Usá como máximo 256 caracteres | La actual o la nueva pasan de 256 caracteres. |
| La nueva contraseña tiene que ser distinta de la actual | La nueva es igual a la actual. |
| Las contraseñas no coinciden | La repetición no es igual a la nueva. No sale ninguna petición. |
| La contraseña actual no es correcta | La API respondió 401 y la sesión sigue vigente. |
| La API rechazó la contraseña nueva. Revisá las reglas. | La API respondió 400. |
| Demasiados intentos. Probá de nuevo en unos minutos. | La API respondió 429: 5 intentos por minuto y por IP, con un contador propio (el del login no cuenta). |
| No pudimos contactar al servidor. Intentá de nuevo. | Cualquier otro error. |
| Contraseña actualizada. Se cerraron las sesiones de otros dispositivos. | Aviso de éxito; los tres campos quedan vacíos. |

**Tema del panel (TC-70):** el menú **Cuenta** tiene el grupo **Tema del panel** con **Sistema**, **Claro** y **Oscuro**. **Sistema** sigue `prefers-color-scheme` y borra la cookie; Claro y Oscuro guardan la cookie `admin_theme` (`Path=/admin`, un año). La barra lateral contraída se recuerda igual en `admin_nav`. Nada se guarda en `localStorage`.

**Acciones y avisos:** Si la sesión se revocó (otro dispositivo cambió la contraseña) o venció, la próxima petición del panel da 401 y vuelve al login. Con la sesión abierta en la pantalla, el 401 abre el cuadro **Tu sesión venció** (B1) en lugar de sacarte de ahí; al recargar la página sin sesión, sí va al login. Los `curl` con un `TOKEN` anterior al cambio también dan 401 (ver § 0). Si perdiste la contraseña, la recuperación es `npm run admin:bootstrap` desde la terminal: en producción exige 12 caracteres o más y rechaza la contraseña de ejemplo de `.env.example` (fuera de producción acepta desde 8) y también cierra todas las sesiones.

![Cuenta con el aviso de repetición distinta](manual/bo-cuenta.jpg)

### B15 — Postulaciones

Ruta: `/admin/postulaciones`. Tu seguimiento personal de procesos: a quién te postulaste, en qué estado está y **si abrieron el enlace** que mandaste. Solo existe en el panel: ninguna ruta pública, el sitemap ni el head de un perfil muestran nada de esto. La lista se filtra por **Estado** (**Activas** por defecto, **Todas** o uno) y el filtro vive en la URL (`?estado=interviewing`), no en `localStorage`. **Buscar postulaciones** (`?q=`) filtra en el cliente por empresa o puesto lo que ya devolvió la API para ese estado (sin pedir nada nuevo); el filtro **Estado** es un selector de la misma barra y deja de pisar los demás parámetros de la URL (TC-57). **Exportar CSV** exporta por estado y no tiene en cuenta la búsqueda. Columnas: Empresa y puesto, Estado, Portal, Perfil, Enlace, Seguimiento y Postulada; **Editar** y **Borrar** (con confirmación) por fila. Cada estado se muestra con un ícono delante del texto (TC-56): **Por postular** un círculo, **Postulada** un avión de papel, **En entrevistas** un globo de diálogo, **Oferta** un regalo, **Aceptada** una tilde, **Rechazada** una cruz y **Retirada** una flecha de retorno. **Ctrl/Cmd+S** guarda el diálogo abierto cuando tiene cambios y no hace nada si no los tiene; el aviso de cambios sin guardar no cambia (TC-58).

| Campo | Tipo | Obligatorio | Validación | Ejemplo |
|---|---|---|---|---|
| Empresa | texto | Sí | 1 a 120 caracteres tras recortar | Cobalto Ejemplo |
| Puesto | texto | Sí | 1 a 160 caracteres | Backend Senior |
| URL de la vacante | texto | No | URL absoluta `http://` o `https://`, hasta 2048 caracteres | https://empresa.example/jobs/1 |
| Estado | selector | Sí (*Por postular* por defecto) | Al crear, los siete. Al editar, el actual y los que la API manda en `nextStatuses` (tabla de abajo) | En entrevistas |
| Fecha de postulación | fecha | No | Oculta con *Por postular*. Al elegir otro estado se completa con hoy; no puede ser futura. Vacía, el servidor pone hoy | 2026-11-05 |
| Portal | texto | No | Minúsculas, números y guiones, hasta 32; no empieza con guion. Elegir un enlace con portal completa uno vacío | linkedin |
| Perfil | selector | No | Un perfil curado existente (puede estar archivado) | ejemplo-backend |
| Enlace | selector | No | Solo enlaces `MANUAL` del perfil elegido, activos o revocados; deshabilitado sin perfil. Un enlace solo puede estar en una postulación | Cobalto — Laura, RR. HH. |
| Próxima acción | fecha | No | Solo en estados en curso (se vacía al cerrarse); hasta 365 días adelante; el pasado se admite | 2026-11-12 |
| Notas | texto largo | No | Hasta 5000 caracteres. No guardes datos de contacto de personas | Primera llamada con RR. HH. |
| Idioma de lo enviado | selector | No | Solo al elegir *Postulada* con un perfil y sin versión enviada vigente: **Automático** (el idioma de la vacante si es `es` o `en`; si no, español), **Español** o **English** | English |

**Transiciones de estado** (la tabla vive en el servidor; el selector solo ofrece las válidas y un cambio inválido da 422 sin guardar nada, ni siquiera las notas que se editaron en el mismo guardado):

| Desde | Puede pasar a |
|---|---|
| Por postular | Postulada, Retirada |
| Postulada | En entrevistas, Oferta, Rechazada, Retirada |
| En entrevistas | Oferta, Rechazada, Retirada |
| Oferta | Aceptada, Rechazada, Retirada |
| Aceptada | — (final) |
| Rechazada | Postulada (reabrir) |
| Retirada | Postulada (reabrir) |

| Mensaje | Cuándo |
|---|---|
| Escribí la empresa | La empresa está vacía. |
| Escribí el puesto | El puesto está vacío. |
| Usá como máximo 120 caracteres | La empresa pasa de 120 caracteres. |
| Usá como máximo 160 caracteres | El puesto pasa de 160 caracteres. |
| Usá como máximo 5000 caracteres | Las notas pasan de 5000 caracteres. |
| Usá una URL que empiece con http:// o https:// | La URL de la vacante no empieza con `http://` o `https://`. |
| Usá como máximo 2048 caracteres | La URL de la vacante pasa de 2048 caracteres. |
| Usá solo minúsculas, números y guiones (hasta 32) | El portal tiene otros caracteres o más de 32. |
| La fecha no puede ser futura | La fecha de postulación es posterior a hoy. |
| Elegí una fecha dentro del próximo año | La próxima acción pasa de 365 días adelante. |
| Ese cambio de estado no está permitido. Elegí uno de la lista. | La API respondió 422: otra pestaña cambió el estado antes. El diálogo sigue abierto; recargá la lista. |
| Ese enlace ya está asociado a otra postulación. | La API respondió 409. El diálogo sigue abierto; elegí otro enlace. |
| Postulación creada | Aviso de éxito al crear. |
| Postulación actualizada | Aviso de éxito al editar. |
| Postulación borrada | Aviso de éxito al borrar (pide confirmación antes). |
| No se pudo exportar. Intentá de nuevo. | **Exportar CSV** falló (por ejemplo, un 500). No se descarga ningún archivo. |
| Todavía no registraste postulaciones | No hay ninguna y el filtro es **Todas**. |
| Ningún resultado | La búsqueda y los filtros no dejan ninguna fila (la API sí devolvió ítems). **Limpiar filtros** quita `q` y el filtro de la lista y conserva los demás parámetros. |
| No hay postulaciones con este estado | No hay ninguna con el filtro elegido (**Activas** u otro estado). |
| No encontramos esa vacante: completá los datos a mano. | `?vacante=` apunta a una vacante que no existe (o ya se borró): el diálogo abre vacío. |
| Esa vacante ya no existe. Registrá la postulación sin ella. | La vacante se borró entre que abriste el diálogo y pulsaste **Registrar** (400). |
| Ese perfil ya no existe. Elegí otro. | El perfil se borró en ese lapso (400). |
| No se pudo crear el enlace. Intentá de nuevo. | La API no pudo emitir el enlace de seguimiento (409); la postulación no queda creada y se puede reintentar. |
| Guardamos una copia del perfil tal como está ahora, para comparar después. | Al elegir *Postulada* con un perfil vinculado, junto a **Idioma de lo enviado**. |
| Sin perfil vinculado no se guarda la versión enviada. | Al elegir *Postulada* sin perfil. |
| Sin versión enviada: la postulación no tenía un perfil vinculado al pasar a Postulada. | Una postulación postulada sin versión. |
| No cambió nada desde que lo enviaste. | En **Versión enviada**, cuando el perfil de hoy es igual a lo enviado. |
| El perfil ya no existe: solo se puede ver lo enviado. | En **Versión enviada**, cuando el perfil se borró; **Descargar lo enviado** sigue disponible. |
| No se pudo cargar la versión enviada. Intentá de nuevo. | Falló la lectura; **Reintentar** la repite. |
| Copiamos el enlace al portapapeles. | Aviso de éxito del paso «Listo» (se intenta una sola vez, sola). |
| No se pudo copiar: usá Copiar enlace. | El navegador negó el portapapeles; **Copiar enlace** lo reintenta. |

**En el teléfono (TC-70):** la tabla se apila: cada fila es un bloque con el rótulo de cada dato y no hay desplazamiento horizontal. Con ancho de escritorio vuelve a ser una tabla.

**Acciones y avisos:** **Abierto el…** es la fecha de la **primera apertura de una persona** del enlace asociado (`firstOpenedAt`), en tu fecha local, o **Sin abrir** si nadie lo abrió. No cuentan tus visitas con la sesión del panel ni las de bots, igual que en **Por enlace** del Dashboard; la cantidad de aperturas está en el `title` de la celda. Si mandaste el link antes de registrar la postulación, esas aperturas previas también cuentan: el enlace es de esa postulación. **Sin datos de contacto.** Bajo **Notas** el diálogo avisa «No guardes datos de contacto de personas»: la plataforma no tiene campos de nombre, email ni teléfono del reclutador y la API rechaza cualquier campo desconocido con 400. **Exportar CSV** descarga las postulaciones con el filtro vigente (`postulaciones-AAAA-MM-DD.csv`, 14 columnas: Empresa, Puesto, Estado, Portal, URL de la vacante, Fecha de postulación, Último cambio de estado, Perfil, Enlace, Abierto el, Aperturas, Notas, Creada y Actualizada). Está en UTF-8 con BOM, separado por comas y con todas las celdas entre comillas. Una celda que empieza con `=`, `+`, `-`, `@`, tabulación o retorno de carro lleva un apóstrofo delante, para que la planilla no la ejecute como fórmula: se ve `'=1+1` como texto. **Para abrirlo:** en Excel, **Datos → Desde texto/CSV**, origen UTF-8 y delimitador coma (con doble clic suele alcanzar); en Google Sheets o LibreOffice, **Archivo → Importar**. La franja del Dashboard (B2) resume el estado actual: «Postulaciones activas: 3 · 2 postuladas · 1 con oferta» con el enlace **Ver postulaciones**; no depende del rango de fechas.

**Seguimiento** (change `add-application-follow-up`). La columna **Seguimiento** junta tres señales y muestra «—» si no hay ninguna: la **próxima acción** (**Hoy**, una fecha o **Vencida el…** en rojo), la insignia **Estancada** y «La abrieron hoy / ayer / hace N días» cuando una persona abrió el enlace después de postular. La próxima acción es una **fecha** sin hora (campo **Próxima acción** del diálogo, con **En 3 días**, **En 1 semana** y **Quitar**): solo se carga en estados en curso, puede ser pasada y no pasa de un año adelante; al pasar a Aceptada, Rechazada o Retirada se vacía sola. **Estancada** es una postulación sin cambios de estado más tiempo que su umbral (Por postular 7 días, Postulada 14, En entrevistas 10, Oferta 5) y sin una próxima acción futura: agendar una la pospone hasta ese día. «Estancada» la calcula el servidor con su reloj; **Hoy** y **Vencida** se deciden con el día local de tu navegador. Una apertura reciente del enlace no cuenta como «para hoy». Arriba de la lista, el bloque **Para hacer hoy** resume las activas («2 para hoy · 1 estancada») con **Ver para hoy** y **Ver estancadas**, y el selector **Seguimiento** (`?seguimiento=hoy|estancadas`, **Todas** por defecto) filtra la lista; **Para hoy** va de la acción más vencida a la menos y **Estancadas** de la más antigua a la más nueva. El menú de la fila (**Seguimiento de …**) pasa la postulación de estado, agenda la próxima acción y la quita sin abrir el diálogo, con un solo `PATCH`. Los avisos «Próxima acción quitada» y «Próxima acción: …» confirman el cambio (TC-63).

**Registrar en un paso** (change `add-application-from-job-posting`). **Registrar postulación** abre el mismo diálogo ya precargado, desde la vacante (B17, `?nueva=1&vacante=`) o desde **Publicación** de un perfil (B12, `?nueva=1&perfil=`): Empresa, Puesto, URL y Portal salen de la vacante (el portal solo para Greenhouse, Lever y Ashby; el JSON-LD y el texto pegado lo dejan vacío) y el Perfil, del perfil de origen. La postulación nace **Por postular** («Empieza como Por postular: copiá el enlace, postulate y cambiá el estado.») y la casilla **Crear enlace de seguimiento** viene marcada cuando hay perfil: un solo **Registrar** crea la postulación y su enlace (etiqueta «Empresa · Puesto», hasta 80 caracteres) y pasa al paso **Listo**, que muestra el enlace de solo lectura, intenta copiarlo y ofrece **Copiar enlace**. Si el perfil es privado o está archivado, el diálogo avisa que el enlace responde 404 hasta que lo publiques o lo desarchives. Sin la casilla (o sin perfil) la postulación se crea sola y se cierra con «Postulación creada». Registrar dos veces lo mismo (doble clic) devuelve la misma postulación: «Esta postulación ya estaba registrada». Al editar una postulación nacida de una vacante aparece el vínculo «Registrada desde la vacante …» hacia esa vacante; si la vacante se borra, la postulación se conserva sin el vínculo.

**Versión enviada** (change `add-sent-profile-snapshot`). Al pasar una postulación con perfil a *Postulada* (alta o edición), el servidor guarda una copia del perfil tal como estaba, en formato JSON Resume y en el idioma elegido en **Idioma de lo enviado**. Se guarda **una sola vez**: reabrir una rechazada o retirada conserva la primera, con su fecha. **Ver qué cambió** (en el diálogo) o **Ver versión enviada** (en el menú de la fila) abre «Versión enviada — <empresa>», con la fecha, el idioma, el perfil y los cambios por sección (Encabezado, Experiencia, Educación, Certificaciones, Skills, Idiomas, Proyectos) como *Agregado*, *Quitado* y *Cambió*, y **Descargar lo enviado** baja el JSON tal como se guardó (`<slug>.<idioma>.enviado-AAAA-MM-DD.resume.json`). Cambiar la fecha de inicio de una experiencia se ve como una quitada y otra agregada. En el diálogo de la postulación, la línea dice «Versión enviada el {fecha}» con **Ver qué cambió**; al reabrir una que ya la tiene, «Se conserva la versión enviada el {fecha}.» y no hay selector de idioma; y si ya se purgó, «La versión enviada se purgó el {fecha}, 180 días después de cerrar la postulación.». La copia se vacía 180 días después de cerrar la postulación (*Aceptada*, *Rechazada* o *Retirada*): `npm run sent-snapshots:purge` simula y `-- --apply` escribe (TC-68).

![Postulaciones con el filtro Todas](manual/bo-postulaciones.jpg)

### B16 — Revisión

Ruta: `/admin/revision`. Se llega con el ítem **Revisión** del menú (después de **Perfiles curados**). Contrasta el CV consigo mismo y lista lo que se contradice, con el ítem exacto y un enlace **Abrir** para corregirlo. **Es solo lectura: nada se corrige solo.** La pantalla vuelve a pedir los hallazgos cada vez que se entra; mientras está abierta, **Volver a revisar** actualiza la lista después de corregir. En la barra, el ítem **Revisión** lleva un **contador** (change `add-curated-profile-health`) con la suma de errores y avisos, rojo si hay algún error y de aviso si solo hay avisos; las sugerencias no suman y con 0 no se muestra. El número es decorativo y el nombre accesible del enlace lo completa: «Revisión, 2 errores y 3 avisos». Está en la barra y en el menú móvil, comparte la consulta con esta pantalla y se vuelve a pedir después de cualquier cambio de contenido (experiencias, skills, perfiles, Portada, formación, proyectos, enlaces); si la consulta falla no hay contador ni aviso (TC-65).

Arriba, el resumen («1 error · 2 avisos · 1 sugerencia», en singular cuando el número es 1) y una línea de experiencia: «Experiencia: 11 años declarados; las fechas suman 11 años y 11 meses». Debajo, los hallazgos en tres bloques —**Errores**, **Avisos** y **Sugerencias**— y, dentro de cada uno, por tipo de ítem; los bloques vacíos no se muestran. Cada severidad se distingue por su título y su ícono, no solo por el color.

| Severidad | Qué significa |
|---|---|
| Error | El dato viola una regla que la API del panel rechazaría, o rompe el render. Solo puede venir del seed, de SQL directo o de datos anteriores a una validación. |
| Aviso | Probablemente es un descuido y lo ve un reclutador. |
| Sugerencia | Conviene mirarlo, pero suele ser legítimo (una certificación vencida, dos trabajos «actuales»). |

**Las 15 reglas:**

| Código | Severidad | Qué detecta |
|---|---|---|
| `profile.years-mismatch` | aviso | Los años declarados en Portada quedan fuera de [piso, techo] de los años que suman las experiencias cargadas (ocultas incluidas). |
| `date.invalid-format` | error | Una fecha fuera de AAAA-MM (experiencia) o de AAAA-MM / AAAA (formación y vencimiento), o un año de certificación que no es AAAA. |
| `date.end-before-start` | error | La fecha de fin es anterior a la de inicio. |
| `date.ongoing-with-end` | error | Una experiencia «actual» o una formación «en curso» que además tiene fecha de fin. |
| `experience.multiple-current` | sugerencia | Más de una experiencia visible marcada como actual. |
| `i18n.missing-translation` | aviso | Un campo bilingüe vacío en un idioma y con contenido en el otro (el mismo criterio que el aviso del constructor). |
| `i18n.highlights-count-mismatch` | aviso | Los logros de una experiencia tienen distinta cantidad en español y en inglés. |
| `url.invalid` | error | Una URL que no es http(s) en un proyecto o enlace; en una certificación, cualquiera que no sea https. |
| `url.not-https` | aviso | Una URL http (válida) en un proyecto o enlace social. |
| `certification.expired` | sugerencia | Una certificación visible con vencimiento anterior al mes actual. |
| `curated.orphan-reference` | aviso | Un id de includeIds o excludeIds que no es ninguna experiencia, skill ni proyecto. |
| `curated.conflicting-reference` | sugerencia | El mismo id en includeIds y excludeIds (gana la exclusión). |
| `curated.unmatched-filter-tag` | aviso | Un tag de filtro que ningún ítem visible tiene. |
| `curated.no-experiences` | aviso | Con sus criterios, el perfil curado no muestra ninguna experiencia. |
| `curated.no-recent-views` | sugerencia | Un perfil curado público, listado y no archivado (salvo el perfil base) sin ninguna visita de persona en los últimos 30 días. Solo aparece en la **Revisión** del panel: `npm run cv:lint` no la corre porque necesita la base. |

| Texto del hallazgo (ejemplos) | Regla |
|---|---|
| Declarás {declared} años de experiencia, pero las experiencias cargadas suman {años} años y {meses} meses. | Perfil |
| {campo} no tiene un formato válido (AAAA-MM): «{valor}». · La fecha de fin ({fin}) es anterior a la de inicio ({inicio}). · Está marcada como actual y además tiene fecha de fin ({fin}). | Fechas |
| Falta el texto en inglés de summary. · Los logros tienen 4 ítems en español y 3 en inglés. | Traducciones |
| url no es una URL válida. · url usa http; conviene https. · Venció en 2025-12: el sitio la muestra como «Vencida». | Enlaces |
| Con sus criterios actuales no muestra ninguna experiencia. · El tag «cobol» no coincide con ninguna experiencia, skill ni proyecto visible. · Es público y figura en los listados, pero nadie lo visitó en 30 días: considerá archivarlo. | Perfiles curados |

| Mensaje | Cuándo |
|---|---|
| No hay hallazgos: el CV es consistente. | La API no devolvió ningún hallazgo. |
| El ítem ya no existe. | Se abrió `/admin/<pantalla>?editar=<id>` con un id que ya no está en la lista (por ejemplo, el ítem se borró). No se abre ningún diálogo. |

**Años de experiencia.** `yearsOfExperience` se carga a mano en **Portada**; la revisión solo avisa si contradice las fechas de las experiencias cargadas (fusiona los trabajos que se solapan y cuenta ambos meses extremos; admite redondear para arriba o para abajo). Un aviso con tus datos reales no es un error de la plataforma: si falta experiencia anterior, cargala; si no, ajustá el número. **El valor declarado no se modifica nunca.**

**Abrir.** Lleva a la pantalla del ítem y abre su diálogo de edición (`?editar=<id>`, que sale de la URL al abrirse): **Experiencias**, **Skills** (categoría o skill), **Formación** (formación o certificación) y **Proyectos** (proyecto o enlace). Para el perfil base y los idiomas abre **Portada**; para un perfil curado, su ficha, en la pestaña donde se corrige el hallazgo (**Selección**, **Identidad**, **Diseño** o **Publicación**; sin pestaña si el hallazgo no tiene una mejor). Los hallazgos de errores no bloquean nada: el panel no deja guardar un dato inválido, así que un error solo puede venir de afuera del panel.

**Misma revisión, sin base.** `npm run cv:lint` corre las mismas reglas sobre el archivo del seed (por defecto `docs/cv-data.json`; otro con `-- --file <ruta>`) y sale con **0** sin errores (los avisos y sugerencias no fallan), **1** con algún error y **2** si el archivo no existe o el seed lo rechaza. El CI lo corre sobre `docs/cv-data.json` y sobre el ejemplo.

![Revisión con un aviso y una sugerencia](manual/bo-revision.jpg)

### B17 — Crear desde una vacante

Ruta: `/admin/perfiles/desde-vacante`. Se llega con el botón **Desde una vacante** de **Perfiles curados** (B8), junto a **Nuevo perfil**; el ítem activo del menú sigue siendo **Perfiles curados**. Pegás la URL o el texto de una vacante y la pantalla te dice **qué parte de lo que pide ya está en tus datos** y arma un borrador privado del perfil curado. Es un paso determinístico: no usa IA, y la decisión de qué tags usar es tuya.

**Fuentes admitidas.** Con **URL**: Greenhouse (`boards.greenhouse.io` y `job-boards.greenhouse.io`), Lever (`jobs.lever.co`, también `jobs.eu.lever.co`) y Ashby (`jobs.ashbyhq.com`) por la API pública de su tablero, y cualquier otra página de empleo https pública que incluya el bloque estructurado `JobPosting` (JSON-LD). Con **Texto**: lo que pegues, sin ninguna petición a la red.

**Portales cerrados.** LinkedIn, Indeed, Glassdoor, Wellfound, Computrabajo, Bumeran, Laborum, ZonaJobs, Workana, Upwork, Torre, Get on Board y algunos agregadores no permiten leer sus vacantes. Con su URL, el servidor responde 422 sin hacer ninguna petición y la pantalla ofrece **Pegar el texto**, que cambia a **Texto** y deja la URL en **URL de referencia**: copiás el texto de la vacante, lo pegás y conservás el enlace.

**Seguridad de la URL.** Solo `https://` al puerto 443, sin usuario ni contraseña, con un nombre de dominio público: se rechazan las IP (también `2130706433` o `[::1]`), `localhost` y los nombres internos, y se revisa a qué IP resuelve el nombre en cada redirect (hasta tres). Si algo de eso falla, el mensaje termina en «Pegá el texto de la vacante.» y no incluye la IP ni lo que respondió el sitio. Se permiten 10 importaciones por minuto.

| Campo | Tipo | Obligatorio | Validación | Ejemplo |
|---|---|---|---|---|
| Origen | opción URL o Texto | Sí | Una sola a la vez | URL |
| URL de la vacante | texto | Sí, con URL | `https://`, hasta 2048 caracteres | `https://jobs.lever.co/empresa/…` |
| Texto de la vacante | área de texto | Sí, con Texto | De 50 a 50000 caracteres | El texto copiado de LinkedIn |
| Título | texto | No | Hasta 200; sin él, la primera línea del texto | `Tech Lead Backend` |
| Empresa | texto | No | Hasta 160 | `Atlas Demo` |
| URL de referencia | texto | No | `https://`; se guarda, nunca se abre desde el servidor | `https://www.linkedin.com/jobs/view/123` |
| Casilla de cada tag con respaldo | casilla | Al menos una | Los sugeridos vienen marcados | `java`, en 14 ítems |
| Título del perfil | texto | No | Hasta 120; sin él, el de la vacante | `Ingeniero Backend Senior` |
| Punto de partida | opción | No | **Empezar de cero** o uno de hasta 3 perfiles sugeridos; viene marcado el primero | `ejemplo-backend` |
| Slug (opcional) | texto | No | Minúsculas, números y guiones; sin él, un slug neutro armado con el puesto (nunca la empresa) y el primer sufijo libre | `tech-lead-java` |

| Mensaje | Cuándo |
|---|---|
| Pegá la URL de la vacante | **Analizar vacante** con la URL vacía en el modo URL. |
| Usá una URL que empiece con https:// | La URL (o la URL de referencia) no es https. |
| Pegá al menos 50 caracteres del texto de la vacante | El texto tiene menos de 50 caracteres. |
| Usá como máximo 50000 caracteres | El texto pasa de 50000 caracteres. |
| Elegí al menos un tag | **Crear borrador** con todas las casillas desmarcadas. No sale ninguna petición. |
| Hiciste muchas importaciones seguidas. Esperá un minuto. | La API respondió 429: más de 10 importaciones en un minuto. |
| Vacante importada | La vacante era nueva (201). |
| Vacante actualizada | Ya la habías importado: se actualizó (200) y se renueva el plazo del texto. |
| Borrador creado. Es privado hasta que lo publiques. | El perfil se creó; se abre el constructor. |
| Vacante borrada | Se confirmó **Borrar** en la tabla. |
| Ningún perfil comparte tags con esta vacante. | Ningún perfil curado no archivado tiene un tag en común con la vacante: queda **Empezar de cero**. |
| No se pudieron cargar los perfiles sugeridos. | Falló la consulta de los perfiles base: queda **Empezar de cero** y **Crear borrador** sigue disponible. |
| Este slug nombra a la empresa: quien lo vea sabrá dónde te postulaste. | El **Slug** que escribiste contiene el nombre de la empresa de la vacante. Es solo un aviso: no bloquea. |
| Todavía no importaste vacantes | La tabla de **Vacantes importadas** está vacía. |

**Cómo leer la cobertura.** «Cubre 4 de 8 requisitos detectados (50 %)» cuenta los términos que la pantalla reconoció en el título y la descripción (con un diccionario de tecnologías y temas, más tus propios tags) y cuántos de ellos existen como tags de tus datos. En **Con respaldo en tus datos** cada tag lleva una casilla y «en 14 ítems»: cuántas experiencias y proyectos visibles y skills lo tienen; los hasta 8 primeros vienen marcados. **Sin respaldo** lista lo que la vacante pide y no figura en tus datos: no tiene casilla porque un filtro con un tag que ningún ítem tiene no mostraría nada. Si ocultás una experiencia, sus tags dejan de contar y la próxima vez que abras la vacante pasan a **Sin respaldo**. Es una ayuda, no un puntaje: un término ausente puede ser un falso negativo (el diccionario no lo conoce) o un falso positivo (una palabra común).

**Punto de partida.** Debajo de la cobertura, el grupo **Punto de partida** ofrece **Empezar de cero** y hasta 3 perfiles curados no archivados que comparten tags con la vacante («Comparte 2 de sus 3 tags: java, spring-boot»), ordenados por coincidencias, proporción y slug, con su visibilidad. Viene marcado el primero, salvo que ya hayas elegido. Con uno elegido, el borrador copia su **selección manual** (los ítems incluidos y excluidos a mano), el **tema**, el **diseño** y el **orden y ocultado de secciones**; lo que no copia es el slug, el título, el titular, la visibilidad, el token y los alias. Sin candidatos, o si la consulta falla, queda **Empezar de cero** con su aviso.

**El borrador.** **Crear borrador** crea un perfil curado **Privado** y **No enumerado**, sin token, con los tags que dejaste marcados (o cualquier otro tag de tus datos) y el titular vacío (hereda el del perfil base). El slug es neutro: sale del puesto y los tags, **nunca de la empresa** (una URL como `/atlas-demo-backend` le diría a cualquiera dónde te postulaste), con el primer sufijo libre (`-2` … `-50`), o es el que escribas (si está ocupado, 409; si nombra a la empresa se avisa, sin bloquear). El perfil guarda de qué vacante salió: borrar la vacante no borra el perfil, que queda sin el vínculo. Terminalo en el constructor (B9 a B12) y publicalo desde **Publicación**.

**El texto se guarda 90 días.** La descripción se conserva 90 días desde la importación («El texto se borra el 10 feb 2027») y después se borra, con «El texto se borró el …»; título, empresa, ubicación, enlaces, fechas y la cobertura se conservan. Reimportar renueva el plazo. La purga corre sola al listar, abrir o importar vacantes, y también a mano con `npm run job-postings:purge` en `backend/` (sin `-- --apply` solo informa cuántas purgaría; con `-- --apply` las purga). **La respuesta del sitio remoto nunca se guarda.**

**Registrar postulación.** Con una vacante abierta, el resumen ofrece **Registrar postulación**: lleva a Postulaciones con el diálogo precargado (empresa, puesto, URL y portal) y se pueden completar el perfil y el enlace de seguimiento en un paso (B15, TC-62). Si ya creaste perfiles desde esa vacante, el enlace suma `&perfil=` con el no archivado más reciente. Borrar la vacante no borra las postulaciones ya registradas: quedan sin el vínculo.

**Perfiles creados desde esta vacante.** Con una vacante abierta, el resumen lista, del más reciente al más antiguo, los perfiles curados que salieron de ella, cada uno con un enlace a su constructor, su visibilidad y «Archivado» si corresponde. En el constructor, la pestaña **Publicación** dice «Creado desde la vacante *título*» con un enlace a esa pantalla (si la vacante se borró, la línea no aparece), y **Registrar postulación** suma `&vacante=`. Borrar la vacante: «Se borra la vacante importada y su análisis. Los perfiles curados creados desde ella se conservan sin el vínculo, y sus postulaciones también.»

**Vacantes importadas.** La tabla muestra Puesto y empresa, Fuente e Importada. **Abrir** pone `?vacante={id}` en la URL (se conserva al recargar) y **Borrar** pide confirmar. Nada de esto se publica: no hay ninguna ruta pública, ni el sitemap ni el head de un perfil muestran vacantes.

![Crear desde una vacante, con el análisis de una vacante pegada](manual/bo-desde-vacante.jpg)

---

### B18 — Integraciones

Ruta: `/admin/integraciones`. **No tiene ítem en la barra** del panel: se llega desde **Cuenta** (bloque **Integraciones**, enlace **Integraciones**) y, si hay una sincronización atrasada o un trabajo fallido, desde el aviso del **Dashboard** («Hay integraciones que requieren atención», con el enlace **Ver integraciones**). Muestra, por cada proveedor habilitado en el servidor (`INTEGRATIONS_ENABLED`), su estado, la última corrida, la última exitosa, la cola, el último error y el origen de la credencial. Los proveedores son `fake`, de prueba y prohibido en producción, y `github` (la evidencia de código de los repositorios destacados, ver más abajo); los demás llegan con sus propios changes. **Sincronizar ahora solo encola:** el trabajo corre en el próximo minuto (el ejecutor mira la cola cada `INTEGRATIONS_TICK_SECONDS`, 60 por defecto) y nunca dentro de la petición, así que la pantalla responde al instante aunque el proveedor esté lento. Mientras haya trabajos pendientes o en curso, la pantalla se refresca sola cada 15 s.

| Estado | Qué significa |
|---|---|
| Activo | Insignia verde con una tilde. Se puede sincronizar. El planificador encola un trabajo por día (06:00 en Bolivia por defecto, `INTEGRATIONS_SYNC_CRON`, en UTC). |
| En pausa hasta {fecha} | El proveedor pidió esperar (límite de peticiones), se agotó su presupuesto o falló cinco veces seguidas (el circuito se abre). Se reanuda solo al vencer; la tarjeta dice el motivo. |
| Pausado | Lo pausaste vos con **Pausar**: no se encola ni se ejecuta nada hasta **Reanudar**. Un trabajo en curso termina. |
| Sin sincronizar hace más de 48 h | Insignia roja con un triángulo de advertencia: pasaron más de 48 h sin una corrida exitosa. Un proveedor pausado a mano no se marca; uno pausado por el circuito, sí. |

| Campo de la tarjeta | Qué muestra |
|---|---|
| Última corrida | Resultado del último intento y su fecha: Exitosa, Con error (se reintenta), Fallida (no se reintenta), Interrumpida por un reinicio o Tiempo agotado; «En curso» si todavía no terminó. |
| Última exitosa | Fecha de la última corrida exitosa, o «Nunca». |
| Cola | Trabajos pendientes, en curso, con error (esperan su reintento) y fallidos (no se reintentan). |
| Credencial | De dónde sale el secreto: «Variable de entorno del servidor», «Guardada en la base (clave k1)» o «Falta la credencial» (con el campo a la vista). Nunca se muestra el valor. |
| Motivo de la pausa | Solo con una pausa vigente: el proveedor pidió esperar, límite agotado, presupuesto agotado o varios errores seguidos. |
| Último error fallido / Error de la última corrida | El mensaje del error, ya sin el token (se redacta antes de guardarlo). |

**Botones.** **Sincronizar ahora** encola un trabajo (deshabilitado con el proveedor pausado). **Pausar** y **Reanudar** cambian `enabled`: pausar impide encolar y ejecutar nuevos trabajos, pero no cancela uno en curso.

**Credencial.** Si el secreto no viene de una variable de entorno, la tarjeta ofrece el campo **Credencial** (de tipo contraseña, de 1 a 4096 caracteres, sin espacios al borde) con **Guardar** y, si ya hay una guardada, **Borrar** (con confirmación). Se guarda cifrada (AES-256-GCM, con la clave activa del keyring) y **no se vuelve a mostrar**: el campo nunca se rellena con el valor guardado y la API tampoco lo devuelve. Escribir una nueva reemplaza la anterior. La variable de entorno del proveedor (p. ej. `FAKE_PROVIDER_TOKEN` o `GITHUB_SYNC_TOKEN`) es **opcional** y, si está definida, manda: no hay campo y la API responde 422 al `PUT`, para que no haya dos fuentes que diverjan. Sin variable ni credencial guardada la tarjeta dice «Falta la credencial» y un trabajo termina «Fallida» con «falta la credencial».

| Mensaje | Cuándo |
|---|---|
| Encolado: corre en el próximo minuto. | **Sincronizar ahora** creó un trabajo. |
| Ya había una sincronización en cola. | Ya había un trabajo pendiente, en curso o con error del proveedor: no se crea otro. |
| El scheduler está apagado en este servidor: lo que encoles queda en espera. | El servidor no tiene `INTEGRATIONS_SCHEDULER_ENABLED=true`: lo encolado espera a que algún proceso con el scheduler encendido (o `npm run integrations:sync`) lo tome. |
| No hay integraciones habilitadas. | `INTEGRATIONS_ENABLED` está vacía en el servidor. |
| Se activan con la variable INTEGRATIONS_ENABLED del servidor. | Segunda línea del mensaje anterior: los proveedores no se encienden desde el panel. |
| Sin sincronizar hace más de 48 h | Insignia de la tarjeta (`stale: true` en la API). |
| Ingresá la credencial. | **Guardar** con el campo vacío o con solo espacios. No se llama a la API. |
| La credencial no puede superar 4096 caracteres. | El valor tiene más de 4096 caracteres. No se llama a la API. |
| La credencial no puede empezar ni terminar con espacios. | El valor tiene espacios al borde (la API también los rechaza). |
| Hay integraciones que requieren atención | Aviso del **Dashboard**: algún proveedor está atrasado o tiene un trabajo fallido. |

**Fuera del panel.** `npm run integrations:sync [-- --provider <id>] [-- --plan]` corre el ejecutor **una** vez, sin abrir ningún puerto ni servicio aparte (sale con **0**, **1** si algún trabajo quedó fallido, **2** si la configuración es inválida o el arriendo lo tiene otra instancia). `npm run integrations:rekey` recifra las credenciales con la clave activa después de rotar el keyring (simulación por defecto; `-- --apply` escribe). Las variables y la rotación están en [`DEPLOY-RAILWAY.md`](DEPLOY-RAILWAY.md).

**Proveedor `github`** (change `add-github-code-evidence`). Verifica cada repositorio destacado contra GitHub y guarda sus stars, lenguajes, topics, último push y si está archivado; el sitio los muestra con «Verificado en GitHub el {fecha}». Se enciende con `INTEGRATIONS_ENABLED=github` (más el keyring) y su secreto es `GITHUB_SYNC_TOKEN`, **opcional**: sin la variable, se pega en el campo **Credencial** de su tarjeta. Conviene un token **fine-grained**, de solo lectura de repositorios públicos, sin permisos adicionales y con vencimiento: en GitHub, *Settings* → *Developer settings* → *Personal access tokens* → *Fine-grained tokens*, con *Repository access* en **Public repositories (read-only)**. Cada corrida pide, de a una, hasta 2 peticiones por repositorio (hasta 50 repositorios), casi todas condicionales: un `304` autorizado no gasta cuota. **Con el token vencido** GitHub responde 401: la última corrida queda «Fallida (no se reintenta)» con el error «GitHub rechazó el token (401): renovalo en Integraciones o en GITHUB_SYNC_TOKEN», el Dashboard y el bloque **Repositorios destacados** (B7) lo avisan y el sitio **sigue mostrando los últimos datos verificados, con su fecha**: generá otro token, reemplazalo y pulsá **Sincronizar ahora**. Si GitHub pide esperar (límite de peticiones) la tarjeta queda «En pausa hasta {fecha}». Un repositorio borrado, privado o sin acceso no frena a los demás: su estado se ve en B7. Nada de esto se llama desde el sitio público. Cómo crear el token y encender el proveedor en el servidor: [`DEPLOY-RAILWAY.md`](DEPLOY-RAILWAY.md).

**Inteligencia artificial** (change `add-ai-foundation`). Al final de la pantalla hay un bloque **Inteligencia artificial**, de solo lectura y sin ítem propio en la barra, con el estado y el gasto de la IA del mes. La IA viene **apagada**: se enciende en el servidor con `AI_ENABLED=true` (más la clave) y, por ahora, solo sirve para **probar la conexión**; las funciones con IA llegan con sus propios changes y siempre muestran lo que proponen para que lo apruebes vos. Con la IA apagada la app funciona exactamente igual que sin ella.

| Estado | Qué significa |
|---|---|
| La IA está apagada. Se enciende con la variable `AI_ENABLED` del servidor. | `AI_ENABLED` no está en `true`. No hay **Probar conexión**. |
| Activa | Hay presupuesto. Muestra «Gastado {x} de {tope} USD en {mes} ({%})». |
| Cerca del tope del mes | El gasto más lo reservado llegó al 80 % del tope. Todavía se puede usar. |
| Se alcanzó el tope de IA del mes | El gasto más lo reservado llegó al tope (`AI_MONTHLY_BUDGET_USD`, 10 USD por defecto, mes calendario UTC). No se hace ninguna llamada más hasta el día 1 a las 00:00 UTC. **Probar conexión** queda deshabilitado y el **Dashboard** lo avisa. |
| Anthropic cortó por el spend limit hasta {fecha} | Anthropic respondió que se llegó al límite de gasto de su Console (o al tope del tier). La plataforma deja de llamar hasta esa fecha (una hora si no trae fecha). |

| Campo del bloque | Qué muestra |
|---|---|
| Gastado | Lo gastado en el mes contra el tope, con el porcentaje. Las corridas con el proveedor de prueba cuestan fracciones de centavo: la línea puede seguir diciendo 0,00 y el costo exacto está en la tabla. |
| Reservado en curso | Solo si hay algo reservado: lo que se aparta del tope antes de cada llamada (el peor caso) hasta que termina. |
| Precios verificados | La fecha en que se confirmó la tabla de precios del código. |
| Corte del proveedor | Solo con un corte vigente: hasta cuándo no se llama a Anthropic. |
| Corridas recientes | Las últimas 20: fecha, tarea, versión del prompt, modelo, estado (Exitosa, De caché, Rechazada, Fallida, Abandonada, Bloqueada o En curso), tokens de entrada y salida, costo, duración y si salió de la caché. Nunca el texto enviado ni la respuesta. |

La tarea `translation.propose-en` (Haiku 5.5, dos muestras por campo) aparece en **Corridas recientes** con su versión de prompt y su costo; las dos muestras son dos corridas, y la repetición exacta sale **De caché**. Ver TC-69.

**Probar conexión** hace una llamada mínima con un texto fijo (sin datos tuyos) para comprobar la clave, el presupuesto y el registro de punta a punta. Pide confirmación y dice si la llamada es real («Hace una llamada real a Anthropic (unos 0,0001 USD).») o del proveedor de prueba («Proveedor de prueba: no llama a Anthropic.»). No usa la caché, y admite 5 por minuto.

**Variables del servidor** (todas opcionales; ver [`DEPLOY-RAILWAY.md`](DEPLOY-RAILWAY.md)): `AI_ENABLED` (apagada por defecto), `AI_PROVIDER` (`anthropic` o `fake`, este último prohibido en producción), `ANTHROPIC_API_KEY` (obligatoria con la IA encendida y `anthropic`: sin ella la API no arranca; solo del entorno y nunca se imprime), `AI_MONTHLY_BUDGET_USD` (tope mensual, 0 a 1000 con hasta 2 decimales), `AI_REQUEST_TIMEOUT_MS`, `AI_MAX_CONCURRENCY`, `AI_MAX_INPUT_TOKENS` y `AI_FAKE_SCENARIO` (solo con `fake`).

**Clave, tope y spend limit de la Console.** Hay dos barreras: el **tope propio** de la plataforma (`AI_MONTHLY_BUDGET_USD`, que reserva antes de cada llamada y no se puede pasar ni con llamadas simultáneas) y el **spend limit** que fijás en la Console de Anthropic. Conviene un workspace aparte para la app (con un límite un poco por encima del tope propio) y **otro workspace para las evals en vivo** (límite de 5 USD y 2 USD por corrida), cada uno con su clave: `ANTHROPIC_API_KEY` para la app y `AI_EVAL_API_KEY` para `npm run ai:eval`, que nunca es la misma.

| Mensaje | Cuándo |
|---|---|
| La IA está apagada | Falta `AI_ENABLED=true` en el servidor. |
| Se alcanzó el tope de IA del mes | El gasto más lo reservado llegó al tope del mes. |
| Anthropic cortó por el spend limit | Anthropic llegó a su límite de gasto; el bloque dice hasta cuándo. |
| La IA alcanzó el tope del mes | Aviso del **Dashboard**, con el enlace **Ver integraciones**, cuando se alcanzó el tope o Anthropic cortó. |
| Conexión verificada. | **Probar conexión** terminó bien. |
| Proveedor de prueba: no llama a Anthropic. | Confirmación de **Probar conexión** con `AI_PROVIDER=fake`. |
| Hace una llamada real a Anthropic (unos 0,0001 USD). | Confirmación de **Probar conexión** con el proveedor real. |
| Esperá un minuto: la prueba de conexión admite 5 por minuto. | Se pulsó **Probar conexión** más de 5 veces en un minuto. |

**Fuera del panel.** `npm run ai:eval` corre las evals contra la API real con un presupuesto aparte y se niega (código 2, sin gastar) sin `AI_EVAL_API_KEY`, sin `AI_EVAL_ALLOW_SPEND=1` o si las reservas superan el tope de la corrida. `npm run ai-runs:purge` (con `-- --apply` escribe) deja en nulo la salida de las corridas de más de 180 días, sin tocar costos ni métricas.

![Bloque Inteligencia artificial con el estado Activa, el gasto del mes y las corridas recientes](manual/bo-integraciones-ia.jpg)

![Integraciones con el proveedor fake: última corrida exitosa y el campo Credencial](manual/bo-integraciones.jpg)

![Tarjeta del proveedor github con la última corrida exitosa](manual/bo-integraciones-github.jpg)

![Tarjeta del proveedor github con el token rechazado: Fallida (no se reintenta)](manual/bo-integraciones-github-fallida.jpg)

## 2. Casos de la vista pública

### TC-01 — La home resuelve el perfil completo ✅

**Precondición:** base de ejemplo, sitio levantado.
**Pasos:** abrir `http://localhost:5173/?lang=es`.
**Resultado esperado:** se renderiza el perfil `all` con el hero, el badge de disponibilidad, los datos de contacto y la fila de métricas. El título del documento es `Perfil Completo · <nombre>`.
**Verificado** (27 de octubre de 2026, base de ejemplo): 5 experiencias, 16 tecnologías, 2 certificaciones, 2 proyectos, 4 categorías con 16 skills y las 9 secciones.

![Home en español](manual/tc01-home-es.jpg)

### TC-02 — El idioma se negocia y se puede forzar ✅

**Pasos:**
1. Abrir `/` sin parámetros, con el navegador en inglés.
2. Abrir `/?lang=es`.

**Resultado esperado:** sin parámetro, el contenido sale en el idioma del `Accept-Language` (acá, inglés) y el selector marca **EN**. Con `?lang=es`, todo pasa a español, incluido el título del documento (`Full Profile` → `Perfil Completo`). Los datos no se duplican: es el mismo registro resuelto en otro idioma.

![Home en inglés](manual/tc02-home-en.jpg)

### TC-03 — Un perfil curado filtra el contenido ✅

**Pasos:** abrir `/ejemplo-backend?lang=es`.
**Resultado esperado:** el titular pasa a ser el del perfil (`Ingeniera Backend Java · Spring Boot · Microservicios`), se antepone la descripción del perfil al resumen general, y las métricas bajan respecto de la home porque el contenido está filtrado por `filterTags`.

![Perfil curado](manual/tc03-perfil-curado.jpg)

> **Cómo se comprueba el filtro sin mirar:** compará las métricas con las de TC-01. En `ejemplo-backend` (`filterTags`: `java`, `spring-boot`, `microservices`) se pasa de 5 experiencias y 16 tecnologías a 2 y 7.

### TC-04 — Tema y layout se cambian desde la URL ✅

**Pasos:** abrir `/ejemplo-backend?lang=es&theme=corporate&layout=sidebar`.
**Resultado esperado:** el preset `corporate` cambia la paleta completa en caliente, sin recargar ni reconstruir, y `sidebar` reorganiza la página en dos columnas con los datos fijos a la izquierda. Lo guardado en el perfil **no** se modifica: es una vista alternativa que se puede compartir.

![Tema corporate con layout sidebar](manual/tc04-tema-layout.jpg)

### TC-05 — El menú ofrece los demás perfiles, solo en la home ✅

**Pasos:** en la home (`/`), abrir el desplegable **Perfiles**. Después abrir un perfil por su link, por ejemplo `/ejemplo-backend`.
**Resultado esperado:** en la home, el menú lista los perfiles públicos, enumerados y no archivados, agrupados por `roleType` (en el ejemplo: Backend, Generalista, Fullstack; los perfiles protegido, privado, dirigido y archivado no se enumeran), cada uno con su `techFocus` debajo. En `/:slug` **no hay menú**: quien recibe un link no ve los otros perfiles hechos para otras vacantes.

![Menú de perfiles](manual/tc05-menu-perfiles.jpg)

*El desplegable abierto en la home, agrupado por tipo de rol, sobre la base de ejemplo. El perfil actual lleva tinte, borde y una tilde (no solo color, TC-73). En `/ejemplo-backend` no hay botón **Perfiles**.*

> Desde el change `add-curated-profile-lifecycle` el menú solo se monta en la home. La captura del perfil sin menú está en `openspec/changes/archive/*-add-curated-profile-lifecycle/verification/05-perfil-sin-menu.png`.

### TC-06 — Un perfil protegido pide token ✅

**Precondición:** base de ejemplo: `ejemplo-protegido` (`visibility: PROTECTED`, token `ejemplo-token-2026`).
**Pasos:** abrir `/ejemplo-protegido` sin `?token=`.
**Resultado esperado:** la API responde **401** y la vista muestra el formulario de token, sin filtrar ningún dato del perfil.

![Formulario de token](manual/tc06-token-form.jpg)

### TC-07 — Con el token correcto, el perfil resuelve ✅

**Pasos:** escribir el token (`ejemplo-token-2026`) y pulsar **Acceder**.
**Resultado esperado:** el token pasa a la URL como `?token=`, la API responde 200 y el perfil se renderiza. El link con el token es compartible tal cual.

![Perfil protegido resuelto](manual/tc07-token-resuelto.jpg)

### TC-08 — Un slug inexistente o privado da 404 ✅

**Pasos:** abrir `/no-existe` y también `/ejemplo-borrador` (privado).
**Resultado esperado:** la API responde **404** y la vista muestra el 404 propio con el enlace al perfil completo. Un perfil `PRIVATE` responde exactamente igual: **a propósito**, para no confirmar que el slug existe.

![404](manual/tc08-404.jpg)

### TC-09 — La vista funciona en móvil ✅

**Pasos:** abrir `/ejemplo-backend` con el viewport en 390×844.
**Resultado esperado:** una sola columna, el menú colapsa en hamburguesa, los selectores de tema e idioma siguen accesibles y no hay scroll horizontal.

![Vista móvil](manual/tc09-movil.jpg)

### TC-10 — Los códigos de estado por visibilidad 🔍

**Pasos y resultado verificado:**

```bash
curl -s -o /dev/null -w '%{http_code}\n' $API/api/curated-profiles/ejemplo-protegido
# 401   ← PROTECTED sin token

curl -s -o /dev/null -w '%{http_code}\n' "$API/api/curated-profiles/ejemplo-protegido?token=ejemplo-token-2026"
# 200   ← PROTECTED con token

curl -s -o /dev/null -w '%{http_code}\n' $API/api/curated-profiles/no-existe
# 404   ← inexistente, y lo mismo devuelve un PRIVATE
```

El token también viaja en la cabecera `X-Access-Token`. En los logs el `?token=` sale **censurado**, y `Referrer-Policy: no-referrer` evita que se filtre al navegar a un enlace externo.

### TC-31 — Imprimir un perfil en una hoja 🔍

**Precondición:** base de ejemplo, sitio levantado, Chrome (y Firefox para el paso 6).
**Pasos:**
1. Abrir `/ejemplo-backend` y, **sin hacer scroll**, apretar **Ctrl+P**.
2. En el diálogo: papel **A4**, márgenes por defecto, **Encabezados y pies de página desactivados** y **Gráficos de fondo desactivados**.
3. Cerrar el diálogo y repetir con el botón **Imprimir / Guardar PDF** de la barra superior.
4. Repetir con `?lang=en`, con `?theme=modern-dark&layout=sidebar` y con papel **Letter**.
5. Guardar como PDF y abrirlo: los enlaces (email, LinkedIn, la URL del pie) son clicables.
6. Repetir el paso 2 en Firefox.

**Resultado esperado:** una sola hoja, con texto oscuro sobre blanco aunque el tema sea oscuro (también con *Gráficos de fondo* activado: la página sigue blanca), el nombre visible y el orden de secciones del perfil. Sin barra superior, selectores ni pie del sitio. Lo que no entró dice *"y N experiencias más"* (*"and N more roles"* en inglés) y el pie trae **Versión completa** con la URL del perfil, que no lleva `token`, `theme` ni `layout`. En la pantalla del token de un perfil `PROTECTED` el botón no aparece. Imprimir no hace ninguna petición ni suma una visita al perfil.

`print:check` automatiza esto en Chrome, sin el diálogo: genera el PDF de cada perfil público y de `all`, en `es` y `en`, en A4 y Letter, con el tema del perfil y con `?theme=modern-dark&layout=sidebar`, cuenta las páginas y mide el contraste. Sale con código 1 si algún caso pasa de una hoja o contrasta menos de 4,5:1.

Requiere `PRINT_CHECK_DISPOSABLE_DB=1`, que confirma que la API apunta a una base descartable: cada caso registra una visita y, contra una base real, ensucia la analítica; sin la variable el script sale con código 2. La API tiene que apuntar a una base descartable (p. ej. `portfolio_print_check`, con migraciones y seed).

```bash
cd frontend
npm run dev                       # y la API en el 3300
PRINT_CHECK_DISPOSABLE_DB=1 PRINT_CHECK_TOKENS=slug=token npm run print:check   # el token es opcional (perfiles PROTECTED)
```

**Verificado** (27 de octubre de 2026, base de ejemplo): 24 casos (6 perfiles × `es`/`en` × 2 temas) con una página en A4 y en Letter y un contraste mínimo de 9,7:1. Los pasos con el diálogo de impresión y Firefox son manuales.

![Hoja imprimible con print emulado](manual/tc31-imprimir.jpg)

*La hoja de `ejemplo-backend` con `print` emulado: una página, texto oscuro sobre blanco.*

### TC-32 — El nivel del idioma en los dos idiomas ✅

**Precondición:** base de ejemplo, sitio y API levantados, sesión iniciada en `/admin`.
**Pasos:**
1. `/admin/portada` → **Idiomas** → editar *Inglés*. El **Nivel** tiene pestañas ES/EN, como el detalle: el español es obligatorio y el inglés opcional. Un nivel legado (texto plano, p. ej. `C1`) se abre en ES con EN vacío.
2. En la pestaña EN escribir *B1-B2 (working proficiency)* y **Guardar**. Recargar y reabrir: ES y EN se conservan.
3. Abrir `/?lang=en`: el contacto dice *English · B1-B2 (working proficiency)*; con `?lang=es` dice el español. La vista de impresión (Ctrl+P o **Imprimir / Guardar PDF**) muestra lo mismo, porque lee el texto ya resuelto.
4. Vaciar el inglés del nivel y guardar. En el constructor (`/admin/perfiles/<id>` → **Publicación**), con la vista previa en EN, el aviso de faltantes dice *Idiomas — Inglés: Nivel*. Es solo un aviso: se puede guardar y publicar igual, y en inglés el nivel sale en español.

**Resultado esperado:** con la base de ejemplo, `/?lang=en` muestra *Spanish · Native*, *English · Advanced (C1)* y *Portuguese · Intermediate*, y `/?lang=es` muestra *Español · Nativo*, *Inglés · Avanzado (C1)* y *Portugués · Intermedio*. Con la vista previa de `ejemplo-borrador` en EN, el aviso dice *Falta 1 traducción en EN* (`Descripción` del perfil curado). Una base migrada desde la anterior queda igual (la migración `localize_language_level` convierte `Nativo` en `{ es: "Nativo", en: "Native" }`).

```bash
curl -s "$API/api/profile?lang=en" | jq '.languages[] | {name, level}'
curl -s "$API/api/curated-profiles/all?lang=es" | jq '.profile.languages[0].level'
curl -s $API/api/admin/languages -H "$AUTH" | jq '.[0].level'            # crudo: { es, en }
curl -s -X POST $API/api/admin/languages -H "$AUTH" -H 'Content-Type: application/json' \
  -d '{"name":"X","level":"B2"}'                                            # 400: level debe ser { es, en? }
```

**Ejecutado** (10 de octubre de 2026, con los datos del CV real de ese momento; no se repitió sobre el ejemplo, contra una copia de la base de desarrollo, `portfolio_levelfix`, con la API en el 3300 y el panel en el 5173; transcripción en el `verification.md` del change archivado [`2026-10-10-localize-language-level`](../openspec/changes/archive/2026-10-10-localize-language-level/verification.md)):

```
GET /api/curated-profiles/all?lang=en            -> languages[0] = Spanish · Native
GET /api/curated-profiles/all?lang=es            -> languages[0] = Español · Nativo
GET /api/curated-profiles/ejemplo-backend?lang=en -> Spanish · Native
POST /api/admin/languages  level: "B2"           -> 400 (level must be an object)
Portada: EN del nivel -> guardar -> recargar     -> ES="B1-B2" EN="B1-B2 (working proficiency)"
Constructor, vista previa en EN, nivel sin inglés -> "Falta 1 traducción en EN · Idiomas · Inglés: Nivel"
```

![Aviso de faltantes de traducción](manual/tc32-faltantes.jpg)

*La pestaña Publicación de `ejemplo-borrador` con la vista previa en EN: `Falta 1 traducción en EN`.*

### TC-33 — Navegación por teclado y foco visible ✅

**Precondición:** base de ejemplo, sitio levantado, Chrome; para los pasos 4 y 5, sesión iniciada en `/admin`.
**Pasos:**
1. Abrir `/ejemplo-backend` y, sin tocar el mouse, apretar **Tab**: lo primero que aparece es **Saltar al contenido** (*Skip to content* con `?lang=en`). Con **Enter** el foco pasa al contenido; el siguiente Tab cae en el primer control del hero, no en la barra superior.
2. Volver a empezar y recorrer con Tab la barra (marca, menú de perfiles, diseño, tema, idioma, imprimir) y el hero. Cada control muestra un contorno **sólido de 2 px**, separado del borde, del color de acento legible del tema. Repetir con `?theme=modern-light` y `?theme=modern-dark`.
3. En la home, abrir con **Enter** el menú de perfiles y el selector de tema (en móvil, el menú lateral): el foco entra, **Escape** cierra y el foco vuelve al botón.
4. En `/admin`: el primer Tab es **Saltar al contenido**; con Enter, el siguiente Tab entra al contenido de la pantalla y no al menú lateral. A 375 px, más adelante el Tab llega a la región «Visitas por día» (las barras): muestra el contorno de foco y las flechas la desplazan (TC-40).
5. En `/admin/experiencias` abrir **Nueva experiencia** con Enter y cerrar con **Escape**: el foco vuelve al botón. En `/admin/portada` cambiar un campo de ES a EN con las pestañas: el campo y su etiqueta siguen al idioma.
6. En Chrome → DevTools → *Rendering* → *Emulate CSS media feature prefers-reduced-motion: reduce*, activar el salto: el desplazamiento no es animado.

**Resultado esperado:** el foco nunca queda invisible ni se pierde (tampoco al cerrar un diálogo), y el salto lleva siempre al `<main>`. Con `prefers-reduced-motion: reduce` el documento tiene `scroll-behavior: auto`.

`a11y:check` automatiza los pasos 1 y 2 en la home y en dos perfiles (primer Tab en el salto, Enter enfoca `<main id="contenido">`, el contorno de cada control alcanzado con Tab mide ≥ 3:1 contra el fondo) y los pasos 4 y 5 en el panel; los menús y los diálogos se recorrieron con Chrome controlado por `puppeteer-core`.

**Ejecutado** (15 de octubre de 2026, con el CV real de ese momento; no se repitió sobre el ejemplo; contra la imagen de producción de `frontend/Dockerfile` y una base descartable):

```
Tab 1 en /ejemplo-backend            -> "Skip to content" / "Saltar al contenido"
Enter                                 -> document.activeElement = main#contenido
Menú de perfiles, tema, Sheet móvil   -> foco adentro; Escape devuelve el foco al botón
Nueva experiencia / categoría / proyecto + Escape -> el foco vuelve al botón (antes: <body>)
prefers-reduced-motion: reduce        -> scroll-behavior: auto
```

![Salto al contenido con el foco visible](manual/tc33-foco.jpg)

*Tras el primer **Tab**: **Saltar al contenido** con el foco visible.*

### TC-34 — Contraste con un acento oscuro ✅

**Precondición:** base de ejemplo, sitio levantado, sesión iniciada en `/admin` para el paso 4.
**Pasos:**
1. Abrir `/ejemplo-backend` (`themeOverrides.colors.accent = #1A365D`, 1,38:1 contra la tarjeta de `modern-dark`). El titular del hero, el *eyebrow* de cada sección y las etiquetas del menú se leen: tienen el **tono** del acento, más claro.
2. El botón *Contactar* conserva el relleno `#1A365D` con texto blanco. Repetir con `/ejemplo-secciones` (`#8a5a00` sobre el preset `elegant`, 2,60:1).
3. Abrir `/ejemplo-backend?theme=modern-light`: el botón primario lleva texto oscuro (4,70:1) y no blanco (4,10:1).
4. En `/admin/perfiles/<id>` → **Diseño**, elegir como acento `#1A365D`: en la vista previa se lee como texto. Guardar y reabrir: lo guardado es `#1A365D`, el color elegido, no el derivado.

**Resultado esperado:** ningún texto del sitio baja de 4,5:1 contra su fondo, con ningún preset ni con los acentos de los perfiles del ejemplo; el dato guardado no cambia. Medido sobre los tokens (`css-vars` y su spec) y sobre el sitio (axe, `a11y:check`):

| Acento | Como texto antes | `--t-accent-ink` | Como texto después |
|---|---|---|---|
| `#1A365D` (ejemplo-backend, `modern-dark`) | 1,38:1 | `#5588cf` | 4,65:1 |
| `#8a5a00` (ejemplo-secciones, `elegant`) | 2,60:1 | `#c78200` | 4,87:1 |
| `#38bdf8` (all, `modern-dark`) | 7,85:1 | `#38bdf8` | 7,85:1 (sin cambio) |
| `#0284c7` (preset `modern-light`) | 4,10:1 | `#0270a9` | 5,39:1 |
| `#00bc7d` (verde de la insignia «Actual», `modern-light`) | 2,06:1 | `#00754e` (`--t-success-ink`) | 4,80:1 |

Medido el 27 de octubre de 2026 en la base de ejemplo, contra el fondo de la tarjeta de cada tema.

El texto atenuado (`text-dim`) pasó de 3,5–4,0:1 a ≥ 4,5:1 en los cinco presets.

**Ejecutado** (15 de octubre de 2026, con el CV real de ese momento; no se repitió sobre el ejemplo): `a11y:check` sobre la home, cada preset × layout, `?lang=en`, los 13 perfiles con acento bajo y el panel: 0 violaciones en 72 cargas. Antes: 1376 nodos de `color-contrast` en las vistas de perfil y 420 en el panel.

![Perfil con el acento derivado legible](manual/tc34-acento.jpg)

*`ejemplo-backend` con el preset `modern-light`: el texto en acento se lee.*

### TC-35 — El perfil abre rápido en un móvil ✅

**Precondición:** base de ejemplo (descartable; nunca la del owner: cada carga registra una visita), la API en `NODE_ENV=production` y el frontend como se sirve en producción (la imagen de `frontend/Dockerfile`, o `dist/` con el `Caddyfile` del repo en `caddy:2-alpine`); Chrome. Para el paso 6, un perfil `PROTECTED` con su token.
**Pasos:**
1. En Chrome → DevTools → *Device toolbar* a **375 px** y *Performance* con CPU **4× slowdown**; abrir `/ejemplo-backend`. El **hero** (nombre, titular, resumen) aparece primero; las demás secciones llegan enseguida, sin que el contenido de arriba se mueva ni el pie salte a la vista.
2. En la pestaña *Network*, filtrar por `curated-profiles`: hay **una sola** petición de `GET /api/curated-profiles/ejemplo-backend?locale=es` (no dos), y sale del script `profile-prefetch.js` antes de que termine el bundle.
3. En la base descartable, `SELECT count(*) FROM "ProfileView"` antes y después de la carga: **+1**.
4. Cambiar de idioma con el selector `ES`/`EN`: las secciones no desaparecen ni parpadean; el texto se traduce en su lugar. Repetir con `?layout=sidebar`: no hay salto de diseño al aparecer las secciones.
5. Antes de que cargue el selector de tema (en *Network* → *Throttling* → *Slow 3G*, o bloqueando `ThemeSwitcher-*.js`), enfocar el botón de tema con **Tab** y apretar **Enter**: el menú abre en cuanto llega el módulo, con el foco adentro; **Escape** lo cierra y el foco vuelve al botón. Repetir con el menú de perfiles de la home (en 375 px, el menú lateral).
6. Abrir `/<perfil-protegido>?token=<token>&lang=en`: una sola petición del perfil, con la cabecera `X-Access-Token`, y +1 en `ProfileView`.

**Resultado esperado:** el hero se ve antes que el resto, el pie no salta (CLS ≤ 0,01), una sola petición del perfil y una sola visita por carga, y los menús abren con teclado aunque se activen al instante. La consola no muestra violaciones de CSP.

`perf:budget` fija lo ganado en el arranque (≤ 155 KB gzip en un solo JS de módulo) y `perf:check` mide el resultado en Lighthouse (Performance ≥ 85, mediana de 5, en el CI). Los pasos 1 a 3 y 6 los automatizan los scripts de la evidencia del change `improve-mobile-performance`, con Chrome controlado por `puppeteer-core`.

**Ejecutado** (15 de octubre de 2026, con el CV real de ese momento; no se repitió sobre el ejemplo; contra el `dist/` y el `Caddyfile` del repo en `caddy:2-alpine` y una base descartable): ver `verification.md` del change `improve-mobile-performance` (§ Recorrido en 375 px y § Una visita por carga).

![Hero en 390 px](manual/tc35-movil-hero.jpg)

*El hero en 390 px, primer tiempo de la carga.*

### TC-40 — Ítems ocultos e insignias legibles ✅

**Precondición:** base de ejemplo **descartable** (nunca la del owner), sitio levantado como en producción y sesión iniciada en `/admin`. El ejemplo trae 5 ítems ocultos (experiencias, formación, proyectos y enlaces), una experiencia actual en `ejemplo-backend` y 105 visitas repartidas en los últimos 30 días: son los datos que ejercitan este caso.
**Pasos:**
1. Abrir `/admin/experiencias`, `/admin/formacion` y `/admin/proyectos`. Cada ítem oculto muestra la insignia **Oculta**/**Oculto** (texto e ícono), un borde **punteado** y un fondo suave; su título, subtítulo y etiquetas se leen igual que los de un ítem visible (no están atenuados).
2. Abrir `/ejemplo-backend?theme=modern-light`, `?theme=minimal` y `?theme=corporate`, con `layout=classic` y `layout=sidebar`: la insignia **Actual** de la experiencia en curso se lee, en un verde más oscuro que el de `modern-dark`.
3. Abrir `/ejemplo-backend?theme=modern-dark`: la insignia conserva el verde `#00bc7d`.
4. A 375 px de ancho (DevTools → *Device toolbar*), abrir `/admin` y apretar **Tab** hasta llegar al gráfico de visitas por día: la región «Visitas por día» muestra el contorno de foco; con la flecha derecha se desplaza y deja ver los días del final.
5. Opcional: `A11Y_CHECK_DISPOSABLE_DB=1 A11Y_CHECK_PROFILE=ejemplo-backend A11Y_CHECK_ADMIN_EMAIL=… A11Y_CHECK_ADMIN_PASSWORD=… npm run a11y:check -- http://localhost:8080`. Sin `A11Y_CHECK_PROFILE`, contra el ejemplo, sale con código **2** y el aviso «El perfil base «tech-lead-dotnet» no existe en esta base».

**Resultado esperado:** ningún texto de las listas del panel ni de la insignia «Actual» baja de 4,5:1, con cualquier preset; un ítem oculto se distingue por la insignia, el borde y el fondo, nunca por la opacidad; las barras por día se alcanzan con el teclado. `a11y:check` con panel sale con 0 `serious` y 0 `critical` sobre el ejemplo y sobre `cv-data.json`. El verde de estado se deriva del tema y no se guarda:

| Preset | Verde `#00bc7d` como texto | `--t-success-ink` | Peor caso derivado |
|---|---|---|---|
| modern-dark | 5,31:1 | `#00bc7d` (sin cambio) | 5,31:1 |
| elegant | 4,91:1 | `#00bc7d` (sin cambio) | 4,91:1 |
| modern-light | 2,06:1 | `#00754e` | 4,80:1 |
| minimal | 2,15:1 | `#007a51` | 4,67:1 |
| corporate | 2,07:1 | `#00754e` | 4,80:1 |

**Ejecutado** (28 de octubre de 2026, contra la imagen de producción del frontend y bases descartables sembradas con `seed:example` y `seed`): `a11y:check` con panel sobre el ejemplo con `A11Y_CHECK_PROFILE=ejemplo-backend`, 50 cargas: **0** `serious`/`critical` y recorrido de teclado sin problemas (antes: 39 `color-contrast` + 1 `scrollable-region-focusable`); sobre `cv-data.json`, 72 cargas: 0. `print:check` en una hoja (20 casos, contraste mínimo 9,74:1). Detalle por página en `openspec/changes/fix-admin-contrast/verification/6.2-resumen.md`.

### TC-71 — Los campos se ven con cualquier tema 🔍

**Precondición:** base de ejemplo **descartable** (nunca la del owner: cada carga registra una visita), sitio levantado como en producción y un administrador de prueba. El perfil `ejemplo-protegido` es `PROTECTED`, así que muestra el formulario de token.
**Pasos:**
1. Abrir `/ejemplo-protegido?lang=es&theme=modern-light`: el campo **Token de acceso** se ve como un recuadro con borde gris, sobre el fondo claro (no es una línea apenas visible).
2. Abrir `/ejemplo-protegido?lang=es&theme=modern-dark`: el recuadro se ve igual de definido sobre el fondo oscuro.
3. Abrir `/admin/login`: los campos **Email** y **Contraseña** tienen el borde a la vista.
4. Con la sesión iniciada, abrir `/admin/experiencias` → **Nueva experiencia**: los campos del diálogo (texto, fechas, área de texto) y, al cerrar el diálogo, los interruptores **Visible en el portafolio** de la lista se distinguen apagados y encendidos.
5. En las herramientas del navegador, `document.documentElement.style.colorScheme` vale `light` en el paso 1 y `dark` en el 2 y el 3: la barra de desplazamiento de la página sigue al tema.
6. En el constructor de un perfil, previsualizar uno de tema claro: el panel conserva `dark` (el preview no cambia el esquema del documento).
7. `A11Y_CHECK_DISPOSABLE_DB=1 A11Y_CHECK_PROFILE=ejemplo-backend A11Y_CHECK_ADMIN_EMAIL=… A11Y_CHECK_ADMIN_PASSWORD=… npm run a11y:check -- http://localhost:8080`: el resumen dice «Contorno de los controles (≥ 3:1, N controles medidos): sin problemas».

**Resultado esperado:** el contorno de todo campo, área de texto, combobox, checkbox y riel de interruptor habilitado mide 3:1 o más contra su fondo (WCAG 1.4.11) con cualquier preset o `?theme=`, sin medirlo a mano. El borde de los controles se **deriva** del tema (`--t-border-strong`) y no se guarda ni se elige; los separadores y las tarjetas conservan el borde suave. Por preset, el peor caso contra los tres fondos:

| Preset | Borde del tema | `--t-border-strong` |
|---|---|---|
| modern-dark | 1,23:1 (`#252d42`) | 3,07:1 (`#717888`) |
| modern-light | 1,13:1 (`#e2e8f0`) | 3,02:1 (`#818895`) |
| minimal | 1,22:1 (`#e4e4e7`) | 3,02:1 (`#88888b`) |
| elegant | 1,25:1 (`#3a342a`) | 3,03:1 (`#837d73`) |
| corporate | 1,13:1 (`#e5e7eb`) | 3,04:1 (`#838891`) |
| hoja de papel | 1,92:1 (`#bbbbbb`) | 3,00:1 (`#888888`) |

**Ejecutado** (26 de diciembre de 2026, contra la API de la rama y el `build` del frontend con `vite preview` y la base descartable `portfolio_relook_f1_check`, con Chrome controlado por `puppeteer-core`): pasos 1 a 5 y 7. Campo del token 3,15:1 con `modern-light` (también a 375 px) y 3,49:1 con `modern-dark`; Email y Contraseña del login 3,05:1; campos del diálogo de alta 3,49:1; `color-scheme` de `<html>` en `light` y `dark` según el tema. `a11y:check` con panel: 114 cargas, 0 `serious`/`critical`, teclado sin problemas y 420 controles medidos sin problemas de contorno (la primera corrida señaló 29 interruptores a 2,4–2,7:1 por el `bg-input/80` del tema oscuro; corregido en este change). Los pasos 4 (interruptores a ojo) y 6 no se recorrieron a mano: los cubre `a11y:check` y el test del preview. No se probó en Firefox.

![Campo del token con el tema claro](manual/tc71-campos-visibles.jpg)

*`ejemplo-protegido` con `?theme=modern-light`: el campo del token tiene su contorno a la vista.*

---

### TC-72 — El texto crece con el sistema y los controles se tocan con el dedo 🔍

**Precondición:** base de ejemplo **descartable** (nunca la del owner: cada carga registra una visita), sitio levantado como en producción y Chrome. Los tamaños se leen en las herramientas del navegador (`getComputedStyle`) o con `a11y:check`.
**Pasos:**
1. Abrir `/ejemplo-backend?lang=es` en una ventana de 1280 px, al 100 %: anotar el tamaño del título principal (el hero) en píxeles del dispositivo (64 px).
2. Subir el zoom del navegador al 200 %: la página no tiene desplazamiento horizontal y el título, en píxeles del dispositivo, no es más chico que al 100 % (unos 89 px).
3. Subir el zoom al 500 %: sigue sin desplazamiento horizontal y el título mide el doble o más que al 100 % (unos 180 px).
4. Con la pantalla de 375 × 812 px y emulación táctil, abrir `/` y `/ejemplo-backend`: los botones de la barra superior (menú de perfiles, tema, idioma e imprimir) y los del hero (**Contactar**, **LinkedIn**) miden 44 × 44 px o más, y la barra no desborda.
5. En el constructor, pestaña **Diseño**, elegir la escala de texto `large` sin guardar: el título del preview crece 1,08 veces respecto del `default` en el mismo ancho.
6. Abrir el menú **Perfiles**: los rótulos de grupo y la tecnología de cada perfil miden 12 px o más.
7. Imprimir `/ejemplo-backend` (**Imprimir / Guardar PDF**): la hoja sale igual que antes, en una página y con el mismo texto en puntos.
8. `A11Y_CHECK_DISPOSABLE_DB=1 A11Y_CHECK_PROFILE=ejemplo-backend A11Y_CHECK_ADMIN_EMAIL=… A11Y_CHECK_ADMIN_PASSWORD=… npm run a11y:check -- http://localhost:8080`: el resumen dice «Objetivos táctiles de la vista pública (≥ 44 × 44 px en móvil, N controles medidos): sin problemas».

**Resultado esperado:** los títulos siguen una escala fluida (`--t-step--1` a `--t-step-4`, con `clamp()` solo en pantalla) multiplicada por la escala del tema: con zoom no se recortan ni desbordan, y con `large` crecen un 8 %. Ningún texto mide menos de 12 px (0,75rem). Botones, campos, selectores y pestañas tienen una altura mínima de 40 px, y de 44 px en pantallas táctiles: crecen con el texto en vez de recortarlo. La hoja impresa usa puntos y no cambia.

**Ejecutado** (26 de diciembre de 2026, contra la API de la rama y el `build` del frontend con `vite preview` y la base descartable `portfolio_relook_f2_check`, con Chrome controlado por `puppeteer-core`): pasos 1 a 4, 6 y 8, y el paso 5 solo por el mecanismo (`--t-scale` en 1,08 sobre el contenedor del tema: el título pasa de 64,00 a 69,12 px, 1,080 veces). Título a 64,0 px al 100 %, 89,0 px al 200 % (viewport de 640 px, sin desplazamiento horizontal) y 180,0 px al 500 % (viewport de 256 px, sin desplazamiento horizontal: 2,81 veces el del 100 %). A 375 px con emulación táctil, todos los controles de la barra y del hero miden 44 × 44 px o más y `scrollWidth` igual a `clientWidth`. Menú de perfiles: rótulos de 12 px. `Input` de 40 px con el mouse. El paso 7 lo cubre `print:check` en A4 y Letter: 56 casos (14 perfiles) con una hoja cada uno y 0 problemas, contraste mínimo 9,74:1. `a11y:check` con panel: 114 cargas sobre el ejemplo y 134 sobre el seed, 0 `serious`/`critical`, teclado y contorno sin problemas y 91 y 157 controles táctiles medidos sin problemas (la primera versión de la medición señaló el selector de idioma y el botón de imprimir a 28–30 px de alto; corregidos en este change). `perf:check` a 375 × 812 px, mediana de 5 corridas: CLS 0,001 antes y 0,002 después, LCP de 2,7 s sin cambios y Performance 95. No se probó en Firefox ni con el zoom real del navegador (se emuló con el tamaño de la ventana y la densidad de píxeles) y el paso 5 no se recorrió a mano en el customizador.

![El hero con el zoom al 200 %](manual/tc72-zoom-200.jpg)

*`ejemplo-backend` con el zoom del navegador al 200 % en una ventana de 1280 px: el título crece sin recortes.*

---

### TC-73 — Los estados se ven sin color y las tablas se leen en el teléfono 🔍

**Precondición:** base de ejemplo **descartable** (nunca la del owner: cada carga registra una visita), sitio levantado como en producción, Chrome y un enlace de seguimiento con visitas para que **Por enlace** tenga filas. Para colores forzados: DevTools, **Rendering**, *Emulate CSS media feature forced-colors* en `active`.
**Pasos:**
1. Abrir `/?lang=es` en 1280 px y abrir el menú **Perfiles**: el perfil actual tiene fondo con tinte, borde marcado y una tilde; los demás no. Con la flecha abajo el foco pasa de un perfil al siguiente.
2. Con colores forzados activos, el perfil actual sigue distinguiéndose por el borde (color de resaltado del sistema) y la tilde.
3. Abrir `/ejemplo-backend?lang=es`: el título del hero y las cifras son de un color sólido, sin degradado, con una línea de acento de 3 px bajo el título. Solo el botón principal lleva brillo.
4. Pasar el puntero por una experiencia: la tarjeta no se mueve y solo cambia el borde. La insignia **Actual** lleva un ícono y letra monoespaciada.
5. A 375 × 812 px abrir `/?lang=en` y el menú de perfiles: el botón de cierre del panel se llama «Close» (en español, «Cerrar»); la página no tiene desplazamiento horizontal.
6. Iniciar sesión en el panel y abrir `/admin` a 375 px: **Por enlace** se apila, cada fila es un bloque con el rótulo de cada dato («Enlace», «Visitas»…) y no hay desplazamiento horizontal. A 1280 px vuelve a ser una tabla con el encabezado fijo al desplazar.
7. En el constructor, pestaña **Diseño**: la pestaña activa tiene un subrayado de 2 px. Con colores forzados, el subrayado de la activa y el de las demás tienen colores distintos.
8. `A11Y_CHECK_DISPOSABLE_DB=1 A11Y_CHECK_PROFILE=ejemplo-backend A11Y_CHECK_ADMIN_EMAIL=… A11Y_CHECK_ADMIN_PASSWORD=… npm run a11y:check -- http://localhost:8080`: sin violaciones `serious` ni `critical`, las entradas `admin-dashboard-tablas`, `home-menu-colores-forzados` y `admin-pestanas-colores-forzados` en verde.

**Resultado esperado:** el estado de un elemento nunca se comunica solo con el color: el ítem activo del menú lleva tinte, borde y tilde, la pestaña activa un subrayado, y «Actual» y la formación llevan ícono y texto. Los títulos y las cifras no usan degradado. Las tarjetas no se desplazan al pasar el puntero. Los diálogos y paneles usan la superficie elevada y un velo del color de fondo, y su botón de cierre está localizado. **Por enlace** y **Por portal** se leen en el teléfono sin desplazamiento horizontal y, en pantallas anchas, con el encabezado fijo.

**Ejecutado** (27 de diciembre de 2026, contra la API de la rama y el `build` del frontend con `vite preview` y la base descartable `portfolio_relook_f3_manual`, con Chrome controlado por `puppeteer-core`): pasos 1 a 7 por sus medidas (transcripción en `verification/5.4-tc73.txt` del change) y el paso 8 con `a11y:check`. No se ejecutó en Firefox, con un lector de pantalla ni con el modo de alto contraste real de Windows (se emuló `forced-colors`). El menú se corrigió en este change para exponer `role="menuitem"` en cada perfil (antes solo lo tenía el contenedor) y para que la flecha abajo mueva el foco.

![Por enlace apilada en 375 px](manual/tc73-tabla-apilada.jpg)

*El Dashboard a 375 px: **Por enlace** como bloques con rótulo en cada dato.*

### TC-74 — La política estricta no rompe el sitio ni el panel 🔍

**Precondición:** bases descartables (nunca la del owner: cada carga registra una visita) con el seed y con el ejemplo, la API de la rama y la imagen de `frontend/Dockerfile` delante (la CSP la agrega Caddy: `vite dev` no sirve), Chrome con la consola abierta.
**Pasos:**
1. `curl -sI http://localhost:8090/tech-lead-dotnet` (y `/admin/login`): trae `Content-Security-Policy` con `style-src 'self' 'sha256-…' 'sha256-…'` y `font-src 'self'`, y sin `unsafe-inline`, `unsafe-eval`, `googleapis` ni `gstatic`. Una ruta de la API (`/api/curated-profiles/all`) no trae esa cabecera.
2. Abrir `/tech-lead-dotnet?lang=es`, `?lang=en` a 375 px, la home `/` y el diálogo de impresión de un perfil: la consola sin violaciones y la pestaña **Network** sin ninguna petición a otro origen (ni `fonts.googleapis.com` ni `fonts.gstatic.com`).
3. Iniciar sesión, abrir un perfil, pestaña **Diseño**, y elegir en **Fuente del cuerpo** `Poppins`, `Playfair Display`, `JetBrains Mono`, `Lora` y `Merriweather` (y `Playfair Display` en **Fuente de títulos**): el selector abre y cierra sin violaciones, la vista previa cambia de tipografía y en **Network** solo aparecen la hoja y los `woff2` de `/assets/` del mismo origen.
4. Con el modo **Móvil** de la vista previa, repetir el paso 3: el marco muestra la familia elegida (`document.fonts` del marco la marca `loaded`) y la consola sigue limpia.
5. Abrir un diálogo (por ejemplo **Nuevo perfil**), un menú **Más acciones**, la barra lateral como panel a 375 px y el selector de otro formulario: sin violaciones y con el desplazamiento del fondo bloqueado mientras están abiertos.
6. Guardar un cambio con éxito y otro con la API detenida (o **Offline** en DevTools): el aviso aparece abajo a la derecha (encima de la barra de acciones cuando hay una), el de éxito se cierra solo a los 5 s y el de error a los 10 s, se pausa con el puntero o el foco encima y se cierra con **Cerrar aviso**.
7. Vuelta atrás: arrancar el contenedor con `CSP_HEADER=Content-Security-Policy-Report-Only`: `curl -sI` trae solo `Content-Security-Policy-Report-Only` con la misma política, y un `<style>` insertado desde la consola se aplica y queda como reporte (con la política activa se bloquea).
8. `A11Y_CHECK_DISPOSABLE_DB=1 A11Y_CHECK_ADMIN_EMAIL=… A11Y_CHECK_ADMIN_PASSWORD=… npm run a11y:check -- http://localhost:8090` y `npm run perf:budget`: `a11y:check` termina con «Violaciones de CSP: ninguna» y la entrada `admin-csp-recorrido` en verde; `perf:budget` dentro de los 155 KB y sin hosts de Google en `dist/`.

**Resultado esperado:** ninguna pantalla, diálogo, menú, selector ni aviso registra una violación de CSP; las cinco familias de los temas salen del propio sitio, bajo demanda y sin bytes en el arranque; el aviso de éxito se anuncia en una región `status` y el de error en una `alert`, ambas presentes desde que carga el panel; y con `Content-Security-Policy-Report-Only` el sitio vuelve a funcionar sin reconstruir la imagen.

**Ejecutado** (27 de diciembre de 2026, contra la API de la rama y la imagen de `frontend/Dockerfile` (Caddy) con las bases descartables `portfolio_csp_check` (seed) y `portfolio_csp_example` (ejemplo), con Chrome controlado por `puppeteer-core` (transcripciones en `verification/` del change): pasos 1 a 4 y 6 a 8 con el vigilante de CSP en cada página (`verification/6.5-tc74.txt`, `6.2-*`, `6.4-report-only.txt`); los diálogos, menús, selects y el panel móvil del paso 5 los recorren las entradas de `a11y:check` (144 cargas con el seed, 124 con el ejemplo y 91 con el tema claro del panel, todas con 0 `serious` ni `critical` y «Violaciones de CSP: ninguna»). Con el vigilante aparecieron y se corrigieron en este change tres violaciones que la política anterior ocultaba: la prueba de `new Function` de Zod (`script-src` bloqueó `eval`, en todo el panel; se fijó `jitless`), el vaciado del `<style>` de Radix Select que React reasigna en cada render (se autorizó el hash de la cadena vacía) y un fundido del aviso de éxito medido a mitad de camino por axe. No se ejecutó en Firefox, con un lector de pantalla ni detrás del dominio con HTTPS, y el paso 6 se verificó con un PATCH interceptado y no con la API detenida.)

### TC-75 — La entrada de las secciones acompaña el desplazamiento y nunca deja contenido oculto 🔍

**Precondición:** una base descartable con el ejemplo (nunca la del owner: cada carga registra una visita), la API de la rama y la imagen de `frontend/Dockerfile` delante, Chrome con DevTools (pestaña **Network** y emulación de **prefers-reduced-motion**) y, si hay, Firefox.
**Pasos:**
1. En Chrome, abrir `/ejemplo-backend` (o `/tech-lead-dotnet` con el seed) y bajar: cada sección aparece con un fundido corto mientras entra, y las que están debajo del primer pliegue esperan transparentes hasta asomar. En **Elements**, las secciones llevan `data-motion="scroll"`, y en **Network** no aparece el chunk `entrance-animation-….js` (a 375 px, vigilar que el título de una sección alta no se lea con demasiada transparencia).
2. Con `prefers-reduced-motion: reduce` emulado en DevTools y recargando: sin animación, todo visible y `data-motion="off"`.
3. Con `?theme=minimal` (tema sin animaciones): igual que el paso 2.
4. Vista previa de impresión del navegador (Ctrl+P) de la vista pública: todas las secciones visibles, sin desplazamiento ni transparencia.
5. En Firefox, o en un navegador sin `animation-timeline`: `data-motion="on"`, la entrada es la de Motion (el chunk `entrance-animation` se pide una vez) y, al llegar al pie, ninguna sección queda oculta.
6. En el panel, constructor de un perfil, pestaña **Selección**, vista previa de **Escritorio**: las secciones están transparentes hasta desplazar el lienzo de la vista previa y se ven al hacerlo.

**Resultado esperado:** en navegadores con soporte, la entrada es solo CSS y no descarga JS; sin soporte, la entrada es la de Motion; con movimiento reducido, con un tema sin animaciones o al imprimir, no hay ni movimiento ni contenido oculto; en ninguna rama una sección queda transparente o corrida después de haber entrado. Sin capturas: el movimiento no se ve en una imagen fija.

**Ejecutado** (28 de diciembre de 2026, contra la API de la rama y la imagen de `frontend/Dockerfile` con la base descartable de ejemplo, con Chrome 159 controlado por `puppeteer-core`; transcripción en `verification/4.4-tc75.txt` del change): paso 1, con 9 secciones en `data-motion="scroll"`, 8 transparentes al cargar a 1280 × 800 y 0 tras bajar hasta el pie, `translate` en `0px`, y ninguna petición al chunk de la entrada (`verification/3.2-red.txt`); pasos 2 y 3, con las 9 secciones en `off`, sin animación (`animation-name: none`) y opacidad 1; paso 4, emulando el medio de impresión sin haber desplazado: 9 secciones con opacidad 1, `translate: none` y `animation-name: none`; paso 6: las 9 secciones de la vista previa transparentes al abrir y 0 al desplazar el lienzo. El paso 5 se ejecutó **forzando `CSS.supports('animation-timeline…')` a falso** (9 secciones en `on`, 0 ocultas al llegar al pie y una petición al chunk de 3,3 KB gzip): Firefox no estaba instalado en esta ejecución. No se ejecutó a 375 px a mano ni con un lector de pantalla.

### TC-76 — Cambiar de perfil sin perder el lugar ni el foco 🔍

**Precondición:** una base descartable con el ejemplo (nunca la del owner: cada carga registra una visita), la API de la rama y la imagen de `frontend/Dockerfile` delante, y Chrome con DevTools (pestaña **Network**, emulación de **prefers-reduced-motion** y *Throttling*).
**Pasos:**
1. En Chrome, desde la home, elegir un perfil del menú **Perfiles**: un fundido corto (200 ms), el perfil aparece ya con su hero, sin el esqueleto de carga, y el foco queda en el nombre (el `h1`).
2. Repetirlo con el teclado: **Enter** en **Perfiles**, flechas hasta un perfil y **Enter**. El foco queda en el nombre y el siguiente **Tab** sigue desde el hero (el `h1` no entra en el orden de tabulación).
3. Volver con el nombre de la barra superior: el mismo fundido hacia la home y el foco en su nombre.
4. En **Network**, filtrando por `curated-profiles`: una sola petición a `/api/curated-profiles/<slug>` por cambio (ninguna si el perfil sigue en la caché de 5 minutos), y en el Dashboard del panel, una sola visita nueva por perfil.
5. Con `prefers-reduced-motion: reduce` emulado y recargando: el cambio de perfil es inmediato, sin fundido, y el foco igual queda en el nombre.
6. Con la red limitada (**Slow 4G**) o bloqueando la respuesta de la API unos segundos: al elegir el perfil, la barra de direcciones no cambia hasta que llega la respuesta o pasa 1 segundo; pasado ese tiempo navega sin transición y se ve el esqueleto, sigue habiendo una sola petición y el foco llega al nombre cuando carga el perfil.
7. **Ctrl+clic** (o clic con la rueda) sobre un perfil del menú: abre otra pestaña, sin espera ni transición en esta.
8. **Atrás** del navegador desde el perfil: vuelve a la home. React Router vuelve a aplicar la transición entre rutas que ya la usaron; no espera datos, y con el perfil en la caché el hero ya está.
9. Con **Perfiles** en escritorio y la respuesta de la API demorada unos segundos: al elegir el perfil el menú se cierra y, pasados unos 150 ms, aparece en el borde inferior de la barra superior una barra fina (3 px) con un tramo que se desplaza, de nombre «Cargando perfil» (*Loading profile* en inglés); desaparece cuando llega el perfil. Con la respuesta rápida (menos de 150 ms) no aparece nunca, y no se ve al imprimir.

**Resultado esperado:** al elegir un perfil del menú o el nombre de la barra con clic primario y movimiento permitido, la barra superior muestra el indicio de carga si la respuesta tarda más de 150 ms, y la transición muestra el perfil nuevo ya con sus datos (sin esqueleto), con una sola petición y una sola visita; con movimiento reducido, con un tema sin animaciones, con modificadores o sin soporte de `document.startViewTransition`, el enlace navega sin esperar; pasado 1 segundo sin respuesta navega sin transición. En todos los casos el foco queda en el nombre del perfil (o en el contenido si no hay perfil), y no se mueve en la carga inicial, con atrás o adelante ni al cambiar el idioma. Sin capturas: el movimiento no se ve en una imagen fija.

**Ejecutado** (28 de diciembre de 2026, contra la API de la rama y la imagen de `frontend/Dockerfile` con la base descartable de ejemplo, con Chrome 159 controlado por `puppeteer-core` en 1280 × 800 (transcripción en `verification/6.1-tc76.txt` del change). Pasos 1 y 2, con el teclado: `startViewTransition` se llamó una vez, el esqueleto no apareció desde el clic, el foco quedó en `h1#hero-title`, hubo una sola petición a `/api/curated-profiles/ejemplo-backend` y una sola fila nueva de `ProfileView` en la base. Paso 3: una llamada, foco en el `h1` de la home y ninguna petición (el perfil seguía en la caché de 5 minutos, igual que antes de este change). Paso 5: cero llamadas a `startViewTransition` y el foco en el `h1`. Paso 6, con la respuesta demorada 3 s: a los 0,6 s la ruta seguía en `/`, después navegó sin transición (cero llamadas), se vio el esqueleto, una petición, una visita y el foco final en el `h1`. Paso 7: con Ctrl pulsado el clic abrió una pestaña nueva, sin `startViewTransition` ni `aria-busy` en esta. Paso 8: `startViewTransition` se llamó una vez (la llama React Router al volver), sin esqueleto y sin peticiones. `a11y:check` recorre la entrada `home-menu-navegacion` en escritorio y móvil con la pasada de movimiento reducido (foco en `#hero-title`, 0 violaciones, «Violaciones de CSP: ninguna»). Además, `perf:check` (5 corridas) con la transición dio las mismas medianas que sin ella (Performance 95, LCP 2,7 s, CLS 0,002). No se ejecutó en Firefox, Safari ni con un lector de pantalla, y los pasos 4 (Dashboard del panel) y 6 con *Slow 4G* de DevTools se cubrieron contando filas de la base y demorando la respuesta desde el navegador.) El 30 de diciembre de 2026, contra la imagen de este change (transcripción en `verification/3.1-indicador.txt`): paso 9, con la respuesta demorada 2,5 s, a los 60 ms todavía no había barra y a los ~410 ms apareció la barra de 3 px pegada al borde inferior de la barra superior, con el menú ya cerrado y `aria-busy="true"` en el `<header>`; al llegar el perfil desapareció. Con la respuesta rápida nunca apareció; con movimiento reducido el enlace navega sin esperar y no hay barra. `a11y:check` con panel: 0 violaciones y «Violaciones de CSP: ninguna»; `perf:check` (5 corridas): Accessibility 100 en las tres páginas públicas (96 en `/ejemplo-backend` antes de acortar el fundido de 40 % a 20 %), Performance 95, 95 y 96, LCP 2,7, 2,7 y 2,4 s y CLS 0,002.

---

## 3. Casos del backoffice

### TC-11 — Entrar al panel ✅

**Pasos:** abrir `/admin`.
**Resultado esperado:** redirige a `/admin/login`. Tras entrar con credenciales válidas, se llega al Dashboard y se vuelve al destino original si se había pedido otra ruta.

![Login del backoffice](manual/tc11-login.jpg)

![Error de credenciales](manual/tc11-login-error.jpg)

*Con un email inexistente y una contraseña de relleno: `Email o contraseña incorrectos`.*

La sesión es una cookie **httpOnly**: el cliente nunca guarda el JWT y el estado se deriva de `GET /api/auth/me`. Al expirar (`JWT_EXPIRES_IN`, por defecto `1d`), el panel vuelve al login en la siguiente petición.

### TC-12 — Crear un perfil curado para una vacante ✅

**Precondición:** sesión iniciada.
**Pasos:**
1. `/admin/perfiles` → **Nuevo perfil**.
2. Pestaña **Identidad**: `slug` en kebab-case (es la URL, y se valida), `title`, `headline` (opcional: vacío usa el titular del perfil base) y `description` en ES y EN, `roleType` (agrupa el menú) y `techFocus`.
3. Guardar.

**Resultado esperado:** el perfil se crea y el constructor queda abierto sobre él. Un slug repetido devuelve **409**.

**Equivalente por API** 🔍:

```bash
curl -s -X POST $API/api/admin/curated-profiles -H "$AUTH" \
  -H 'Content-Type: application/json' -d '{
  "slug": "acme-tech-lead",
  "title":    { "es": "Tech Lead .NET", "en": "Tech Lead .NET" },
  "headline": { "es": "14 años construyendo y liderando equipos .NET",
                "en": "14 years building and leading .NET teams" },
  "roleType": { "es": "Tech Lead", "en": "Tech Lead" },
  "techFocus": ".NET",
  "visibility": "PRIVATE"
}' | jq '{id, slug, visibility}'
```

**Ejecutado el 5 de octubre de 2026:**

```
POST /api/admin/curated-profiles       -> 201  slug=suite-demo visibility=PRIVATE
  defaults: layout=classic views=0 filterTags=[]
POST con el mismo slug                 -> 409
POST con un campo fuera del DTO        -> 400
POST omitiendo "title" (obligatorio)   -> 500  ❌ antes del arreglo de D-02 — ver § 6.1
POST omitiendo "title" (obligatorio)   -> 400  ✅ después: "title should not be null or undefined"
POST con accentColor                   -> 400  campo retirado (retire-accent-color)
```

> **Recomendado:** crealo `PRIVATE` y pasalo a `PUBLIC` recién cuando esté listo (TC-16). Un `PRIVATE` devuelve 404, así que nadie lo encuentra mientras lo armás.

![Lista de perfiles curados](manual/tc12a-perfiles-lista.jpg)

*La lista muestra el slug, la visibilidad, la taxonomía y las visitas de cada perfil.*

![Pestaña Identidad del constructor](manual/tc12b-identidad.jpg)

*Pestaña Identidad, con la vista previa en vivo a la derecha: `2 experiencias · 3 categorías · 1 proyecto` ya filtradas (en `ejemplo-backend`).*

Los campos que no mandás toman su valor por defecto: `filterTags`, `includeIds`, `excludeIds`, `sectionsOrder` y `sectionsHidden` vacíos, `layout` en `classic`, `visibility` en `PUBLIC`.

> **Nota.** `accentColor` se retiró en el change `retire-accent-color`: ya no existe en la API y un cuerpo que lo traiga responde 400. El acento de un perfil es `themeOverrides.colors.accent` (TC-15).

### TC-13 — Elegir qué entra con tags y overrides ✅

Tres mecanismos, en este orden:

| Mecanismo | Efecto |
|---|---|
| `filterTags` | Entra el item que comparta **al menos un** tag. **Vacío = entra todo** |
| `includeIds` | Fuerza la inclusión. Solo funciona con items **visibles** |
| `excludeIds` | Fuerza la exclusión. **Siempre gana**, incluso sobre `includeIds` |

**Pasos:** pestaña **Selección** → los tags disponibles aparecen como chips (clic para activar o desactivar) y los bloques **Experiencias**, **Skills** y **Proyectos** tienen los botones *Incluir* y *Excluir* en cada fila (skills y proyectos, en TC-43). El preview de la derecha se recalcula con cada clic.

**Resultado esperado:** el preview refleja el filtro. Varios clics seguidos se acumulan: cada uno parte del estado anterior, no del render inicial. *Incluir* y *Excluir* de un mismo ítem no pueden quedar presionados a la vez: el segundo apaga al primero.

**Equivalente por API:**

```bash
ID=<id del perfil>
curl -s -X PATCH $API/api/admin/curated-profiles/$ID -H "$AUTH" \
  -H 'Content-Type: application/json' -d '{
  "filterTags": ["dotnet", "leadership"],
  "includeIds": ["<id de una experiencia que quiero sí o sí>"],
  "excludeIds": ["<id de algo que no aplica>"]
}' | jq '{filterTags, includeIds, excludeIds}'

# Ver los tags que existen:
curl -s $API/api/admin/experiences -H "$AUTH" | jq -r '[.[].tags[]] | unique | join(", ")'
```

**Ejecutado**, con dos experiencias de prueba que comparten el tag `suite-tag`, una visible y otra oculta:

```
filterTags vacío                          -> 16 experiencias (entra todo lo visible)
filterTags=[suite-tag]                    -> 1; la visible entró, la oculta no
includeIds sobre una experiencia oculta   -> no entró  (includeIds no fuerza invisibles)
mismo id en includeIds y excludeIds       -> no entró  (excludeIds siempre gana)
```

El orden de salida siempre es cronológico: `startDate` descendente, `order` ascendente como desempate. No se reordena item por item, a propósito: todos los perfiles cuentan la historia en el mismo sentido.

![Pestaña Selección](manual/tc13-seleccion.jpg)

*Los tags activos arriba y el universo de tags disponible debajo, sacado de los datos reales. La vista previa se recalcula con cada clic.*

### TC-43 — Ajustar skills y proyectos de un perfil ✅

**Precondición:** base de ejemplo, **descartable** (nunca `portfolio`: cada carga pública registra una visita), con la API y el frontend levantados (de preferencia la imagen de `frontend/Dockerfile`) y la sesión del panel iniciada en `/admin`.

**Pasos:**
1. `/admin/perfiles` → abrí **ejemplo-overrides** → pestaña **Selección**. Mirá los bloques **Experiencias**, **Skills** y **Proyectos** y el contador del preview.
2. En **Buscar skill** escribí `kot`. Después borrá el texto.
3. En **Kotlin** (categoría *Lenguajes*) pulsá **Excluir** para quitar la exclusión.
4. En **React** (categoría *Frontend*) pulsá **Incluir**.
5. En **Plataforma de Reservas** pulsá **Excluir**. Después pulsá **Incluir** en el mismo proyecto y otra vez **Incluir** para dejarlo sin override.
6. Volvé a pulsar **Excluir** en **Plataforma de Reservas**. Mirá la fila de **Prototipo en Pausa**.
7. Pulsá **Guardar**. En una **ventana privada**, abrí `/ejemplo-overrides` y mirá **Skills** y **Proyectos**.
8. Por la API, agregá un id inexistente a `excludeIds` del perfil (ver abajo) y recargá la ficha en el panel. Pulsá **Quitar** en el aviso y **Guardar**.

**Resultado esperado:**
1. **Kotlin** tiene **Excluir** presionado y el encabezado de *Lenguajes* indica «1 excluida». **Herramienta Interna de Métricas** tiene **Incluir** presionado. **Terracota Demo** y **Prototipo en Pausa** llevan la insignia **Oculta** u **Oculto**. El preview dice «2 experiencias · 3 categorías · 2 proyectos».
2. Con `kot` solo se ve *Lenguajes* con **Kotlin**; el preview no se recalcula. Al borrar el texto vuelven las cuatro categorías.
3. **Excluir** de Kotlin deja de estar presionado, el encabezado de *Lenguajes* ya no cuenta ninguna y Kotlin aparece en *Lenguajes* en el preview; el contador no cambia.
4. El preview pasa a «4 categorías» y muestra *Frontend* solo con React.
5. Con **Excluir**, el preview pasa a «1 proyectos» (el contador no pone el singular). Con **Incluir**, Excluir se apaga solo y vuelven los 2 proyectos. El segundo **Incluir** deja el proyecto sin override (sigue en el preview porque comparte tags).
6. El preview vuelve a «1 proyectos». **Prototipo en Pausa** tiene **Incluir** deshabilitado, con la descripción «Oculto: no entra aunque lo incluyas».
7. Se guarda sin errores. La vista pública muestra *Frontend* con React, *Lenguajes* con Kotlin y en **Proyectos** solo *Herramienta Interna de Métricas*. *Prototipo en Pausa* no aparece.
8. Al recargar, la pestaña dice «1 referencia a un ítem que ya no existe» y salir con **Volver** no pide confirmación. Después de **Quitar**, la ficha queda con cambios sin guardar; al guardar, `excludeIds` ya no tiene el id inexistente y conserva el de Plataforma de Reservas.

**Errores típicos:** buscar una categoría en **Buscar skill** (busca por nombre de skill, no de categoría). Esperar que **Incluir** reviva un ítem oculto: hay que marcarlo **Visible en el sitio** en su pantalla. Esperar que excluir una categoría entera exista: se excluyen sus skills una por una. Pulsar **Incluir** en un ítem excluido ya quita la exclusión: los dos botones no pueden quedar presionados a la vez.

**Por la API** (con la cookie de sesión de § 0; los ids salen de `GET /api/admin/skill-categories` y `GET /api/admin/projects`):

```text
PATCH /api/admin/curated-profiles/:id {"includeIds":["<id React>","<id Brújula>","<id Terracota>","<id Herramienta>"],
                                       "excludeIds":["<id Atlas>","<id Plataforma>","id-inexistente"]} -> 200
POST  /api/admin/curated-profiles/preview  (mismo borrador)  -> skillCategories con Frontend [React], projects sin Plataforma
GET   /api/curated-profiles/ejemplo-overrides               -> mismas experiences, skillCategories y projects que el preview
```

**Ejecutado** (29 de octubre de 2026, imagen de `frontend/Dockerfile` en `localhost:8096`, API local y la base descartable `portfolio_ovr_example`, sembrada con el ejemplo; Chrome no headless con la sesión del panel iniciada por `fetch('/api/auth/login')`, sin escribir la contraseña en un navegador, y un contexto sin sesión para el sitio; evidencia en `openspec/changes/add-builder-skill-project-overrides/verification/`): los pasos 1 a 8 dieron lo esperado con los contadores de arriba. El preview y la ruta pública devolvieron `experiences`, `skillCategories` y `projects` idénticos con el perfil guardado, y el `PATCH` llevó solo ids en `includeIds` y `excludeIds`. `a11y:check` con el panel dio 0 violaciones y axe sobre la pestaña **Selección** (escritorio y móvil) también; la consola, sin errores.

![Bloques Skills y Proyectos de ejemplo-overrides](manual/tc43-overrides.jpg)

*Kotlin excluida (y «1 excluida» en su categoría), la inclusión de Herramienta Interna de Métricas y el proyecto oculto con **Incluir** deshabilitado.*

### TC-14 — Ordenar y ocultar secciones ✅

Las diez secciones conocidas: `hero`, `stats`, `experience`, `skills`, `projects`, `repositories`, `education`, `certifications`, `presence`, `contact` (el caso se ejecutó cuando eran nueve; `repositories` se sumó con el change `add-featured-repositories`).

**Pasos:** pestaña **Diseño**, bloque *Secciones*: cada fila tiene un interruptor de visibilidad y las flechas **Subir** y **Bajar**.

**Resultado esperado:** el preview respeta el orden y el ocultado. Dos reglas que conviene conocer:

- Una sección **con datos** que no figure en `sectionsOrder` **se agrega al final**. Para ocultarla hay que ponerla en `sectionsHidden`.
- Una sección **sin datos** no se renderiza aunque esté en el orden.

![Pestaña Diseño con las secciones](manual/tc14-secciones.jpg)

*Las secciones de `ejemplo-secciones`, reordenadas, con **Estadísticas** y **Presencia** apagadas.*

```bash
curl -s -X PATCH $API/api/admin/curated-profiles/$ID -H "$AUTH" \
  -H 'Content-Type: application/json' -d '{
  "sectionsOrder": ["hero", "experience", "skills", "projects", "stats", "contact"],
  "sectionsHidden": ["education", "certifications"]
}' | jq '{sectionsOrder, sectionsHidden}'
```

**Ejecutado** sobre un borrador sin proyectos ni formación que pasen el filtro:

```
sectionsOrder=[hero,experience]                        -> sections=[hero,experience]
sectionsOrder=[hero,skills,experience,contact]
            + sectionsHidden=[skills]                  -> sections=[hero,experience,contact]
                                                          hiddenSections=[skills]
```

> **Desde el change `unify-section-catalog`** el catálogo es uno solo, con **9** secciones, y el **backend** aplica el relleno: `sections` trae además, al final y en orden canónico, las secciones con datos que no figuran en `sectionsOrder` ni están ocultas. Es el orden final que se renderiza. La transcripción de arriba es anterior al change y muestra `sections` sin ese relleno. Un id fuera del catálogo en `sectionsOrder` o `sectionsHidden` ahora responde 400.

### TC-15 — Personalizar el tema ✅

**Pasos:** pestaña **Diseño**, bloque *Tema*:

1. **Tema base** — uno de los cinco presets.
2. **Colores** — ocho controles: Fondo, Fondo suave, Tarjeta, Borde, Texto, Texto tenue, Acento y Acento 2.
3. **Densidad** — Compacta, Cómoda o Amplia.
4. **Restablecer** — vuelve al preset y descarta los ajustes.

> **Perfiles existentes.** Al retirarse `accentColor` (`retire-accent-color`), el color de cada perfil pasó a `themeOverrides.colors.accent`. Por eso el customizador muestra el **Acento** de esos perfiles como una diferencia respecto del preset, y **Restablecer** lo devuelve al del preset (`#38bdf8` en `modern-dark`). Varios de esos colores contrastan poco con el fondo oscuro: se corrigen desde este mismo control, perfil por perfil.

**Resultado esperado:** el preview cambia al instante, porque los tokens se aplican como variables CSS `--t-*` en el contenedor del preview, no en el documento. Y **solo se guardan las diferencias** contra el tema base, en `themeOverrides`: si mañana cambia el preset, el perfil hereda la mejora y conserva su ajuste.

```bash
curl -s $API/api/admin/themes -H "$AUTH" | jq -r '.[] | "\(.id)  \(.slug)"'

curl -s -X PATCH $API/api/admin/curated-profiles/$ID -H "$AUTH" \
  -H 'Content-Type: application/json' -d '{
  "themeId": "<id del tema base>",
  "themeOverrides": { "colors": { "accent": "#5B2C87" }, "density": "compact" }
}' | jq '{themeId, themeOverrides}'
```

**Ejecutado:**

```
GET /api/admin/themes  -> 5 temas: corporate, elegant, minimal, modern-dark, modern-light
PATCH themeOverrides   -> se guarda {"colors":{"accent":"#5B2C87"}}, solo la diferencia
```

![Customizador de tema](manual/tc15-tema.jpg)

*Tema base, los ocho colores con su valor hexadecimal, y **Restablecer** para volver al preset.*

### TC-16 — Publicar, proteger o esconder ✅

Un perfil tiene **tres ejes independientes**, y la pestaña **Publicación** los presenta por separado:

| Eje | Decide | Dónde se cambia |
|---|---|---|
| **Visibilidad** (`PUBLIC` / `PROTECTED` / `PRIVATE`) | **quién puede abrir** el perfil por su link | selector *Visibilidad* |
| **Enumeración** (`listed`) | **si se enumera** en el menú de la home, el listado público y el sitemap. No cambia el acceso | interruptor *Enumerar en la home y el sitemap* (TC-23) |
| **Archivado** (`archivedAt`) | **si sigue vivo**: archivado responde 404 siempre y gana sobre los otros dos | botón *Archivar* (TC-22) |

| Visibilidad | Sin token | Con token | En el sitemap |
|---|---|---|---|
| `PUBLIC` | 200 | — | **Sí**, si está enumerado |
| `PROTECTED` | **401** | 200 | No |
| `PRIVATE` | **404** | 404 | No |
| cualquiera, **archivado** | **404** | **404** | No |

**Pasos:** pestaña **Publicación** → selector *Visibilidad*. Al elegir `PROTECTED` aparece el campo del token, que pasa a ser obligatorio. El bloque del link ofrece copiarlo y abrirlo.

```bash
# Publicar
curl -s -X PATCH $API/api/admin/curated-profiles/$ID -H "$AUTH" \
  -H 'Content-Type: application/json' -d '{"visibility":"PUBLIC"}' | jq .visibility

# Proteger con token
curl -s -X PATCH $API/api/admin/curated-profiles/$ID -H "$AUTH" \
  -H 'Content-Type: application/json' \
  -d "{\"visibility\":\"PROTECTED\",\"accessToken\":\"$(openssl rand -hex 16)\"}" | jq '{visibility, accessToken}'
```

**Ejecutado**, recorriendo las tres visibilidades sobre el mismo perfil:

```
PUBLIC    sin token -> 200
PROTECTED sin token -> 401
PROTECTED con token -> 200
PRIVATE   sin token -> 404
PRIVATE   con token -> 404   (no revela que existe)
slug inexistente    -> 404   (indistinguible del PRIVATE)
el PRIVATE figura en el sitemap -> no
```

![Pestaña Publicación](manual/tc16-publicacion.jpg)

*Visibilidad, el link público con copiar y abrir, y el contador de visitas del perfil.*

Después de proteger algo, ejecutá TC-10: es la comprobación que importa.

### TC-17 — Previsualizar sin guardar 🔍

El preview **no lo calcula el navegador**: lo resuelve el backend con el mismo servicio que la ruta pública (`CuratedProfileComposer`), para que no puedan divergir. Lo que ves es lo que verá quien reciba el link.

```bash
curl -s -X POST $API/api/admin/curated-profiles/preview -H "$AUTH" \
  -H 'Content-Type: application/json' -d '{
  "title":    { "es": "Prueba", "en": "Test" },
  "headline": { "es": "Probando filtros", "en": "Testing filters" },
  "filterTags": ["dotnet"],
  "layout": "sidebar"
}' | jq '{experiencias: (.experiences|length), skills: (.skillCategories|length), secciones: .sections}'
```

No persiste nada. Sirve para tantear un filtro antes de tocar un perfil ya publicado.

**Idioma de la vista previa.** En el constructor, el conmutador **ES / EN** del panel de vista previa pide el preview en el otro idioma (`?locale=en`). Es estado de vista, no del perfil: no se guarda ni viaja en el guardado, y al recargar vuelve a español. Los dos idiomas conviven en caché, así que volver al anterior es instantáneo.

**Aviso de faltantes.** El preview devuelve además `missingTranslations`: los campos bilingües que están vacíos en el idioma pedido y caerían al español. La pestaña **Publicación**, junto al link público, lo muestra con el conteo y la lista agrupada por entidad (por ejemplo, «Acme Corp — Backend: Logros»); si no falta nada, lo dice en una línea («Sin faltantes de traducción en EN»). Es solo informativo: no impide guardar ni publicar, porque hay perfiles que se mandan solo en español. Un texto igual en los dos idiomas (`Tech Lead`, `.NET`) no cuenta como faltante. La ruta pública no trae este informe.

```bash
curl -s -X POST "$API/api/admin/curated-profiles/preview?locale=en" -H "$AUTH"   -H 'Content-Type: application/json' -d '{ "filterTags": ["dotnet"] }'   | jq '.missingTranslations'
```

> **Cuidado con los nombres:** lo que **mandás** usa `sectionsOrder` y `sectionsHidden`; lo que **vuelve resuelto** trae `sections` (ya ordenadas y filtradas) y `hiddenSections`. Es la diferencia entre la configuración y el resultado.

![Vista previa en inglés con un borrador sin guardar](manual/tc17-preview-en.jpg)

*La vista previa en EN de `ejemplo-backend` con el slug editado y sin guardar: es estado de vista, no se persiste.*

### TC-18 — Medir qué pasó con los links ✅

**Pasos:** `/admin` es el dashboard.

- **Rango:** 7, 30 (por defecto), 90 días o el último año.
- **Totales:** Visitas en el rango · Perfiles vistos · Idiomas.
- **Tablas:** por día, por perfil (con enlace al constructor y a la vista pública) y por idioma.

```bash
curl -s "$API/api/admin/analytics/views?from=2026-09-01&to=2026-10-04" -H "$AUTH" | jq '{
  total,
  porPerfil: [.byProfile[] | {slug, views}],
  porIdioma: .byLocale
}'
```

**Ejecutado.** Acá apareció el defecto D-01, ya corregido:

```
views del perfil antes                 -> 2
tras 2 visitas a la ruta pública       -> 4   ✅ el contador sube
tras un preview del panel              -> 4   ✅ el preview no cuenta como visita
GET analytics/views?from=hoy&to=hoy    -> total=0   ❌ antes del arreglo; debía ser 4
GET analytics/views?from=hoy&to=hoy    -> total=4   ✅ después del arreglo
```

El contador del perfil y el registro de `ProfileView` siempre funcionaron. Lo que fallaba era el **rango** del agregado: `to` era exclusivo y el dashboard pide `[hoy-29, hoy]`, así que las visitas de hoy no aparecían nunca. Ver § 6.1.

![Dashboard de analítica](manual/tc18-dashboard.jpg)

*Capturada el 29 de octubre de 2026 sobre la base de ejemplo, con sesión iniciada: 105 visitas en 30 días, en 5 perfiles y 2 idiomas (el archivado conserva las suyas). Las siete tablas: por día, por perfil, por idioma, por origen, por enlace, por portal y por tipo (las dos nuevas, con su estado vacío: el ejemplo no trae enlaces).*

De cada visita se guarda el perfil, el idioma, la fecha y la IP **solo como HMAC** con `ANALYTICS_SALT`. No hay cookies de seguimiento: la cookie de sesión del panel solo se lee para reconocer tus visitas y no se guarda. Las visitas se registran únicamente en la ruta pública, nunca en el preview, y si el registro falla la respuesta al visitante no se altera.

### TC-39 — Las visitas propias y de bots no suman ✅

**Precondición:** base de ejemplo, **descartable** (nunca `portfolio`: cada carga pública registra una visita), con la API y el frontend levantados y la sesión del panel iniciada en `/admin`. Para el paso 3, `$API` es la URL de la API.

**Pasos:**
1. Anotá el **Dashboard** (30 días): el total de *Personas* y las visitas de `ejemplo-backend` en `/admin/perfiles`.
2. Con la sesión del panel iniciada, abrí `/ejemplo-backend` (o pedí el perfil con la cookie de sesión).
3. Desde la terminal, sin sesión: `curl -s -o /dev/null -H "User-Agent: Mozilla/5.0 (compatible; Googlebot/2.1)" $API/api/curated-profiles/ejemplo-backend` y otra vez con `-H "User-Agent:"` (sin User-Agent).
4. En una **ventana privada**, abrí `/ejemplo-backend`.
5. Recargá el Dashboard y `/admin/perfiles`.

**Resultado esperado:**
1. En la base de ejemplo: *Personas* 105 (el total) y `ejemplo-backend` con 26 visitas.
2. La visita queda como *Tus visitas*: el total y las visitas del perfil **no cambian**.
3. Dos visitas de *Bots*: tampoco suman.
4. Esa visita sí suma: el total pasa a 106 y `ejemplo-backend` a 27.
5. **Por tipo** muestra *Personas*, *Tus visitas* y *Bots* en ese orden, y la columna de visitas de cada perfil coincide con las de personas de **Por perfil**.

**Errores típicos:** Si abrís tu sitio sin la sesión del panel (otro dispositivo, una ventana privada, una sesión vencida), la visita cuenta como una persona más. Un bot que se hace pasar por un navegador común también cuenta como persona: se reconoce por su User-Agent, no por su comportamiento. Las visitas de los scripts de calidad (`print:check`, `a11y:check`, `perf:check`, `manual:capture`) quedan como *Bots*.

**Ejecutado** (28 de octubre de 2026, base de ejemplo descartable, API local; la sesión se inició por `POST /api/auth/login` y se reusó su cookie, sin escribir la contraseña en un navegador; evidencia en `openspec/changes/classify-profile-views/verification/`):

```text
base de ejemplo (antes)              -> Personas 105 · Tus visitas 0
perfil con la cookie de sesión (x2)  -> filas OWNER, views del perfil igual
Googlebot y sin User-Agent           -> filas BOT, views igual
navegador sin sesión (ejemplo-backend)-> fila HUMAN, views 26 -> 27
GET analytics/views                  -> total 106 · byKind HUMAN 106, OWNER 2, BOT (las 2 del paso 3)
views de cada perfil                 -> igual a sus filas HUMAN
```

Sin captura propia: el Dashboard con la tabla **Por tipo** es la de TC-18. Los e2e `view-kind.e2e-spec.ts` cubren la cookie, el `Authorization: Bearer`, la cookie vencida o forjada, Googlebot, HeadlessChrome y la ausencia de User-Agent.

### TC-41 — Compartir un perfil con un enlace de seguimiento ✅

**Precondición:** base de ejemplo, **descartable** (nunca `portfolio`: cada carga pública registra una visita), con la API y el frontend levantados (de preferencia la imagen de `frontend/Dockerfile`), la sesión del panel iniciada en `/admin` y un perfil `Público` guardado (`ejemplo-backend`).

**Pasos:**
1. `/admin/perfiles` → `ejemplo-backend` → pestaña **Publicación**. En **Enlaces de seguimiento**, escribí la etiqueta `Cobalto — Laura, RR. HH.`, el portal `linkedin` y **Crear enlace**.
2. En la fila nueva pulsá **Copiar link**. El portapapeles queda con `https://<tu-sitio>/ejemplo-backend?via=<código>` (10 caracteres).
3. En una **ventana privada** (sin la sesión del panel), pegá el link y abrilo. Recargá la pestaña **Publicación**: el enlace muestra **1 apertura**.
4. Abrí también `/ejemplo-backend?src=indeed` en la ventana privada. En **Publicación**, **Link genérico por portal** → `indeed` → **Copiar link por portal** da esa misma URL sin crear ningún enlace.
5. `/admin` → **Por enlace** y **Por portal**: el enlace con su apertura y los portales `linkedin` e `indeed`.
6. Volvé a **Publicación** → **Revocar** en la fila → confirmá. El enlace queda `Revocado`, sin **Copiar link**, con sus aperturas.
7. Abrí otra vez el link con el código revocado en la ventana privada: el perfil se ve igual. Las aperturas del enlace no cambian y la visita queda en **Sin enlace**.
8. Con el perfil `Público`, **Compartir en LinkedIn**: se abre una pestaña en la página de compartir de LinkedIn con la URL del perfil y un `?via=` propio; no se publica nada.

**Resultado esperado:**
1. El enlace aparece con 0 aperturas, el portal `linkedin` y el estado `Activo`.
2. La URL lleva `via=` y, en un perfil protegido, `token=` antes.
3. 1 apertura. Las tuyas (con la sesión del panel) y las de bots no cuentan.
4. `?src=indeed` suma al portal `indeed` sin tocar ningún enlace; la URL copiada es `…/ejemplo-backend?src=indeed`.
5. **Por enlace**: `Cobalto — Laura, RR. HH.` con 1 y **Sin enlace** con el resto; **Por portal**: `linkedin` 1 e `indeed` 1.
6. La revocación no se deshace; para otro envío se crea un enlace nuevo.
7. El link no deja de funcionar: revocar deja de atribuir, no corta el acceso (para cortarlo, `Privado`, `Protegido` o archivar).
8. La pestaña pide `https://www.linkedin.com/sharing/share-offsite/?url=…` con el `?via=` de un enlace `LINKEDIN_POST` que se reusa mientras esté activo.

**Errores típicos:** **Por origen** sigue diciendo `directo`: el sitio no reenvía el origen (ver C8); la atribución viaja en el link, no en el referrer. Si el destinatario reenvía el link, esas visitas también se atribuyen a su enlace. Un código copiado a medias o de otro perfil no atribuye y no da error. En un perfil protegido, un `via` válido **no** reemplaza al token. **Compartir en LinkedIn** está deshabilitado en un perfil protegido, privado, archivado o sin guardar.

**Ejecutado** (29 de octubre de 2026, imagen de `frontend/Dockerfile` en `localhost:8093`, API local y la base descartable `portfolio_share_check`, sembrada con el CV; Chrome no headless con un contexto sin sesión para las visitas y la sesión del panel iniciada por `fetch('/api/auth/login')`, sin escribir la contraseña en un navegador; evidencia en `openspec/changes/add-share-links/verification/`):

```text
Crear desde Publicación          -> código de 10 caracteres, portal linkedin, 0 aperturas
?via=<código>                    -> 1 petición del perfil (con via) · +1 ProfileView · shareLinkId del enlace · source linkedin
?src=indeed                      -> 1 petición del perfil (con src) · +1 ProfileView · shareLinkId nulo · source indeed
?via=<código>&src=indeed&lang=en -> 1 petición del perfil · +1 ProfileView · shareLinkId del enlace · source linkedin (gana el portal del enlace)
Revocar (diálogo)                -> revokedAt fijado · aperturas 2
?via=<código revocado>           -> perfil igual · +1 ProfileView sin enlace ni portal · aperturas siguen en 2
Compartir en LinkedIn (x2)       -> share-offsite?url=…?via=<código LINKEDIN_POST> · el segundo clic reusa el mismo enlace
GET /profile-prefetch.js         -> Cache-Control: no-cache
HTML de /<slug>?via=…            -> canonical y og:url sin query · mismo head que sin código
```

![Enlaces de seguimiento en Publicación](manual/tc41-enlaces.jpg)

*Capturada sobre la base de ejemplo con `manual:capture`, que crea ese enlace por la API del panel. El Dashboard con **Por enlace** y **Por portal** es la captura de TC-18.* Los e2e `share-links.e2e-spec.ts` y `share-links-admin.e2e-spec.ts` cubren el código activo, revocado, de otro perfil, inexistente y mal formado, `?src=`, el perfil protegido, el slug anterior, el agregado y el ciclo de vida.

### TC-19 — Mantener las experiencias ✅

**Pasos:** `/admin/experiencias` → **Nueva experiencia**.

| Campo | Notas |
|---|---|
| Empresa * | plano, no se traduce |
| Ubicación * | plano |
| Rol, resumen, logros | **bilingües**, con pestañas ES y EN |
| Inicio * / Fin | si marcás *Actual*, Fin queda vacío |
| Orden | desempate cuando dos comparten `startDate` |
| Tecnologías, tags, sector | listas de chips. **Los tags son los que usa `filterTags`** |
| Visible en el portafolio | si lo apagás, no aparece en ningún perfil, ni forzándolo con `includeIds` |

```bash
curl -s -X POST $API/api/admin/experiences -H "$AUTH" \
  -H 'Content-Type: application/json' -d '{
  "company": "Acme",
  "location": "Santa Cruz, Bolivia",
  "role": { "es": "Tech Lead", "en": "Tech Lead" },
  "startDate": "2024-01",
  "current": true,
  "technologies": [".NET", "Azure"],
  "tags": ["dotnet", "leadership"],
  "visible": true
}' | jq '{id, company}'
```

**Ejecutado:**

```
POST experiencia visible                       -> 201, tags=[suite-tag]
POST experiencia oculta (visible:false)        -> 201
GET /api/experiences (público) la oculta       -> no aparece
GET /api/admin/experiences la oculta           -> sí aparece, con visible=false
POST omitiendo "summary" (obligatorio)         -> 500  ❌ antes del arreglo de D-02 — ver § 6.1
POST omitiendo "summary" (obligatorio)         -> 400  ✅ después: "summary should not be null or undefined"
```

> Un tag nuevo aparece solo como chip en el constructor de **todos** los perfiles: es la forma más rápida de abrir una dimensión de filtrado nueva.
>
![Lista de experiencias](manual/tc19a-experiencias.jpg)

*Cada fila con su empresa, periodo, tags y orden.*

![Formulario de experiencia](manual/tc19b-formulario.jpg)

*Los campos bilingües llevan su conmutador ES/EN; **Logros (es)** y **Logros (en)** son dos listas, y el inglés es opcional.*


### TC-20 — Mantener skills y categorías ✅

**Pasos:** `/admin/skills`. Las skills viven dentro de categorías.

1. **Nueva categoría** — nombre bilingüe y orden.
2. Dentro de cada una, **Nueva skill** — nombre, tags, orden.
3. Una skill se mueve de categoría editando su campo de categoría.
4. Borrar una categoría **borra sus skills**; el panel lo confirma antes.

```bash
CAT=$(curl -s -X POST $API/api/admin/skill-categories -H "$AUTH" \
  -H 'Content-Type: application/json' \
  -d '{"name":{"es":"Plataforma","en":"Platform"},"order":5}' | jq -r .id)

curl -s -X POST $API/api/admin/skill-categories/$CAT/skills -H "$AUTH" \
  -H 'Content-Type: application/json' \
  -d '{"name":"Railway","tags":["devops","cloud"],"order":1}' | jq '{id, name}'
```

**Ejecutado:**

```
POST categoría "Suite Cat"                          -> 201
POST skill "SuiteSkill" con tags=[suite-tag]        -> 201
preview con filterTags=[suite-tag]                  -> la categoría entra por el tag de su skill
DELETE de la categoría                              -> se lleva sus skills
```

![Skills por categoría](manual/tc20-skills.jpg)

*Las skills viven dentro de categorías, y cada una lleva los tags que deciden en qué perfiles aparece.*

Una categoría entra en un perfil curado si **alguna de sus skills** comparte un tag con `filterTags`; dentro, se muestran solo las skills que pasan el filtro.

---

### TC-21 — Duplicar un perfil para otra vacante 🔍

**Pasos:** `/admin/perfiles` → **Más acciones de** un perfil → **Duplicar** → confirmar.

**Resultado esperado:** se crea una copia con toda la configuración (tags, inclusiones, exclusiones, secciones, tema y layout) y el constructor se abre sobre ella. La copia nace **privada y no enumerada**, sin token, sin visitas y sin archivar, con el slug del original más el primer sufijo libre (`-2`, `-3`, …). Así una copia a medio configurar nunca queda accesible. Para publicarla alcanza con cambiar slug, título, titular y visibilidad.

```bash
curl -s -X POST $API/api/admin/curated-profiles/$ID/duplicate -H "$AUTH" \
  | jq '{slug, visibility, listed, accessToken, views}'
```

**Ejecutado** (27 de octubre de 2026, base de ejemplo, por API): duplicar `ejemplo-backend` dio `ejemplo-backend-2` (201), `PRIVATE`, no enumerado, sin token y con 0 visitas; publicado como `ejemplo-vacante` cambiando slug, título, `filterTags`, tema y secciones y pasándolo a `PUBLIC`, respondió 200 con su contenido filtrado. El original quedó intacto. Transcripción en `openspec/changes/add-learning-guide-and-example-data/verification/5.3-recorridos.md`.

![Diálogo Duplicar perfil curado](manual/tc21-duplicar.jpg)

*El diálogo de **Duplicar**: la copia nace privada y sin enumerar.*

### TC-22 — Retirar un perfil sin perder sus visitas 🔍

**Pasos:** pestaña **Publicación** → **Archivar** → confirmar. Para volver atrás, **Desarchivar**.

**Resultado esperado:** el link responde **404**, igual que un slug que nunca existió, incluso si es `PROTECTED` y se presenta el token. El perfil sale del listado, del menú y del sitemap, pero **conserva sus visitas**, que siguen en el dashboard marcadas como *archivado*. Archivar dos veces conserva la primera fecha. Mientras está archivado no se registran visitas nuevas.

```bash
curl -s -X POST $API/api/admin/curated-profiles/$ID/archive -H "$AUTH" | jq .archivedAt
curl -s -o /dev/null -w '%{http_code}\n' $API/api/curated-profiles/acme-tech-lead   # 404
curl -s -X POST $API/api/admin/curated-profiles/$ID/unarchive -H "$AUTH" | jq .archivedAt   # null
```

> **Archivar en lugar de borrar.** Borrar se lleva las visitas con el perfil. Archivar lo retira conservándolas, y se puede deshacer. `archivedAt` no se escribe por `PATCH`: un `PATCH` con ese campo da 400.

**Ejecutado** (27 de octubre de 2026, base de ejemplo, por API): archivada la copia `ejemplo-vacante` el link dio 404; archivar dos veces conservó la primera fecha; `PATCH` con `archivedAt` dio 400; *Desarchivar* la devolvió a 200. `ejemplo-archivado` responde 404 y conserva sus 14 visitas en la analítica.

![Publicación de un perfil archivado](manual/tc22-archivado.jpg)

*La pestaña Publicación de `ejemplo-archivado`: el link avisa que no resuelve.*

### TC-23 — Un link dirigido que no aparece en ningún listado 🔍

**Pasos:** pestaña **Publicación** → apagar **Enumerar en la home y el sitemap** → Guardar.

**Resultado esperado:** el perfil sigue abriendo por su link (200 si es `PUBLIC`; 401 sin token y 200 con token si es `PROTECTED`), pero no figura en `GET /api/curated-profiles`, en el menú de la home ni en el `sitemap.xml`. Es la forma de mandar un perfil a una sola empresa sin que quede expuesto.

```bash
curl -s -X PATCH $API/api/admin/curated-profiles/$ID -H "$AUTH" \
  -H 'Content-Type: application/json' -d '{"listed":false}' | jq .listed
```

> Los perfiles del seed nacen enumerados, salvo los que el ejemplo marca a propósito (`ejemplo-dirigido` y `ejemplo-protegido`): dejarlos de enumerar los retiraría de los buscadores. Es una decisión perfil por perfil, desde el panel.
>
> **Ejecutado** (27 de octubre de 2026, base de ejemplo): `ejemplo-dirigido` responde 200 por su link y no figura en `GET /api/curated-profiles` ni en `/sitemap.xml`. Una copia pasada a `listed: false` siguió abriendo y salió del listado.

![Publicación de un perfil no enumerado](manual/tc23-dirigido.jpg)

*La pestaña Publicación de `ejemplo-dirigido`, con **Enumerar** apagado y su link.*

### TC-24 — Renombrar un slug sin romper los links ya enviados 🔍

**Pasos:** pestaña **Identidad** → cambiar el **Slug** → Guardar.

**Resultado esperado:** el slug anterior **sigue funcionando**. Responde el mismo perfil con su slug canónico en el cuerpo y en la cabecera `Content-Location`, y el navegador corrige la URL solo. El sitemap y el `canonical` usan únicamente el slug nuevo. Un slug que es el anterior de otro perfil no se puede tomar (409). Volver al slug anterior borra ese alias. El alias de un perfil archivado también da 404.

```bash
curl -s -D - -o /dev/null $API/api/curated-profiles/el-slug-viejo | grep -i content-location
```

**Ejecutado** (27 de octubre de 2026, base de ejemplo): `/ejemplo-nombre-anterior` responde 200 con el perfil `ejemplo-renombrado` y `Content-Location: /api/curated-profiles/ejemplo-renombrado`. Renombrar la copia `ejemplo-backend-2` a `ejemplo-vacante` dejó el anterior funcionando. Tomar `ejemplo-nombre-anterior` para otro perfil dio **409**.

![Perfil renombrado resolviendo desde el slug anterior](manual/tc24-alias.jpg)

*`/ejemplo-nombre-anterior` abre el perfil `ejemplo-renombrado`.*

### TC-45 — Cambiar la contraseña del panel 🔍

**Precondición:** base de ejemplo **descartable** (nunca `portfolio`), con la API y el frontend levantados (de preferencia la imagen de `frontend/Dockerfile`). Un administrador de prueba creado con `npm run admin:bootstrap` y una contraseña aleatoria que solo vive en la terminal y en el gestor de contraseñas, y una segunda contraseña aleatoria para el cambio.

**Pasos (panel):**
1. En Chrome, entrá a `/admin` (sesión A). En una **ventana privada**, entrá también (sesión B).
2. En A, pulsá **Cuenta** en la barra superior.
3. En **Nueva contraseña** escribí 11 caracteres y pasá al campo siguiente.
4. Escribí una nueva válida y, en **Repetí la nueva contraseña**, otra distinta. Pulsá **Cambiar contraseña**.
5. Escribí una **Contraseña actual** incorrecta, la nueva y su repetición iguales, y pulsá **Cambiar contraseña**.
6. Corregí la **Contraseña actual** y pulsá **Cambiar contraseña**.
7. En B, abrí **Experiencias**.
8. En B, entrá con la contraseña anterior; después, con la nueva.
9. En A, recargá la página.

**Resultado esperado:**
1. Las dos sesiones llegan al Dashboard.
2. Se abre `/admin/cuenta` con el nombre y el email del administrador y el formulario **Cambiar contraseña**.
3. Se ve «Usá al menos 12 caracteres».
4. Se ve «Las contraseñas no coinciden» y no sale ninguna petición (pestaña Red).
5. Se ve «La contraseña actual no es correcta» y se sigue en Cuenta.
6. Aparece «Contraseña actualizada. Se cerraron las sesiones de otros dispositivos.» y los tres campos quedan vacíos.
7. B vuelve a `/admin/login`.
8. Con la anterior, «Email o contraseña incorrectos»; con la nueva, B entra al Dashboard.
9. A sigue en el panel sin pasar por el login.

**Errores típicos:** «La contraseña actual no es correcta» después de varios intentos puede pasar a «Demasiados intentos. Probá de nuevo en unos minutos.» (5 por minuto e IP, como el login). Los `curl` con un `TOKEN` sacado antes del cambio dan 401: volvé a hacer el login de § 0. Si perdiste la contraseña, la recuperación es `npm run admin:bootstrap` desde la terminal (también cierra todas las sesiones).

**Por la API** (Bash; las contraseñas en variables de la terminal, los cuerpos armados con `node` para no escribirlas en la línea de comandos):

```bash
API=http://localhost:3300
EMAIL=capture@example.com              # el del administrador de prueba
# OLD_PW y NEW_PW ya definidas en esta terminal, sin imprimirlas
login() { node -e "process.stdout.write(JSON.stringify({email:process.env.EMAIL,password:process.env[process.argv[1]]}))" "$1" \
  | curl -s -o /dev/null -w '%{http_code}\n' -c "$2" -H 'Content-Type: application/json' --data @- $API/api/auth/login; }
export EMAIL OLD_PW NEW_PW

login OLD_PW a.jar                                   # 200  sesión A
login OLD_PW b.jar                                   # 200  sesión B
cp a.jar a-vieja.jar

node -e "process.stdout.write(JSON.stringify({currentPassword:'incorrecta-de-prueba',newPassword:process.env.NEW_PW}))" \
  | curl -s -o /dev/null -w '%{http_code}\n' -b a.jar -H 'Content-Type: application/json' --data @- $API/api/auth/password   # 401
node -e "process.stdout.write(JSON.stringify({currentPassword:process.env.OLD_PW,newPassword:'corta'}))" \
  | curl -s -o /dev/null -w '%{http_code}\n' -b a.jar -H 'Content-Type: application/json' --data @- $API/api/auth/password   # 400
node -e "process.stdout.write(JSON.stringify({currentPassword:process.env.OLD_PW,newPassword:process.env.NEW_PW}))" \
  | curl -s -o /dev/null -w '%{http_code}\n' -b a.jar -c a.jar -H 'Content-Type: application/json' --data @- $API/api/auth/password  # 200

curl -s -o /dev/null -w '%{http_code}\n' -b a.jar        $API/api/auth/me   # 200  cookie nueva de A
curl -s -o /dev/null -w '%{http_code}\n' -b a-vieja.jar  $API/api/auth/me   # 401  cookie anterior de A
curl -s -o /dev/null -w '%{http_code}\n' -b b.jar        $API/api/auth/me   # 401  sesión B
login OLD_PW c.jar                                   # 401
login NEW_PW c.jar                                   # 200
rm -f a.jar a-vieja.jar b.jar c.jar
```

**Ejecutado** (5 de noviembre de 2026, imagen de `frontend/Dockerfile` en `localhost:8099`, API de la rama en `localhost:3345` y la base descartable `portfolio_pwd_example`, sembrada con el ejemplo): el bloque **Por la API** dio exactamente los códigos esperados (200, 200, 401 sin `Set-Cookie`, 400, 400, 401 sin sesión, 200 con `Set-Cookie` `HttpOnly`; `/me` 200 con la cookie nueva, 401 con la anterior y con la de B; login 401 con la contraseña anterior y 200 con la nueva). Además: el sexto intento de cambio en un minuto dio 429 con `Retry-After`, con el login todavía disponible; `npm run admin:bootstrap` cerró la sesión abierta (`sessionVersion` +1) y permitió entrar con la contraseña nueva; en Chrome, con la sesión abierta en `/admin/experiencias` y la versión incrementada desde otro cliente, pulsar **Skills** devolvió al login; y los logs de la API y del contenedor `web` tienen 0 apariciones de las contraseñas. Los pasos 3 a 6 y 8 del panel, que piden escribir contraseñas reales en el navegador, **no se ejecutaron a mano**: las reglas del formulario y sus mensajes los cubren los tests del frontend y la captura de abajo, hecha con valores de relleno. Por eso el caso queda en 🔍. `a11y:check` con panel (52 cargas, incluida **Cuenta**) y axe con los errores de validación a la vista: 0 violaciones. Evidencia: `openspec/changes/add-admin-password-change/verification/8.2-tc45.txt`.

![Cuenta con el aviso de repetición distinta](manual/bo-cuenta.jpg)

### TC-46 — Registrar una postulación y ver si abrieron el enlace ✅

**Precondición:** base de ejemplo **descartable** (nunca `portfolio`), con la API y el frontend levantados (de preferencia la imagen de `frontend/Dockerfile`) y sesión en el panel. Sin postulaciones cargadas (si corriste `manual:capture` hay tres de ejemplo: el paso 1 mostrará la lista con ellas y el filtro **Activas**). El perfil `ejemplo-backend` tiene un enlace de seguimiento `MANUAL` activo (creálo en **Perfiles → ejemplo-backend → Publicación** con la etiqueta «Globex — RR. HH.» si no existe).

**Pasos (panel):**
1. Pulsá **Postulaciones** en la navegación.
2. Pulsá **Nueva postulación**, escribí `globex.example` en **URL de la vacante** y pulsá **Guardar** sin completar nada más.
3. Completá **Empresa** `Globex`, **Puesto** `Backend Senior`, **URL de la vacante** `https://globex.example/jobs/1`, **Estado** *Postulada*, **Perfil** `ejemplo-backend` y **Enlace** «Globex — RR. HH.». Pulsá **Guardar**.
4. En una **ventana privada** (sin sesión), abrí el link del enlace (`/ejemplo-backend?via=<código>`, copiálo desde **Publicación**). Volvé al panel y recargá **Postulaciones**.
5. Editá la postulación y abrí el selector **Estado**.
6. Elegí *En entrevistas* y guardá. Después elegí el filtro **Estado → En entrevistas** y recargá la página.
7. Pulsá **Exportar CSV** y abrí el archivo en una planilla.
8. Volvé al **Dashboard**.
9. Borrá la postulación y confirmá.

**Resultado esperado:**
1. Se abre `/admin/postulaciones` con el filtro **Activas** y, sin datos, «No hay postulaciones con este estado».
2. Se ven «Escribí la empresa», «Escribí el puesto» y «Usá una URL que empiece con http:// o https://», y no sale ninguna petición (pestaña Red).
3. Aparece «Postulación creada»; la fila muestra Globex, Backend Senior, *Postulada*, `ejemplo-backend`, «Sin abrir» y la fecha de hoy.
4. La fila pasa a «Abierto el <fecha de hoy>».
5. El selector ofrece solo *Postulada*, *En entrevistas*, *Oferta*, *Rechazada* y *Retirada*.
6. Aparece «Postulación actualizada»; la URL lleva `?estado=interviewing` y tras recargar el filtro sigue elegido y la fila sigue en la lista.
7. Se descarga `postulaciones-<fecha>.csv`; la planilla muestra las columnas Empresa, Puesto, Estado, …, Abierto el, Aperturas, Notas, Creada y Actualizada, con los acentos bien, y la fila de Globex con «En entrevistas».
8. La franja dice «Postulaciones activas: 1 · 1 en entrevistas» con el enlace **Ver postulaciones**.
9. Aparece «Postulación borrada» y la lista vuelve al estado vacío.

**Errores típicos:** «Ese enlace ya está asociado a otra postulación.»: el enlace ya está en otra fila; creá otro en **Publicación**. «Ese cambio de estado no está permitido. Elegí uno de la lista.»: otra pestaña cambió el estado antes; recargá. Si la visita del paso 4 no aparece, la abriste con la sesión del panel (cuenta como tuya, no como persona) o el enlace es `LINKEDIN_POST`. Si Excel muestra todo en una columna, importá con *Datos → Desde texto/CSV*, origen UTF-8 y delimitador coma.

**Por la API** (Bash; con la cookie de sesión de § 0 del manual en `s.jar`):

```bash
API=http://localhost:3300
PROFILE_ID=<id de ejemplo-backend>   # GET /api/admin/curated-profiles
LINK_ID=<id del enlace MANUAL>       # GET /api/admin/curated-profiles/$PROFILE_ID/share-links

curl -s -o /dev/null -w '%{http_code}\n' $API/api/admin/applications                       # 401  sin sesión
curl -s -o /dev/null -w '%{http_code}\n' $API/api/applications                             # 404  sin rutas públicas

ID=$(curl -s -b s.jar -H 'Content-Type: application/json' \
  -d "{\"company\":\"Globex\",\"role\":\"Backend Senior\",\"status\":\"APPLIED\",\"curatedProfileId\":\"$PROFILE_ID\",\"shareLinkId\":\"$LINK_ID\"}" \
  $API/api/admin/applications | node -pe 'JSON.parse(require("fs").readFileSync(0)).id')   # 201

curl -s -o /dev/null -w '%{http_code}\n' -b s.jar -X PATCH -H 'Content-Type: application/json' \
  -d '{"status":"ACCEPTED"}' $API/api/admin/applications/$ID                              # 422  APPLIED → ACCEPTED
curl -s -o /dev/null -w '%{http_code}\n' -b s.jar -X PATCH -H 'Content-Type: application/json' \
  -d '{"status":"INTERVIEWING"}' $API/api/admin/applications/$ID                          # 200
curl -s -o /dev/null -w '%{http_code}\n' -b s.jar -H 'Content-Type: application/json' \
  -d "{\"company\":\"Otra\",\"role\":\"X\",\"curatedProfileId\":\"$PROFILE_ID\",\"shareLinkId\":\"$LINK_ID\"}" \
  $API/api/admin/applications                                                              # 409  enlace repetido
curl -s -b s.jar $API/api/admin/applications/summary                                       # {"byStatus":{...,"INTERVIEWING":1,...},"active":1}
curl -s -D - -o postulaciones.csv -b s.jar "$API/api/admin/applications/export?status=INTERVIEWING"
# Content-Type: text/csv; charset=utf-8
# Content-Disposition: attachment; filename="postulaciones-AAAA-MM-DD.csv"
# Cache-Control: no-store
curl -s -o /dev/null -w '%{http_code}\n' -b s.jar -X DELETE $API/api/admin/applications/$ID  # 204
rm -f postulaciones.csv
```

**Ejecutado** (7 de noviembre de 2026, imagen de `frontend/Dockerfile` en `localhost:8102`, API de la rama en `localhost:3348` y la base descartable `portfolio_apps_example`, sembrada con el ejemplo): el bloque **Por la API** dio los códigos esperados (401, 404, 201, 422 con `error: "Unprocessable Entity"` y sin `stack`, 200, 409, 400 con un campo `contactEmail`, 400 con `status=HIRED`, 204; el resumen dio `active: 1`; con una apertura de persona y otra de un bot, el enlace trajo `opens: 1`; el export respondió `text/csv; charset=utf-8`, `attachment; filename="postulaciones-2026-11-07.csv"` y `no-store`). Los nueve pasos del panel se ejecutaron en Chrome controlado con `puppeteer-core` (sesión abierta por `fetch`, sin escribir credenciales) con el resultado esperado de cada uno. El CSV se abrió en **Excel 16**: acentos correctos, 14 columnas y las celdas con fórmula (`=HYPERLINK(…)`, `+Lead`, `@usuario`) como texto con su apóstrofo, sin ninguna celda con fórmula. Además `a11y:check` con panel (60 cargas, con `/admin/postulaciones` y el diálogo con errores): 0 violaciones. Evidencia: `openspec/changes/add-application-tracking/verification/` (`9.2-tc46.txt`, `9.2-csv.png`, `9.3-a11y.txt`).

![Postulaciones con el filtro Todas](manual/bo-postulaciones.jpg)

### TC-47 — Revisar la consistencia del CV ✅

**Precondición:** base de ejemplo **descartable** (nunca `portfolio`) sembrada con `npm run seed:example`, con la API y el frontend levantados (de preferencia la imagen de `frontend/Dockerfile`) y una sesión de administrador. El ejemplo declara 11 años y sus experiencias van de 2015-01 al mes actual (`cobalto` es actual): en noviembre de 2026 suman 143 meses (11 años y 11 meses) y no hay aviso de años; desde diciembre de 2026 suman 12 años o más y el aviso aparece desde el paso 1, lo que también es correcto. Tiene una certificación vencida (`2025-12`) y el perfil `ejemplo-borrador` sin la descripción en inglés, a propósito.

**Pasos (panel):**
1. Entrá a `/admin` y pulsá **Revisión** en el menú.
2. Mirá el resumen y los bloques **Avisos** y **Sugerencias**.
3. En **Portada**, cambiá los años de experiencia a `15` y guardá. Volvé a **Revisión** y pulsá **Volver a revisar**.
4. En el hallazgo de años, pulsá **Abrir**.
5. Volvé a poner `11` en **Portada**, guardá y volvé a **Revisión**.
6. En **Experiencias**, editá una experiencia visible: borrá el **Resumen (EN)** y guardá. Volvé a **Revisión**.
7. En ese hallazgo, pulsá **Abrir**.
8. Restaurá el resumen en inglés, guardá y volvé a **Revisión**.
9. Abrí a mano `/admin/formacion?editar=inexistente`.

**Resultado esperado:**
1. Se abre `/admin/revision` con el ítem **Revisión** marcado como activo.
2. El resumen dice «0 errores · 1 aviso · 1 sugerencia» y «Experiencia: 11 años declarados; las fechas suman {años} años y {meses} meses», con los del mes actual (11 y 11 en noviembre de 2026; desde diciembre, un aviso más por los años). En **Avisos** está `ejemplo-borrador` con «Falta el texto en inglés de description.»; en **Sugerencias**, la certificación vencida con «Venció en 2025-12: el sitio la muestra como «Vencida».».
3. En **Avisos** aparece «Declarás 15 años de experiencia, pero las experiencias cargadas suman {años} años y {meses} meses.» (los mismos números del paso 2) y el resumen pasa a «0 errores · 2 avisos · 1 sugerencia».
4. Se abre **Portada**.
5. El aviso de 15 años desaparece y el resumen vuelve al del paso 2.
6. Aparece en **Avisos** un hallazgo de esa experiencia: «Falta el texto en inglés de summary.».
7. Se abre **Experiencias** con el diálogo de edición de esa experiencia, y la URL ya no tiene `?editar=`.
8. El hallazgo desaparece y el resumen vuelve al del paso 2.
9. Aparece «El ítem ya no existe.» y no se abre ningún diálogo.

**Errores típicos:** si el resumen no cambia después de editar, pulsá **Volver a revisar** (la pantalla vuelve a pedir al entrar, pero no mientras está abierta). Un aviso de años con tus datos reales no es un error de la plataforma: `yearsOfExperience` se carga a mano y la revisión solo compara con las experiencias cargadas. Si falta experiencia anterior, cargala o ajustá el número. La revisión nunca corrige nada sola.

**Por la API** (Bash, con la cookie de sesión del login de § 0 en `jar`):

```bash
API=http://localhost:3300
curl -s -o /dev/null -w '%{http_code}\n' $API/api/admin/consistency                 # 401
curl -s -b jar $API/api/admin/consistency | node -e "
  const r=JSON.parse(require('fs').readFileSync(0,'utf8'));
  console.log(r.asOf, JSON.stringify(r.experience), JSON.stringify(r.summary));
  for (const i of r.issues) console.log(i.severity, i.code, i.entityType, i.entityId, '-', i.message);"
                                                                                  # 0 errores; certification.expired y el borrador sin traducir
curl -s -b jar "$API/api/admin/consistency?locale=en" | node -e "
  const r=JSON.parse(require('fs').readFileSync(0,'utf8')); console.log(r.issues[0].code, '|', r.issues[0].message);"
                                                                                  # mismo code, mensaje en inglés
curl -s -D - -o /dev/null -b jar $API/api/admin/consistency | grep -i cache-control  # no-store
```

**Por la línea de comandos** (sin base):

```bash
cd backend
npm run cv:lint; echo "salida: $?"                                                 # aviso de años (10 contra 8 años y 7 meses); salida: 0
npm run cv:lint -- --file ../docs/examples/cv-data.example.json; echo "salida: $?"  # borrador sin traducir y vencida (y aviso de años desde 2026-12); salida: 0
node -e "const f=require('fs');const d=JSON.parse(f.readFileSync('../docs/examples/cv-data.example.json','utf8'));
  d.experiences[1].current=true; d.experiences[1].endDate='2024-05';
  f.writeFileSync(require('os').tmpdir()+'/cv-roto.json',JSON.stringify(d))"
npm run cv:lint -- --file "$(node -p "require('os').tmpdir()")/cv-roto.json"; echo "salida: $?"
                                                                                  # ERROR date.ongoing-with-end experience:<clave>; salida: 1
npm run cv:lint -- --file no-existe.json; echo "salida: $?"                        # salida: 2
```

**Observado** (7 de noviembre de 2026, imagen de `frontend/Dockerfile` en `localhost:8103`, API de producción de la rama en `localhost:3349` y la base descartable `portfolio_lint_example`, sembrada con el ejemplo): los nueve pasos dieron lo esperado, con el resumen «0 errores · 1 aviso · 1 sugerencia» (143 meses derivados contra 11 declarados), «0 errores · 2 avisos · 1 sugerencia» con 15 años y con el resumen en inglés vacío, y de vuelta a «1 aviso · 1 sugerencia» al restaurar. Los cambios de datos de los pasos 3, 5, 6 y 8 se hicieron por la API con la misma sesión; la navegación, **Volver a revisar**, **Abrir** y el aviso salen del panel. Por la API: 401 sin sesión, `Cache-Control: no-store` y el mismo `code` en español e inglés. `cv:lint` salió con 0 y 0 sobre los dos archivos (con el aviso de años del CV real, 10 contra 8 años y 7 meses), con 1 sobre la copia rota y con 2 con la ruta inexistente. `a11y:check` con panel, incluida `/admin/revision`: 0 violaciones.

![Revisión con un aviso y una sugerencia](manual/bo-revision.jpg)

### TC-48 — Exportar un perfil curado como JSON Resume 🔍

**Precondición:** base de ejemplo **descartable** (nunca `portfolio`), con la API y el frontend levantados (de preferencia la imagen de `frontend/Dockerfile`, para que `/api/...` pase por Caddy). Sesión del panel con un administrador de prueba.

**Pasos (panel):**
1. En **Perfiles curados**, abrí `ejemplo-backend` y pasá a la pestaña **Publicación**.
2. Debajo de **Link público**, pulsá **ES** en «Descargar JSON Resume»; después, **EN**.
3. Cambiá el título del perfil sin guardar y volvé a **Publicación**.
4. Descartá el cambio. Abrí `ejemplo-borrador` (privado) y pulsá **ES**.
5. Volvé a la lista, pulsá **Nuevo perfil** y entrá a **Publicación** sin guardar.

**Resultado esperado:**
1. Se ve «Descargar JSON Resume» con los enlaces **ES** y **EN**.
2. Se descargan `ejemplo-backend.es.resume.json` y `ejemplo-backend.en.resume.json`. Abiertos, empiezan con `"$schema"` apuntando a `resume-schema/v1.0.0`, `basics.name` es el nombre del perfil de ejemplo, `work` tiene las mismas experiencias y en el mismo orden que la página `/ejemplo-backend`, y los textos están en el idioma de cada archivo.
3. Debajo de los enlaces se ve «Se exporta la última versión guardada».
4. Se descarga `ejemplo-borrador.es.resume.json`, aunque `/ejemplo-borrador` en el sitio da «no encontrado».
5. Los enlaces están deshabilitados y se ve «Guardá el perfil para exportarlo».

**Por la API** (Bash):

```bash
BASE=http://localhost:8080          # la imagen de frontend/Dockerfile; con Vite, http://localhost:5173
R=/api/curated-profiles
curl -s -o /dev/null -w '%{http_code}\n' "$BASE$R/all/resume.json"                                   # 200
curl -s -D - -o /dev/null "$BASE$R/ejemplo-backend/resume.json?lang=en" | grep -iE 'content-(type|disposition|language)|cache-control|x-robots'
#   application/json; charset=utf-8 · attachment; filename="ejemplo-backend.en.resume.json" · en · no-cache · noindex
curl -s -o /dev/null -w '%{http_code}\n' "$BASE$R/ejemplo-secciones/resume.json"                     # 200, sin basics.profiles (Presencia oculta)
curl -s -o /dev/null -w '%{http_code}\n' "$BASE$R/ejemplo-borrador/resume.json"                      # 404 (PRIVATE)
curl -s -o /dev/null -w '%{http_code}\n' "$BASE$R/ejemplo-archivado/resume.json"                     # 404 (archivado)
curl -s -o /dev/null -w '%{http_code}\n' "$BASE$R/ejemplo-protegido/resume.json"                     # 401
curl -s -o /dev/null -w '%{http_code}\n' "$BASE$R/ejemplo-protegido/resume.json?token=ejemplo-token-2026"   # 200, Cache-Control: private, no-store
curl -s -D - -o /dev/null "$BASE$R/ejemplo-nombre-anterior/resume.json" | grep -i content-location   # /api/curated-profiles/ejemplo-renombrado/resume.json
```

Antes y después de los `curl`, el contador de visitas de `ejemplo-backend` en **Perfiles curados** (o en el Dashboard) es el mismo: exportar no cuenta como visita.

**Errores típicos:** `/ejemplo-backend/resume.json` (sin `/api`) devuelve la página del sitio, no el JSON: la ruta es `/api/curated-profiles/<slug>/resume.json`. Un 401 en la descarga del panel indica que la sesión venció: volvé a entrar. El archivo no trae el año de las certificaciones (el formato pide una fecha completa que el panel no guarda; P1 de `design.md`).

**Ejecutado** (7 de noviembre de 2026, imagen de `frontend/Dockerfile` en `localhost:8101`, API de la rama en `localhost:3347` y la base descartable `portfolio_resume_example`, sembrada con el ejemplo): el bloque **Por la API** dio exactamente los códigos esperados (200 para `all` y `ejemplo-secciones`, este sin `basics.profiles`; 404 para `ejemplo-borrador` y `ejemplo-archivado`; 401 para `ejemplo-protegido` sin token y 200 con `?token=` y con `X-Access-Token`; `Content-Location` al slug vigente en el alias; y `/ejemplo-backend/resume.json` sin `/api`, la página del sitio, 200 `text/html`). Los 8 archivos bajados (públicos en ES y EN, el protegido y los del panel, incluido el del perfil privado) validan contra el schema vendorizado con los formatos activos; el del protegido no contiene el token; el del panel es idéntico byte a byte al público en ES y EN; el contador de visitas de los 9 perfiles es el mismo antes y después, también con `?via=&src=`. En Chrome, la vista pública de `ejemplo-backend` no trae ningún enlace al JSON y la descarga por `fetch` devuelve las mismas empresas que la página. `a11y:check` con panel (56 cargas, incluido el constructor): 0 violaciones. **Observación:** el `Caddyfile` agrega `Cache-Control: no-cache` a toda ruta que no sea `/assets/*` ni `/fonts/*`, así que por el contenedor `web` un perfil protegido recibe dos líneas (`no-cache` y `private, no-store`); `no-store` sigue presente y lo mismo pasa con el detalle, pero conviene decidir si `/api/*` debe quedar fuera de esa regla. Los pasos del panel (1 a 5), que piden una sesión iniciada en el navegador, **no se ejecutaron a mano**: los cubren el test del constructor (los dos `href`, `download`, el perfil nuevo y los cambios sin guardar) y el e2e de la ruta del panel, y la sesión del `curl` es la misma que usa la descarga. Por eso el caso queda en 🔍. Evidencia: `openspec/changes/add-json-resume-export/verification/6.3-tc48.md`.

### TC-49 — Sincronizar una integración y ver su estado ✅

**Precondición:** base de ejemplo **descartable** (nunca `portfolio`), con la API y el frontend levantados (de preferencia la imagen de `frontend/Dockerfile`) y una sesión de administrador. La API arranca con `INTEGRATIONS_ENABLED=fake`, `INTEGRATIONS_SCHEDULER_ENABLED=true`, `INTEGRATIONS_TICK_SECONDS=10` y un keyring (`INTEGRATIONS_KEYS` e `INTEGRATIONS_ACTIVE_KEY`, claves de 32 bytes generadas con `node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"`), **sin** `FAKE_PROVIDER_TOKEN`: el secreto es opcional y se carga desde el panel.

**Pasos:**
1. Abrí **Cuenta** (`/admin/cuenta`) y pulsá el enlace **Integraciones** del bloque del mismo nombre.
2. Mirá la tarjeta de `fake`.
3. Pulsá **Guardar** con el campo **Credencial** vacío.
4. Escribí una credencial de prueba (un valor aleatorio que no sea de nadie) y pulsá **Guardar**; recargá la página.
5. Pulsá **Sincronizar ahora** y, de inmediato, otra vez.
6. Esperá hasta 25 s sin tocar nada.
7. Pulsá **Pausar** y, por la API, pedí otra sincronización (`POST /api/admin/integrations/fake/sync`). Después pulsá **Reanudar**.
8. Pulsá **Borrar** y confirmá.
9. Desde `backend/`, corré `npm run integrations:sync -- --provider fake` (con la credencial borrada).

**Resultado esperado:**
1. Se abre `/admin/integraciones`; la barra de navegación sigue con sus nueve ítems y ninguno es **Integraciones**; hay un enlace **Volver a Cuenta**.
2. Estado «Activo», «Todavía no corrió», credencial «Falta la credencial» con el campo **Credencial** (tipo contraseña) a la vista y ningún aviso de scheduler apagado.
3. Aparece «Ingresá la credencial.» y no se llama a la API.
4. Aparece «Credencial guardada.», el campo queda vacío y la tarjeta dice «Guardada en la base (clave k1)»; tras recargar sigue igual, el campo vacío y el valor no figura en el DOM.
5. Aparece «Encolado: corre en el próximo minuto.» (cola «1 pendientes») y después «Ya había una sincronización en cola.».
6. El tick toma el trabajo y la pantalla se refresca sola: la última corrida pasa a «Exitosa», «Última exitosa» tiene fecha y la cola vuelve a «0 pendientes · 0 en curso».
7. El estado pasa a «Pausado», **Sincronizar ahora** queda deshabilitado y la API responde **422**; al reanudar vuelve «Activo».
8. Aparece «Credencial borrada.» y la tarjeta vuelve a «Falta la credencial».
9. Sin credencial el trabajo termina fallido: «Corrida: 1 trabajos (hechos 0, …, muertos 1, …)», salida **1**, y la tarjeta muestra «falta la credencial» como último error fallido.

**Errores típicos:** Con `FAKE_PROVIDER_TOKEN` definida en el servidor la credencial viene de la variable: la tarjeta dice «Variable de entorno del servidor», no hay campo y `PUT /api/admin/integrations/fake/credential` responde 422. Con el scheduler apagado (`INTEGRATIONS_SCHEDULER_ENABLED` sin definir) el trabajo se encola pero no corre: la pantalla lo avisa y `npm run integrations:sync` lo ejecuta a mano. «Sincronizar ahora» nunca llama al proveedor dentro de la petición: si tarda en correr, esperá al próximo tick (hasta 60 s con el valor por defecto).

**Observado** (12 de noviembre de 2026 (repetido tras el cambio de D11), imagen de `frontend/Dockerfile` en `localhost:8158`, API de la rama en `localhost:3358` arrancada **sin** `FAKE_PROVIDER_TOKEN` y la base descartable `portfolio_integ_check`, sembrada con el ejemplo; Chrome controlado con `puppeteer-core` (sesión abierta por `fetch`, sin escribir la contraseña del panel). Los pasos 1 a 8 dieron lo esperado en un arranque normal: «Falta la credencial» con el campo a la vista, «Ingresá la credencial.» sin llamar a la API, un valor de prueba generado al azar guardado («Guardada en la base (clave k1)», campo vacío, valor fuera del DOM también tras recargar), «Encolado…», «Ya había…», «Exitosa» tras el tick con refresco automático, Pausar con 422 por la API, Reanudar y Borrar con confirmación. El paso 9 (`integrations:sync` sin credencial) dio la salida 1 con el trabajo fallido «falta la credencial». Con `FAKE_PROVIDER_TOKEN` definida, el `PUT` da 422 y la tarjeta dice «Variable de entorno del servidor» (e2e `integrations-admin`). `a11y:check` con panel contra la imagen actual: ver `10.2-a11y.txt`. Evidencia: `openspec/changes/add-integrations-foundation/verification/` (`10.1-tc49.txt`, `10.2-a11y.txt`, `8.2-cli.txt`, `7.4-latencia.txt`).)

![Integraciones con el proveedor fake: última corrida exitosa y el campo Credencial](manual/bo-integraciones.jpg)

### TC-50 — Destacar repositorios de GitHub 🔍

**Precondición:** base de ejemplo **descartable** (nunca `portfolio`), con la API y el frontend levantados (de preferencia la imagen de `frontend/Dockerfile`) y una sesión de administrador. El ejemplo trae tres repositorios ficticios de `portafolio-ejemplo-ficticio`: `reservas-api` (tags `java`, `microservices`), `metricas-dashboard` (`nodejs`, `react`, `microservices`) y `experimento-oculto` (oculto).

**Pasos (panel):**
1. Entrá a `/admin/proyectos`: debajo de **Proyectos destacados** está **Repositorios destacados**. Mirá la insignia **Oculto** en `experimento-oculto`.
2. Pulsá **Nuevo repositorio**. En **URL de GitHub** escribí `https://gitlab.com/a/b`, en **Nombre** `x` y pulsá **Guardar**.
3. Cambiá la URL por `https://github.com/Portafolio-Ejemplo-Ficticio/RESERVAS-API` (otras mayúsculas), completá **Descripción (es)** con `x` y pulsá **Guardar**. Después **Cancelar**.
4. Abrí la home `/` y bajá hasta **Repositorios destacados**.
5. Abrí `/ejemplo-renombrado`.
6. En **Perfiles curados**, abrí `ejemplo-renombrado`, pestaña **Selección**, y mirá el bloque **Repositorios**.
7. Pulsá **Incluir** en `reservas-api` (sin guardar).
8. Pulsá **Excluir** en `metricas-dashboard` y volvé a **Incluir** en `reservas-api`. Salí sin guardar.
9. Con `ejemplo-backend` en el navegador, imprimí (`Ctrl+P`, **Guardar como PDF**); después pedí su `resume.json` (ver abajo).

**Resultado esperado:**
1. Se ven los tres repositorios: `experimento-oculto` con el borde punteado y la insignia **Oculto**.
2. No se envía nada: bajo **URL de GitHub** aparece «La URL tiene que ser https://github.com/<usuario>/<repositorio>».
3. Aparece «Ese repositorio ya está cargado» bajo la URL (la API respondió 409); al editar la URL el mensaje se va. No se creó ningún repositorio.
4. La sección tiene dos tarjetas, `reservas-api` y `metricas-dashboard`, con el nombre como enlace a `https://github.com/portafolio-ejemplo-ficticio/…` (se abre en una pestaña nueva), el lenguaje y las tecnologías; `experimento-oculto` no está.
5. El perfil **no** tiene la sección: resuelve un solo repositorio (`metricas-dashboard`) y la sección necesita dos.
6. Aparecen los dos visibles y el oculto (este con **Incluir** deshabilitado) y el aviso «La sección Repositorios se muestra desde 2; este perfil resuelve 1».
7. El aviso desaparece y la vista previa muestra la sección **Repositorios destacados** con los dos repositorios.
8. El aviso del umbral vuelve a aparecer y la sección sale de la vista previa; al salir sin guardar no queda ningún cambio.
9. El PDF de `ejemplo-backend` tiene una sola página con la línea «Repositorios: reservas-api · metricas-dashboard» (los dos nombres son enlaces y no se imprime ninguna URL).

**Por la API** (Bash, con la cookie de sesión del login de § 0 en `jar`):

```bash
BASE=http://localhost:8080          # la imagen de frontend/Dockerfile; con Vite, http://localhost:5173
curl -s "$BASE/api/featured-repositories?locale=en" | node -e "
  const r=JSON.parse(require('fs').readFileSync(0,'utf8'));
  console.log(r.length, r.map(x=>x.name).join(','), '|', r[0].description);"
                                                                                  # 2 reservas-api,metricas-dashboard | descripción en inglés (el oculto no sale)
curl -s -b jar $BASE/api/admin/featured-repositories | node -e "
  const r=JSON.parse(require('fs').readFileSync(0,'utf8'));
  console.log(r.length, r.filter(x=>!x.visible).map(x=>x.name).join(','));"
                                                                                  # 3 experimento-oculto (el panel trae los tres)
curl -s $BASE/api/curated-profiles/ejemplo-renombrado | node -e "
  const r=JSON.parse(require('fs').readFileSync(0,'utf8'));
  console.log(r.repositories.length, r.sections.includes('repositories'));"
                                                                                  # 1 false (el dato viaja, la sección no)
curl -s $BASE/api/curated-profiles/all | node -e "
  const r=JSON.parse(require('fs').readFileSync(0,'utf8'));
  console.log(r.repositories.length, r.sections.indexOf('repositories')-r.sections.indexOf('projects'));"
                                                                                  # 2 1 (justo después de projects)
curl -s $BASE/api/curated-profiles/ejemplo-backend/resume.json | node -e "
  const r=JSON.parse(require('fs').readFileSync(0,'utf8'));
  console.log(r.projects.filter(p=>p.type==='repository').map(p=>p.name+' '+p.keywords.join('/')).join(' | '));"
                                                                                  # reservas-api Java/Spring Boot/PostgreSQL/Docker | metricas-dashboard TypeScript/React/NestJS/Vite
curl -s -o /dev/null -w '%{http_code}\n' -b jar -X POST $BASE/api/admin/featured-repositories -H 'Content-Type: application/json' \
  -d '{"name":"x","url":"https://gitlab.com/a/b","description":{"es":"x"}}'                  # 400
curl -s -o /dev/null -w '%{http_code}\n' -b jar -X POST $BASE/api/admin/featured-repositories -H 'Content-Type: application/json' \
  -d '{"name":"x","url":"https://github.com/Portafolio-Ejemplo-Ficticio/RESERVAS-API","description":{"es":"x"}}'   # 409
curl -s -o /dev/null -w '%{http_code}\n' -b jar -X POST $BASE/api/admin/featured-repositories -H 'Content-Type: application/json' \
  -d '{"name":"x","url":"https://github.com/a/b","description":{"es":"x"},"stars":5}'        # 400 (stars no existe en el contrato)
```

**Errores típicos:** con un solo repositorio visible para un perfil la sección no aparece: no es un error, la regla es 2 o más. Una URL con barra final, `.git`, `www.` o de otro host se rechaza siempre. Un repositorio sin tags solo aparece en los perfiles sin `filterTags` (la home) o donde lo incluyas a mano. En el PDF la línea se omite sin aviso cuando la hoja no tiene lugar (perfiles muy cargados); el sitio y el `resume.json` sí lo muestran. Nada de esto llama a GitHub: ni las *stars* ni el lenguaje se sincronizan, y `stars` no existe en la API.

**Observado** (12 de noviembre de 2026, el `dist/` del repo servido por Caddy 2 con el `Caddyfile` del repo en `localhost:8152` (equivale a la imagen de `frontend/Dockerfile`), la API de la rama en `localhost:3352` y la base descartable `portfolio_repos_check`, sembrada con el ejemplo): los pasos 1 a 8 se ejecutaron en Chrome controlado por `puppeteer-core` con la sesión iniciada por `POST /api/auth/login` (sin escribir ninguna contraseña) y dieron lo esperado: los tres repositorios con el oculto marcado; el mensaje de URL fuera de forma sin enviar nada; «Ese repositorio ya está cargado» bajo la URL, que se va al editarla, y el aviso de cambios sin guardar al cancelar; la home con las dos tarjetas (enlaces a `github.com/portafolio-ejemplo-ficticio/…` con `target="_blank"` y `rel="noopener noreferrer"`); `/ejemplo-renombrado` sin la sección; en el constructor, los tres repositorios con `Incluir` deshabilitado en el oculto y el aviso del umbral, que desaparece al incluir `reservas-api` (la vista previa trae la sección) y vuelve al excluir `metricas-dashboard`; al salir sin guardar, `includeIds` y `excludeIds` de `ejemplo-renombrado` siguen vacíos. Por la API: `GET /api/featured-repositories?locale=en` devuelve 2 con la descripción en inglés, el panel trae 3 (uno oculto), `ejemplo-renombrado` resuelve 1 repositorio y no trae la sección, `all` trae la sección justo después de `projects`, el `resume.json` de `ejemplo-backend` termina con `reservas-api` y `metricas-dashboard` (`type: "repository"`, con el lenguaje y las tecnologías como `keywords`), y los tres `POST` dieron 400 (GitLab), 409 (otras mayúsculas) y 400 (`stars`) sin crear nada (el panel sigue con 3). `print:check`: 20 casos sobre el ejemplo y 56 sobre `docs/cv-data.json` con dos repositorios de prueba, todos en una página en A4 y Letter (la línea entra en todos los perfiles menos en el de 62 y 63 líneas estimadas, que desbordaba; ver D9 del change). `a11y:check` con panel (62 cargas, incluido `/admin/proyectos` con el bloque nuevo): 0 violaciones. `perf:check` (Lighthouse mobile, 3 corridas): Performance 94 en la home y 95 en el perfil. El paso 9 no se ejecutó a mano: el diálogo de impresión de Chrome queda como paso manual (como en TC-31) y el PDF se verificó con `print:check` y con la línea «Repositorios: reservas-api · metricas-dashboard» en el DOM de impresión. Por eso el caso queda en 🔍. Evidencia: `openspec/changes/add-featured-repositories/verification/`.)

![Bloque Repositorios destacados](manual/tc50-repositorios.jpg)

![Repositorio con una URL que no es de GitHub](manual/tc50-repositorio-dialogo.jpg)

![Sección Repositorios destacados de la home](manual/tc50-seccion-publica.jpg)

### TC-51 — Crear un perfil desde una vacante 🔍

**Precondición:** base de ejemplo **descartable** (nunca `portfolio`) sembrada con `npm run seed:example`, con la API y el frontend levantados (de preferencia la imagen de `frontend/Dockerfile`) y una sesión del panel. Los pasos 1 a 7 no necesitan internet; el paso 8 pide la URL de una vacante pública real.

**Pasos (panel):**
1. En **Perfiles curados**, pulsá **Desde una vacante** (junto a **Nuevo perfil**).
2. Pulsá **Analizar vacante** sin escribir nada. Después escribí `http://careers.acme-ejemplo.com/job/1` y pulsá otra vez.
3. Escribí `https://www.linkedin.com/jobs/view/3900000001` y pulsá **Analizar vacante**.
4. Pulsá **Pegar el texto**.
5. En **Texto de la vacante** pegá un texto de al menos 50 caracteres que mencione Java, Spring Boot, Kubernetes y liderazgo, y pulsá **Analizar vacante**.
6. Desmarcá un tag, dejá **Slug (opcional)** vacío y pulsá **Crear borrador**.
7. En otra ventana, **sin sesión**, abrí `/{slug}` y `/sitemap.xml`. Volvé a **Desde una vacante** y, en **Vacantes importadas**, pulsá **Borrar** y confirmá.
8. Escribí la URL pública de una vacante de Greenhouse, Lever o Ashby (por ejemplo `https://jobs.lever.co/<empresa>/<id>`) y pulsá **Analizar vacante**.

**Resultado esperado:**
1. Se abre `/admin/perfiles/desde-vacante` con **Perfiles curados** activo en el menú y «Todavía no importaste vacantes» en la tabla.
2. Aparece «Pegá la URL de la vacante» sin ninguna petición; con `http://` aparece «Usá una URL que empiece con https://».
3. Aparece, en un aviso con `role="alert"`, ««LinkedIn» no permite leer sus vacantes. Copiá el texto de la vacante y pegalo en «Texto».», con el botón **Pegar el texto**. Nadie pidió nada a LinkedIn.
4. El origen pasa a **Texto** y la URL queda en **URL de referencia**.
5. Aparece «Vacante importada»; la URL lleva `?vacante={id}`; se ve el título, «Híbrido · Texto pegado», «El texto se borra el {fecha a 90 días}» y «Cubre {n} de {m} requisitos detectados ({p} %)», con los tags de tus datos marcados y «en {k} ítems», y el resto en **Sin respaldo**.
6. Aparece «Borrador creado. Es privado hasta que lo publiques.» y se abre el constructor del perfil nuevo: **Privado**, **No enumerado**, con los tags que dejaste marcados y un slug neutro, armado con el puesto (sin la empresa).
7. `/{slug}` responde 404 y el perfil no figura en el sitemap. Al borrar aparece «Vacante borrada» y el perfil creado sigue en **Perfiles curados**.
8. Aparece «Vacante importada» con la fuente de esa vacante (Greenhouse, Lever, Ashby o Página de empleo) y su análisis; si ya la habías importado, «Vacante actualizada».

**Errores típicos:** «La página tardó demasiado en responder», «La página es demasiado grande», «No encontramos esa vacante (puede estar cerrada)», «No encontramos una vacante en esa página» o «La URL apunta a una dirección que no está permitida», todos terminados en «Pegá el texto de la vacante.»: el sitio no se pudo leer; usá **Texto**. «Hiciste muchas importaciones seguidas. Esperá un minuto.»: pasaste de 10 por minuto. «Estos tags no existen en tus datos: …» (400) al crear el borrador: cambiaste tus datos desde otra pestaña; recargá la vacante. «Perfil curado: el slug «…» ya existe» (409): elegí otro **Slug**.

**Por la API** (Bash; con la cookie de sesión del login de § 0 en `s.jar`):

```bash
API=http://localhost:3300
post() { curl -s -b s.jar -w ' -> %{http_code}\n' -H 'Content-Type: application/json' -d "$1" $API/api/admin/job-postings; }

curl -s -w ' -> %{http_code}\n' -H 'Content-Type: application/json' -d '{"url":"https://jobs.lever.co/e/1"}' $API/api/admin/job-postings   # 401 sin sesión
post '{"url":"https://www.linkedin.com/jobs/view/123"}'     # 422 «LinkedIn» no permite leer sus vacantes…
post '{"url":"https://127.0.0.1/"}'                          # 422 La URL no puede ser una dirección IP. Pegá el texto de la vacante.
post '{"url":"https://2130706433/"}'                         # 422 (la misma IP en decimal)
post '{"url":"http://careers.acme-ejemplo.com/job/1"}'       # 422 Usá una URL que empiece con https://
post '{"url":"https://x.acme-ejemplo.com/","text":"x"}'      # 400 url y text juntos
post '{"text":"Tech Lead. Buscamos una persona con Java, Spring Boot y Kubernetes para nuestro equipo remoto."}'   # 201 la primera vez, 200 después
curl -s -b s.jar $API/api/admin/job-postings/<id>/suggestion        # coverage, suggestedFilterTags (solo tags de tus datos), suggestedTitle, suggestedSlugBase
curl -s -b s.jar -H 'Content-Type: application/json' -d '{"jobPostingId":"<id>","filterTags":["java"]}' $API/api/admin/curated-profiles/from-job-posting   # 201 PRIVATE, listed false
curl -s -o /dev/null -w '%{http_code}\n' $API/api/job-postings   # 404 sin ruta pública
```

**Observado:** 12 de noviembre de 2026, imagen de `frontend/Dockerfile` en `localhost:8154`, API de la rama en `localhost:3354` y la base descartable `portfolio_intake_check`, sembrada con el ejemplo. Por la API: 401 sin sesión; 422 de portal cerrado, de IP literal (`127.0.0.1`, `2130706433`, `[::1]`) y de `http://`; 400 con `url` y `text` juntos; 404 en `GET /api/job-postings`. En Chrome: el aviso de portal cerrado, **Pegar el texto**, el análisis de una vacante pegada («Cubre 4 de 8 requisitos detectados (50 %)»: `java`, `microservices`, `spring-boot` y `leadership` con respaldo; `aws`, `go`, `kafka` y `kubernetes` sin él) y **Crear borrador**, que dejó un perfil `PRIVATE`, `listed: false`, fuera del sitemap y con 404 en la ruta pública. **No se ejecutó el paso 8:** no se hicieron peticiones a sitios de terceros; la lectura de Greenhouse, Lever, Ashby y JSON-LD se verificó con los e2e (transporte y resolvedor de DNS falsos), los tests de cada fuente con fixtures sanitizados y un servidor `http` local para el cliente HTTP; por eso el caso queda en 🔍.

![Crear desde una vacante](manual/bo-desde-vacante.jpg)

### TC-52 — Verificar los repositorios contra GitHub 🔍

**Precondición:** base de ejemplo **descartable** (nunca `portfolio`) sembrada con `npm run seed:example`, la API con `INTEGRATIONS_ENABLED=github`, el keyring, `INTEGRATIONS_SCHEDULER_ENABLED=false` y **`GITHUB_TRANSPORT=fixture`** (responde desde `backend/test/fixtures/github`: sin red y sin token real; el arranque lo prohíbe con `NODE_ENV=production`), el frontend levantado (de preferencia la imagen de `frontend/Dockerfile`) y una sesión del panel. Los pasos 1 a 7 no necesitan internet; el paso 8 pide un token real.

**Pasos:**
1. Abrí `/` (sección **Repositorios destacados**) y, en el panel, `/admin/proyectos`.
2. Abrí `/admin/integraciones`: la tarjeta `github` dice «Falta la credencial». Escribí una credencial cualquiera de prueba en **Credencial** y pulsá **Guardar**.
3. Pulsá **Sincronizar ahora** y, en una terminal con el mismo entorno que la API, `npm run integrations:sync`.
4. Recargá `/` y `/admin/proyectos`.
5. Repetí el paso 3 y mirá la tarjeta `github`.
6. Guardá la credencial `fixture-invalid-token` (simula un token vencido), pulsá **Sincronizar ahora** y corré otra vez `npm run integrations:sync`.
7. Recargá `/admin/proyectos`, `/` y el Dashboard.
8. Con un token fine-grained real, `GITHUB_TRANSPORT=http` y la base real del owner: **Sincronizar ahora** y comparar con lo que dice GitHub.

**Resultado esperado:**
1. Las tarjetas de la home quedan como antes (sin stars, topics ni sello) y cada repositorio del panel dice «Sin verificar».
2. «Falta la credencial» con el campo a la vista; al guardar, «Guardada en la base (clave k1)».
3. Aparece «Encolado: corre en el próximo minuto.»; la terminal informa «hechos 1» y la tarjeta, **Exitosa**.
4. La home muestra, por repositorio, las stars (solo desde 1), hasta 3 lenguajes con porcentaje (por ejemplo «Java 92 % · HTML 6 % · Dockerfile 2 %»), los topics que no repiten tus tecnologías, «Archivado» si corresponde, «Último cambio: {mes año}» y «Verificado en GitHub el {fecha}». El repositorio oculto no aparece. El panel dice «Verificado el {fecha}» en cada fila.
5. Segunda corrida **Exitosa** con 0 cambios (las stars, los lenguajes y los topics no cambian; solo avanza la fecha de verificación).
6. La terminal informa «muertos 1» y la tarjeta dice «Fallida (no se reintenta)» con «GitHub rechazó el token (401): renovalo en Integraciones o en GITHUB_SYNC_TOKEN».
7. El bloque **Repositorios destacados** muestra «La última sincronización con GitHub falló: …» con el enlace **Ver integraciones**, la home **sigue mostrando los mismos datos con la misma fecha de verificación** y el Dashboard avisa «Hay integraciones que requieren atención».
8. Las stars, los lenguajes y los topics son los de GitHub; un repositorio privado o inexistente queda en «Privado: no se publica» o «No encontrado en GitHub» y no se publica.

**Errores típicos:** «Falta la credencial» al sincronizar (no hay variable ni credencial guardada). «GitHub rechazó el token (401)…»: el token venció o se revocó; generá otro. «En pausa hasta {fecha}»: GitHub pidió esperar o quedaban 50 peticiones o menos en la ventana; se reanuda solo. «Sin verificar» con la URL cambiada: corré otra sincronización. «GitHub lo movió a {usuario/repositorio}: actualizá la URL»: el repositorio se renombró o transfirió.

**Por la API** (Bash; con la cookie de sesión del login de ` 0 en `s.jar` y la API con el transporte de fixtures):

```bash
API=http://localhost:3300
curl -s $API/api/featured-repositories | jq '.[] | {name, language, evidence}'     # antes: evidence null
curl -s -b s.jar -X PUT -H 'Content-Type: application/json' -d '{"secret":"de-prueba"}' $API/api/admin/integrations/github/credential   # 204
curl -s -b s.jar -X POST $API/api/admin/integrations/github/sync                     # 202, solo encola
npm run integrations:sync                                                           # en backend/, con el mismo entorno
curl -s $API/api/featured-repositories | jq '.[] | {name, evidence}'               # stars, languages, topics, verifiedAt
curl -s -b s.jar $API/api/admin/featured-repositories | jq '.[] | {name, evidence}' # status, repoKey, stale, githubDescription
curl -s -b s.jar -X PUT -H 'Content-Type: application/json' -d '{"secret":"fixture-invalid-token"}' $API/api/admin/integrations/github/credential
curl -s -b s.jar -X POST $API/api/admin/integrations/github/sync && npm run integrations:sync   # trabajo DEAD: GitHub rechazó el token (401)
curl -s $API/api/featured-repositories | jq '.[0].evidence.verifiedAt'              # la misma fecha de antes
```

**Observado:** 16 de noviembre de 2026, imagen de `frontend/Dockerfile` en `localhost:8155`, API de la rama en `localhost:3355` con `GITHUB_TRANSPORT=fixture` y la base descartable `portfolio_github_check`, sembrada con el ejemplo; el scheduler apagado y las corridas con `npm run integrations:sync`. Primera corrida: 3 repositorios y 3 cambios (`reservas-api` con 12 stars, «Java 92 % · HTML 6 % · Dockerfile 2 %» y los topics `api-rest` y `reservas` —`spring-boot` y `postgresql` ya figuran en sus tecnologías—; `metricas-dashboard` con 0 stars y archivado; `experimento-oculto` verificado pero sin aparecer en el sitio). Segunda corrida: 0 cambios, `verifiedAt` posterior y `changedAt` igual. Con `fixture-invalid-token`: trabajo `DEAD` con «GitHub rechazó el token (401): renovalo en Integraciones o en GITHUB_SYNC_TOKEN», la evidencia y su fecha sin cambios, la ruta pública sirviéndola igual y el aviso en el bloque Repositorios destacados. Las cinco capturas nuevas salieron de `manual:capture` contra esa app (Chrome controlado por `puppeteer-core`, sesión abierta con `fetch('/api/auth/login')` sin escribir la contraseña en un campo). `a11y:check` con panel sobre esa imagen (72 cargas, con el último trabajo en `DEAD`): 0 violaciones y el recorrido de teclado sin problemas. **No se ejecutaron:** el paso 8 (ninguna petición a `api.github.com` ni token real: el transporte real se probó contra un servidor HTTP en `127.0.0.1` y la clasificación con tests) y, en el panel, escribir la credencial y pulsar **Sincronizar ahora** a mano (se hicieron por la API; el formulario de credencial lo cubren los tests de la pantalla). Por eso el caso queda en 🔍.

![Sección Repositorios destacados de la home con la evidencia verificada](manual/tc52-tarjeta.jpg)

![Bloque Repositorios destacados con el aviso de la sincronización fallida](manual/tc52-token-vencido.jpg)

### TC-53 — Recorrer las tablas del Dashboard con el teclado en el celular ✅

**Precondición:** la de TC-41, o sea la base de ejemplo **descartable** (nunca `portfolio`) con la API y el frontend levantados (de preferencia la imagen de `frontend/Dockerfile`), la sesión del panel iniciada y **al menos una visita de persona con enlace de seguimiento y otra con portal** (los pasos 3 a 5 de TC-41, o el enlace que crea `a11y:check`). Sin esas visitas, **Por enlace** y **Por portal** muestran un texto y no una tabla. Viewport de **375 px de ancho** (el modo móvil del navegador).

**Pasos:**
1. Abrí `/admin` y bajá hasta **Por enlace**.
2. Con el teclado, pulsá **Tab** hasta que el foco entre en la tabla **Visitas por enlace** (la tabla es lo que se desplaza: no hay un botón adentro).
3. Pulsá la **flecha derecha** varias veces.
4. Seguí con **Tab** hasta **Visitas por portal** y repetí la flecha derecha.

**Resultado esperado:**
1. El Dashboard muestra las dos tablas con filas; la de **Por enlace** es más ancha que la pantalla.
2. La tabla recibe el foco con un contorno visible de 2 px y un lector de pantalla la anuncia como región «Visitas por enlace».
3. El contenido se desplaza hacia la derecha y deja ver la columna **Visitas**, sin tocar la pantalla.
4. **Visitas por portal** recibe el foco con el mismo contorno; si cabe entera en 375 px no se desplaza, y está bien.

**Errores típicos:** Si **Tab** salta la tabla sin detenerse en ella, el contenedor perdió el foco (`regionLabel` en `Table`): es el defecto que este caso protege y que `a11y:check` marca como `scrollable-region-focusable`. Sin visitas atribuidas no hay tabla que recorrer (ver TC-41). Las demás tablas del panel (Postulaciones, Crear desde una vacante) no son regiones: tienen un botón en cada fila.

**Por la API** (Bash): no hay ruta nueva; las dos listas salen de `GET /api/admin/analytics/views` (`byShareLink` y `bySource`).

**Observado:** 17 de noviembre de 2026, imagen de `frontend/Dockerfile` en `localhost:8156`, API de la rama en `localhost:3356` y la base descartable `portfolio_cleanup_b`, sembrada con el ejemplo; Chrome con viewport de 375 × 812 y teclado real, y la sesión del panel iniciada con `fetch('/api/auth/login')`, sin escribir la contraseña en ningún navegador. Evidencia en `openspec/changes/polish-pre-deploy-cleanup/verification/6.4-tc53.txt`:

```text
Tab -> región «Visitas por enlace»  (tabindex 0, outline solid 2px)   scrollWidth 403 > clientWidth 285
ArrowRight                          -> scrollLeft 0 -> 40 (desplazó)
Tab -> región «Visitas por portal»  (tabindex 0, outline solid 2px)   scrollWidth 285 = clientWidth 285
ArrowRight                          -> scrollLeft 0 (no desborda, no hay nada que desplazar)
```

Sin captura propia: el Dashboard con las dos tablas es el de TC-18. `a11y:check` con panel audita este caso en los dos viewports (`admin-dashboard-tablas`).

### TC-54 — Ver el gasto de IA y probar la conexión 🔍

**Precondición:** base de ejemplo **descartable** (nunca `portfolio`) sembrada con `npm run seed:example`, la API con **`AI_PROVIDER=fake`** (responde sin red y sin clave; el arranque lo prohíbe con `NODE_ENV=production`), el frontend levantado (de preferencia la imagen de `frontend/Dockerfile`) y una sesión del panel. Los pasos 1 a 7 no llaman a Anthropic ni gastan; el paso 8 pide una clave real y gasta unos centavos de dólar.

**Pasos:**
1. Con la API arrancada **sin** variables `AI_*`, abrí `/admin/integraciones` y bajá hasta **Inteligencia artificial**.
2. Arrancá la API con `AI_ENABLED=true` y `AI_PROVIDER=anthropic`, **sin** `ANTHROPIC_API_KEY`.
3. Arrancala con `AI_ENABLED=true` y `AI_PROVIDER=fake`. Recargá la pantalla.
4. Pulsá **Probar conexión** y confirmá.
5. Pulsá **Probar conexión** otra vez y confirmá.
6. Reiniciá la API con `AI_MONTHLY_BUDGET_USD=0`, recargá la pantalla y abrí el Dashboard.
7. Reiniciala con `AI_MONTHLY_BUDGET_USD=10` y `AI_FAKE_SCENARIO=spend-limit-tier`, pulsá **Probar conexión** y recargá.
8. Con la base real del owner, `AI_PROVIDER=anthropic` y una clave real de un workspace con spend limit: **Probar conexión**.

**Resultado esperado:**
1. El bloque dice «La IA está apagada. Se enciende con la variable `AI_ENABLED` del servidor.», sin **Probar conexión**. La barra del panel no tiene un ítem de IA.
2. La API **no arranca**: el error nombra `ANTHROPIC_API_KEY` y no imprime ningún valor.
3. El bloque dice «Activa», «Gastado 0,00 de 10,00 USD en {mes} (0 %)», la fecha de verificación de precios (17 de noviembre de 2026) y ninguna corrida.
4. La confirmación dice «Proveedor de prueba: no llama a Anthropic.». La tabla suma una corrida `ai.smoke` v1 con `claude-haiku-5-5`, **Exitosa**, sus tokens, su costo (fracciones de centavo) y su duración; el gastado sube por ese costo (con el proveedor de prueba son 45 micro-USD: la línea sigue diciendo 0,00 y el costo exacto está en la tabla).
5. La segunda corrida también es **Exitosa** con su propio costo: **Probar conexión** no usa la caché, para probar la conexión de verdad.
6. El bloque dice «Se alcanzó el tope de IA del mes» con **Probar conexión** deshabilitado, y el Dashboard muestra «La IA alcanzó el tope del mes» con el enlace **Ver integraciones**.
7. La corrida queda **Fallida** y el bloque dice «Anthropic cortó por el spend limit hasta {1.º del mes siguiente, 00:00 UTC}»; un nuevo **Probar conexión** responde lo mismo sin sumar llamadas al proveedor.
8. La confirmación dice «Hace una llamada real a Anthropic (unos 0,0001 USD).»; la corrida es **Exitosa** y su costo coincide (al centavo de centavo) con el que muestra la Console de Anthropic para esa petición.

**Errores típicos:** «La IA está apagada»: falta `AI_ENABLED=true`. La API no arranca nombrando `ANTHROPIC_API_KEY`: falta la clave con el proveedor `anthropic`. «Anthropic rechazó la clave»: la clave se revocó o es de otra organización. «Anthropic cortó por el spend limit»: se llegó al límite de la Console o al tope del tier; esperá a la fecha indicada o subí el límite en la Console. «Hay demasiadas consultas de IA en curso»: esperá unos segundos (límite `AI_MAX_CONCURRENCY`). «Se alcanzó el tope de IA del mes»: el gasto más lo reservado llegó a `AI_MONTHLY_BUDGET_USD`; se libera el día 1 a las 00:00 UTC. «Esperá un minuto: la prueba de conexión admite 5 por minuto.»: el límite de la prueba.

**Por la API** (Bash; con la cookie de sesión del login de «Sesión para los `curl`» en `s.jar` y la API con el proveedor `fake`):

```bash
API=http://localhost:3300
curl -s -b s.jar $API/api/admin/ai/usage | jq '{enabled, provider, state, budgetUsd, spentUsd, reservedUsd, pricingVerifiedAt}'
curl -s -b s.jar -X POST $API/api/admin/ai/smoke | jq '{task, model, status, costMicroUsd}'      # 201, SUCCEEDED
curl -s -b s.jar -X POST $API/api/admin/ai/smoke | jq '.status'                                   # "SUCCEEDED" otra vez: el humo no usa la caché
curl -s -b s.jar $API/api/admin/ai/usage | jq '.recentRuns | length'                              # 2
curl -s -X POST $API/api/admin/ai/smoke -o /dev/null -w '%{http_code}\n'                          # 401 sin sesión
```

**Observado:** 17 de noviembre de 2026, imagen de `frontend/Dockerfile` en `localhost:8157`, API de la rama en `localhost:3357` y la base descartable `portfolio_ai_check`, sembrada con el ejemplo. Pasos 1 a 7 ejecutados: (1) sin variables `AI_*` el uso respondió `DISABLED` y la prueba de conexión 422 «La IA está apagada en este servidor»; (2) con `AI_ENABLED=true` y `anthropic` sin clave el proceso salió con código 1 nombrando `ANTHROPIC_API_KEY` y sin imprimir ningún valor; (3) con `fake` el uso dio `OK`, «Gastado 0,00 de 10,00 USD», precios verificados el 2026-11-17 y ninguna corrida; (4) y (5) **Probar conexión** pulsado y confirmado dos veces desde el panel (Chrome controlado por `puppeteer-core`, sesión abierta con `fetch('/api/auth/login')` sin escribir la contraseña en un campo): la confirmación dijo «Proveedor de prueba: no llama a Anthropic.» y cada corrida quedó **Exitosa** con 200 / 50 tokens y 45 micro-USD, ninguna «De caché»; (6) con `AI_MONTHLY_BUDGET_USD=0` el bloque dijo «Se alcanzó el tope de IA del mes» con el botón deshabilitado, la prueba respondió 422 sin llamar al adaptador y el Dashboard mostró «La IA alcanzó el tope del mes» con el enlace a `/admin/integraciones`; (7) con `spend-limit-tier` la corrida quedó **Fallida** (`BudgetExhausted`), el uso dio `PROVIDER_BLOCKED` hasta el 1 de diciembre de 2026 a las 00:00 UTC y la prueba siguiente respondió 422 «Anthropic cortó por el spend limit hasta …» sin una llamada más; además, la sexta prueba dentro del mismo minuto respondió 429. Las dos capturas nuevas (`bo-integraciones-ia` y `tc54-tope`) salieron de `manual:capture` contra esa app. `a11y:check` con panel sobre esa imagen (72 cargas, con la tabla de corridas a la vista): 0 violaciones y el recorrido de teclado sin problemas; la primera corrida encontró `scrollable-region-focusable` en la tabla en 390 px y se corrigió con una región con foco. **No se ejecutó** el paso 8: ninguna llamada a Anthropic ni clave real (el adaptador real se probó contra un servidor HTTP en `127.0.0.1` y `npm run ai:eval` solo en sus negativas, que salen con código 2 sin gastar). Por eso el caso queda en 🔍.

![Bloque Inteligencia artificial con el tope del mes alcanzado y Probar conexión deshabilitado](manual/tc54-tope.jpg)

### TC-55 — Arreglos rápidos del panel ✅

**Precondición:** Base de ejemplo **descartable** (nunca `portfolio`) sembrada con `npm run seed:example`, la API y el frontend levantados (de preferencia la imagen de `frontend/Dockerfile`) y una sesión del panel. Los pasos 3 y 4 usan la skill *Kotlin*, de la categoría *Lenguajes*.

**Pasos:**
1. Con la sesión iniciada, abrí `/admin/postulacion` (le falta la «es» final) y pulsá **Ir al Dashboard**.
2. Abrí `/admin/perfiles/no-existe`.
3. En `/admin/skills`, editá **Kotlin** y pulsá **Guardar** sin tocar nada; volvé a editarla, elegí **Frontend** en **Categoría** y guardá.
4. Pulsá **Nueva categoría** y **Guardar** con el nombre vacío.
5. Abrí un perfil con `?tab=diseno` (por ejemplo `/admin/perfiles/{id}?tab=diseno`), mirá la lista de **Secciones**, pulsá **Publicación** y recargá la página.
6. Abrí `/admin?dias=90`, elegí **Últimos 7 días** y recargá la página.
7. Abrí el menú **Cuenta** de la barra, cerralo con **Escape**, reabrilo con **Enter** y pulsá **Cerrar sesión**.

**Resultado esperado:**
1. Aparece «Esta pantalla no existe» con «La dirección no corresponde a ninguna pantalla del panel.»: la barra del panel sigue en su lugar, la dirección no cambia y **Ir al Dashboard** lleva a `/admin`.
2. Aparece «Ese perfil no existe» con «Puede que se haya borrado o que el enlace esté mal.» y **Volver a perfiles**, que lleva a `/admin/perfiles`. No hay botón **Reintentar**.
3. Sin mover, el `PATCH` no lleva `categoryId`; al mover, sí, y *Kotlin* pasa a la tarjeta *Frontend* (con su orden) sin salir de la pantalla. El selector lista las categorías por nombre.
4. «El nombre en español es obligatorio» aparece bajo el campo, que queda marcado y con el foco; no sale ninguna petición. Al escribir un nombre el mensaje desaparece.
5. Se abre la pestaña **Diseño**, con las secciones como Encabezado, Estadísticas, Experiencia, Skills, Proyectos, Repositorios, Educación, Certificaciones, Presencia y Contacto (y los controles «Mostrar Encabezado», «Subir Encabezado», «Bajar Encabezado»). Pulsar **Publicación** escribe `?tab=publicacion` y recargar abre esa pestaña.
6. El selector dice «Últimos 90 días»; al elegir 7 la URL pasa a `?dias=7` y recargar conserva «Últimos 7 días». Con `?dias=15` el Dashboard muestra 30 días.
7. El menú muestra el nombre y el email del administrador, **Cuenta y contraseña** y **Cerrar sesión**; **Escape** lo cierra y el foco vuelve al botón **Cuenta**; **Cerrar sesión** vuelve a `/admin/login`.

**Errores típicos:** Si «Esta pantalla no existe» aparece en una pantalla que debería existir, la dirección está mal escrita (las del panel son `/admin/portada`, `/admin/experiencias`, `/admin/skills`, `/admin/formacion`, `/admin/proyectos`, `/admin/perfiles`, `/admin/postulaciones`, `/admin/revision`, `/admin/integraciones` y `/admin/cuenta`). Un `?tab=` o un `?dias=` desconocido no es un error: abre **Identidad** o 30 días. Mover una skill no renumera el destino: si dos skills quedan con el mismo orden, corregilo en **Orden**. Las listas vacías (sin experiencias, sin categorías, sin postulaciones…) traen el botón de alta dentro del estado vacío; la base de ejemplo no las tiene y las cubre un test por pantalla.

**Por la API** (Bash; con la cookie de sesión del login de «Sesión para los `curl`» en `s.jar`):

```bash
API=http://localhost:3300
CAT=$(curl -s -b s.jar $API/api/admin/skill-categories | jq -r '.[] | select(.name.es=="Frontend") | .id')
SK=$(curl -s -b s.jar $API/api/admin/skill-categories | jq -r '.[].skills[] | select(.name=="Kotlin") | .id')
curl -s -b s.jar -X PATCH -H 'Content-Type: application/json' -d "{\"categoryId\":\"$CAT\"}" $API/api/admin/skills/$SK | jq '{name, categoryId}'   # 200: la skill pasó a Frontend
curl -s -b s.jar -X PATCH -H 'Content-Type: application/json' -d '{"categoryId":"no-existe"}' $API/api/admin/skills/$SK -w '%{http_code}\n' -o /dev/null   # 404: la categoría destino no existe
curl -s -b s.jar -X POST -H 'Content-Type: application/json' -d "{\"name\":\"X\",\"categoryId\":\"$CAT\"}" $API/api/admin/skill-categories/$CAT/skills -w '%{http_code}\n' -o /dev/null   # 400: el alta no admite categoryId (la ruta la decide)
```

**Observado:** 23 de diciembre de 2026, `vite preview` del `dist/` de la rama en `localhost:5174` (no la imagen de `frontend/Dockerfile`), API de la rama en `localhost:3301` y la base descartable `portfolio_frictions_check`, sembrada con el ejemplo. Los siete pasos se ejecutaron en el navegador integrado (Chromium) con la sesión abierta por `fetch('/api/auth/login')`, sin escribir la contraseña en un campo, y la API por `curl`: el `PATCH` de *Kotlin* sin mover salió sin `categoryId` y el de moverla a *Frontend* con él (200), con un destino inexistente dio 404 y un alta con `categoryId` en el cuerpo, 400. Los estados vacíos con su acción no se ejecutaron a mano (la base de ejemplo no tiene listas vacías) y los cubre un test por pantalla. `a11y:check` con panel: 0 violaciones `serious` o `critical` en `admin-404`, `admin-skills-error` y `admin-builder-diseno`, en móvil y escritorio. Las demás capturas del panel muestran todavía el encabezado anterior (con **Cerrar sesión** suelto): las regenera el change `restyle-admin-shell-and-components`.

![Pantalla inexistente del panel con Ir al Dashboard](manual/tc55-pantalla-inexistente.jpg)

### TC-56 — Kit del panel ✅

**Precondición:** Base de ejemplo **descartable** (nunca `portfolio`) sembrada con `npm run seed:example`, la API y el frontend levantados (de preferencia la imagen de `frontend/Dockerfile`) y una sesión del panel. Se prueba en escritorio y a 375 × 812.

**Pasos:**
1. En `/admin/perfiles`, llegá con **Tab** al botón **Editar ejemplo-backend** (un lápiz); después sacá el foco y poné el puntero encima del botón **Más acciones de …** de otra fila; pulsá **Escape**.
2. En `/admin/experiencias`, pulsá **Más acciones de Cobalto Ejemplo** y **Borrar**; mirá el diálogo, pulsá **Enter** sin mover el foco y volvé a abrirlo y pulsá **Cancelar**.
3. En `/admin/perfiles`, pulsá **Más acciones de ejemplo-backend** y **Duplicar**, y compará el diálogo con el del paso 2; cancelalo.
4. En `/admin/postulaciones?estado=todas`, mirá las insignias de estado.
5. En `/admin/portada`, sin tocar nada, mirá el pie del formulario; escribí algo en **Ubicación** (sin bajar hasta el final) y pulsá **Guardar portada** de la barra.

**Resultado esperado:**
1. Aparece un globo con «Editar ejemplo-backend», el mismo texto que el nombre accesible del botón; con el puntero aparece «Más acciones de …» y **Escape** lo cierra. Los botones de solo ícono deshabilitados (por ejemplo **Subir** en la primera sección del constructor) no muestran el globo.
2. El diálogo «Borrar experiencia» tiene un ícono de advertencia en el título, el botón **Borrar** en rojo y el foco en **Cancelar**; **Enter** y **Cancelar** lo cierran sin borrar nada (la experiencia sigue en la lista y no sale ningún `DELETE`). Desde TC-61 el diálogo se abre desde **Más** y suma el bloque con el impacto.
3. «Duplicar perfil curado» no lleva ícono de advertencia y su botón **Duplicar** tiene el color normal; el foco también empieza en **Cancelar**.
4. Cada insignia lleva un ícono delante del texto (por ejemplo **Rechazada**, **Oferta**, **En entrevistas**, **Postulada**, **Por postular**); el estado se entiende aunque no se distinga el color.
5. Sin cambios, **Guardar portada** está deshabilitado y la región de estado vacía. Al escribir, la barra queda fija al pie de la ventana con «Cambios sin guardar» aunque el campo esté a mitad del formulario; al guardar, el aviso «Portada guardada: ya se ve en todos los links» aparece **por encima** de la barra y esta vuelve a quedar sin texto de estado. A 375 px la barra sigue visible.

**Errores típicos:** Si un botón de solo ícono no muestra su globo, revisá que sea un botón habilitado y que el puntero o el foco estén sobre él; algunos lectores de pantalla leen el nombre dos veces (el del botón y el del globo): es esperado. Si el teclado virtual del teléfono tapa el campo que estás editando, subí la pantalla: la barra ocupa 4 rem al pie.

**Por la API:** no cambia ningún endpoint (el change es solo de frontend). Comprobá que cancelar no escribe nada: `curl -s -b s.jar http://localhost:3300/api/admin/experiences | jq length` da el mismo número antes y después del paso 2.

**Observado:** 23 de diciembre de 2026, `vite preview` del `dist/` de la rama en `localhost:5174` (no la imagen de `frontend/Dockerfile`), API de la rama en `localhost:3301` y la base descartable `portfolio_ui_kit_check`, sembrada con el ejemplo. Los pasos se ejecutaron en el navegador integrado (Chromium) con la sesión abierta por `fetch('/api/auth/login')`, sin escribir la contraseña en un campo, y los estados se leyeron del DOM: el globo `role="tooltip"` de **Editar ejemplo-backend** con el mismo texto que el nombre accesible; el botón **Borrar** del diálogo con `data-variant="destructive"`, el foco en **Cancelar** y cero `DELETE` al cancelar; siete insignias con ícono `aria-hidden`; el `--offset-bottom` del aviso en `calc(var(--admin-action-bar-h) + 24px)` (88 px) y la región de avisos con su borde inferior 24 px por encima de la barra (la animación de entrada no se mide: el navegador integrado la pausa); la barra a 375 px con su borde inferior en el borde de la ventana con el campo a mitad de la página. No se probó el teclado virtual de un teléfono real ni el paso 3 en el navegador (lo cubre un test de la pantalla). `a11y:check` con panel: 0 violaciones `serious` o `critical` en `admin-confirm-destructive` y `admin-icon-tooltip`, en móvil y escritorio. Las capturas del panel conservan el encabezado anterior; solo cambian las que muestran barra de guardado, insignias o la confirmación.

![Confirmación destructiva: Borrar experiencia](manual/tc56-confirmar-borrado.jpg)

### TC-57 — Buscar y filtrar en los listados ✅

**Precondición:** Base de ejemplo **descartable** (nunca `portfolio`) sembrada con `npm run seed:example`, la API y el frontend levantados (de preferencia la imagen de `frontend/Dockerfile`) y una sesión del panel. Se prueba en escritorio y a 375 × 812.

**Pasos:**
1. En `/admin/experiencias`, escribí «brujula» en **Buscar experiencias**; pulsá **Escape**; elegí **Ocultas** en **Mostrar**.
2. En `/admin/skills`, escribí «spring boot» de corrido; después cambiá la búsqueda por «zzzz» y pulsá **Limpiar filtros**.
3. En `/admin/perfiles`, mirá la lista y el conteo; elegí **Archivados** y después **Activos**; activá **Agrupar por tipo de rol**, escribí «backend», recargá la página, abrí un perfil con su lápiz y volvé con **Atrás**.
4. En `/admin/postulaciones?estado=todas`, creá dos postulaciones (*Atlas Demo* y *Nimbus Ejemplo*); escribí «atlas», elegí *Por postular* en **Estado** y pulsá **Exportar CSV**.
5. Repetí los pasos 3 y 4 a 375 × 812 y abrí también `/admin/experiencias`.

**Resultado esperado:**
1. La URL pasa por `?q=brujula` y se lista solo *Brújula Demo* (sin tilde ni mayúscula), con «Mostrando 1 de 6 experiencias»; **Escape** vacía el campo y quita `q` de la URL; con **Ocultas** la URL lleva `?estado=ocultas` y queda solo *Terracota Demo*, marcada *Oculta*.
2. El campo muestra «spring boot» completo, con el espacio, la URL lleva `?q=spring+boot` y solo se ve la categoría *Backend* con *Spring Boot* («Mostrando 1 de 16 skills»); con «zzzz» aparece «Ningún resultado» con **Limpiar filtros**, la barra dice «Mostrando 0 de 16 skills» y el botón vuelve a mostrar todas las categorías y deja la URL sin `q`.
3. Por defecto no aparece `ejemplo-archivado` y la barra dice «Mostrando 8 de 9 perfiles»; con **Archivados** la URL lleva `?estado=archivados` y se ve solo ese perfil con su marca *Archivado*; al volver a **Activos** la URL queda sin `estado`. Con el interruptor la URL lleva `?agrupar=rol` y el primer grupo es «Sin tipo de rol · 1» (`all`); con «backend» solo queda el grupo «Backend · 2». Al recargar, el campo, el interruptor y la lista siguen igual; **Atrás** desde el constructor vuelve con la búsqueda y los filtros de la URL.
4. Con «atlas» se lista solo *Atlas Demo*, sin una petición nueva a la API, y la barra dice «Mostrando 1 de N postulaciones»; al elegir *Por postular* la URL lleva `estado=draft` y `q=atlas` y se pide `status=DRAFT`; **Exportar CSV** pide `GET /api/admin/applications/export?status=DRAFT` sin `q`: exporta por estado, no por búsqueda.
5. La barra pasa a varias líneas (campo, filtros y conteo) sin desbordar la página (en Perfiles son cuatro líneas, en Experiencias y Postulaciones tres).

**Errores típicos:** Si no encontrás un perfil, revisá **Mostrar**: los archivados están ocultos por defecto y el conteo («Mostrando 8 de 9») lo avisa. La búsqueda de Skills mira solo el nombre, no los tags ni la categoría. **Exportar CSV** no respeta la búsqueda: filtrá la planilla después de exportarla.

**Por la API:** no cambia ningún endpoint (el change es solo de frontend; el filtrado es en el cliente). Comprobá que el CSV sale por estado y que la lista del servidor no cambia con la búsqueda: el número debe ser el mismo con y sin «atlas» escrito: `curl -s -b s.jar "http://localhost:3300/api/admin/applications?status=DRAFT" | jq length`.

**Observado:** 24 de diciembre de 2026, `vite preview` del `dist/` de la rama en `localhost:5174` (no la imagen de `frontend/Dockerfile`), API de la rama en `localhost:3301` y la base descartable `portfolio_list_toolbar_check`, sembrada con el ejemplo. Los pasos se ejecutaron en el navegador integrado (Chromium) con la sesión abierta por `fetch('/api/auth/login')`, sin escribir la contraseña en un campo, con el teclado real para escribir y el DOM para leer el estado: «brujula» dejó solo *Brújula Demo* («Mostrando 1 de 6 experiencias»), **Escape** vació el campo y la URL, **Ocultas** dejó `?estado=ocultas` con *Terracota Demo*; «spring boot» escrito de corrido quedó completo, con `?q=spring+boot`, «Mostrando 1 de 16 skills» y sin entradas nuevas en el historial; «zzzz» mostró «Ningún resultado» («Mostrando 0 de 16 skills») y **Limpiar filtros** dejó `/admin/skills` con las cinco categorías; en Perfiles «Mostrando 8 de 9 perfiles» sin `ejemplo-archivado`, `?estado=archivados` con solo ese perfil, `?agrupar=rol` con «Sin tipo de rol · 1», «Backend · 2» y cuatro grupos más, `?agrupar=rol&q=backend` con solo «Backend · 2», la recarga con el campo y el interruptor intactos y **Atrás** desde el constructor con la URL completa; en Postulaciones «atlas» dejó una fila con la lista pedida una sola vez, *Por postular* escribió `estado=draft&q=atlas` y pidió `status=DRAFT`, y **Exportar CSV** pidió `/api/admin/applications/export?status=DRAFT` sin `q` (las dos postulaciones se crearon por `POST /api/admin/applications`, no por el diálogo). A 375 × 812 la barra queda en tres líneas en Experiencias y Postulaciones y en cuatro en Perfiles (campo, **Mostrar**, interruptor y conteo), sin desbordar. `a11y:check` con panel contra la misma app: 88 cargas, 0 violaciones `serious` o `critical`, recorrido de teclado sin problemas y `admin-perfiles-agrupados` y `admin-skills-sin-resultados` sin violaciones en móvil y escritorio. La primera corrida de la auditoría encontró un fallo real que los tests no veían: la API manda `roleType: {}` (no `null`) para `all` y la agrupación se rompía con ese perfil; está corregido y con su test. No se probó el teclado virtual de un teléfono real.

![Perfiles agrupados por tipo de rol](manual/tc57-perfiles-agrupados.jpg)

### TC-58 — Guardar desde la barra y ver el perfil en el teléfono y en papel ✅

**Precondición:** Base de ejemplo **descartable** (nunca `portfolio`) sembrada con `npm run seed:example`, la API y el frontend levantados (de preferencia la imagen de `frontend/Dockerfile`, con la CSP del sitio activa) y una sesión del panel. Se prueba en escritorio (1440 × 900) y a 375 × 812, en Chrome y en Firefox.

**Pasos:**
1. En `/admin/perfiles/{id}` de `ejemplo-backend` (pestaña Identidad), mirá el pie de la pantalla (la barra fija); agregá « (prueba)» al **Título**, mirá la barra y pulsá **Ctrl+S** (**Cmd+S** en Mac) con el foco en el campo; después pulsá **Ctrl+S** otra vez sin tocar nada.
2. Volvé a cambiar el **Título**, pulsá **Volver** para abrir el aviso **Tenés cambios sin guardar** y pulsá **Ctrl+S** con el aviso abierto; cerralo con **Seguir editando**. Cambiá el **Slug** por `ejemplo-borrador` (el de otro perfil) y pulsá **Ctrl+S**.
3. Restituí el slug, abrí la pestaña **Selección** y bajá por la lista de experiencias.
4. Con **Móvil** elegido en **Modo**, mirá el marco; después elegí **Impresión**, cambiá el papel a **Carta**, a **A4** y recargá la página con la URL `?vista=impresion&papel=carta`. Con la pestaña Red abierta, cambiá de modo varias veces.
5. Repetí los pasos 1, 3 y 4 a 375 × 812: elegí **Editar** y **Vista previa** en el conmutador **Mostrar**.
6. Abrí la pestaña **Publicación**, apagá **Enumerar en la home y el sitemap**, escribí algo en la **Etiqueta** de un enlace de seguimiento nuevo y, con el foco ahí, pulsá **Ctrl+S**; volvé a encender el interruptor y guardá.
7. En `/admin/portada`, cambiá un dato y pulsá **Ctrl+S**; abrí el diálogo de un idioma, cambiá su nivel y pulsá **Ctrl+S** otra vez.
8. Corré `npm run print:check -- <base>` contra la misma base y compará con el aviso de **Impresión** de cada perfil.

**Resultado esperado:**
1. Al abrir, la barra fija al pie muestra **Volver** y **Guardar** deshabilitado, sin «Cambios sin guardar». Con el cambio, **Guardar** se habilita y la barra dice «Cambios sin guardar». **Ctrl+S** hace un solo `PATCH`, aparece «Perfil guardado» por encima de la barra, la barra vuelve a su estado sin cambios y el navegador **no** abre su «Guardar como». Sin cambios, **Ctrl+S** no manda ninguna petición y tampoco abre el «Guardar como».
2. Con el aviso abierto, **Ctrl+S** no guarda el perfil ni abre el «Guardar como»; **Seguir editando** lo cierra con el cambio intacto. Con el slug de otro perfil, **Ctrl+S** muestra «Ya existe un perfil con ese slug», el perfil sigue con cambios y **Guardar** sigue habilitado.
3. A 1440 px la vista previa queda fija a la derecha, a la vista (a 80 px del borde superior), mientras el editor se desplaza; hasta el final de la página no queda por debajo de la barra de acciones.
4. **Móvil**: el marco mide 375 px de ancho, el documento del marco ocupa 375 px y las secciones se disponen como en un teléfono (la lista de experiencias en una columna; las métricas, en dos); ninguna sección queda invisible; no sale ninguna petición a `/api/curated-profiles/` ni se cuenta una visita. **Impresión**: la hoja aparece sobre papel A4 con la marca «Fin de la página 1» y el aviso «Entra en una hoja según un cálculo aproximado.»; con **Carta** la hoja cambia de proporción; al recargar con `?vista=impresion&papel=carta` se abre en el mismo modo y papel. Cambiar de modo no genera ningún `POST …/preview` ni ninguna petición nueva.
5. A 375 px se ve una columna por vez con el conmutador **Editar / Vista previa**; la barra de acciones sigue al pie con **Guardar** a la vista, y la página no desborda horizontalmente (el marco se escala para entrar).
6. **Ctrl+S** guarda el **perfil** (un `PATCH` al perfil, con «Perfil guardado») y no la etiqueta del enlace: no sale ningún `POST` a `share-links`, la etiqueta se guarda con su propio botón.
7. **Ctrl+S** en la Portada guarda la Portada (un `PUT /api/admin/profile`, con «Portada guardada: ya se ve en todos los links»). Con un cambio pendiente en la Portada y el diálogo de idioma abierto, guarda el idioma («Idioma actualizado») y la Portada sigue con «Cambios sin guardar»: no sale ningún `PUT /api/admin/profile`.
8. El resultado coincide: los perfiles de ejemplo dan una página en A4 y en Carta y el aviso de la vista previa dice que entran en una hoja.

**Errores típicos:** Si **Guardar** aparece deshabilitado, el perfil no tiene cambios: tocá un campo. El aviso de una hoja es un cálculo aproximado (cuenta líneas, no genera el PDF): si dice que entra y el PDF real ocupa dos hojas, manda `npm run print:check`. En Firefox el marco **Móvil** depende de que el navegador acepte el documento en blanco del marco: si lo ves vacío, recargá la página y anotalo en este caso.

**Por la API:** no cambia ningún endpoint (el change es solo de frontend). Comprobá que un guardado es un solo `PATCH` y que cambiar de modo no pide nada: `curl -s -b s.jar http://localhost:3300/api/admin/curated-profiles/{id} | jq .title`.

**Observado:** 24 de diciembre de 2026 en la app real con la CSP del sitio activa: contenedor `caddy:2.11.4-alpine` con el `dist/` de la rama y el `frontend/Caddyfile` del repo en `localhost:5174` (no la imagen de `frontend/Dockerfile`: su `npm ci` pide paquetes a un registro de terceros), API de la rama en `localhost:3301` y la base descartable `portfolio_builder_modes_check`, sembrada con el ejemplo. Los pasos se ejecutaron en el navegador integrado (Chromium) en 1440 × 900 y 375 × 812, con la sesión abierta por `fetch('/api/auth/login')` sin escribir la contraseña en un campo y con el teclado real para **Ctrl+S** (en el navegador integrado no hay diálogo «Guardar como»: se comprobó con un oyente de `keydown` que `defaultPrevented` era verdadero en cada pulsación). Paso 1: la barra mostraba **Volver** y **Guardar** deshabilitado; con « (prueba)» en el título dijo «Cambios sin guardar»; **Ctrl+S** mandó un solo `PATCH` (200), mostró «Perfil guardado» y la barra volvió a su estado sin cambios; el segundo **Ctrl+S**, sin cambios, no mandó nada. Paso 2: con **Tenés cambios sin guardar** abierto, **Ctrl+S** no mandó ningún `PATCH`; con `ejemplo-borrador` en el slug, **Ctrl+S** devolvió 409 («Ya existe un perfil con ese slug»), la barra siguió en «Cambios sin guardar» con **Guardar** habilitado y un nuevo **Ctrl+S** volvió a mandar el `PATCH` (el candado de guardado en vuelo se libera). Paso 3: en Selección, con la página bajando de 0 a 958 px, el contenedor de la vista previa quedó a 80 px del borde superior y su pie (800 px) por encima de la barra (804 px). Esta medida encontró un defecto real: el tema envolvía el lienzo con `min-h-screen` y el panel medía 992 px, más que la ventana; está corregido (el lienzo ya no hereda el alto de pantalla) y con su test. Paso 4: **Móvil** dejó el marco en 375 px de ancho (`lang="es"`, `<title>` «Vista previa en móvil», el `h1` «Alex Rivera Duarte» dentro del marco, ancho del documento 375 px sin la barra de desplazamiento y 360 px con ella) y la CSP no bloqueó el `iframe`; la consola no tuvo errores de CSP. Las secciones después del hero quedaban invisibles dentro del marco (la animación de entrada observa contra la ventana del panel y nunca disparaba): se aplicó la mitigación de `design.md` (el marco monta el tema con las animaciones apagadas, sin tocar el borrador) y con ella todas las secciones quedan a opacidad 1. El `iframe` sin `src` nace en modo quirks; se reescribe con un doctype para que se comporte como una página. **Impresión** mostró la hoja con «Fin de la página 1», A4 (210 mm) y Carta (215,9 mm), y el aviso «Entra en una hoja según un cálculo aproximado.»; la recarga con `?vista=impresion&papel=carta` abrió el mismo modo y papel. Al cambiar entre Móvil, Impresión, Carta, A4 y Escritorio no salió ninguna petición a `/api` (ni un `POST …/preview`) ni a `/api/curated-profiles/`. Paso 5: a 375 px se ve una columna por vez; en **Vista previa** el marco se escala a 0,91 (341 px de ancho), sin desborde horizontal y con **Guardar** a la vista. Paso 6: con la etiqueta de un enlace nuevo con el foco y un cambio pendiente, **Ctrl+S** mandó un `PATCH` al perfil y ningún `POST` a `share-links`. Paso 7: **Ctrl+S** en Portada hizo un `PUT /api/admin/profile` («Portada guardada: ya se ve en todos los links»); con un cambio pendiente en el teléfono y el diálogo de Portugués abierto, **Ctrl+S** guardó el idioma («Idioma actualizado», sin ningún `PUT` del perfil) y la Portada siguió con «Cambios sin guardar». Los datos de ejemplo se restituyeron después de cada paso. Paso 8: `npm run print:check` dio una página en A4 y en Carta para los cinco perfiles públicos (20 casos, contraste mínimo 9,7:1) y el aviso de Impresión dijo que entran en una hoja en los cinco (transcripción en `verification/8.4-print.txt` del change); ningún perfil de ejemplo desborda, así que el aviso de «más de una hoja» solo está cubierto por los tests. `a11y:check` con panel contra la misma app: 92 cargas, 0 violaciones `serious` o `critical`, recorrido de teclado sin problemas y las entradas `admin-builder-movil` (con axe también dentro del marco) y `admin-builder-impresion` sin violaciones en móvil y escritorio; la primera corrida encontró un fallo real (el lienzo desplazable no era alcanzable con el teclado, ahora con `tabindex="0"`) y un falso positivo de contraste por medir a mitad de una transición. **No se ejecutó en Firefox** (no estaba disponible en este entorno): el marco **Móvil** y **Ctrl+S** quedan por probar ahí.

![Vista previa del perfil en Móvil](manual/tc58-vista-movil.jpg)

![Vista previa del perfil en Impresión](manual/tc58-vista-impresion.jpg)

### TC-59 — Volver a entrar sin perder lo que estaba editando 🔍

**Precondición:** Base de ejemplo **descartable** (nunca `portfolio`) sembrada con `npm run seed:example`, un administrador de prueba (`npm run admin:bootstrap`), la API levantada con **`JWT_EXPIRES_IN=7m`** (la franja sale a los 2 minutos; con `3m` el vencimiento natural llega antes) y el frontend (de preferencia la imagen de `frontend/Dockerfile`). Chrome con la pestaña Red abierta.

**Pasos:**
1. Entrá al panel, abrí `/admin/perfiles/{id}` de `ejemplo-backend` y esperá. A los 2 minutos de haber entrado (5 antes del vencimiento) aparece la franja «Tu sesión vence a las HH:MM. Guardá tus cambios o renovala.». Pulsá **Renovar sesión** y después **Cancelar**.
2. Esperá a que pase la hora de vencimiento sin tocar nada: con la pestaña a la vista, el cuadro **Tu sesión venció** aparece solo. **Volver a entrar** y seguí. Para ver las escrituras retenidas sin esperar el vencimiento, revocá la sesión: en una ventana privada entrá al panel y cambiá la contraseña desde **Cuenta**; desde ahora, en el cuadro de la primera pestaña se escribe la contraseña **nueva**. Agregá « TC59» al **Título**, pulsá **Guardar** y, con el cuadro abierto, **Ctrl+S**.
3. Escribí la contraseña de prueba y pulsá **Volver a entrar**.
4. Revocá la sesión otra vez. En **Publicación**, escribí una etiqueta en un enlace de seguimiento nuevo y pulsá **Crear enlace**; en el cuadro, **Volver a entrar**.
5. Revocá la sesión otra vez y agregá algo al **Título** (la vista previa abre el cuadro sola; si no, **Guardar**); en el cuadro, **Ir al login**; entrá con el formulario. En la ficha pulsá **Recuperar**. Después repetí lo mismo y, antes de elegir nada, recargá la página.
6. Revocá la sesión otra vez y cambiá el **Título** para que aparezca el cuadro. En otra pestaña abrí `/admin/login` y entrá. Volvé a la primera pestaña.

**Resultado esperado:**
1. La franja sale en el momento calculado (el vencimiento menos 5 minutos), sin cuenta regresiva y sin ninguna petición nueva. **Renovar sesión** abre el cuadro con la contraseña enfocada y **Cancelar** lo cierra y deja la franja como estaba. `GET /api/auth/me` responde cuatro claves: `id`, `email`, `name` y `expiresAt`. No hay ninguna petición a `/api/auth/refresh` (no existe).
2. Sin tocar nada, el cuadro **Tu sesión venció** aparece solo al vencer, sin **Cancelar**, y **Volver a entrar** lo cierra sin perder lo escrito. Con la sesión revocada, **Guardar** abre el cuadro con tu email y la contraseña enfocada, la barra dice «Guardando…» con **Guardar** deshabilitado, hay un solo `PATCH` y **Ctrl+S** no manda nada ni abre el «Guardar como».
3. El cuadro se cierra, sale **un solo `PATCH` más** con el mismo cuerpo, aparece «Perfil guardado» y la barra queda sin cambios. Un solo `POST /api/auth/login` (el del cuadro). No se pierde nada de lo escrito.
4. El cuadro se cierra, **no** sale un segundo `POST` a `share-links`, la franja dice «1 acción no se completó: volvé a hacerla» y el enlace no está en la lista hasta que lo crees de nuevo.
5. **Ir al login** lleva a `/admin/login`; al entrar vuelve a la ficha con el aviso «Hay cambios sin guardar de las HH:MM que se interrumpieron porque venció la sesión.»; **Recuperar** devuelve el título editado y la barra dice «Cambios sin guardar». Con la recarga del paso previo el aviso **no** aparece: la copia no sobrevive a una recarga.
6. Al volver a la primera pestaña el cuadro se cierra solo, sin pedir la contraseña, y lo escrito sigue ahí.
En todos los pasos `localStorage` y `sessionStorage` quedan vacíos y la consola no muestra errores propios (el 401 de `GET /api/auth/me` antes de entrar es esperado).

**Errores típicos:** Si el cuadro no aparece al guardar, la sesión todavía vale: esperá a la hora de la franja o revocala (paso 2). El login y el cambio de contraseña comparten el límite de 5 intentos por minuto y por IP: si repetís los pasos 2 a 6 seguidos, espaciá los intentos. «Email o contraseña incorrectos» en el cuadro es la contraseña mal escrita; «Demasiados intentos…» es el límite de 5 por minuto y por IP, compartido con el login. Si cambiaste la contraseña desde otro navegador, la sesión se revoca y el cuadro pide la contraseña nueva.

**Por la API:** `curl -s -b s.jar http://localhost:3300/api/auth/me | jq 'keys'` devuelve `["email","expiresAt","id","name"]` y `curl -s -X POST -b s.jar http://localhost:3300/api/auth/refresh` responde 404: no hay renovación sin contraseña. Un token sin caducidad (`exp`) responde 401.

**Observado:** 23 de diciembre de 2026 en la app real con la imagen de `frontend/Dockerfile` (Caddy en `localhost:8091`), la API de la rama en `localhost:3301` y la base descartable `portfolio_session_reauth_check`, sembrada con el ejemplo, en Chrome controlado por `puppeteer-core` (1400 × 900, con las peticiones registradas). La sesión se abrió por `fetch('/api/auth/login')`; el administrador de prueba se generó para esta ejecución y el cuadro se completó con su contraseña, nunca con la del owner. **Paso 1** (API con `JWT_EXPIRES_IN=7m`): `GET /api/auth/me` devolvió exactamente `id`, `email`, `name` y `expiresAt` (login + 420 s); la franja salió a los 120 s con «Tu sesión vence a las 23:16. Guardá tus cambios o renovala.»; **Renovar sesión** abrió «Renovar la sesión» con la contraseña enfocada, **Cancelar** lo cerró y la franja siguió; con **Volver a entrar** el cuadro se cerró, el vencimiento se corrió 7 minutos y la franja desapareció. **Vencimiento natural** (API con `3m` y un cambio sin guardar en el Título): el cuadro «Tu sesión venció» apareció solo a los 181 s, sin **Cancelar**, y **Volver a entrar** lo cerró con el título editado intacto y un solo `POST /api/auth/login`. Esto difiere de la redacción original del paso 2: con la pestaña a la vista, el temporizador de `expiresAt` consulta `/me` y abre el cuadro apenas vence la sesión, antes de que se pulse nada. **Pasos 2 a 6:** para provocar el 401 de una escritura sin esperar el vencimiento se revocó la sesión cambiando la contraseña desde otro contexto del navegador (el caso «otro dispositivo cambió la contraseña»); el cuadro pide entonces la contraseña nueva. Paso 2: con « TC59» en el Título, **Guardar** abrió el cuadro, la barra dijo «Guardando…», salió un solo `PATCH` (401) y **Ctrl+S** no mandó ninguna petición a `/api/admin/`. Paso 3: **Volver a entrar** cerró el cuadro, salió el segundo `PATCH` (el mismo cuerpo) y apareció «Perfil guardado» con la barra sin cambios; un solo `POST /api/auth/login`. Paso 4: **Crear enlace** con la sesión revocada abrió el cuadro; al volver a entrar apareció «1 acción no se completó: volvé a hacerla» y el `POST …/share-links` salió **una sola vez**, sin reenvío: la lista siguió con 0 enlaces. Paso 5: con un cambio en el Título y la sesión revocada, **Ir al login** llevó a `/admin/login`; al entrar con el formulario volvió a la misma ficha con «Hay cambios sin guardar de las 23:28 que se interrumpieron porque venció la sesión.» y **Recuperar** devolvió el título editado con «Cambios sin guardar»; repetido con una recarga antes de elegir, el aviso no apareció (la copia no sobrevive a una recarga). Paso 6: con el cuadro abierto, otra pestaña volvió a entrar y, al volver a la primera (eventos `focus` y `visibilitychange`), el cuadro se cerró solo y lo escrito siguió ahí. En toda la corrida `localStorage` y `sessionStorage` quedaron vacíos, no salió ninguna petición a `refresh` y la consola solo mostró los 401 que el navegador registra por las respuestas rechazadas. Una vista previa (`POST …/preview`) con la sesión revocada abre el cuadro por sí sola. El login y el cambio de contraseña comparten el límite de 5 por minuto y por IP, así que el recorrido se espació (dos corridas del script fallaron por ese límite). Datos de ejemplo restituidos al terminar (el título volvió al original). `a11y:check` con panel contra la misma app (API con `1d`): 94 cargas, 0 violaciones `serious` o `critical`, recorrido de teclado sin problemas y `admin-sesion-por-vencer` sin violaciones en móvil y escritorio, con la franja y con el cuadro abierto y 0 `POST` a `/api/auth/login`; el único aviso `moderate` es `region` en `admin-icon-tooltip` (el contenedor del globo, ya existente). Las capturas `tc59-sesion-por-vencer` y `tc59-reautenticar` salen de `manual:capture` con la interceptación de `/me` y sin ningún login. **No se ejecutó en Firefox ni detrás de un dominio con HTTPS** (cookie `SameSite=strict` de producción): quedan por probar.

![Franja de sesión por vencer](manual/tc59-sesion-por-vencer.jpg)

![Cuadro de reautenticación](manual/tc59-reautenticar.jpg)

### TC-60 — Ocultar y reordenar desde la fila 🔍

**Precondición:** Base de ejemplo **descartable** (nunca `portfolio`) sembrada con `npm run seed:example`, un administrador de prueba (`npm run admin:bootstrap`), la API levantada y el frontend (de preferencia la imagen de `frontend/Dockerfile`). Chrome con la pestaña Red abierta. Anotá antes el orden de las certificaciones y de las skills de **Lenguajes**: el caso lo deja como estaba.

**Pasos:**
1. En **Proyectos**, apagá el interruptor **Visible en el portafolio: Herramienta Interna de Métricas**. Abrí la home (`/?lang=es`) en otra pestaña. Volvé a encenderlo.
2. En **Formación**, en **Certificaciones**, pulsá **Mover** en *Liderazgo técnico para equipos de ingeniería* (o llevá el foco con Tab y Enter), **Flecha arriba** y **Enter**. Mirá la home. Repetí con **Escape** en lugar de Enter.
3. Con el mouse, **Mover**, **Bajar una posición** y **Cancelar**. Después, **Mover**, **Bajar una posición** y **Listo**, para devolver el orden original.
4. En **Skills**, con **Mover** en una skill de **Lenguajes**, **Flecha derecha** y **Enter**; después **Mover** en el encabezado de la categoría **Lenguajes**, **Flecha abajo** y **Enter**. Devolvé los dos cambios.
5. En **Experiencias**, mirá la leyenda y las filas; abrí `/admin/experiencias?q=cobalto`.
6. Repetí el paso 2 con la ventana en 375 × 812.

**Resultado esperado:**
1. Aparece «Oculto» en la fila sin recargar, sale un solo `PATCH /api/admin/projects/{id}` con el cuerpo `{"visible":false}` y el proyecto deja de verse en la home. Al volver a encenderlo sale otro `PATCH` con `{"visible":true}` y vuelve.
2. **Mover** queda marcado (`aria-pressed`), una región `role="status"` anuncia «Liderazgo técnico para equipos de ingeniería: posición 2 de 3» (con la fila en la posición 2) y, tras Flecha arriba, la fila sube; **Enter** manda **un solo** `PUT /api/admin/certifications/order` con los tres ids (los ocultos incluidos), anuncia «Orden guardado» y la home muestra esa certificación primera. Con **Escape** se anuncia «Movimiento cancelado», la fila vuelve a su lugar y **no** sale ninguna petición; el foco queda en **Mover**.
3. Con **Cancelar** no sale ninguna petición y el orden no cambia; con **Listo** sale un solo `PUT`. Mientras hay un `PUT` en vuelo ningún **Mover** de la pantalla se puede activar. Solo una fila está en modo mover a la vez: activar otra devuelve la primera a su lugar.
4. La skill se mueve dentro de su categoría (un `PUT …/skill-categories/{id}/skills/order`); la categoría se mueve entre las demás (un `PUT …/skill-categories/order`). No hay interruptor de visibilidad en Skills.
5. Se lee «El portafolio ordena las experiencias por fecha de inicio, de la más reciente a la más antigua. Mover solo cambia el orden entre las que empiezan el mismo mes.»; con el ejemplo ninguna fila muestra **Mover** (no hay meses repetidos) y cada una trae su interruptor. Con `?q=cobalto` se lee «Limpiá la búsqueda y los filtros para reordenar» y tampoco hay **Mover**.
6. La fila en modo mover no desborda: los controles pasan a una segunda línea y la página no tiene scroll horizontal.

**Errores típicos:** Si **Mover** no aparece, la lista tiene un solo ítem (o, en Experiencias, no hay dos que empiecen el mismo mes, o hay una búsqueda o un filtro activos). Si un guardado falla, la lista vuelve al orden anterior y un aviso dice «No se pudo guardar el orden»; si la lista cambió en otra pestaña, el aviso es «No se pudo guardar el orden. La lista cambió: se volvió a cargar.» (el servidor responde 422). Con la sesión vencida, el `PUT` espera y se reenvía una sola vez al volver a entrar (TC-59).

**Por la API:** `curl -s -X PUT -b s.jar -H 'content-type: application/json' -d '{"ids":["x"]}' http://localhost:3300/api/admin/certifications/order -o /dev/null -w '%{http_code}'` responde 422 (la lista no es una permutación exacta de las certificaciones); con un cuerpo sin `ids` o con un campo de más, 400; sin sesión, 401. Un `PUT` válido responde 204 y no devuelve cuerpo.

**Observado:** 24 de diciembre de 2026 en la app real con Vite (`vite dev`, `localhost:5174`, sin la imagen de producción), la API de la rama en `localhost:3301` y la base descartable `portfolio_reorder_check`, sembrada con el ejemplo, en el navegador del entorno (escritorio y 375 × 812). La sesión se abrió por `fetch('/api/auth/login')` con un administrador de prueba generado para esta ejecución. **Paso 1**: el interruptor del proyecto dejó «Oculto» en la fila, salió un solo `PATCH` y `GET /api/curated-profiles/all` dejó de incluirlo; al volver a encenderlo reapareció. **Paso 2**: con **Mover** en la segunda certificación y Flecha arriba, la región `status` dijo «posición 2 de 3» y la fila subió; **Enter** mandó un solo `PUT /api/admin/certifications/order` (204) con los tres ids, el aviso fue «Orden guardado» y `GET /api/certifications` devolvió la certificación primera; con **Escape** el aviso fue «Movimiento cancelado», el orden volvió y no salió ninguna petición, con el foco en **Mover**. **Paso 3**: **Mover** + **Bajar una posición** + **Cancelar** no mandó nada; el orden original se restituyó con un `PUT`. **Paso 4**: Flecha derecha movió *Java 21* dentro de **Lenguajes** (un `PUT …/skills/order`, 204) y Flecha abajo movió la categoría **Lenguajes** (un `PUT …/skill-categories/order`, 204); ambos se devolvieron. **Paso 5**: la leyenda a la vista, 0 botones **Mover** y 6 interruptores con el ejemplo; con `?q=cobalto`, el texto de limpiar los filtros y 0 **Mover**. **Paso 6**: a 375 px el modo mover pasó los controles a una segunda línea, sin desbordes (`scrollWidth` 375). Consola sin errores propios (el 401 de `GET /api/auth/me` antes de entrar es esperado); datos de ejemplo restituidos al terminar. `a11y:check` con panel contra la misma app: 96 cargas, 0 violaciones `serious` o `critical`, `admin-mover-item` sin violaciones en móvil y escritorio y 0 escrituras; el único aviso `moderate` es `region` en `admin-icon-tooltip` (ya existente). **No se ejecutó con la imagen de producción (CSP activa) ni en Firefox**: quedan por probar.

![Modo mover abierto en una certificación](manual/tc60-mover-item.jpg)

### TC-61 — Borrar sabiendo qué se pierde 🔍

**Precondición:** Base de ejemplo **descartable** (nunca `portfolio`) sembrada con `npm run seed:example`, un administrador de prueba (`npm run admin:bootstrap`), la API levantada y el frontend. **El paso 4 borra una fila** (la base es descartable: volvé a sembrarla después) y los pasos 1 y 3 dejan todo como estaba.

**Pasos:**
1. En **Proyectos**, pulsá **Más acciones de Herramienta Interna de Métricas** y **Borrar**. Después **Ocultar en su lugar**. Volvé a encenderlo con el interruptor.
2. En **Skills**, **Más acciones de Lenguajes** y **Borrar**. Pulsá **Cancelar**.
3. En **Perfiles**, **Más acciones de ejemplo-secciones** y **Borrar**. Pulsá **Archivar en su lugar**. Desarchivalo desde la pestaña **Publicación** del constructor (abrí la lista con **Mostrar: Archivados**).
4. En **Experiencias**, **Más acciones de Faro Demo**, **Borrar** y confirmá. Abrí **Revisión**.
5. Con el teclado, en **Perfiles**: Tab hasta **Más acciones de ejemplo-backend**, **Enter**, **Flecha abajo** y **Escape**.
6. Repetí los pasos 1 y 5 con la ventana en 375 × 812.

**Resultado esperado:**
1. El diálogo «Borrar proyecto» dice «1 perfil curado incluye este proyecto a mano: Backend con ajustes manuales. Dejará de verse ahí.», «Esas referencias quedan huérfanas: Revisión las marca y el constructor ofrece quitarlas.» y «También deja de verse donde entraba por sus tags.», con el foco en **Cancelar** y un solo `GET /api/admin/curated-profiles` al abrirlo. **Ocultar en su lugar** manda un `PATCH` con solo `visible` y deja la fila con «Oculto»; `ejemplo-overrides` deja de mostrar el proyecto hasta volver a encenderlo.
2. El botón dice «Borrar categoría y sus 5 skills» y el texto, «1 perfil curado excluye alguna de sus skills: Backend con ajustes manuales. No cambia lo que muestra.». Al cancelar no sale ninguna escritura y el foco vuelve a **Más acciones de Lenguajes**.
3. El texto dice «Se pierden 11 visitas registradas.» (el ejemplo no siembra enlaces de seguimiento ni postulaciones: esas cifras se omiten; con un enlace creado antes desde **Publicación** aparece «1 enlace de seguimiento activo»). **Archivar en su lugar** manda un `POST …/archive` y la fila sale de **Activos**.
4. El diálogo dice «Ningún perfil curado elige esta experiencia a mano.»; al cancelar no sale ninguna escritura; al confirmar sale un solo `DELETE /api/admin/experiences/{id}` y el foco pasa al **Más** de la fila siguiente. **Revisión** no suma referencias huérfanas.
5. El menú abre con el foco en **Duplicar**, la flecha pasa a **Borrar** y **Escape** lo cierra dejando el foco en **Más acciones de ejemplo-backend**, sin escrituras.
6. El menú y el diálogo caben en la ventana y la página no tiene scroll horizontal.

**Errores típicos:** Con el impacto cargando o fallando, **Borrar** espera: «Buscando qué perfiles curados lo usan…» y, si falla, «No se pudo comprobar qué perfiles curados lo usan.» con **Reintentar**. Si el diálogo de un perfil no puede leer los enlaces y las postulaciones, dice «No se pudo comprobar los enlaces y las postulaciones.». Una experiencia o un proyecto ya oculto no ofrece **Ocultar en su lugar** y el diálogo lo aclara.

**Por la API:** no hay endpoint nuevo: el impacto sale de `GET /api/admin/curated-profiles` (`includeIds` y `excludeIds`), `GET /api/admin/curated-profiles/{id}/share-links` y `GET /api/admin/applications`. `curl -s -b s.jar http://localhost:3300/api/admin/curated-profiles | jq '[.[] | {slug, includeIds, excludeIds}]'` muestra las referencias.

**Observado:** 24 de diciembre de 2026 en la app real con Vite (`vite dev`, `localhost:5174`, sin la imagen de producción), la API de la rama en `localhost:3301` y la base descartable `portfolio_safe_delete_check`, sembrada con el ejemplo, con Chrome controlado por `puppeteer-core` (escritorio y 375 × 812). La sesión se abrió por `fetch('/api/auth/login')` con un administrador de prueba generado para esta ejecución. Los pasos 1 a 6 dieron lo esperado con tres diferencias de dato: el paso 3 del diseño usaba `ejemplo-dirigido`, que no tiene visitas (el diálogo no lista cifras), así que el caso usa `ejemplo-secciones` (11 visitas); en el paso 4, `Faro Demo` no está elegida por ningún perfil (Revisión quedó en 1 aviso y 1 informativo, sin huérfanas) y, repetido con `Terracota Demo`, que sí elige `ejemplo-overrides`, el diálogo lo avisó y Revisión sumó la referencia huérfana. Un solo `DELETE` en el paso 4, ninguna escritura al cancelar, el foco volvió a **Más** en cada cancelación y a 375 px el menú y el diálogo quedaron dentro de la ventana. Consola sin errores. `a11y:check` con panel: 100 cargas, 0 violaciones `serious` o `critical`; `admin-menu-mas` y `admin-borrar-con-impacto` sin escrituras (el menú no es modal: con `modal` axe marcaba `aria-hidden-focus`). **No se probó con la imagen de producción (CSP activa) ni en Firefox.**

![Menú Más de una fila de Perfiles](manual/tc61-menu-mas.jpg)

![Borrar un proyecto con el impacto](manual/tc61-borrar-con-impacto.jpg)

### TC-62 — Registrar la postulación desde la vacante 🔍

**Precondición:** Base de ejemplo **descartable** (nunca `portfolio`) sembrada con `npm run seed:example`, un administrador de prueba (`npm run admin:bootstrap`), la API levantada y el frontend. El caso **crea** una postulación, un enlace y una vacante: la base es descartable.

**Pasos:**
1. En **Perfiles curados → Desde una vacante**, modo **Texto**, pegá una vacante ficticia (puesto «Backend Senior Java», empresa «Globex», con Java, Spring Boot y Kubernetes) y pulsá **Analizar vacante**.
2. Pulsá **Registrar postulación** en el resumen.
3. Verificá la precarga, elegí el perfil `ejemplo-backend`, marcá **Crear enlace de seguimiento** y pulsá **Registrar**.
4. En el paso **Listo**, pulsá **Copiar enlace** y abrí el enlace en una ventana privada. Volvé a la lista y mirá **Abierto el…**.
5. Abrí la postulación con el lápiz: seguí el vínculo «Registrada desde la vacante…». Después borrá la vacante en **Desde una vacante** y reabrí la postulación.
6. Abrí `/admin/perfiles/{id}` de `ejemplo-backend`, pestaña **Publicación**, y pulsá **Registrar postulación**. Cerrá el diálogo con **Escape** sin registrar.
7. Repetí los pasos 2 y 3 con la ventana en 375 × 812.

**Resultado esperado:**
1. El resumen muestra «Cubre 2 de 3 requisitos detectados (67 %)» y el botón **Registrar postulación**.
2. Se abre Postulaciones con Empresa «Globex» y Puesto «Backend Senior Java» ya cargados, el Estado fijo en **Por postular** con su nota y la URL en `?nueva=1&vacante={id}`.
3. Sale un solo `POST /api/admin/applications/register` (201) y aparece el paso **Postulación registrada** con el enlace «Globex · Backend Senior Java». La lista suma la postulación **Por postular** con ese enlace y «Sin abrir».
4. «Copiamos el enlace al portapapeles.» (o «No se pudo copiar: usá Copiar enlace.» si el navegador lo niega). La apertura en la ventana privada se cuenta como visita humana y **Abierto el…** muestra la fecha.
5. El diálogo de edición muestra el vínculo a la vacante; al borrar la vacante la postulación se conserva y el vínculo desaparece.
6. El diálogo abre con el perfil `ejemplo-backend` elegido y la casilla marcada; con **Escape** se cierra sin ninguna escritura.
7. El diálogo cabe en la ventana y la página no tiene scroll horizontal.

**Errores típicos:** Un doble clic sobre **Registrar** manda la misma clave de idempotencia: la API responde 200 con la postulación existente y el diálogo dice «Esta postulación ya estaba registrada». Con `?vacante=` de una vacante inexistente, el diálogo abre vacío y avisa «No encontramos esa vacante: completá los datos a mano.». Con un perfil privado o archivado, el diálogo avisa que el enlace responde 404 hasta que lo publiques o desarchives.

**Por la API:** `POST /api/admin/applications/register` con `{ "registrationKey": "<uuid v4>", "company": "Globex", "role": "Backend Senior Java", "jobPostingId": "<id>", "curatedProfileId": "<id>", "createShareLink": true }` responde 201 con `{ "application": {…}, "shareLink": { "id", "code", "label" }, "created": true }`; repetirlo con la misma `registrationKey` responde 200 y `created: false`. El alta y la edición manuales (`POST` y `PATCH /api/admin/applications`) rechazan `jobPostingId` con 400.

**Observado:** 24 de diciembre de 2026 en la app real con Vite (`vite dev`, `localhost:5174`, sin la imagen de producción), la API de la rama en `localhost:3301` y la base descartable `portfolio_app_register_check`, sembrada con el ejemplo, con el navegador del entorno. La sesión se abrió por `fetch('/api/auth/login')` con un administrador de prueba generado para esta ejecución. Pasos 1 a 3 en escritorio: la vacante pegada dio «Cubre 2 de 3 requisitos detectados (67 %)»; el botón llevó a `?nueva=1&vacante=…` con Empresa y Puesto precargados; con `ejemplo-backend` y la casilla marcada, **Registrar** creó una postulación `DRAFT` con `jobPosting` y un enlace «Globex · Backend Senior Java» sin abrir, y el paso «Postulación registrada» mostró **Copiar enlace**. `a11y:check` con panel: 102 cargas, 0 violaciones `serious` o `critical`; `admin-registrar-postulacion` sin violaciones ni escrituras. **No se ejecutaron** los pasos 4 (ventana privada y **Abierto el…**), 5 (vínculo y borrado de la vacante), 6 y 7 (375 px) en el navegador; los cubren los e2e (borrado de la vacante con la postulación y su enlace conservados, doble clic y carrera paralela) y los tests de la pantalla; **Abierto el…** reusa el mecanismo de TC-46 y TC-41, sin cambios. No se probó con la imagen de producción ni en Firefox.

![Registrar una postulación con el perfil y el enlace](manual/tc62-registrar-postulacion.jpg)

### TC-63 — Seguir las postulaciones: próxima acción y estancadas 🔍

**Precondición:** Base de ejemplo **descartable** (nunca `portfolio`) sembrada con `npm run seed:example`, un administrador de prueba (`npm run admin:bootstrap`), la API levantada y el frontend. El caso **modifica** postulaciones de ejemplo: la base es descartable.

**Pasos:**
1. En **Postulaciones**, con el filtro **Estado** en **Activas**, mirá el bloque **Para hacer hoy** y la columna **Seguimiento**.
2. Pulsá **Ver para hoy**: el selector **Seguimiento** pasa a **Para hoy** y la URL a `?seguimiento=hoy`.
3. Abrí el menú de la fila de *Atlas Demo* (**Seguimiento de Atlas Demo**, con el teclado: foco y Enter) y elegí **En 1 semana**.
4. Abrí de nuevo ese menú y elegí **Rechazada** (grupo **Pasar a**).
5. Abrí el lápiz de una postulación en curso: el campo **Próxima acción** ofrece **En 3 días**, **En 1 semana** y **Quitar**; escribí una fecha de más de un año adelante y pulsá **Guardar**.
6. Abrí **Revisión**: buscá la sugerencia «nadie lo visitó» (solo si algún perfil público y listado no tiene visitas de personas en 30 días).
7. Repetí los pasos 1 a 4 con la ventana en 375 × 812.

**Resultado esperado:**
1. El bloque dice «1 para hoy» con el botón **Ver para hoy**; *Atlas Demo* muestra **Hoy** en **Seguimiento**. Las postulaciones sin próxima acción muestran «—».
2. La lista queda con las postulaciones en curso cuya próxima acción es hoy o anterior, la más vencida primero; sale un solo `GET` de la lista y ninguna escritura.
3. Sale un solo `PATCH /api/admin/applications/{id}` con `nextActionAt` y aparece el aviso «Próxima acción: 31/12/2026»; la fila sale de **Para hoy** porque su próxima acción es futura.
4. Sale un solo `PATCH` con el estado nuevo y `nextActionAt` queda vacía (estado cerrado). Con **Aceptada** el menú pide confirmar antes porque es final.
5. El diálogo muestra «Elegí una fecha dentro del próximo año» y no manda nada; **Quitar** deja el campo vacío.
6. La sugerencia dice «Es público y figura en los listados, pero nadie lo visitó en 30 días: considerá archivarlo.» con **Abrir** hacia la ficha del perfil. Con la base de ejemplo, que tiene visitas en sus perfiles públicos, no aparece.
7. Lo mismo, sin scroll horizontal; el menú de la fila cabe en la pantalla.

**Errores típicos:** Una próxima acción con estado cerrado o a más de 365 días responde 400 en la API; la pantalla no deja armarla. **Estancada** desaparece si agendás una próxima acción futura y vuelve cuando esa fecha llega. «Hoy» y «Vencida» dependen del día local del navegador: cerca de la medianoche UTC pueden diferir de lo que calcula el servidor para **Estancada**.

**Por la API:** `PATCH /api/admin/applications/{id}` con `{ "nextActionAt": "2026-12-31" }` responde 200 con `nextActionAt` y `stale`; con `null` la quita. `GET /api/admin/applications` lista las dos propiedades en cada postulación. `GET /api/admin/consistency` incluye `curated.no-recent-views` cuando corresponde.

**Observado:** 24 de diciembre de 2026 en la app real con Vite (`vite preview` del `dist/`, `localhost:5174`), la API de la rama en `localhost:3301` y la base descartable `portfolio_followup_check`, sembrada con el ejemplo, con Chrome controlado por `puppeteer-core` (escritorio y 375 × 812). La sesión se abrió por `fetch('/api/auth/login')` con un administrador de prueba generado para esta ejecución. Los pasos 1 a 4 y 7 dieron lo esperado en las dos pantallas: el bloque «1 para hoy», el filtro `?seguimiento=hoy`, un solo `PATCH` por acción, `nextActionAt` en `2026-12-31` y luego vacía con **Rechazada**, y sin scroll horizontal. El paso 5 (fecha a más de un año en el diálogo) y el paso 6 (la sugerencia en la Revisión) no se ejecutaron a mano: el primero lo cubren los tests de `application-form` y de la pantalla y los e2e (400), y el segundo los e2e de `cv-consistency` con un perfil sin visitas, porque la base de ejemplo no tiene perfiles públicos sin visitas. `a11y:check` con panel: 104 cargas, 0 violaciones `serious` o `critical`; `admin-postulaciones-seguimiento` con el menú abierto, sin violaciones y sin escrituras (el hallazgo moderado `region` del menú es el mismo de `admin-menu-mas` y `admin-icon-tooltip`, anterior a este change). Captura `tc63-para-hacer-hoy` nueva y `bo-postulaciones` regenerada con `manual:capture`. No se probó con la imagen de producción ni en Firefox.

![Postulaciones con el filtro Para hoy](manual/tc63-para-hacer-hoy.jpg)

### TC-64 — Agregar tags sin inventar variantes 🔍

**Precondición:** Base de ejemplo **descartable** (nunca `portfolio`) sembrada con `npm run seed:example`, un administrador de prueba (`npm run admin:bootstrap`), la API levantada y el frontend. El caso **guarda** una experiencia en el paso 6: la base es descartable.

**Pasos:**
1. En **Experiencias**, abrí **Nueva experiencia**, dale foco a **Tags** y escribí «Jav»: aparece `java` primero; flecha abajo y **Enter** agregan `java`.
2. Escribí «JAVA» y **Enter**: no se agrega una variante (ya está elegido). Abrí **Editar** de una experiencia sin `java` (por ejemplo *Nimbus Ejemplo*), escribí «JAVA» y **Enter**: se agrega `java`.
3. Escribí «kafka-streams»: la última opción dice «Agregar "kafka-streams" — tag nuevo: no lo usa ningún perfil».
4. En **Skills**, abrí **Nueva skill** o el lápiz de una skill, dale foco a **Tags** y pulsá flecha abajo con el campo vacío: aparecen las 8 más usadas y `python` lleva «ningún perfil lo filtra» (solo lo filtra un perfil archivado).
5. Con la lista abierta pulsá **Escape**: se cierra la lista y el diálogo sigue abierto. Pulsá **Escape** otra vez: se cierra el diálogo, o pide confirmar si hubo cambios.
6. En una experiencia, agregá un tag, escribí otro texto sin agregarlo para que la lista quede abierta y pulsá **Ctrl/Cmd+S**.
7. En **Perfiles curados**, abrí un perfil, pestaña **Selección**, y escribí «kafka» en **Tags de filtrado**.

**Resultado esperado:**
1. La lista muestra `java` y, al final, «Agregar "Jav" — tag nuevo: no lo usa ningún perfil»; el chip es `java`, el campo queda vacío y la lista se cierra.
2. En el mismo formulario, «JAVA» no agrega nada (la lista ya no ofrece `java`); en la otra experiencia agrega `java` con esa forma, sin ofrecer crear «JAVA».
3. La región de estado dice «2 sugerencias» o «1 sugerencia» según lo que haya y la opción de crear lleva su marca como texto.
4. El estado dice «8 sugerencias» y la opción es «python — ningún perfil lo filtra»; `microservices`, que sí filtra un perfil, no lleva marca.
5. El primer Escape deja `aria-expanded="false"`, conserva el texto y no aparece «Tenés cambios sin guardar»; el segundo abre ese aviso si hubo cambios.
6. Sale un solo `PATCH` o `POST` con el tag agregado y sin el texto que no se agregó; el diálogo se cierra como con **Guardar**.
7. La única opción es «Agregar "kafka" — tag nuevo: ningún ítem lo usa»; al agregarlo, el chip dice «kafka — ningún ítem lo usa» y el preview se recalcula sin guardar nada.

**Errores típicos:** Sin la lista cargada (una consulta falla) el campo agrega lo escrito con **Enter**, sin sugerencias ni marcas, y el formulario se guarda igual. «JAVA» se guarda como `java` porque la selección compara los tags exactos: una variante partiría el perfil en dos; para crear a propósito una variante hay que editar el tag existente. Un tag solo en ítems ocultos no entra a ningún perfil hasta que el ítem se muestre: lo dice la marca «solo en ítems ocultos» y **Revisión** lo marca como filtro sin ítems.

**Por la API:** Este caso no cambia la API: los tags viajan como siempre en `tags` de cada ítem y en `filterTags` del perfil (`PATCH /api/admin/experiences/{id}`, `PATCH /api/admin/curated-profiles/{id}`). El vocabulario sale de las listas que el panel ya pide (`GET` de experiencias, skills, proyectos, repositorios y perfiles curados).

**Observado:** 24 de diciembre de 2026 en la app real con Vite (`vite dev`, `localhost:5174`), la API de la rama en `localhost:3301` y la base descartable `portfolio_tag_autocomplete_check`, sembrada con el ejemplo, con Chrome controlado por `puppeteer-core` (escritorio y 375 × 812). La sesión se abrió por `fetch('/api/auth/login')` con un administrador de prueba generado para esta ejecución. Los siete pasos dieron lo esperado en las dos pantallas, con el teclado real: «Jav» ofreció `java` primero, «JAVA» no creó variante, la opción de crear llevó «tag nuevo: no lo usa ningún perfil», `python` dijo «ningún perfil lo filtra», el primer Escape cerró solo la lista y el segundo abrió el aviso, Ctrl+S con la lista abierta mandó un solo `PATCH` sin el texto sin agregar y, en el constructor, «kafka» ofreció «tag nuevo: ningún ítem lo usa». Sin scroll horizontal en 375 px. **No se ejecutó** con NVDA ni VoiceOver (no había lector de pantalla en el entorno): la lectura de la opción con su marca queda cubierta por los tests y axe, y por eso el caso queda en 🔍; tampoco se probó con la imagen de producción ni en Firefox. `a11y:check` con panel suma `admin-tags-combobox` (0 violaciones `serious` y `critical`, recorrido de Escape sin problemas y sin escrituras). Las dos capturas salen de `manual:capture`, sin guardar nada. El paso 1 del diseño decía «Enter agrega `java`»; con el teclado, Enter sin opción activa agrega lo escrito, así que el paso usa flecha abajo y Enter.

![Sugerencias de tags al escribir](manual/tc64-tags-sugerencias.jpg)

![Opción de tag nuevo](manual/tc64-tag-nuevo.jpg)

### TC-65 — Revisar un perfil antes de publicarlo 🔍

**Precondición:** Base de ejemplo **descartable** (nunca `portfolio`) sembrada con `npm run seed:example`, un administrador de prueba (`npm run admin:bootstrap`), la API levantada y el frontend. El caso **guarda** el perfil `ejemplo-dirigido`: la base es descartable.

**Pasos:**
1. Abrí **Perfiles**: cada perfil no archivado tiene su semáforo. Anotá el de `ejemplo-dirigido`.
2. Abrí `ejemplo-dirigido` → **Selección**, agregá el tag de filtrado `cobol` y **Guardar**. Volvé a **Perfiles**.
3. Pulsá el semáforo de `ejemplo-dirigido`.
4. En el bloque **Antes de publicar**, pulsá **Abrir** en ese hallazgo.
5. Quitá `cobol` sin guardar y volvé a **Publicación**; después **Guardar**.
6. Abrí el perfil en una ventana privada y volvé a **Publicación** (pasados unos segundos de la visita).
7. Mirá la barra: el ítem **Revisión**.
8. En **Revisión**, pulsá **Abrir** en un hallazgo de un perfil curado.

**Resultado esperado:**
1. Cada perfil no archivado muestra Listo, Con avisos o Con errores; el archivado no lleva semáforo.
2. El semáforo de `ejemplo-dirigido` dice «Con avisos» y su nombre accesible suma un aviso («3 avisos, 1 sugerencia»); con los datos de ejemplo ya partía «Con avisos» (2 avisos), por los años de Portada y alguna traducción.
3. Se abre la ficha con `?tab=publicacion` y el bloque muestra «El tag «cobol» no coincide con ninguna experiencia, skill ni proyecto visible.»
4. La URL pasa a `?tab=seleccion` y se ve la pestaña Selección.
5. Antes de guardar el bloque dice «Refleja lo último guardado. Guardá para volver a revisar.»; al guardar, el hallazgo desaparece y el nivel baja.
6. «… visitas humanas en 30 días» sube en 1 (la visita de la ventana privada); coincide con el Dashboard filtrado por ese perfil y con el bloque **Actividad** de la misma pestaña (TC-66).
7. **Revisión** muestra el contador si hay errores o avisos; su nombre accesible, leído con el inspector de accesibilidad de Chrome, es «Revisión, …».
8. La ficha se abre en la pestaña que corresponde al hallazgo (tabla de B12).

**Errores típicos:** Un perfil recién creado con tags que no coinciden con nada sale «Con avisos» aunque se vea bien: el aviso dice qué tag sobra. «Listo» no es «sin sugerencias»: las sugerencias no cambian el nivel. El bloque refleja lo guardado, no el borrador: sin guardar, un tag quitado sigue apareciendo. Los chequeos de secciones (una sola experiencia, una sección sin ítems) dependen de los datos y se cubren con tests, no con un paso manual.

**Por la API:** `GET /api/admin/consistency/curated-profiles` devuelve `[{id, slug, level, summary}]` de todos los perfiles; `GET /api/admin/consistency/curated-profiles/{id}` el detalle (`level`, `summary`, `checks`, `translations`, `humanViews30d`, `activeShareLinks`, `asOf`) con `?locale=` (por defecto `es`). Sin sesión responde 401, con un id inexistente 404 y con `Cache-Control: no-store`. El nivel `archived` no trae chequeos. No registra visitas ni escribe nada.

**Observado:** 24 de diciembre de 2026 en la app real con la imagen de `frontend/Dockerfile` (Caddy en `localhost:5174`), la API de la rama en `localhost:3301` y la base descartable `portfolio_health_check`, sembrada con el ejemplo, en el navegador del entorno. La sesión se abrió por `fetch('/api/auth/login')` con un administrador de prueba generado para esta ejecución. Los ocho pasos dieron lo esperado, con tres precisiones: (1) con los datos de ejemplo todos los perfiles no archivados ya salen «Con avisos» (los años de Portada no cierran con las fechas y falta alguna traducción), así que la línea de base de `ejemplo-dirigido` es «2 avisos, 1 sugerencia» y agregar `cobol` la lleva a «3 avisos, 1 sugerencia» con el hallazgo nuevo (paso 2); (2) la «ventana privada» del paso 6 fue un `curl` con un `User-Agent` de navegador, porque abrirlo en la ventana con la sesión del panel lo habría contado como visita del administrador: «0 visitas humanas» pasó a «1 visita humana en 30 días» y el Dashboard (`byProfile`) dijo 1 para ese perfil; (3) el contador de Revisión mostró 2 (los dos avisos del reporte) y, con `cobol` guardado, 3, y su nombre accesible («Revisión, 2 avisos») lo verifican los tests de `AdminShell` con el cálculo de nombre accesible de Testing Library, **no** con el inspector de accesibilidad de Chrome. Cada guardado fue un solo `PATCH`; al guardar sin `cobol` el bloque se actualizó solo y la Revisión se volvió a pedir. En el paso 8, el hallazgo de traducción de `ejemplo-borrador` abrió su ficha en `?tab=identidad`. `a11y:check` con panel (108 cargas): 0 violaciones `serious` y `critical`, sin problemas de teclado ni de errores a la vista, `admin-perfiles` esperando el semáforo y `admin-builder-salud` sin escrituras (el `POST` de la vista previa no cuenta: es una lectura). **No se ejecutó** en 375 px, con NVDA ni VoiceOver ni en Firefox, y por eso el caso queda en 🔍. La captura sale de `manual:capture`, que le agrega `cobol` a `ejemplo-dirigido` con un solo `PATCH` si falta.

![Antes de publicar en la pestaña Publicación](manual/tc65-antes-de-publicar.jpg)

## 4. Administrar el resto del contenido

Desde el change `add-profile-content-admin`, todo lo que el sitio muestra se edita en el panel. El seed queda para **poblar una base vacía**, no para editar.

### TC-66 — Ver cómo rinde un perfil 🔍

**Precondición:** Base de ejemplo **descartable** (nunca `portfolio`) recién sembrada con `npm run seed:example`, un administrador de prueba (`npm run admin:bootstrap`), la API levantada y el frontend. El caso **no escribe nada**: solo lee. Las cifras exactas dependen del día del seed (el ejemplo siembra sus visitas en los últimos 14 días).

**Pasos:**
1. En **Dashboard**, en **Por perfil**, pulsá **Solo este** en la fila de `ejemplo-backend`.
2. Mirá los totales y la línea bajo «Visitas en el rango».
3. Elegí **Últimos 7 días** en el selector de rango.
4. Recargá la página.
5. Abrí `/admin?perfil=no-existe`.
6. Elegí `ejemplo-backend` en el selector **Perfil** y pulsá **Quitar filtro**.
7. Abrí `ejemplo-backend` en **Perfiles curados** → pestaña **Publicación** y mirá el bloque **Actividad · últimos 30 días**.
8. Pulsá **Nuevo perfil** y abrí la pestaña **Publicación**.

**Resultado esperado:**
1. La URL suma `?perfil=<id>`, aparece «Mostrando solo ejemplo-backend» con **Editar**, **Ver** y **Quitar filtro**, el selector **Perfil** dice `ejemplo-backend` y desaparecen la tarjeta «Perfiles vistos» y la sección **Por perfil**.
2. Las cifras son las del perfil (26 visitas de personas en 30 días y 2 idiomas con el seed del 24 de diciembre) y la línea dice «Sin visitas de personas en los 30 días anteriores».
3. La URL conserva `?perfil=` y suma `?dias=7`; la línea compara contra los 7 días anteriores («+2 frente a los 7 días anteriores (12)» con ese seed).
4. Se mantienen el perfil, el rango y la franja; la API se pide una sola vez, con `profileId` y el rango de 7 días.
5. El selector dice «Todos los perfiles», la URL no cambia y la API se pide sin `profileId`.
6. La URL queda sin `?perfil=` (conserva `?dias=`), vuelve **Por perfil** y el selector dice «Todos los perfiles».
7. El bloque muestra las visitas de personas del perfil (las mismas que el Dashboard filtrado con 30 días), la comparación, **Aperturas por enlace** con su fila **Sin enlace** (el ejemplo no trae enlaces en este perfil) y **Ver en el Dashboard** con `/admin?perfil=<id>`; la petición sale una vez al abrir la pestaña, y ninguna si el Dashboard filtrado se abrió hace menos de 5 minutos sin recargar.
8. «Guardá el perfil para ver su actividad.» y ninguna petición a `/api/admin/analytics/views`.

**Errores típicos:** Las aperturas por enlace de **Actividad** son de los últimos 30 días y las de **Enlaces de seguimiento** de toda la historia del enlace: pueden diferir. Las visitas propias (con la sesión del panel) y las de bots no suman en el total; se ven en **Por tipo**. Un perfil archivado conserva sus visitas, pero ya no recibe nuevas. **Actividad** mira lo guardado: editar el título sin guardar no la cambia. Un `?perfil=` viejo (perfil borrado) se lee como «Todos los perfiles»; si el perfil se borra mientras se mira, el Dashboard avisa «Ese perfil ya no existe.».

**Por la API:** `GET /api/admin/analytics/views?profileId=<id>&from=&to=` limita todo el agregado (también `byKind` y `previous`) a ese perfil. Con un perfil archivado responde 200 con sus visitas, con un id inexistente 404 («Perfil curado no encontrado»), con un rango invertido 400 (antes que el 404) y sin sesión 401. La respuesta suma `previous` (`{from, to, total}`, el período inmediatamente anterior de la misma longitud) y `profileId` en cada fila de `byProfile`. No escribe nada ni registra visitas.

**Observado:** 24 de diciembre de 2026 en la app real con la imagen de `frontend/Dockerfile` (Caddy en `localhost:5174`), la API de la rama en `localhost:3301` y la base descartable `portfolio_dash_check2`, sembrada con el ejemplo, con Chrome controlado por `puppeteer-core` en 1280 × 800 y 375 × 812; la sesión se abrió por `fetch('/api/auth/login')` con un administrador de prueba generado para esta ejecución. Los pasos 1 a 8 dieron lo esperado en las dos pantallas: el paso 1 mandó una sola petición con `profileId`; con el perfil, 26 visitas de personas y «Sin visitas de personas en los 30 días anteriores»; con 7 días, 14 contra 12 («+2 frente a los 7 días anteriores (12)»); al recargar, una sola petición con `profileId` y el rango de 7 días; con `?perfil=no-existe` el selector dijo «Todos los perfiles», la URL no cambió y la petición salió sin `profileId`; **Quitar filtro** dejó `?dias=7`. En **Publicación** el bloque dijo «26 visitas de personas» y «Sin enlace 26», con **Ver en el Dashboard** hacia `/admin?perfil=<id>`; pasar del Dashboard filtrado a **Publicación** sin recargar no sacó ninguna petición; el perfil nuevo no pidió nada. Sin desborde horizontal a 375 px y la consola sin errores (en escritorio, solo el 401 de `/api/auth/me` de la pantalla de login, antes de iniciar sesión). Por la API: 200 sin filtro (105), 200 con el perfil, 200 con `ejemplo-archivado` (sus visitas), 404 con un id inexistente, 400 con un rango invertido y 401 sin sesión. `a11y:check` con panel (112 cargas): 0 violaciones `serious` o `critical`, con `admin-dashboard-perfil` y `admin-builder-actividad` sin violaciones y sin escrituras en móvil y escritorio; la primera corrida encontró un fallo real de contraste en los botones **Copiar link** y **Revocar** de **Enlaces de seguimiento** (heredaban el color atenuado de la fila), ya corregido. **No se ejecutó** con un lector de pantalla ni en Firefox, y no hay evidencia de un perfil con aperturas por enlace con la base de ejemplo limpia (la fila de enlaces con datos la cubren los tests y la entrada de `a11y:check`, que siembra visitas con enlace); por eso el caso queda en 🔍. Las dos capturas nuevas salen de `manual:capture`, que no escribe nada.

![Dashboard de un solo perfil](manual/tc66-dashboard-perfil.jpg)

![Actividad de un perfil en Publicación](manual/tc66-actividad.jpg)

### TC-67 — Crear un borrador desde una vacante con un perfil base 🔍

**Precondición:** Base de ejemplo **descartable** (nunca `portfolio`) recién sembrada con `npm run seed:example`, un administrador de prueba (`npm run admin:bootstrap`), la API levantada y el frontend. Una vacante pegada que mencione Java, Spring Boot, Kubernetes y liderazgo, importada con la empresa «Acme Ejemplo». El caso crea un borrador y borra la vacante: solo en una base descartable.

**Pasos:**
1. En **Perfiles curados** → **Desde una vacante**, abrí la vacante de la precondición y mirá el grupo **Punto de partida**.
2. Dejá marcado el primer perfil sugerido, no escribas ningún **Slug** y pulsá **Crear borrador**.
3. En el constructor, abrí la pestaña **Selección** y la pestaña **Diseño**, y comparalas con las del perfil base.
4. Abrí la pestaña **Publicación** y pulsá **Registrar postulación**; cerrá el diálogo con **Escape**.
5. Volvé a **Desde una vacante**, abrila otra vez y elegí **Empezar de cero**; escribí `acme-lider` en **Slug (opcional)** y pulsá **Crear borrador** sin cambiar nada más.
6. Volvé a abrir la vacante, mirá «Perfiles creados desde esta vacante» y pulsá **Registrar postulación** en el resumen.
7. En **Vacantes importadas**, pulsá **Borrar** y leé el texto de la confirmación antes de confirmar. Después abrí cada perfil creado.

**Resultado esperado:**
1. El grupo tiene **Empezar de cero** y hasta 3 perfiles (por ejemplo `ejemplo-backend`), cada uno con «Comparte {n} de sus {m} tags: …» y su visibilidad; el primero viene marcado y el campo **Slug** muestra como ejemplo un slug sin «acme».
2. Aparece «Borrador creado. Es privado hasta que lo publiques.» y el constructor abre un perfil **Privado**, **No enumerado**, con un slug como `tech-lead-java` (el puesto, sin la empresa).
3. La selección manual, el tema, el diseño y el orden de secciones son los del perfil base; el titular y el título no.
4. La pestaña dice «Creado desde la vacante» con el título y un enlace a la pantalla; el enlace de **Registrar postulación** trae `?nueva=1&perfil={id}&vacante={id}` y el diálogo viene precargado.
5. Al escribir `acme-lider` aparece «Este slug nombra a la empresa: quien lo vea sabrá dónde te postulaste.»; **Crear borrador** sigue habilitado y crea el perfil, sin tomar nada de ningún perfil base.
6. La lista muestra los dos perfiles, el más reciente primero, y el enlace trae `&perfil=` con el no archivado más reciente.
7. El diálogo dice «Se borra la vacante importada y su análisis. Los perfiles curados creados desde ella se conservan sin el vínculo, y sus postulaciones también.»; después de confirmar, los dos perfiles siguen en **Perfiles curados** y su pestaña **Publicación** ya no muestra la línea «Creado desde la vacante».

**Errores típicos:** «Ningún perfil comparte tags con esta vacante.»: tus perfiles no tienen tags en común con lo que pide; queda **Empezar de cero**. «El perfil base ya no existe» (400): lo borraste desde otra pestaña; elegí otro. El aviso del slug solo mira el nombre de la empresa de la vacante (los nombres de menos de 3 letras no cuentan). Un perfil creado antes de esta función no tiene vínculo con ninguna vacante.

**Por la API** (Bash; con la cookie de sesión del login de § 0 en `s.jar`):

```bash
API=http://localhost:3300
curl -s -b s.jar "$API/api/admin/curated-profiles/base-candidates?jobPostingId=<id>"   # { candidates: [{ id, slug, matchedTags, matchedCount, filterTagCount, … }] }, hasta 3
curl -s -o /dev/null -w '%{http_code}\n' "$API/api/admin/curated-profiles/base-candidates?jobPostingId=<id>"   # 401 sin sesión
curl -s -b s.jar -H 'Content-Type: application/json' -d '{"jobPostingId":"<id>","filterTags":["java"],"baseProfileId":"<idBase>"}' $API/api/admin/curated-profiles/from-job-posting   # 201 PRIVATE, listed false, sourceJobPostingId = <id>
curl -s -b s.jar -H 'Content-Type: application/json' -d '{"jobPostingId":"<id>","filterTags":["java"],"baseProfileId":"no-existe"}' $API/api/admin/curated-profiles/from-job-posting   # 400 El perfil base ya no existe
```

**Observado:** 24 de diciembre de 2026, API de la rama en `localhost:3301`, `build` del frontend servido en `localhost:5174` y la base descartable `portfolio_intake_check`, sembrada con el ejemplo. Por la API: 401 sin sesión en `base-candidates`; con una vacante pegada de «Acme Ejemplo» (Java, Spring Boot, microservicios y liderazgo) devolvió `ejemplo-backend` (3 de 3 tags), `ejemplo-overrides` (2 de 2) y `ejemplo-protegido` (2 de 2); `suggestedSlugBase` fue `tech-lead-java-tc67`, sin la empresa; **Crear borrador** con `baseProfileId` dio 201, `PRIVATE`, `listed: false` y `sourceJobPostingId` igual a la vacante, con el tema y las 10 secciones del perfil base; con un `baseProfileId` inexistente, 400 «El perfil base ya no existe»; al borrar la vacante (204) el perfil siguió en la lista con `sourceJobPostingId: null`. En el panel, `a11y:check` con sesión (`admin-desde-vacante-analisis`, escritorio y móvil) esperó el grupo **Punto de partida** con un perfil sugerido, sin violaciones ni escrituras, y la captura muestra el grupo con los tres perfiles, el primero marcado, y la ayuda «Nunca lleva el nombre de la empresa». **No se ejecutaron a mano** el aviso del slug, la lista de perfiles creados ni el diálogo de borrado en Chrome (los cubren los tests de la pantalla) ni se usó un lector de pantalla.

### TC-70 — El panel con su propio tema, la barra lateral agrupada y el Dashboard con jerarquía 🔍

**Precondición:** base de ejemplo **descartable** (nunca `portfolio`), un administrador de prueba (`npm run admin:bootstrap`), el sitio levantado como en producción y Chrome. Para fijar `prefers-color-scheme`: DevTools, **Rendering**, *Emulate CSS media feature prefers-color-scheme*.

**Pasos:**
1. Con el sistema en oscuro y sin la cookie `admin_theme`, abrir `/admin/login` e iniciar sesión.
2. En la barra lateral, mirar los grupos y pulsar **Contraer barra**; recargar.
3. Con la barra en íconos, mover el foco con el teclado por los enlaces.
4. Abrir el menú **Cuenta**, grupo **Tema del panel**, y elegir **Claro**; recargar.
5. Elegir **Sistema** y abrir `/` (el portafolio público).
6. En el constructor, pestaña **Diseño**, escribir en **Texto** el mismo valor que **Fondo**.
7. A 375 × 812 px abrir `/admin/postulaciones` y `/admin/perfiles`.
8. Abrir `/admin` en 1280 px y leer el orden del Dashboard.
9. `A11Y_CHECK_DISPOSABLE_DB=1 A11Y_CHECK_PROFILE=ejemplo-backend A11Y_CHECK_ADMIN_EMAIL=… A11Y_CHECK_ADMIN_PASSWORD=… npm run a11y:check -- http://localhost:8080` y una segunda corrida con `A11Y_CHECK_PANEL_THEME=light A11Y_CHECK_SCOPE=admin`.

**Resultado esperado:**
1. El panel y el login salen oscuros (`admin-dark`) y, con el sistema en claro, claros (`admin-light`): los tokens son propios del panel, no los del perfil que se esté editando.
2. La barra tiene **Contenido**, **Distribución**, **Calidad** y **Sistema**, con el Dashboard suelto arriba y **Revisión** con su contador; **Integraciones** no está (se llega desde **Cuenta**). Al contraer queda en íconos (el botón dice **Expandir barra**) y la recarga la conserva (cookie `admin_nav`).
3. Cada ícono muestra un tooltip con su nombre al recibir el foco; el enlace de la pantalla actual tiene un borde izquierdo de 3 px y tinte, y con colores forzados el borde sigue visible.
4. El panel pasa a claro y la recarga lo conserva: la cookie `admin_theme=light` con `Path=/admin`; no se escribe nada en `localStorage`.
5. **Sistema** borra la cookie y el panel vuelve a seguir al sistema; el sitio público no cambia (sigue en el tema del perfil).
6. Al lado de **Texto** aparece la insignia **Bajo** con la razón medida; **Guardar** sigue habilitado.
7. Los botones, selectores y campos miden 44 px de alto o más, la tabla de **Postulaciones** se apila con el rótulo de cada dato y no hay desplazamiento horizontal.
8. Arriba **Avisos** y **Para hacer hoy** (solo si hay algo), después las cifras clave, **Por enlace** y **Por portal**, la serie con barras de marca, **Por perfil** con barras proporcionales y, bajo **Detalle**, **Por origen**, **Por idioma** y **Por tipo**. Ningún título ni botón usa degradado.
9. Las dos corridas sin violaciones `serious` ni `critical`, con las entradas `admin-tema-claro`, `admin-nav-colapsada`, `admin-customizador-contraste` y `admin-postulaciones-movil` en verde y sin controles del panel por debajo de 44 px en móvil.

**Errores típicos:** una cookie `admin_theme` con otro valor que `light` o `dark` se ignora y el panel sigue al sistema; el panel nunca usa `localStorage` ni `sessionStorage`.

**Ejecutado** (27 de diciembre de 2026, contra la imagen de producción del frontend y la API de la rama, con las bases descartables `portfolio_admin_restyle_check` (ejemplo) y `portfolio_admin_restyle_seed` (`npm run seed`), con Chrome controlado por `puppeteer-core`): los pasos 1 a 8 por sus medidas (transcripción en `verification/7.5-tc70.txt` del change) y el paso 9 con `a11y:check` (panel en oscuro sobre el ejemplo y sobre `cv-data.json`, y panel en claro con `A11Y_CHECK_SCOPE=admin`): 0 violaciones `serious` o `critical`, contorno de los controles y 44 px en móvil sin problemas. No se ejecutó en Firefox, con un lector de pantalla ni con el modo de alto contraste real de Windows, y el paso 5 de la barra contraída se verificó por el foco con el teclado y no con el puntero.

![El panel en claro](manual/tc70-panel-claro.jpg)

![Insignia de contraste en el customizador](manual/tc70-contraste-customizador.jpg)

*Arriba, el Dashboard con el tema claro del panel; abajo, el customizador avisa «Bajo» con un Texto igual al Fondo.*

### TC-69 — Proponer la traducción al inglés con IA 🔍

**Precondición:** Base de ejemplo **descartable** (nunca `portfolio`) recién sembrada con `npm run seed:example`, un administrador de prueba (`npm run admin:bootstrap`), la API levantada con `AI_ENABLED=true` y `AI_PROVIDER=fake` (sin ninguna clave de Anthropic) y el frontend. El caso solo escribe en la base descartable; el proveedor de prueba no llama a Anthropic.

**Pasos:**
1. Con la IA apagada (sin `AI_ENABLED`), abrí `ejemplo-borrador` en el constructor, pestaña **Publicación**, y poné la vista previa en **EN**.
2. Reiniciá la API con `AI_ENABLED=true` y `AI_PROVIDER=fake`; recargá, abrí `ejemplo-borrador` en **Publicación** con la vista previa en **EN** y pulsá **Proponer traducción**.
3. Pulsá **Proponer** y leé la propuesta del campo.
4. Editá el texto en inglés propuesto y pulsá **Aplicar: Perfil curado · Descripción**.
5. Volvé a pulsar **Proponer traducción** y pulsá **Regenerar**.
6. Con una experiencia cuyo resumen en español tenga una dirección de email, pedí su traducción.
7. Reiniciá la API con `AI_MONTHLY_BUDGET_USD=0` y abrí el diálogo otra vez.
8. Hacé un cambio sin guardar en el constructor y mirá el botón del aviso.

**Resultado esperado:**
1. El aviso de faltantes no muestra el botón **Proponer traducción**.
2. El diálogo dice «Proponer traducción al inglés» y, antes de gastar, «Hasta <monto> USD por 2 muestras», «Quedan <monto> USD del tope del mes», «Es el peor caso: lo que se cobra suele ser bastante menos.» y «Se propone 1 campo».
3. Aparecen el original en español y las muestras numeradas («Muestra 1», «Muestra 2»); la ganadora viene elegida y la que perdió muestra un aviso en texto (por ejemplo «Revisá las cifras: el original tiene 404»). Al pie, «Costo real: <monto> USD».
4. El perfil recibe el texto editado, el campo sale del aviso («Falta 1 traducción en EN» deja de aparecer) y el botón del campo dice «Aplicado». Nada se guarda sin pulsar **Aplicar**.
5. Dice «Sin costo: estas propuestas ya están guardadas» mientras las muestras estén en la caché; **Regenerar** vuelve a llamar al modelo y «se cobra de nuevo».
6. La API responde 422 con «El texto de Experiencias · Resumen contiene un dato que no puede salir (dirección de email)» y sin repetir la dirección; no se pide nada a ningún proveedor.
7. El diálogo dice «Se alcanzó el tope de IA del mes» y **Proponer** queda deshabilitado.
8. El botón está deshabilitado con «Guardá los cambios para proponer traducciones».

**Errores típicos:** «No se pudo calcular el costo» y «No se pudo proponer la traducción»: el servidor no respondió o rechazó el pedido; el diálogo conserva lo que ya tenías y se puede reintentar. «No se pudo aplicar la traducción»: el guardado del campo falló; la propuesta sigue a la vista. «No hubo propuesta para este campo»: las dos muestras fallaron; **Regenerar** repite el pedido.

**Por la API** (Bash; con la cookie de sesión del login de § 0 en `s.jar`):

```bash
API=http://localhost:3301
curl -s -b s.jar "$API/api/admin/translations/estimate?targetLocale=en&items=curatedProfile:<idPerfil>:description"   # 200 { samples: 2, cachedSamples, maxUsd, remainingUsd, fits }; 422 con la IA apagada o el tope en 0
curl -s -b s.jar -H 'Content-Type: application/json' -d '{"targetLocale":"en","items":[{"entity":"curatedProfile","id":"<idPerfil>","field":"description"}]}' $API/api/admin/translations/proposals   # 201 con items[].outcome (winner, tie, none) y candidates[]
curl -s -o /dev/null -w '%{http_code}\n' $API/api/admin/translations/estimate   # 401 sin sesión
```

![Costo estimado antes de proponer](manual/tc69-costo.jpg)

![Propuesta con la muestra elegida](manual/tc69-propuesta.jpg)

**Observado:** 24 de diciembre de 2026, API de la rama en `localhost:3301` con `AI_PROVIDER=fake` y sin ninguna clave de Anthropic, `build` del frontend servido en `localhost:5174` y la base descartable `portfolio_translation_check`, sembrada con el ejemplo. Por la API: con la IA apagada, la estimación respondió 422 «La IA está apagada en este servidor»; con el proveedor de prueba, la estimación dio un máximo de 0,0084 USD para un campo y la propuesta devolvió dos muestras, con la segunda descartada por perder la cifra 404; el pedido repetido salió de la caché con costo 0; con `AI_MONTHLY_BUDGET_USD=0` respondió 422 «Se alcanzó el tope de IA del mes», y un resumen con un email respondió 422 sin repetir la dirección. `a11y:check` con panel (116 cargas, 0 violaciones serious o critical, `admin-builder-traduccion` en celular y escritorio, con foco atrapado en el diálogo, flechas sobre los radios y Escape devolviendo el foco). Capturas `tc69-costo` y `tc69-propuesta` con `manual:capture`. Los pasos del panel no se recorrieron a mano en Chrome y quedan cubiertos por los tests del diálogo y del aviso; **no se hizo ninguna llamada a Anthropic**: el último paso, con una clave real y `npm run ai:eval`, queda para el owner (estado 🔍).

### TC-68 — Ver la versión enviada de una postulación 🔍

**Precondición:** Base de ejemplo **descartable** (nunca `portfolio`) recién sembrada con `npm run seed:example`, un administrador de prueba (`npm run admin:bootstrap`), la API levantada y el frontend. El caso crea postulaciones y edita el perfil `ejemplo-backend`: solo en una base descartable.

**Pasos:**
1. En **Postulaciones** → **Nueva postulación**, escribí empresa y puesto, elegí el perfil `ejemplo-backend`, el estado **Postulada** y, en **Idioma de lo enviado**, **English**; pulsá **Registrar**.
2. Abrí **Editar** de esa postulación y mirá la línea de la versión enviada.
3. En el constructor de `ejemplo-backend`, cambiá el titular en español y quitá una experiencia de la selección; guardá.
4. Volvé a la postulación, abrí **Editar** y pulsá **Ver qué cambió**.
5. Pulsá **Descargar lo enviado** y abrí el archivo.
6. Pasá la postulación a **Rechazada**, volvé a abrirla en **Editar** y elegí **Postulada** otra vez.
7. Registrá otra postulación **sin perfil** en **Postulada** y abrí **Editar**.
8. En `backend/`, corré `npm run sent-snapshots:purge` contra la base descartable.

**Resultado esperado:**
1. La postulación se crea y el diálogo avisó, antes de guardar, «Guardamos una copia del perfil tal como está ahora, para comparar después.»
2. Dice «Versión enviada el <fecha>» con el botón **Ver qué cambió**.
3. El perfil cambia; la versión enviada no.
4. «Versión enviada — <empresa>» muestra «Enviada el <fecha> · English · perfil /ejemplo-backend» y, bajo **Encabezado**, «Cambió: titular» y, bajo **Experiencia**, «Quitado: …».
5. El archivo se llama `ejemplo-backend.en.enviado-AAAA-MM-DD.resume.json` y su `basics.label` es el titular **anterior**, en inglés.
6. El diálogo dice «Se conserva la versión enviada el <fecha>.», sin selector de idioma, con la **misma fecha** del paso 2.
7. Dice «Sin perfil vinculado no se guarda la versión enviada.» antes de guardar y, después, «Sin versión enviada: la postulación no tenía un perfil vinculado al pasar a Postulada.»
8. Informa «Versiones enviadas que se purgarían (simulación; usá --apply): 0 (postulaciones cerradas antes del <fecha>)» y sale con código 0.

**Errores típicos:** «No se pudo cargar la versión enviada. Intentá de nuevo.»: **Reintentar** repite la petición. «El perfil ya no existe: solo se puede ver lo enviado.»: se borró el perfil; la descarga sigue disponible. Una postulación que pasó a *Postulada* antes de este cambio, o sin perfil, no tiene versión enviada y no se puede reconstruir.

**Por la API** (Bash; con la cookie de sesión del login de § 0 en `s.jar`):

```bash
API=http://localhost:3300
curl -s -b s.jar -H 'Content-Type: application/json' -d '{"company":"Atlas","role":"Backend","status":"APPLIED","curatedProfileId":"<idPerfil>","sentLocale":"en"}' $API/api/admin/applications   # 201 con sentSnapshot { takenAt, purgedAt: null }
curl -s -b s.jar $API/api/admin/applications/<id>/sent-snapshot   # { takenAt, locale: "en", sentSlug, profile, document, diff, profileGone }
curl -s -o /dev/null -w '%{http_code}\n' $API/api/admin/applications/<id>/sent-snapshot   # 401 sin sesión
curl -s -o /dev/null -w '%{http_code}\n' -b s.jar $API/api/admin/applications/<idSinVersion>/sent-snapshot   # 404 sin versión enviada
curl -s -b s.jar -H 'Content-Type: application/json' -d '{"company":"X","role":"Y","status":"APPLIED","sentLocale":"fr"}' $API/api/admin/applications   # 400
```

![Versión enviada de una postulación](manual/tc68-version-enviada.jpg)

**Observado:** 24 de diciembre de 2026, API de la rama en `localhost:3301`, `build` del frontend servido en `localhost:5174` y la base descartable `portfolio_snapshot_check`, sembrada con el ejemplo. Por la API: el alta en *Postulada* con `curatedProfileId` y `sentLocale: "en"` dio 201 con `sentSnapshot { takenAt, purgedAt: null }`; tras cambiar el titular del perfil y quitar una experiencia con `excludeIds`, `GET …/sent-snapshot` devolvió el cambio de `label` en **Encabezado** y la experiencia quitada en **Experiencia**, con el `document` todavía con el titular anterior en inglés; pasar a *Rechazada* y reabrir con otro `sentLocale` conservó la misma `takenAt`; una postulación sin perfil quedó sin versión (404 en el `GET`); 401 sin sesión y 400 con `sentLocale: "fr"`; `sent-snapshots:purge` simuló «0» con código 0. En el panel, `a11y:check` con sesión (`admin-version-enviada`, escritorio y móvil) abrió **Editar** → **Ver qué cambió** y esperó «Enviada el», sin violaciones ni escrituras, y la captura `tc68-version-enviada` muestra el diálogo de *Atlas Demo* sin cambios. **No se recorrieron a mano** los pasos del panel en Chrome (ni a 375 px) ni se usó un lector de pantalla: los cubren los tests del diálogo.

### TC-25 — Cambiar el titular y la disponibilidad ✅

**Pasos:** `/admin/portada`.

1. Editar **Titular** o **Fecha de inicio** (pestañas ES/EN). La vista previa del hero, a la derecha, cambia sin guardar: la resuelve el backend con el mismo mapper que la ruta pública.
2. **Guardar portada.** El cambio se ve en `/` y en cada perfil curado, sin correr el seed.
3. Un obligatorio vacío (nombre, titular o resumen en español, email, ubicación) no se envía; si llega a la API, es 400 y el perfil queda como estaba.
4. **Idiomas**, en la misma página: agregar, editar y borrar con confirmación. El nombre mostrado, el **nivel** y el detalle tienen pestañas ES/EN (el español del nivel es obligatorio); ver TC-32.

> El titular base se ve en la home y en todo perfil curado **sin titular propio** (decisión D7). Las plantillas del seed traen el suyo, pensado para su rol, y lo conservan; la home `all` no tiene ninguno. Para que un perfil curado vuelva a usar el titular base, vaciá su titular en la pestaña Identidad del constructor.

```bash
# El perfil es un singleton: no hay id en la ruta. El PUT reemplaza todo.
curl -s $API/api/admin/profile -H "$AUTH" | jq '{headline, availability}'
curl -s -X PUT $API/api/admin/profile -H "$AUTH" -H 'Content-Type: application/json'   -d "$(curl -s $API/api/admin/profile -H "$AUTH" | jq 'del(.id) | .availability.startDate={"es":"En dos semanas","en":"In two weeks"}')"
```

**Ejecutado** (e2e `content-admin.e2e-spec.ts`):

```
PUT con headline nuevo                     -> 200 y el hero de / lo muestra (all no tiene titular propio)
PUT con startDate nuevo                    -> el perfil curado lo sirve en el idioma pedido
PUT con un campo desconocido               -> 400 y el perfil queda idéntico
PUT con email vacío                        -> 400 y conserva el email anterior
POST /api/admin/profile/preview            -> 200 resuelto, sin escribir nada
```

![Portada con la vista previa del hero](manual/tc25-portada.jpg)

### TC-26 — Formación: ocultar sin borrar ✅

**Pasos:** `/admin/formacion`. Dos listas: **Educación** y **Certificaciones**, con el mismo patrón de lista y diálogo que Skills.

1. **Nueva** → completar → **Guardar**. Las fechas aceptan `YYYY-MM` o `YYYY`; *en curso* excluye la fecha de fin.
2. Para retirar un ítem sin perderlo, desmarcar **Visible en el sitio**: sale de la vista pública y sigue en el panel con la marca *Oculto*.
3. Borrar pide confirmación.

```
POST certificación + PATCH {visible:false} -> fuera de GET /api/certifications, sigue en /api/admin/certifications
GET /api/admin/education                   -> incluye la oculta, con visible y order
```

![Formación en el panel](manual/tc26-formacion.jpg)

### TC-42 — Verificar una certificación desde el sitio ✅

**Precondición:** base de ejemplo, **descartable** (nunca `portfolio`: cada carga pública registra una visita), con la API y el frontend levantados (de preferencia la imagen de `frontend/Dockerfile`) y la sesión del panel iniciada en `/admin`.

**Pasos:**
1. `/admin/formacion` → **Certificaciones** → editar *Arquitecto de Soluciones en la Nube*. En **Enlace de verificación** reemplazá el texto por `http://example.org/credenciales/arquitecto-nube-2023` y pulsá **Guardar**.
2. Cambiá el enlace a `https://example.org/credenciales/arquitecto-nube-2023`. Comprobá que **ID de credencial** dice `EJ-2023-0042` y **Vence** `2029-06`, y guardá.
3. En **Vence** de *Liderazgo técnico para equipos de ingeniería* escribí `12/2025` y guardá; corregilo a `2025-12` y guardá.
4. En una **ventana privada**, abrí `/` y bajá a **Certificaciones**.
5. Pulsá **Ver credencial** en *Arquitecto de Soluciones en la Nube*.
6. Abrí `/?lang=en` y mirá la misma sección.
7. Volvé a `/` y pulsá **Imprimir / Guardar PDF** → **Guardar como PDF**. En el PDF, hacé clic en **Ver credencial**.
8. En el panel, borrá el texto de **Enlace de verificación** de esa certificación, guardá y recargá `/` en la ventana privada.

**Resultado esperado:**
1. El campo muestra «Usá una URL completa que empiece con https://» y no se guarda nada.
2. Se guarda; la lista no cambia.
3. Primero «Usá el formato AAAA-MM o AAAA»; con `2025-12`, se guarda.
4. *Arquitecto de Soluciones en la Nube* muestra `ID: EJ-2023-0042`, «Válida hasta» con junio de 2029 y el enlace **Ver credencial**. *Liderazgo técnico…* muestra **Vencida** y no tiene enlace. La certificación oculta no aparece.
5. Se abre una pestaña nueva en `https://example.org/credenciales/arquitecto-nube-2023`. El enlace tiene `rel="noopener noreferrer"`.
6. Las etiquetas dicen **View credential**, **Valid until** y **Expired**; la URL es la misma.
7. La hoja ocupa una página. En el bloque de certificaciones se lee «Ver credencial» junto a la primera y «vencida» en el paréntesis de la segunda; la URL de la credencial no está impresa. El clic en el PDF abre la URL.
8. La tarjeta vuelve a mostrar solo nombre, emisor, año, ID y vigencia, sin enlace.

**Errores típicos:** el enlace se rechaza por empezar con `http://` (solo se aceptan enlaces `https://`) o por faltarle el protocolo (`example.org/…`). «Vencida» depende de la fecha de tu equipo: el sitio no consulta al emisor, que es quien dice si la credencial sigue vigente. Para sacar una certificación vencida del sitio, desmarcá **Visible en el sitio**. El sitio no comprueba que el enlace funcione: abrilo después de cargarlo.

**Por la API** (con la cookie de sesión de § 0):

```text
PATCH /api/admin/certifications/:id {"verificationUrl":"http://example.org/c/1"}  -> 400
PATCH /api/admin/certifications/:id {"verificationUrl":"https://example.org/c/1"} -> 200
GET   /api/certifications                     -> verificationUrl, credentialId, expiresAt (sin campo expired)
PATCH /api/admin/certifications/:id {"verificationUrl":null}                      -> 200, enlace en null
```

**Ejecutado** (29 de octubre de 2026, imagen de `frontend/Dockerfile` en `localhost:8095`, API local y la base descartable `portfolio_cert_example`, sembrada con el ejemplo; Chrome no headless con un contexto sin sesión para el sitio y la sesión del panel iniciada por `fetch('/api/auth/login')`, sin escribir la contraseña en un navegador; evidencia en `openspec/changes/add-certification-verification/verification/`): los pasos 1 a 8 dieron lo esperado. El enlace leído del DOM: `target="_blank"`, `rel="noopener noreferrer"` y nombre accesible «Ver credencial: Arquitecto de Soluciones en la Nube»; el PDF tiene 1 página y un enlace `/URI` a la URL del ejemplo; la consola, sin errores ni violaciones de CSP. `print:check` dio 1 página en las 20 combinaciones del ejemplo y en las 56 del CV.

![Sección de certificaciones con Ver credencial y Vencida](manual/tc42-credencial.jpg)

### TC-44 — Los buscadores leen la página de perfil 🔍

**Precondición:** base **descartable** sembrada con el ejemplo (nunca `portfolio`: cada carga pública registra una visita), la API y la imagen de `frontend/Dockerfile` levantadas, y un perfil del ejemplo puesto en `PROTECTED` desde el panel (el ejemplo ya trae `ejemplo-protegido`). Para los pasos 6 y 7, el sitio desplegado.

**Pasos:**
1. `curl -s <base>/ejemplo-backend` y buscá `application/ld+json` en la respuesta.
2. Repetí con `?lang=en` y con `?via=k7m2q9xw4t&src=linkedin`.
3. Compará el bloque de `/` con el de `/ejemplo-backend`.
4. `curl -s` del perfil `PROTECTED`, sin y con `?token=<su token>`.
5. Abrí `/ejemplo-backend` en Chrome, DevTools → **Elements**, buscá `ld+json`, y mirá la **Console**. Copiá el JSON-LD que devolvió el paso 1 y pegalo en el validador de schema.org (https://validator.schema.org, **Fragmento de código**).
6. Con el sitio desplegado, pasá la URL de la home y la de un perfil público por el Rich Results Test (https://search.google.com/test/rich-results).
7. Pasá esas dos URLs por el validador de schema.org (**Obtener la URL**).

**Resultado esperado:**
1. Hay un solo bloque. Es un `ProfilePage` con `url` igual al `canonical` (sin query), `name` igual al `<title>`, `inLanguage` `es` y un `mainEntity` `Person` con el nombre de la persona ficticia, `knowsAbout` con las skills que muestra el perfil, `alumniOf` y `hasCredential` (la credencial verificable trae `url`, `identifier` y `expires`). `dateModified` es el día de la última edición del perfil (`AAAA-MM-DD`), el mismo que su `<lastmod>` en `/sitemap.xml`.
2. Con `lang=en` los textos de `name`, `description`, `jobTitle` y las credenciales están en inglés e `inLanguage` es `en`. Con `via` y `src` el bloque es idéntico al del paso 1.
3. El `@id` y la `url` del `Person` son los mismos en los dos (la home).
4. Ninguna de las dos respuestas tiene `application/ld+json` ni el título del perfil; `robots` es `noindex, nofollow`.
5. Hay un solo `<script type="application/ld+json">` y la consola no muestra errores ni violaciones de CSP. El validador no informa errores y detecta `ProfilePage` y `Person`.
6. La prueba detecta **Página de perfil** (*Profile page*) sin errores. La advertencia por `image` (campo recomendado) es esperable.
7. Sin errores; los dos `Person` tienen el mismo `@id`.

**Errores típicos:** si el bloque no aparece, el borde entregó el head de fallback (API caída o lenta, ver *Qué falla y por qué*): el sitio sigue funcionando y la SPA escribe el bloque al cargar, pero los validadores que no ejecutan JavaScript no lo ven. Un perfil `PROTECTED`, `PRIVATE`, archivado o inexistente nunca tiene bloque, y es a propósito. Si cambiaste un texto y el bloque sigue con el anterior, esperá un minuto (caché del head). Si `dateModified` no coincide con el `<lastmod>`, revisá que no estés mirando el head en caché (un minuto) después de editar el perfil. Google tarda días en reflejar los datos estructurados en los resultados: el Rich Results Test es la comprobación inmediata.

**Por la API:**

```text
GET /api/public/profile-head?slug=ejemplo-backend          -> 200, <script type="application/ld+json"> con "@type":"ProfilePage"
GET /api/public/profile-head?slug=ejemplo-backend&lang=en  -> "inLanguage":"en"
GET /api/public/profile-head?slug=<protegido>&token=<tok>  -> genérico, noindex, sin ld+json
GET /api/public/profile-head?slug=no-existe                -> genérico, igual al de un PRIVATE
```

**Ejecutado** (4 de noviembre de 2026, pasos 1 a 5; imagen de `frontend/Dockerfile` en `localhost:8097`, API de la rama en `localhost:3343` y la base descartable `portfolio_sd_example`, sembrada con el ejemplo): los diez `curl` dieron 200; `/`, `/ejemplo-backend` (es, en y con `via`/`src`) y `/ejemplo-dirigido` traen un solo bloque `ProfilePage`; `ejemplo-protegido` (con y sin token), `ejemplo-borrador`, `ejemplo-archivado` y un slug inexistente devuelven el genérico, sin bloque y con `noindex, nofollow`. El bloque de `ejemplo-backend` trae 12 skills, 2 instituciones y 2 credenciales (la verificable con `url`, `identifier` y `expires`); el de `via`/`src` es idéntico byte a byte; `/` y `/ejemplo-backend` comparten `@id` y `url`. En Chrome hay un solo bloque, también tras navegar dentro de la SPA, y la consola no muestra errores ni violaciones de CSP. El validador de schema.org dio **0 errores y 0 advertencias** (`ProfilePage`, `Person`, `PostalAddress`, `EducationalOrganization` y `EducationalOccupationalCredential`). Los pasos 6 y 7 esperan el deploy: por eso el caso queda en 🔍. Evidencia: `openspec/changes/upgrade-profile-structured-data/verification/6.2-tc44.txt`.

### TC-27 — Proyectos y enlaces sociales ✅

**Pasos:** `/admin/proyectos`.

1. Un proyecto con **tags** que coincidan con los `filterTags` de un perfil curado aparece en ese perfil, con su **url** como enlace. Es la forma de completar la `url` de los dos proyectos del seed.
2. Enlaces sociales: plataforma (`github`, `linkedin`, …), handle, url, etiqueta bilingüe, *destacado*, y `stats` como JSON (un objeto; un array o un texto es 400).

```
POST proyecto con tags del perfil          -> aparece en /api/curated-profiles/ejemplo-backend con su url
DELETE enlace social                       -> 204 y desaparece de /api/social-links
POST enlace con stats=[1,2]                -> 400
POST de cualquiera de las cinco entidades con un campo extra -> 400
```

![Proyectos y enlaces sociales](manual/tc27-proyectos.jpg)

### TC-28 — El constructor avisa antes de descartar cambios ✅

**Pasos:** `/admin/perfiles/:id` (por ejemplo `ejemplo-backend`).

1. Editar un campo, por ejemplo el **Título** de la pestaña Identidad. El botón *Guardar* sigue igual; lo que cambia es que salir ya no es gratis.
2. Pulsar **Volver** (o un enlace del menú lateral, o *Atrás* del navegador): aparece **Tenés cambios sin guardar** y la página no se mueve.
3. **Seguir editando** cierra el aviso y conserva lo escrito. **Salir sin guardar** navega y descarta: el título guardado sigue como estaba.
4. Recargar o cerrar la pestaña con cambios dispara el aviso nativo del navegador (el texto lo pone el navegador).
5. Escribir y borrar el mismo carácter, o un espacio final, vuelve a "limpio". Cambiar solo el idioma del preview o archivar el perfil nunca cuentan como cambio. Un perfil nuevo sin tocar sale sin diálogo, y un guardado exitoso deja la ficha limpia.

```
Título de ejemplo-backend editado -> Volver abre el aviso, sigue en /admin/perfiles/:id
Salir sin guardar                  -> /admin/perfiles, el título guardado sigue "Tech Lead .NET"
```

> El aviso nativo de `beforeunload` lo dibuja el navegador y no se capturó en la app real: lo cubren los tests del guardián (`use-unsaved-changes-guard.test.tsx`, `ProfileBuilderPage.test.tsx`).

![El constructor con cambios sin guardar](manual/tc28-constructor-con-cambios.jpg)

### TC-29 — La Portada avisa; cambiar el idioma no ✅

**Pasos:** `/admin/portada`.

1. Con el formulario en *Cambios sin guardar* (por ejemplo, un titular editado), elegir *Experiencias* en el menú lateral: aparece el mismo aviso que en el constructor, con *Seguir editando* / *Salir sin guardar*.
2. Cambiar el idioma de la vista previa (`?lang=`) con cambios pendientes **no** pide confirmación: es solo la query.
3. **Guardar portada** deja la página limpia y salir ya no pregunta.

**Ejecutado** el 8 de octubre de 2026 contra el contenedor `web`: se editó la Ubicación; cambiar el idioma de la vista previa (EN y de vuelta a ES, la URL pasó a `?lang=es`) no abrió el aviso y la edición se conservó; ir a Skills desde el menú lateral abrió «Tenés cambios sin guardar»; *Salir sin guardar* llevó a `/admin/skills` y la ubicación guardada siguió «Santa Cruz de la Sierra, Bolivia». Reusa el guardián y el diálogo de TC-28, con los tests de `PortadaPage.test.tsx`.

![La Portada con cambios sin guardar](manual/tc29-portada-con-cambios.jpg)

### TC-30 — Los formularios en diálogo avisan antes de descartar ✅

**Pasos:** cualquier formulario en diálogo del panel: experiencia, categoría y skill, formación y certificación, proyecto, enlace social e idioma. Ejemplo: `/admin/skills` → **Nueva categoría**.

1. Escribir un nombre y cerrar con **Escape**, con un clic fuera, con la X o con **Cancelar**: aparece **Tenés cambios sin guardar** ("Si lo cerrás ahora, se descartan los cambios de este formulario.") con el formulario abierto detrás.
2. **Seguir editando** conserva los valores. **Descartar** cierra sin crear nada.
3. Sin cambios, los cuatro caminos cierran directo. Guardar con éxito cierra sin aviso.
4. Con el diálogo abierto y con cambios, recargar dispara el aviso nativo.

```
Skills > Nueva categoría > nombre escrito > Escape -> aviso con el formulario abierto detrás
Descartar                                          -> cierra, la categoría no se crea
```

> *Atrás* del navegador con un diálogo abierto no tiene aviso propio (decisión D11 del change): el modal tapa la navegación del panel y *Atrás* con un modal abierto es raro. En la app real se probó *Escape*; clic fuera, X y *Cancelar* los cubren los tests del guardián y de cada página.

![Aviso al cerrar un formulario en diálogo con cambios](manual/tc30-dialogo-con-cambios.jpg)

### El seed ya no es la forma de editar

```bash
# Base vacía: carga sin flags
cd backend && npm run seed && npm run seed:verify

# Base con contenido: se niega (código 2). Para volver al estado del CV a propósito:
npm run seed -- --overwrite
```

> `seed` **sobrescribe**: pisaría el trabajo del panel (portada, formación, proyectos, enlaces, experiencias y skills). Por eso, sobre una base con contenido, `npm run seed` sale con código 2 y no escribe nada: lista qué se perdería y sugiere el `pg_dump`. Solo `--overwrite` fuerza la recarga; en producción además hace falta `SEED_ALLOW_PRODUCTION=1`, definida solo para ese comando. Hacé el `pg_dump` del § 7 de [`DEPLOY.md`](DEPLOY.md) antes (caso TC-38).

---

## 4.1 Casos del seed

TC-36 y TC-37 enseñan a cargar la base de ejemplo y comprueban que **no se puede** cargar sobre otra; TC-38 comprueba que el seed por defecto no pisa una base con contenido. Guía completa: [`DATA-POPULATION.md`](DATA-POPULATION.md) § 11.

### TC-36 — Cargar los datos de ejemplo en una base descartable ✅

**Precondición:** `docker compose up -d` (Postgres en el 5434) y una base **aparte**, vacía y migrada. Nunca la base `portfolio`.
**Pasos (PowerShell):**

```powershell
docker exec portfolio-postgres createdb -U portfolio portfolio_example
cd backend
$env:DATABASE_URL = "postgresql://portfolio:portfolio@localhost:5434/portfolio_example?schema=public"
npm run prisma:status          # tiene que decir: database "portfolio_example"
npm run prisma:deploy
$env:SEED_DISPOSABLE_DB = "1"
npm run seed:example           # se puede repetir
npm run seed:example:verify
```

**Pasos (bash):**

```bash
docker exec portfolio-postgres createdb -U portfolio portfolio_example
cd backend
export DATABASE_URL="postgresql://portfolio:portfolio@localhost:5434/portfolio_example?schema=public"
npm run prisma:status && npm run prisma:deploy
SEED_DISPOSABLE_DB=1 npm run seed:example
npm run seed:example:verify
```

**Resultado esperado:** las dos cargas salen con código 0 y la verificación coincide con el archivo. Con la API de ejemplo (`PORT=3310`) y el frontend (`VITE_PROXY_TARGET=http://localhost:3310`), la home muestra a **Alex Rivera Duarte** con las nueve secciones.

**Ejecutado** (27 de octubre de 2026):

```
$ npm run seed:example
🛡️  Base descartable confirmada: localhost:5434/portfolio_example
🌱 Iniciando seed...  (6 experiencias, 4 categorías de skills, 3 formaciones, 3 certificaciones,
   3 proyectos, 4 enlaces, 5 temas, 8 perfiles curados y 105 visitas de ejemplo)
✅ Seed completado con éxito.            exit=0
(segunda carga, sin vaciar antes)        exit=0
$ npm run seed:example:verify
  ✅ Profile 1 · Language 3 · Experience 6 · SkillCategory 4 · Skill 16 · Education 3 · Certification 3
  ✅ Project 3 · SocialLink 4 · FeaturedRepository 0 · Theme 5 · CuratedProfile 9
  ✅ CuratedProfileSlugAlias 1 · ProfileView 105
  ✅ los 8 perfiles curados: visibilidad, listed, archivado, layout, tema, secciones, alias y overrides
✅ La base coincide con el archivo de ejemplo.     exit=0
```

![Home sembrada con el ejemplo](manual/tc36-ejemplo-home.jpg)

*La home (`all`) sobre la base de ejemplo: persona ficticia, experiencias, skills y las demás secciones.*

### TC-37 — El seed de ejemplo se niega contra una base con otros datos ✅

**Precondición:** una base descartable **sembrada con `docs/cv-data.json`** (`portfolio_seedguard`, nunca `portfolio`).
**Pasos:** correr `npm run seed:example` (a) sin la variable, (b) con `SEED_DISPOSABLE_DB=1` y (c) con `NODE_ENV=production`; después `npm run seed:verify`.
**Resultado esperado:** las tres salen con código **2**, dicen cuál de las capas falló, muestran el destino como `host:puerto/base` (sin contraseña) y no escriben nada: los conteos y el `Profile` quedan como estaban.

**Ejecutado** (27 de octubre de 2026):

```
# Base descartable portfolio_seedguard, sembrada con docs/cv-data.json (1 Profile, 15 Experience, 14 CuratedProfile)

$ npm run seed:example                       (sin SEED_DISPOSABLE_DB)
❌ Negativa: no se carga el archivo alternativo en localhost:5434/portfolio_seedguard.
  - capa 1: falta SEED_DISPOSABLE_DB=1: confirma que la base de destino es descartable.
No se escribió nada.                         exit=2

$ SEED_DISPOSABLE_DB=1 npm run seed:example  (la base tiene el perfil de otra persona)
❌ Negativa: no se carga el archivo alternativo en localhost:5434/portfolio_seedguard.
  - capa 3: la base ya tiene el contenido de otro perfil (no está vacía ni es una recarga del mismo archivo).
No se escribió nada.                         exit=2

$ SEED_DISPOSABLE_DB=1 NODE_ENV=production npm run seed:example
  - capa 2: NODE_ENV=production: un archivo alternativo nunca se carga en producción.
No se escribió nada.                         exit=2

Conteos antes y después: Profile=1 · Experience=15 · CuratedProfile=14 · ProfileView=0   (sin cambios)
$ npm run seed:verify                        -> ✅ La base coincide con cv-data.json   exit=0
```

Sin captura: es salida de terminal. La capa 3 cubre el olvido más probable (`backend/.env` apunta a la base del owner y `DATABASE_URL` no se redefinió): esa base tiene otro `Profile`, así que el seed se niega aunque la variable esté puesta.

### TC-38 — El seed por defecto se niega sobre una base con contenido ✅

**Precondición:** una base **descartable** (nunca la del owner), migrada. Crear una aparte y confirmar el destino antes de escribir:

```powershell
docker exec portfolio-postgres createdb -U portfolio portfolio_seed_guard
cd backend
$env:DATABASE_URL = "postgresql://portfolio:portfolio@localhost:5434/portfolio_seed_guard?schema=public"
npm run prisma:status     # debe nombrar portfolio_seed_guard
npm run prisma:deploy
```

En bash, `export DATABASE_URL="postgresql://portfolio:portfolio@localhost:5434/portfolio_seed_guard?schema=public"` y el mismo resto.

**Pasos:**
1. `npm run seed` con la base vacía.
2. `npm run seed` otra vez.
3. `npm run seed -- --overwrite` y después `npm run seed:verify`.
4. `npm run seed -- --overwrite --file ../docs/examples/cv-data.example.json`.
5. Con `NODE_ENV=production` (PowerShell: `$env:NODE_ENV = "production"`; bash: `NODE_ENV=production npm run seed …`): `npm run seed -- --overwrite` sin más; después `SEED_ALLOW_PRODUCTION=1 npm run seed` sin `--overwrite`; por último `SEED_ALLOW_PRODUCTION=1 npm run seed -- --overwrite`.

**Resultado esperado:**
1. Código **0**: carga la base vacía sin flags ni variables.
2. Código **2**: «Negativa: no se recarga docs/cv-data.json en localhost:5434/portfolio_seed_guard: la base ya tiene contenido.», los conteos de las tablas con filas, un `pg_dump` sin contraseña, `npm run seed -- --overwrite` y «No se escribió nada.». Los conteos de la base no cambian.
3. Código **0** con el aviso «--overwrite: se borra el contenido de …»; `seed:verify` termina con **0**.
4. Código **1**: «--overwrite no se combina con --file…», sin leer el archivo ni conectarse.
5. `--overwrite` solo sale con **2** y dice que falta `SEED_ALLOW_PRODUCTION=1`; la variable sola también sale con **2**; las dos juntas salen con **0**, con el aviso marcado «en producción».

Transcripción de la ejecución del 27 de octubre de 2026 (el resto está en `openspec/changes/protect-default-seed/verification/`):

```text
> npm run seed          (base con contenido)
❌ Negativa: no se recarga docs/cv-data.json en localhost:5434/portfolio_seed_guard: la base ya tiene contenido.
  - CuratedProfile: 14
  - Theme: 5
  - Skill: 108
  …
Si querés conservarlo, respaldalo antes (pg_dump pide la contraseña):
  pg_dump "postgresql://portfolio@localhost:5434/portfolio_seed_guard" -Fc -f portfolio_seed_guard-2026-10-27.dump
Para borrarlo y recargar desde docs/cv-data.json: npm run seed -- --overwrite
No se escribió nada.
exit: 2
```

Al terminar: `docker exec portfolio-postgres dropdb -U portfolio portfolio_seed_guard`.

---

## 5. Operación

```bash
# ¿Vive y ve la base?
curl -s $API/health | jq            # 200, o 503 si Postgres no responde
curl -s $API/health/live            # 200 mientras viva el proceso, sin tocar la base

# Seguir un error concreto: cada respuesta de error trae requestId,
# y el mismo id está en la cabecera X-Request-Id y en el log.
curl -sD - $API/api/curated-profiles/no-existe -o /dev/null | grep -i x-request-id
```

| Situación | Qué hacer |
|---|---|
| Olvidaste la contraseña del admin | `npm run admin:bootstrap` con `ADMIN_PASSWORD` nuevo |
| Rotar el `JWT_SECRET` | cambiá la variable y redesplegá: invalida todas las sesiones |
| Un perfil quedó mal publicado | pasalo a `PRIVATE` (404 al instante) y arreglalo con calma |
| Perdiste datos | restaurá del backup — § 7 de [`DEPLOY.md`](DEPLOY.md) |
| Deploy roto | Rollback en Deployments, dentro de las 72 h del plan Hobby |
| El sitio dejó de cargar o de verse algo (fuente, estilo, script) tras un deploy | La CSP estricta del servicio `web` (sin `'unsafe-inline'` ni orígenes de terceros) lo bloquea. Vuelta atrás sin reconstruir: declarar `CSP_HEADER: "Content-Security-Policy-Report-Only"` en `env` del servicio `web` de `.railway/railway.ts`, `railway config plan` y `railway config apply` (solo reporta, sin bloquear), mirar la consola y corregir; después se quita la variable. Detalle en `DEPLOY.md` § 9.5 (TC-74) |
| Una visita no suma justo después de un deploy | La visita se registra en segundo plano y el apagado espera hasta 5 s; confirmá que `RAILWAY_DEPLOYMENT_DRAINING_SECONDS` del servicio `api` esté por encima (p. ej. 10) |

### 5.1 Calidad web: accesibilidad, Lighthouse y presupuesto de JS

Tres comandos del frontend (`frontend/scripts/`), los mismos que corre el CI:

```bash
cd frontend
npm run build && npm run perf:budget                      # tope de JS del arranque público; sin navegador ni base

# Los dos siguientes abren páginas reales: cada carga registra una visita (ProfileView).
# Exigen A11Y_CHECK_DISPOSABLE_DB=1 y salen con 2 sin ella. Usalos SOLO contra una base descartable
# (p. ej. `portfolio_a11y`, con migraciones, seed y un administrador de prueba), nunca contra la del owner.
export A11Y_CHECK_DISPOSABLE_DB=1
# Con los datos de ejemplo hay que elegir el perfil base: A11Y_CHECK_PROFILE=ejemplo-backend (el valor por
# defecto es tech-lead-dotnet, de cv-data.json). Si el perfil no resuelve, sale con 2 sin abrir páginas.
A11Y_CHECK_ADMIN_EMAIL=… A11Y_CHECK_ADMIN_PASSWORD=… npm run a11y:check -- http://localhost:8080 --out reports
npm run perf:check -- http://localhost:8080 --out reports
```

`a11y:check`, `print:check` y `manual:capture` fallan (código 1) si la consola registra una violación de CSP, `perf:check` si Lighthouse ve una, y `perf:budget` si el `dist/` nombra un host de Google o incrusta una fuente como `data:` (change `enforce-strict-site-csp`; TC-74).

Se miden contra el sitio como se sirve en producción (la imagen de `frontend/Dockerfile` con la API detrás), porque la CSP, el head por perfil y la compresión de Caddy cambian los puntajes; `vite dev` no sirve para esto. `CHROME_PATH` apunta al Chrome del sistema. Los reportes (axe en JSON, Lighthouse en HTML y JSON, resúmenes `.md`) solo se escriben con `--out`.

| Medida | Local, antes de un release | CI | ¿Bloquea? |
|---|---|---|---|
| `perf:budget` | ≤ 155 KB gzip, en **un solo** JS de módulo y sin `modulepreload` | Igual | Sí |
| axe (`a11y:check`) | 0 `serious` y 0 `critical`; el recorrido de teclado sin fallas | Igual, sobre `cv-data.json` y sobre los datos de ejemplo (dos piernas, `a11y` y `a11y-example`) | Sí |
| Lighthouse Accessibility, Best Practices y SEO (páginas públicas, mobile) | mediana de 3 ≥ 90 | mediana de 5 ≥ 90 | Sí |
| Lighthouse Performance (páginas públicas, mobile) | mediana de 3 ≥ 90 (`PERF_CHECK_RUNS`, `PERF_CHECK_MIN_PERFORMANCE`) | mediana de 5 ≥ **85** | Sí |
| `/admin/login` | Accessibility y Best Practices ≥ 90 (SEO exento: lleva `noindex`; Performance, informativa) | Igual | Sí |

El umbral de Performance es 85 en CI porque el runner de GitHub es el equipo de referencia de Lighthouse (`benchmarkIndex` ≈ 1.800: un móvil de gama media); una máquina local más rápida (≈ 4.200) infla el puntaje. Antes de `improve-mobile-performance` la vista pública medía ahí 71–76 y el umbral era 70; ahora, con el arranque en un solo archivo, el perfil en dos tiempos, los menús en diferido y Inter del propio sitio, el objetivo es ≥ 85 en las tres páginas que mide `perf:check`. Si aparecen fallas falsas se suben las corridas a 7 (`PERF_CHECK_RUNS`); el umbral no se baja sin el owner. **La medición local vale como diagnóstico solo en Linux** (por ejemplo, `ubuntu:24.04` con un Chrome fijado): con el Chrome de Windows el *Layout* cuesta unas 2,5 veces más y los números no se parecen a los del runner. La red principal contra una regresión sigue siendo el presupuesto de bytes, que no tiene ruido. `moderate` y `minor` de axe se informan sin bloquear. 

**En CI:** el job `web-quality` (*Frontend · accesibilidad y Lighthouse*, dos ejecuciones en paralelo: `a11y` y `lighthouse`) levanta un Postgres de servicio, la API en `NODE_ENV=production` y la imagen del frontend, y corre el check. Si falla, el workflow queda en rojo y los reportes se bajan desde la corrida en *Summary → Artifacts → `web-quality-a11y` o `web-quality-lighthouse`* (14 días). Que además impida fusionar requeriría marcar esos dos checks como requeridos en la protección de `main`, y hoy no se puede: el plan gratuito de GitHub con un repositorio privado responde 403 a la protección de ramas y a los rulesets, y el owner decidió mantenerlo privado. Hasta entonces el control es de proceso: no fusionar con el workflow en rojo.

---

## 6. Suite de regresión manual

Antes de cada release, recorrer en este orden. Último caso ejecutado: **12 de noviembre de 2026** (TC-49, en la app real con la imagen de producción y Chrome controlado, y TC-50, en la app real con una base descartable: los pasos 1 a 8 en Chrome controlado y el resto por la API y `print:check`); antes, **7 de noviembre de 2026** (TC-46, por la API y en Chrome contra la imagen de producción; TC-47, en la app real con la imagen de producción, y TC-48, por la API y el contenedor `web`); antes, el 5 de noviembre (TC-45, por la API y la sesión revocada en Chrome); antes, el 4 de noviembre (TC-44, pasos 1 a 5); antes, el 29 de octubre (TC-43, TC-42 y TC-41) y el 28 de octubre (TC-39) y el 27 de octubre (TC-36 y TC-37). Corrida sobre la **base de ejemplo** (9 perfiles curados, 6 experiencias) con la API en `localhost:3310`: la suite `suite-backoffice.ps1` (TC-12 a TC-20) en verde, los recorridos R1 a R7 y R9 y los casos de lectura (TC-01 a TC-10, TC-21 a TC-27) por API, `print:check` (TC-31) y las 46 capturas con `manual:capture` (TC-43 suma una y regenera la de TC-13). TC-33, TC-34 y TC-35 conservan la evidencia del 15 de octubre (con el CV real) y no se repitieron sobre el ejemplo; detalle en `openspec/changes/add-learning-guide-and-example-data/verification/7.1-corrida.md`.

Los casos del backoffice están automatizados en [`manual/suite-backoffice.ps1`](manual/suite-backoffice.ps1): ejecuta TC-12 a TC-20 contra la API, imprime el resultado real junto al esperado y borra todos los datos de prueba que crea, pase o falle.

```bash
cd docs/manual && pwsh ./suite-backoffice.ps1
```

| # | Caso | Estado | Evidencia |
|---|---|---|---|
| TC-01 | La home resuelve el perfil completo | ✅ | captura |
| TC-02 | Idioma negociado y forzado | ✅ | captura |
| TC-03 | Un perfil curado filtra el contenido | ✅ | captura + métricas 15→7 |
| TC-04 | Tema y layout desde la URL | ✅ | captura |
| TC-05 | Menú de perfiles, solo en la home | ✅ | captura renovada · en `/:slug` no hay menú |
| TC-06 | Perfil protegido pide token | ✅ | captura |
| TC-07 | Token correcto resuelve el perfil | ✅ | captura |
| TC-08 | Slug inexistente o privado da 404 | ✅ | captura |
| TC-09 | Vista móvil | ✅ | captura |
| TC-10 | Códigos de estado por visibilidad | 🔍 | 401 / 200 / 404 |
| TC-11 | Entrar al panel | ✅ | captura del login |
| TC-12 | Crear un perfil curado | ✅ | 2 capturas · 201 / 409 / 400 (D-02 corregido) |
| TC-13 | Tags y overrides | ✅ | captura · los cuatro casos del filtro |
| TC-14 | Ordenar y ocultar secciones | ✅ | captura · orden y ocultado resueltos |
| TC-15 | Personalizar el tema | ✅ | captura · solo se guarda la diferencia |
| TC-16 | Publicar, proteger, esconder | ✅ | captura · la tabla completa de visibilidad |
| TC-17 | Previsualizar sin guardar | 🔍 | no persiste nada |
| TC-18 | Dashboard de analítica | ✅ | captura renovada con las visitas de hoy y las tablas por origen y por tipo (D-01 corregido) |
| TC-19 | Mantener experiencias | ✅ | 2 capturas · visible / oculta (D-02 corregido) |
| TC-20 | Mantener skills | ✅ | captura · la categoría entra por el tag de su skill |
| TC-21 | Duplicar un perfil | 🔍 | e2e · app real con capturas en el archivo del change |
| TC-22 | Archivar sin perder visitas | 🔍 | e2e · app real con capturas en el archivo del change |
| TC-23 | Link dirigido (`listed`) | 🔍 | e2e |
| TC-24 | Renombrar sin romper links | 🔍 | e2e |
| TC-25 | Portada: titular, disponibilidad, idiomas | ✅ | captura · e2e · 200 / 400 sin cambios · preview sin escribir |
| TC-26 | Formación: ocultar sin borrar | ✅ | captura · e2e · visible:false sale del sitio y queda en el panel |
| TC-27 | Proyectos y enlaces sociales | ✅ | captura · e2e · el proyecto entra por tags con su url · stats inválido 400 |
| TC-28 | El constructor avisa antes de descartar | ✅ | captura · app real contra el contenedor · tests del guardián |
| TC-29 | La Portada avisa; el idioma no | ✅ | captura · app real contra el contenedor · tests de `PortadaPage` |
| TC-30 | Los formularios en diálogo avisan | ✅ | captura · app real contra el contenedor · tests por formulario |
| TC-31 | Imprimir un perfil en una hoja | 🔍 | `print:check` (56 casos, 1 página en A4 y Letter) · PDF en el archivo del change · tests de la hoja y del botón |
| TC-32 | El nivel del idioma en los dos idiomas | ✅ | captura · app real contra una copia de la base · e2e · tests del formulario y del aviso |
| TC-33 | Navegación por teclado y foco visible | ✅ | `a11y:check` (recorrido de teclado) · menús y diálogos con Chrome controlado · capturas del foco en el archivo del change |
| TC-34 | Contraste con un acento oscuro | ✅ | `a11y:check` (0 violaciones en 72 cargas) · tabla de contraste por acento · tests de `css-vars` |
| TC-35 | El perfil abre rápido en un móvil | ✅ | recorrido en 375 px con Chrome controlado · una petición y una visita por carga · `perf:budget` y `perf:check` · tests de la vista, el script y los menús |
| TC-36 | Cargar los datos de ejemplo en una base descartable | ✅ | captura · salida de `seed:example` y `seed:example:verify` · dos cargas |
| TC-37 | El seed de ejemplo se niega contra una base con otros datos | ✅ | salida transcrita · código 2 en las tres capas · conteos sin cambios |
| TC-38 | El seed por defecto se niega sobre una base con contenido | ✅ | transcripción de las salidas (códigos 0, 2, 1) contra una base descartable · tests de `seed-guard` y `seed-runner` |
| TC-39 | Las visitas propias y de bots no suman | ✅ | app real con la cookie de sesión, Googlebot y sin User-Agent · e2e `view-kind` · tests del clasificador y del dashboard |
| TC-40 | Ítems ocultos e insignias legibles | ✅ | `a11y:check` con panel sobre el ejemplo (0 en 50 cargas, antes 40 nodos) y sobre `cv-data.json` (0 en 72) · tests de las filas, la insignia, la región y `css-vars` · `print:check` |
| TC-71 | Los campos se ven con cualquier tema | 🔍 | app real con `vite preview` del `build` y una base descartable · medición del borde de los campos en Chrome (`puppeteer-core`) · `a11y:check` con panel (contorno de los controles) · `contrast.spec`, `css-vars.spec`, `theme-css.spec` y `theme-provider.test` · sin Firefox ni pasos 4 y 6 a mano |
| TC-72 | El texto crece con el sistema y los controles se tocan con el dedo | 🔍 | app real con `vite preview` del `build` y una base descartable · medidas en Chrome (`puppeteer-core`) con zoom emulado al 100, 200 y 500 % y 375 px táctil · `a11y:check` con panel (objetivos táctiles) · `print:check` en A4 y Letter · `perf:check` (CLS y LCP) · `type-scale-usage.spec`, `theme-css.spec` y `controls.test` · sin Firefox ni zoom real del navegador |
| TC-73 | Los estados se ven sin color y las tablas se leen en el teléfono | 🔍 | app real con `vite preview` del `build` y una base descartable · medidas en Chrome (`puppeteer-core`) con colores forzados emulados y 375 px · `a11y:check` con panel (`admin-dashboard-tablas`, menú y pestañas en colores forzados) · `perf:check` · `print:check` · `gradient-usage.spec`, `table.test` y `ProfileMenu.test` · sin Firefox ni lector de pantalla |
| TC-74 | La política estricta no rompe el sitio ni el panel | 🔍 | app real con la imagen de `frontend/Dockerfile` y bases descartables · vigilante de violaciones de CSP en `a11y:check` (con panel, seed, ejemplo y tema claro), `print:check` y `manual:capture` · `perf:check` (Lighthouse) y `perf:budget` · caso sintético sin el hash de Radix y con `font-src 'none'` · vuelta atrás con `CSP_HEADER` · tests de `caddyfile.spec`, `fonts.spec`, `toast`, `style-singleton` y `no-inline-style-sources` · sin Firefox ni lector de pantalla |
| TC-75 | La entrada de las secciones acompaña el desplazamiento y nunca deja contenido oculto | 🔍 | app real con la imagen de `frontend/Dockerfile` y una base descartable · Chrome (`puppeteer-core`) con `prefers-reduced-motion`, medio de impresión y `CSS.supports` forzado a falso · `a11y:check` con panel y `perf:check` (5 corridas) · medición del chunk de `entrance-animation` · tests de `motion-section`, `entrance-animation` y `theme-css.spec` · sin Firefox ni lector de pantalla |
| TC-76 | Cambiar de perfil sin perder el lugar ni el foco | 🔍 | app real con la imagen de `frontend/Dockerfile` y una base descartable · Chrome (`puppeteer-core`) con `prefers-reduced-motion`, un perfil demorado 3 s, Ctrl+clic y atrás · `a11y:check` con panel (entrada `home-menu-navegacion`) y `perf:check` (5 corridas, contra la línea base de la rama anterior) · tests de `profile-navigation`, `ProfileMenu`, `theme-css.spec` y `browser-support-usage` · sin Firefox ni lector de pantalla |
| TC-41 | Compartir un perfil con un enlace de seguimiento | ✅ | app real con la imagen de producción y Chrome no headless · e2e `share-links` y `share-links-admin` · tests de la petición temprana, del panel y del dashboard |
| TC-44 | Los buscadores leen la página de perfil | 🔍 | `curl` del HTML de la imagen de producción (público, `PROTECTED`, privado, archivado e inexistente) · Chrome sin errores de CSP · validador de schema.org sin errores · e2e del fragmento y fixture compartido · pasos 6 y 7 (Rich Results Test) tras el deploy |
| TC-48 | Exportar un perfil curado como JSON Resume | 🔍 | `curl` de la imagen de producción (público, `PROTECTED`, privado, archivado, alias y panel) · 8 archivos validados contra el schema de JSON Resume v1.0.0 · contador de visitas sin cambios · `a11y:check` con el constructor · e2e `json-resume-export` y test del constructor · pasos del panel con sesión sin ejecutar a mano |
| TC-49 | Sincronizar una integración y ver su estado | ✅ | app real con la imagen de producción y Chrome controlado (enlace desde Cuenta, Sincronizar ahora, segundo clic, refresco automático, Pausar y Reanudar) · API (422 con el proveedor pausado y con la variable de entorno, `no-store`) · formulario de credencial con la variable retirada tras el arranque · `integrations:sync` con salida 0 · `a11y:check` con panel · tests de latencia, cola, apagado y redacción |
| TC-45 | Cambiar la contraseña del panel | 🔍 | `curl` de la imagen de producción con dos sesiones (cambio, 401 de la anterior, límite y `admin:bootstrap`) · Chrome con la sesión revocada · `a11y:check` con Cuenta · e2e `admin-password` · pasos del panel con contraseñas reales sin ejecutar a mano |
| TC-46 | Registrar una postulación y ver si abrieron el enlace | ✅ | app real con la imagen de producción y Chrome controlado · API (401, 404, 422, 409, 400, CSV) · CSV abierto en Excel con las fórmulas como texto · `a11y:check` con panel · e2e `admin-applications` · tests de la pantalla, el diálogo y la descarga |
| TC-47 | Revisar la consistencia del CV | ✅ | app real con la imagen de producción y una base descartable · panel de punta a punta (resumen, Volver a revisar, Abrir, `?editar=`) · API (401, `no-store`, `locale`) · `cv:lint` con salidas 0, 1 y 2 · `a11y:check` con `/admin/revision` · e2e `cv-consistency` |
| TC-50 | Destacar repositorios de GitHub | 🔍 | app real con el `dist/` servido por Caddy y una base descartable · panel con Chrome controlado (pasos 1 a 8) · API (400, 409, 400 por `stars`, `resume.json`) · `print:check` (76 casos, una página en A4 y Letter) · `a11y:check` con panel (62 cargas, 0 violaciones) · `perf:check` · e2e `featured-repositories` · tests de la sección, de la hoja y de los bloques del panel · diálogo de impresión sin ejecutar a mano |
| TC-51 | Crear un perfil desde una vacante | 🔍 | app real con la imagen de producción y Chrome (portal cerrado, **Pegar el texto**, análisis y **Crear borrador**) · API (401, 422 de portal cerrado y de IP literal, 400, 404, sin ruta pública) · e2e `job-postings` con transporte y DNS falsos · tests de la guarda, de las cuatro fuentes y de la pantalla · `a11y:check` con las tres entradas nuevas · el paso con una URL pública real no se ejecutó |
| TC-52 | Verificar los repositorios contra GitHub | 🔍 | app real con la imagen de producción del frontend, la API con `GITHUB_TRANSPORT=fixture` y una base descartable · dos corridas (3 cambios y 0 cambios) y token vencido (`DEAD`, evidencia intacta) · API (204, 202, evidencia pública y del panel) · `a11y:check` con panel (72 cargas, 0 violaciones) · e2e `github-code-evidence` · tests del servicio, del transporte contra `127.0.0.1` y de la tarjeta y el bloque del panel · el paso con GitHub real no se ejecutó |
| TC-55 | Arreglos rápidos del panel | ✅ | app real con `vite preview` del `dist/` y una base descartable · pasos 1 a 7 en Chromium (pantalla y perfil inexistentes, mover una skill, error en línea, `?tab=`, `?dias=`, menú Cuenta) · API (200, 404, 400) · `a11y:check` con panel (`admin-404`, `admin-skills-error`, `admin-builder-diseno`) · tests de cada arreglo y un test por estado vacío · las capturas del resto del panel conservan el encabezado anterior hasta `restyle-admin-shell-and-components` |
| TC-56 | Kit del panel | ✅ | app real con `vite preview` del `dist/` y una base descartable · pasos 1 a 5 en Chromium (globo de los botones de ícono, confirmación destructiva y neutral, insignias con ícono, barra fija de Portada con el aviso por encima, 375 px) · `a11y:check` con panel (`admin-confirm-destructive`, `admin-icon-tooltip`) · tests de cada pieza · cambia solo el frontend |
| TC-57 | Buscar y filtrar en los listados | ✅ | app real con `vite preview` del `dist/` y una base descartable · pasos 1 a 5 en Chromium (búsqueda sin tildes, archivados ocultos por defecto, agrupación, estado con búsqueda y CSV por estado, 375 px) · `a11y:check` con panel (`admin-perfiles-agrupados`, `admin-skills-sin-resultados`) · tests de cada lista · cambia solo el frontend |
| TC-58 | Guardar desde la barra y ver el perfil en el teléfono y en papel | ✅ | app real con la imagen de producción (CSP activa) y una base descartable · pasos 1 a 8 en Chromium (barra y Ctrl+S sin «Guardar como», un `PATCH` por guardado, preview fijo, marco Móvil de 375 px sin animaciones de entrada, Impresión A4 y Carta, 375 px, Publicación, Portada y diálogo) · `a11y:check` con panel (`admin-builder-movil`, `admin-builder-impresion`) · `print:check` frente al aviso · tests de cada pieza · cambia solo el frontend |
| TC-59 | Volver a entrar sin perder lo que estaba editando | 🔍 | app real con la imagen de producción del frontend y una base descartable · pasos 1 a 6 en Chrome controlado (franja a los 2 minutos con `JWT_EXPIRES_IN=7m`, cuadro de vencimiento natural, `PATCH` retenido y reenviado una sola vez, `POST` no reenviado con el aviso, **Ir al login** con **Recuperar** y sin copia tras una recarga, cuadro que se cierra solo al volver de otra pestaña) · `a11y:check` con panel (`admin-sesion-por-vencer`) · `GET /api/auth/me` con cuatro claves y token sin `exp` rechazado (e2e) · cambian el backend (un campo de `/me`) y el frontend · no se probó en Firefox ni con HTTPS |
| TC-60 | Ocultar y reordenar desde la fila | 🔍 | app real con Vite y una base descartable · pasos 1 a 6 en el navegador del entorno (Switch con un `PATCH` de solo `visible`, modo mover con teclado, mouse y Escape con un `PUT …/order` por movimiento y ninguno al cancelar, Skills y categorías, leyenda de Experiencias sin **Mover** con el ejemplo, 375 px) · `a11y:check` con panel (`admin-mover-item`) · e2e de los ocho `PUT …/order` y tests de cada pieza · cambian el backend (ocho rutas) y el frontend · no se probó con la imagen de producción ni en Firefox |
| TC-61 | Borrar sabiendo qué se pierde | 🔍 | app real con Vite y una base descartable · pasos 1 a 6 en Chrome controlado (impacto sobre los perfiles curados, **Ocultar en su lugar**, cascada de categoría, **Archivar en su lugar**, un solo `DELETE` y foco en la fila siguiente, teclado, 375 px) · `a11y:check` con panel (`admin-menu-mas`, `admin-borrar-con-impacto`, `admin-confirm-destructive`) · tests de cada pieza · cambia solo el frontend · no se probó con la imagen de producción ni en Firefox |
| TC-62 | Registrar la postulación desde la vacante | 🔍 | app real con Vite y una base descartable · pasos 1 a 3 en el navegador del entorno (vacante pegada, precarga, registro con enlace y paso «Listo») · `a11y:check` con panel (`admin-registrar-postulacion`, sin escrituras) · e2e del registro (idempotencia, carrera, reanudación, vacante borrada) y tests de cada pieza · pasos 4 a 7 sin ejecutar a mano · cambian el backend (una migración aditiva y una ruta) y el frontend · no se probó con la imagen de producción ni en Firefox |
| TC-63 | Seguir las postulaciones: próxima acción y estancadas | 🔍 | app real con `vite preview` del `dist/` y una base descartable · pasos 1 a 4 y 7 en Chrome controlado (bloque y filtro, un `PATCH` por acción, estado cerrado que vacía la próxima acción, 375 px) · `a11y:check` con panel (`admin-postulaciones-seguimiento`, sin escrituras) · e2e (próxima acción, estancada, regla del perfil frío) y tests de cada pieza · pasos 5 y 6 sin ejecutar a mano · cambian el backend (una migración aditiva) y el frontend · no se probó con la imagen de producción ni en Firefox |
| TC-64 | Agregar tags sin inventar variantes | 🔍 | app real con `vite dev` y una base descartable · pasos 1 a 7 en Chrome controlado (escritorio y 375 px, teclado real, un solo `PATCH` con Ctrl+S) · `a11y:check` con panel (`admin-tags-combobox`, recorrido de Escape, sin escrituras) · tests de `TagComboboxField`, del vocabulario y de cada formulario · sin lector de pantalla (NVDA o VoiceOver) · solo frontend: sin cambios de backend ni de contrato · no se probó con la imagen de producción ni en Firefox |
| TC-65 | Revisar un perfil antes de publicarlo | 🔍 | app real con la imagen de producción y una base descartable · API (401, 404, `no-store`, `locale`) · `a11y:check` con panel (`admin-perfiles` con semáforo, `admin-builder-salud` sin escrituras) · e2e `curated-profile-health` · tests del dominio, los casos de uso, el semáforo, el bloque y el contador · la cifra de 30 días coincide con la del bloque «Actividad» (TC-66) |
| TC-66 | Ver cómo rinde un perfil | 🔍 | app real con la imagen de producción y una base descartable · pasos 1 a 8 en Chrome controlado (escritorio y 375 px; una sola petición con `profileId` al recargar, sin petición al pasar del Dashboard a Publicación) · API (200, 404, 400, 401) · `a11y:check` con panel (`admin-dashboard-perfil`, `admin-builder-actividad`) · e2e `analytics-profile-filter` · tests de `previousRange`, del caso de uso, del Dashboard y de la actividad |
| TC-67 | Crear un borrador desde una vacante con un perfil base | 🔍 | app real con Vite o la imagen de producción y una base descartable · pasos 1 a 7 en Chrome · API (401, 200, 201, 400) · `a11y:check` con panel (`admin-desde-vacante-analisis` espera el grupo) · e2e `admin-curated-profile-from-job-posting-defaults` · tests de `neutralSlugBase`, `rankBaseProfiles`, `copyProfileStructure`, `findFreeSlug` y de las pantallas |
| TC-70 | El panel con su propio tema, la barra lateral agrupada y el Dashboard con jerarquía | 🔍 | app real con la imagen de producción y una base descartable · `a11y:check` con el panel en oscuro y en claro · pierna `a11y-admin-light` del CI · medición de 44 px en móvil · tests del tema, la barra, el Dashboard y el customizador |
| TC-69 | Proponer la traducción al inglés con IA | 🔍 | app real con una base descartable y el proveedor `fake` · API (200, 201, 401, 422) · `a11y:check` con panel (`admin-builder-traduccion`) · e2e `translation-assist` · tests del juez, de los términos protegidos, de los casos de uso, del diálogo y del aviso · evals con cassettes escritos a mano · el paso con Anthropic real no se ejecutó |
| TC-68 | Ver la versión enviada de una postulación | 🔍 | app real con una base descartable · API (201, 200, 401, 404, 400) · `a11y:check` con panel (`admin-version-enviada` sin escrituras) · e2e `admin-applications-sent-snapshot` y `sent-snapshots-purge` · tests de `shouldTakeSentSnapshot`, `diffSentResume`, los casos de uso y el diálogo |
| TC-54 | Ver el gasto de IA y probar la conexión | 🔍 | app real con la imagen de producción del frontend, la API con `AI_PROVIDER=fake` y una base descartable · pasos 1 a 7 (apagada, sin clave, fake, dos pruebas desde el panel, tope 0 con el aviso del Dashboard, corte del tier) · API (401, 422, 201) · e2e `ai-foundation` y `ai-env` (20 reservas concurrentes, slow, lista negra) · tests del runner, del guard, del adaptador contra `127.0.0.1`, de las evals con cassettes y del bloque · `a11y:check` con panel · el paso con Anthropic real no se ejecutó |
| TC-53 | Recorrer las tablas del Dashboard con el teclado en el celular | ✅ | app real con la imagen de producción y Chrome con viewport móvil y teclado real · `a11y:check` con panel (ejemplo y CV, `admin-dashboard-tablas`, 0 violaciones) y prueba negativa con el `Table` anterior · tests de `Table` y del Dashboard |
| TC-42 | Verificar una certificación desde el sitio | ✅ | app real con la imagen de producción y Chrome no headless · API (400 con `http://`, 200, `null`) · PDF de una página con el enlace · `print:check` (ejemplo y CV) · tests de la sección, la hoja y el panel |
| TC-43 | Ajustar skills y proyectos de un perfil | ✅ | app real con la imagen de producción y Chrome no headless · preview = ruta pública (API) · `a11y:check` con panel y axe sobre Selección · tests de las funciones puras, del constructor y del núcleo (unitarios y e2e) |

**Pasan los 43 casos anteriores, TC-46, TC-47, TC-49, TC-53, TC-55, TC-56, TC-57 y TC-58; TC-44, TC-45, TC-48, TC-50, TC-51, TC-52, TC-54, TC-59, TC-60, TC-61, TC-62, TC-63, TC-64, TC-65, TC-66, TC-67, TC-68, TC-69, TC-70, TC-71, TC-72, TC-73, TC-74, TC-75 y TC-76 quedan en 🔍** (change `relook-view-transitions`: TC-76 se ejecutó en parte el 28 de diciembre de 2026 contra la API de la rama y la imagen de producción del frontend con una base descartable, sin captura (el movimiento no se ve en una imagen fija; la evidencia está en `verification/` del change); no se ejecutó en Firefox, Safari ni con un lector de pantalla.) (change `relook-motion`: TC-75 se ejecutó en parte el 28 de diciembre de 2026 contra la API de la rama y la imagen de producción del frontend con una base descartable, sin captura (el movimiento no se ve en una imagen fija; la evidencia está en `verification/` del change); el paso 5 se emuló forzando `CSS.supports` a falso y no se ejecutó en Firefox ni con un lector de pantalla.) (change `enforce-strict-site-csp`: TC-74 se ejecutó en parte el 27 de diciembre de 2026 contra la API de la rama y la imagen de producción del frontend con las bases descartables `portfolio_csp_check` y `portfolio_csp_example`, sin captura nueva (la evidencia son cabeceras y consola, en `verification/` del change); no se ejecutó en Firefox ni con un lector de pantalla.) (change `restyle-admin-shell-and-components`: TC-70 se ejecutó en parte el 27 de diciembre de 2026 contra la API de la rama y la imagen de producción del frontend con la base descartable `portfolio_admin_restyle_check`; ver el detalle en el caso; las capturas del panel se regeneraron con `manual:capture` con `admin_theme=dark`, más `tc70-panel-claro` y `tc70-contraste-customizador` nuevas.) (change `relook-components`: TC-73 se ejecutó en parte el 27 de diciembre de 2026 contra la API de la rama y el `build` del frontend con una base descartable, con la captura `tc73-tabla-apilada` nueva y las de la vista pública y de `tc18-dashboard` regeneradas con `manual:capture`; los colores forzados se emularon y no se ejecutó en Firefox ni con un lector de pantalla.) (change `relook-typography-and-controls`: TC-72 se ejecutó en parte el 26 de diciembre de 2026 contra la API de la rama y el `build` del frontend con una base descartable, con la captura `tc72-zoom-200` nueva y las de la vista pública regeneradas con `manual:capture`; el zoom se emuló con el tamaño de la ventana y la densidad de píxeles, el paso 5 se verificó por el mecanismo y no se recorrió a mano en el customizador, y no se ejecutó en Firefox.) (change `relook-theme-tokens`: TC-71 se ejecutó en parte el 26 de diciembre de 2026 contra la API de la rama y el `build` del frontend con una base descartable, con la captura `tc71-campos-visibles` nueva de `manual:capture`; los pasos 4 y 6 no se recorrieron a mano y quedan cubiertos por `a11y:check` y los tests; no se ejecutó en Firefox ni con un lector de pantalla.) (change `add-ai-translation-assist`: TC-69 se ejecutó en parte el 24 de diciembre de 2026 contra la API de la rama con el proveedor de prueba y el `build` del frontend con una base descartable, con las capturas `tc69-costo` y `tc69-propuesta` nuevas de `manual:capture`; los pasos del panel no se recorrieron a mano en Chrome y quedan cubiertos por los tests del diálogo y por `a11y:check`; no se hizo ninguna llamada a Anthropic y el paso con la clave real queda para el owner.) (change `add-sent-profile-snapshot`: TC-68 se ejecutó en parte el 24 de diciembre de 2026 contra la API de la rama y el `build` del frontend con una base descartable, con la captura `tc68-version-enviada` nueva de `manual:capture`; los pasos del panel no se recorrieron a mano en Chrome y quedan cubiertos por los tests del diálogo y por `a11y:check`; no se ejecutó con un lector de pantalla ni en Firefox.) (change `add-intake-smart-defaults`: TC-67 se ejecutó en parte el 24 de diciembre de 2026 contra la API de la rama y el `build` del frontend con una base descartable, con la captura `bo-desde-vacante` regenerada con `manual:capture`; los pasos 2 a 7 no se recorrieron a mano en Chrome y quedan cubiertos por los tests de las pantallas y por `a11y:check`; no se ejecutó con un lector de pantalla ni en Firefox.) (change `add-dashboard-profile-filter`: TC-66 se ejecutó el 24 de diciembre de 2026 en la app real con la imagen de producción del frontend y una base descartable, con las capturas `tc66-dashboard-perfil` y `tc66-actividad` nuevas y la de `tc18-dashboard` regenerada con `manual:capture`; no se ejecutó con un lector de pantalla ni en Firefox.) (change `add-curated-profile-health`: TC-65 se ejecutó el 24 de diciembre de 2026 en la app real con la imagen de producción del frontend y una base descartable, con la captura `tc65-antes-de-publicar` nueva y las de `tc12a-perfiles-lista` y `bo-revision` regeneradas con `manual:capture`; no se ejecutó en 375 px, con un lector de pantalla ni en Firefox.) (change `add-tag-autocomplete`: TC-64 se ejecutó el 24 de diciembre de 2026 en la app real con Vite y una base descartable, con las capturas `tc64-tags-sugerencias` y `tc64-tag-nuevo` nuevas de `manual:capture`; no se ejecutó con un lector de pantalla y queda en 🔍.) (change `add-application-follow-up`: TC-63 se ejecutó en parte el 24 de diciembre de 2026 en la app real con una base descartable, con la captura `tc63-para-hacer-hoy` nueva y la de `bo-postulaciones` regenerada con `manual:capture`; los pasos 5 y 6 no se ejecutaron a mano y quedan cubiertos por los tests y los e2e.) (change `add-application-from-job-posting`: TC-62 se ejecutó en parte el 24 de diciembre de 2026 en la app real con Vite y una base descartable, con la captura `tc62-registrar-postulacion` nueva de `manual:capture`; los pasos 4 a 7 no se ejecutaron a mano y quedan cubiertos por e2e y tests.) (change `add-safe-delete-with-impact`: TC-61 se ejecutó el 24 de diciembre de 2026 en la app real con Vite y una base descartable, con las capturas `tc61-menu-mas` y `tc61-borrar-con-impacto` nuevas y las de `tc12a-perfiles-lista`, `tc19a-experiencias`, `tc20-skills`, `tc21-duplicar`, `tc26-formacion`, `tc27-proyectos`, `tc50-repositorios` y `tc56-confirmar-borrado` regeneradas con `manual:capture`; queda en 🔍 porque no se probó con la imagen de producción ni en Firefox.) (change `add-inline-visibility-and-reorder`: TC-60 se ejecutó el 24 de diciembre de 2026 en la app real con Vite y una base descartable, con la captura `tc60-mover-item` nueva y las de `tc19a-experiencias`, `tc20-skills`, `tc26-formacion` y `tc27-proyectos` regeneradas con `manual:capture`; queda en 🔍 porque no se probó con la imagen de producción ni en Firefox.) (change `add-admin-session-reauth`: TC-59 se ejecutó el 23 de diciembre de 2026 en la app real con la imagen de producción del frontend y una base descartable, con las capturas `tc59-sesion-por-vencer` y `tc59-reautenticar` nuevas de `manual:capture`; queda en 🔍 porque no se probó en Firefox ni detrás de un dominio con HTTPS.) (change `add-builder-action-bar-and-preview-modes`: TC-58 se ejecutó el 24 de diciembre de 2026 en la app real con la imagen de producción del frontend y una base descartable, con las capturas `tc58-vista-movil` y `tc58-vista-impresion` nuevas y las del constructor regeneradas con `manual:capture`; Firefox no estuvo disponible en esta ejecución.) (change `add-admin-list-toolbar`: TC-57 se ejecutó el 24 de diciembre de 2026 en la app real con una base descartable, con la captura `tc57-perfiles-agrupados` nueva y las de `tc12a-perfiles-lista`, `tc19a-experiencias`, `tc20-skills` y `bo-postulaciones` regeneradas con `manual:capture`.) (change `add-admin-ui-kit`: TC-56 se ejecutó el 23 de diciembre de 2026 en la app real con una base descartable, con la captura `tc56-confirmar-borrado` nueva y las de `tc25-portada`, `bo-postulaciones` y `bo-integraciones` regeneradas con `manual:capture`) (change `fix-admin-quick-frictions`: TC-55 se ejecutó el 23 de diciembre de 2026 en la app real con una base descartable, con la captura `tc55-pantalla-inexistente` nueva y las de `bo-skills-dialogo`, `tc14-secciones` y `bo-constructor-diseno` regeneradas con `manual:capture`; las demás capturas del panel conservan el encabezado anterior) (change `add-ai-foundation`: TC-54 se ejecutó el 17 de noviembre de 2026 en la app real con la imagen de `frontend/Dockerfile`, el proveedor `fake` y una base descartable, con dos capturas nuevas de `manual:capture`; el paso con Anthropic y una clave reales no se ejecutó) (change `add-github-code-evidence`: TC-52 se ejecutó el 16 de noviembre de 2026 en la app real con el transporte de fixtures y una base descartable, por la API y con las capturas de `manual:capture`; el paso con un token y GitHub reales no se ejecutó) (change `add-job-posting-intake`: TC-51 se ejecutó el 12 de noviembre de 2026 en la app real con la imagen de `frontend/Dockerfile` y una base descartable, por la API y en Chrome, con la captura `bo-desde-vacante` nueva; el paso con una URL pública real de un ATS no se ejecutó por no hacer peticiones a sitios de terceros y la lectura de las fuentes queda cubierta por los e2e y los tests) (change `add-featured-repositories`: TC-50 se ejecutó el 12 de noviembre de 2026 en la app real con una base descartable, con tres capturas nuevas y la regeneración de `tc27-proyectos`, `tc13-seleccion` y `tc43-overrides`; el diálogo de impresión del paso 9 no se ejecutó a mano) (change `add-integrations-foundation`: TC-49 se ejecutó el 12 de noviembre de 2026 en la app real; repetido tras la enmienda de D11 con la API arrancada sin `FAKE_PROVIDER_TOKEN`, incluido el formulario de credencial) (change `add-application-tracking`: TC-46 se ejecutó completo el 7 de noviembre de 2026 en la app real con una base descartable, con la captura `bo-postulaciones`; el Dashboard de TC-18 se regeneró con la franja de postulaciones) (change `add-json-resume-export`: TC-48 se ejecutó el 7 de noviembre de 2026 en la app real con una base descartable, por la API y con el contenedor `web`; los pasos del panel con sesión no se ejecutaron a mano; sin captura nueva) (change `add-cv-consistency-rules`: TC-47 se ejecutó el 7 de noviembre de 2026 en la app real con la imagen de `frontend/Dockerfile` y una base descartable, con la captura `bo-revision` nueva y `a11y:check` con `/admin/revision`; change `add-admin-password-change`: TC-45 se ejecutó el 5 de noviembre de 2026 en la app real con una base descartable, por la API y con la sesión revocada en Chrome, con la captura `bo-cuenta`; los pasos del panel que escriben contraseñas reales no se ejecutaron a mano; change `upgrade-profile-structured-data`: pasos 1 a 5 ejecutados el 4 de noviembre de 2026 en la app real con una base descartable, sin captura; los pasos 6 y 7 piden el sitio desplegado). TC-43 (change `add-builder-skill-project-overrides`) se ejecutó el 29 de octubre de 2026 en la app real (imagen de `frontend/Dockerfile`, Chrome no headless y una base descartable), con la captura `tc43-overrides` nueva y la de `tc13-seleccion` regenerada con `manual:capture`. TC-42 (change `add-certification-verification`) se ejecutó el 29 de octubre de 2026 en la app real (imagen de `frontend/Dockerfile`, Chrome no headless y una base descartable), con la captura `tc42-credencial` nueva y la del diálogo de certificación regenerada con `manual:capture`. TC-41 (change `add-share-links`) se ejecutó el 29 de octubre de 2026 en la app real (imagen de `frontend/Dockerfile`, Chrome no headless y una base descartable), con el Dashboard de TC-18 y la captura de **Publicación** regeneradas con `manual:capture`. TC-39 (change `classify-profile-views`) se ejecutó el 28 de octubre de 2026 en la app real contra una base de ejemplo descartable, con la sesión del panel iniciada por `POST /api/auth/login`, y con los e2e de `view-kind`; el Dashboard con **Por tipo** es la captura de TC-18, regenerada con `manual:capture`. TC-36 y TC-37 (change `add-learning-guide-and-example-data`) se ejecutaron el 27 de octubre de 2026 con la salida transcrita; TC-38 (change `protect-default-seed`), el mismo día contra bases descartables, con la evidencia en `verification/` de ese change; las 46 capturas del manual salen de `npm run manual:capture` sobre la base de ejemplo. TC-40 (change `fix-admin-contrast`) se ejecutó el 28 de octubre de 2026 contra la imagen de producción del frontend y bases descartables, sin captura (es la salida de `a11y:check` y las medidas de contraste). Los 20 originales tienen evidencia: 20 capturas en `docs/manual/` más las transcripciones de la API. Las capturas de TC-05 y TC-18 se renovaron el 8 de octubre de 2026 con sesión iniciada. TC-21 a TC-24 (change `add-curated-profile-lifecycle`) están cubiertos por e2e; TC-21 y TC-22 además se ejecutaron en la app real, con capturas en el archivo del change. TC-25 a TC-27 (change `add-profile-content-admin`) suman la transcripción del e2e y su captura de la app real. TC-28 a TC-30 (change `polish-builder-and-edge`) se ejecutaron el 8 de octubre de 2026 contra el contenedor `web` con la API de la rama detrás (TC-28, TC-29 y TC-30, con captura): 27 capturas en total. TC-31 (change `add-printable-one-page`) se verificó el 9 de octubre de 2026 con `npm run print:check` contra la base del seed y con los tests de la hoja; el diálogo de impresión y Firefox quedan como pasos manuales del caso. TC-32 (change `localize-language-level`) se ejecutó el 10 de octubre de 2026 en la app real contra una copia de la base de desarrollo, con captura y transcripción en el archivo del change. TC-33 y TC-34 (change `improve-a11y-and-performance`) se ejecutaron el 15 de octubre de 2026 contra la imagen de producción del frontend y una base descartable, con `npm run a11y:check`, Chrome controlado por `puppeteer-core` y tests; la evidencia está en el archivo del change. TC-35 (change `improve-mobile-performance`) se ejecutó el 15 de octubre de 2026 contra el `dist/` del repo servido por Caddy y una base descartable; la evidencia (recorrido en 375 px, visitas y Lighthouse) está en `verification.md` de ese change.

### 6.1 Defectos encontrados al ejecutar la suite

Los dos aparecieron al ejecutar estos casos por primera vez de punta a punta. Ninguno estaba reportado. **Los dos están corregidos**; quedan documentados acá porque la suite los sigue cubriendo.

#### D-01 — El dashboard nunca muestra las visitas de hoy — ✅ corregido

**Severidad:** alta, visible para el usuario.
**Síntoma:** se compartía un link, alguien lo abría, y el dashboard seguía en cero hasta el día siguiente.
**Causa:** el parámetro `to` de `GET /api/admin/analytics/views` se interpretaba como un instante, así que `to=2026-10-05` era la medianoche de ese día. `frontend/src/features/backoffice/dashboard/ranges.ts` documenta y construye un **rango cerrado** `[hoy - (días - 1), hoy]`, de modo que el `to = hoy` del panel dejaba fuera el día en curso.

```
GET /api/admin/analytics/views?from=2026-10-05&to=2026-10-05  -> total=0    (antes)
GET /api/admin/analytics/views?from=2026-10-05&to=2026-10-06  -> total=13, byDay={2026-10-05:13}
```

**Arreglo aplicado:** el rango pasó a ser cerrado en la API, que es lo que describe la spec `admin-analytics-dashboard` y lo que el panel ya asumía. Una fecha sin hora se resuelve al borde del día en UTC — inicio para `from`, último milisegundo para `to` —; un instante completo (`2026-10-05T14:30:00Z`) se respeta tal cual, para poder pedir ventanas más finas que un día. La decisión vive en un servicio puro, `backend/src/modules/analytics/domain/services/range-boundaries.ts`, y el controller la usa en lugar de llamar a `new Date()` directamente. Se descartó la alternativa de que el frontend mandara `to = mañana`, porque deja la API mintiendo sobre su propio contrato.

**Regresión:** `range-boundaries.spec.ts` cubre los bordes del parseo, y `admin.e2e-spec.ts` agrega el caso de punta a punta — una visita nueva aparece en `?from=hoy&to=hoy`. Sin el arreglo ese caso da `total=0`. La descripción del endpoint en Swagger ahora dice que el rango es cerrado, así que `openapi.json` y los tipos del frontend se regeneraron.

#### D-02 — Omitir un objeto obligatorio devuelve 500 en lugar de 400 — ✅ corregido

**Severidad:** media; solo afecta endpoints autenticados del panel.
**Síntoma:** un cuerpo al que le falta un campo obligatorio anidado respondía `500 Error interno del servidor` en vez de un 400 que dijera qué falta.
**Causa:** los campos obligatorios de tipo objeto se declaran con `@ValidateNested()` + `@Type()` pero **sin `@IsDefined()`**. `class-validator` no valida un valor `undefined`, así que la validación pasa y el mapper revienta con `TypeError: Cannot read properties of undefined (reading 'en')`.

**Arreglo aplicado:** `@IsDefined()` en los cinco campos obligatorios de tipo objeto que había en los DTO de entrada — `role` y `summary` de `CreateExperienceDto`, `title` y `headline` de `CreateCuratedProfileDto`, y `name` de `CreateSkillCategoryDto`. Los `Update*Dto` heredan por `PartialType`, que inyecta `@IsOptional()` y corta la cadena antes de `@IsDefined()`: los PATCH parciales siguen funcionando igual. `openapi.json` no cambia, porque la obligatoriedad en Swagger ya venía de `@ApiProperty`.

Las mismas cinco variantes, tras el arreglo:

```
POST /api/admin/experiences       sin "summary"  -> 400  ["summary should not be null or undefined"]
POST /api/admin/experiences       sin "role"     -> 400  ["role should not be null or undefined"]
POST /api/admin/curated-profiles  sin "title"    -> 400  ["title should not be null or undefined"]
POST /api/admin/curated-profiles  sin "headline" -> 400  ["headline should not be null or undefined"]
POST /api/admin/skill-categories  sin "name"     -> 400  ["name should not be null or undefined"]
POST /api/admin/experiences       completo       -> 201  (control)
```

> Desde `add-profile-content-admin` (decisión D7), `headline` es **opcional**: un perfil curado sin titular propio responde 201 y su hero muestra el titular del perfil base. La línea de `headline` de arriba queda como registro del defecto; hoy esa omisión da 201.

**Regresión:** `backend/test/dto-validation.spec.ts` corre `class-validator` sobre cada DTO de entrada con las mismas opciones que `adminValidationPipe` y exige un error por cada campo obligatorio — con el cuerpo vacío, con el campo ausente y con el campo en `null` — más un control con el cuerpo completo. Es un test de comportamiento: no depende de qué decorador arregle el problema y cubre todos los campos obligatorios, no solo los anidados. Sin los `@IsDefined()` fallan 8 de sus 34 casos. Desde el PR #3 lo complementan una guarda estática en `backend/test/security.spec.ts`, que exige `@IsDefined()` en todo `@ValidateNested()` no opcional de cualquier clase validada en `src/`, y un e2e en `admin.e2e-spec.ts` que prueba las seis omisiones por HTTP.

---

## 7. Receta completa: de la vacante al link, en 6 llamadas

```bash
# 1. Crear en privado
ID=$(curl -s -X POST $API/api/admin/curated-profiles -H "$AUTH" -H 'Content-Type: application/json' -d '{
  "slug":"acme-tech-lead",
  "title":{"es":"Tech Lead .NET","en":"Tech Lead .NET"},
  "headline":{"es":"14 años en .NET y liderazgo","en":"14 years in .NET and leadership"},
  "roleType":{"es":"Tech Lead","en":"Tech Lead"},"techFocus":".NET","visibility":"PRIVATE"}' | jq -r .id)

# 2. Ver qué tags hay
curl -s $API/api/admin/experiences -H "$AUTH" | jq -r '[.[].tags[]]|unique|join(", ")'

# 3. Probar el filtro sin tocar nada
curl -s -X POST $API/api/admin/curated-profiles/preview -H "$AUTH" -H 'Content-Type: application/json' \
  -d '{"title":{"es":"x","en":"x"},"headline":{"es":"x","en":"x"},"filterTags":["dotnet"]}' \
  | jq '.experiences | length'

# 4. Aplicar filtro, secciones y tema
curl -s -X PATCH $API/api/admin/curated-profiles/$ID -H "$AUTH" -H 'Content-Type: application/json' -d '{
  "filterTags":["dotnet","leadership"],
  "sectionsOrder":["hero","experience","skills","projects","contact"],
  "sectionsHidden":["education"],
  "themeOverrides":{"colors":{"accent":"#5B2C87"}},
  "layout":"sidebar"}' > /dev/null

# 5. Publicar
curl -s -X PATCH $API/api/admin/curated-profiles/$ID -H "$AUTH" -H 'Content-Type: application/json' \
  -d '{"visibility":"PUBLIC"}' | jq .visibility

# 6. Comprobar y compartir
curl -s -o /dev/null -w '%{http_code}\n' $API/api/curated-profiles/acme-tech-lead
echo "$SITIO/acme-tech-lead"
```

**Los tres ejes, al final de la receta** (TC-16):

- La **visibilidad** decide quién puede abrirlo. `PUBLIC` para cualquiera con el link y `PROTECTED` para quien tenga el token.
- La **enumeración** decide si aparece en la home y el sitemap. Para un envío a una sola empresa, `{"listed": false}`: el link funciona igual y el perfil no queda expuesto (TC-23).
- El **archivado** decide si sigue vivo. Cuando la vacante se cierra, archivarlo: el link da 404 y las visitas se conservan (TC-22).

**Atajo:** para la próxima vacante parecida, no hace falta empezar de cero. Duplicá este perfil (TC-21) y ajustá slug, título y titular.

---

## 8. Qué falla y por qué

| Síntoma | Causa |
|---|---|
| `401` en todo el panel | la cookie expiró, o `JWT_SECRET` cambió. Volvé a entrar |
| Venció la sesión mientras editaba | el panel abre **Tu sesión venció** sin perder lo escrito (TC-59): **Volver a entrar** reenvía una vez el `PATCH` o `PUT` pendiente; un `POST` o `DELETE` no se reenvía y se repite a mano. Con **Ir al login**, la ficha ofrece **Recuperar** el borrador (se pierde si se recarga). No hay renovación sin contraseña |
| `429` al entrar | 5 intentos por minuto y por IP. Esperá el `Retry-After` |
| El perfil ignora un `includeIds` | la experiencia tiene `visible: false`. `includeIds` solo fuerza items visibles |
| Una sección aparece aunque no la puse en el orden | tiene datos: se agrega al final. Para ocultarla, `sectionsHidden` |
| Una sección no aparece aunque la puse | no tiene datos que pasen el filtro |
| `400` al crear un perfil | campo de más o faltante: el pipe rechaza lo que no está en el DTO. El mensaje dice cuál |
| `409` al crear un perfil | el `slug` ya existe |
| El `?token=` no funciona | el perfil es `PRIVATE`, no `PROTECTED`. `PRIVATE` siempre da 404 |
| La vista previa en LinkedIn es genérica | el borde no insertó el head del perfil: la API no respondió en 500 ms y el sitio degradó al genérico, o el perfil no es `PUBLIC` (a propósito: `PROTECTED` y `PRIVATE` nunca exponen sus textos). Comprobar con `curl -s <sitio>/<slug> \| grep og:title`. La imagen es la misma para todos los perfiles; una por vacante quedó fuera del change `add-server-rendered-head` |
| El nuevo perfil no está en el sitemap | solo entran los `PUBLIC`, enumerados y no archivados. Un duplicado nace `PRIVATE` y no enumerado |
| El link que mandé da 404 | el perfil está archivado (TC-22) o es `PRIVATE`. El bloque del link en la pestaña Publicación lo advierte |
| Un perfil público no aparece en el menú | no está enumerado (`listed: false`), o se está mirando un `/:slug`: el menú solo se muestra en la home |
| Renombré un slug y el link viejo sigue respondiendo | es a propósito: el slug anterior queda como alias y redirige al nuevo (TC-24) |
| `409` al usar un slug que nadie tiene | es el slug anterior de otro perfil |
| `400` al mandar `archivedAt` | no se escribe por `PATCH`: usar `/archive` y `/unarchive` |

---

## 9. Glosario

Cada término enlaza el concepto, el recorrido o el caso donde se usa.

| Término | Qué es | Dónde se usa |
|---|---|---|
| **slug** | La parte de la URL que identifica un perfil curado (`/ejemplo-backend`). Kebab-case y único. | B9 (Constructor · Identidad), R4 (Renombrar el slug sin romper los links), TC-12 |
| **perfil base** | La información profesional única (nombre, contacto, idiomas…) de la que sale todo lo demás. | C1 (Perfil base), B3 (Portada (con Idiomas)) |
| **perfil curado** | Una vista filtrada y personalizada del perfil base, con su slug, tema y reglas. | C2 (Perfil curado), B8 (Perfiles), TC-12 |
| **`filterTags`** | Lista de tags: un ítem entra si comparte al menos uno. Vacía, entra todo. | C3 (Tags y overrides), B10 (Constructor · Selección), TC-13 |
| **`includeIds` / `excludeIds`** | Overrides de selección, con ids de experiencias, skills, proyectos y repositorios: forzar incluir (solo visibles) o excluir (siempre gana). | C3 (Tags y overrides), B10 (Constructor · Selección), TC-13, TC-43, TC-50 |
| **sección** | Cada bloque de la página; son diez y se pueden reordenar y ocultar por perfil. | C4 (Secciones), B11 (Constructor · Diseño), TC-14, TC-50 |
| **modo de la vista previa** | Cómo se ve el borrador en el constructor: Escritorio, Móvil (marco de 375 px) o Impresión (hoja A4 o Carta); vive en `?vista=` y `?papel=`. | B13 (Vista previa), TC-58 |
| **preset** | Uno de los cinco temas base (`modern-dark`, `modern-light`, `minimal`, `elegant`, `corporate`). | C5 (Tema), B11 (Constructor · Diseño), TC-15 |
| **token de diseño** | Un valor de color, tipografía o espaciado guardado en la base y aplicado como variable CSS. | C5 (Tema), B11 (Constructor · Diseño) |
| **`themeOverrides`** | Las diferencias de un perfil contra su preset; solo se guarda lo que cambió. | C5 (Tema), R5 (Ajustar el tema y el acento), TC-15 |
| **visibilidad** | `PUBLIC`, `PROTECTED` (pide token) o `PRIVATE` (404): quién puede abrir el link. | C6 (Visibilidad, enumeración y archivo), B12 (Constructor · Publicación), TC-16 |
| **`listed`** | Si el perfil se enumera en el menú, el listado y el sitemap; no cambia el acceso. | C6 (Visibilidad, enumeración y archivo), R2 (Mandarlo a una sola empresa), TC-23 |
| **archivado** | Retirado de circulación (404) conservando sus visitas; se puede desarchivar. | C6 (Visibilidad, enumeración y archivo), R3 (Retirar un perfil sin perder sus visitas), TC-22 |
| **alias de slug** | El slug anterior de un perfil renombrado, que sigue resolviendo al perfil. | R4 (Renombrar el slug sin romper los links), TC-24 |
| **`LocalizedText`** | Un texto bilingüe `{ "es": "…", "en": "…" }` en un solo registro. | C7 (Idiomas), B3 (Portada (con Idiomas)) |
| **faltante de traducción** | Un campo bilingüe sin contenido en el idioma pedido; es solo un aviso. | C7 (Idiomas), R7 (Traducir y revisar faltantes), TC-32 |
| **`ProfileView`** | El registro de una visita pública (perfil, idioma, origen, fecha, tipo, IP como HMAC). | C8 (Analítica), B2 (Dashboard), TC-18 |
| **tipo de visita** | Si la visita fue de una persona, tuya (con la sesión del panel) o de un bot; solo las de personas suman en el total y en `views`. | C8 (Analítica), B2 (Dashboard), TC-39 |
| **enlace de seguimiento** | Un link con un código propio (`?via=<código>`) para un destinatario o un portal, con etiqueta y revocación; cuenta las aperturas de personas sin depender del referrer. | C8 (Analítica), B12 (Constructor · Publicación), TC-41 |
| **portal** | El sitio donde se publica un link (`linkedin`, `indeed`…): el del enlace de seguimiento o el de `?src=<portal>`, normalizado a minúsculas, números y guiones. | C8 (Analítica), B2 (Dashboard), TC-41 |
| **apertura** | Una visita de una persona atribuida a un enlace de seguimiento; las tuyas y las de bots no cuentan. | B12 (Constructor · Publicación), TC-41 |
| **referencia huérfana** | Un id de `includeIds` o `excludeIds` que ya no corresponde a ninguna experiencia, skill ni proyecto (el ítem se borró). El sitio lo ignora; el constructor lo cuenta y deja quitarlo. | B10 (Constructor · Selección), TC-43 |
| **credencial** | Lo que acredita una certificación en el emisor: el enlace de verificación, el ID y el vencimiento, los tres opcionales. | B6 (Formación), TC-42 |
| **hallazgo** | Un dato del CV que contradice otro o una regla de la plataforma, detectado por la pantalla Revisión o por `npm run cv:lint`: lleva un código estable, una severidad y el ítem exacto. Nunca se corrige solo. | B16 (Revisión), TC-47 |
| **severidad** | Qué tan grave es un hallazgo: error (la API lo rechazaría o rompe el render), aviso (probable descuido) o sugerencia (suele ser legítimo). Solo los errores hacen fallar `cv:lint`. | B16 (Revisión), TC-47 |
| **versión de sesión** | Un número del administrador (`sessionVersion`) que el token del panel lleva como `sv`; cambiar la contraseña desde **Cuenta** o correr `admin:bootstrap` lo incrementa y los tokens con otra versión dejan de valer. | B14 (Cuenta), TC-45 |
| **repositorio destacado** | Un repositorio de GitHub que cargás a mano (nombre, URL `https://github.com/<usuario>/<repositorio>`, descripción en ES/EN, tecnologías y tags). La sección se muestra desde 2 repositorios por perfil, sale como una línea en el PDF y como `projects` con `type: "repository"` en el JSON Resume. Si encendés el proveedor `github`, sus stars, lenguajes y topics se verifican contra GitHub (**evidencia**); lo que escribís vos nunca se sobrescribe. | B7 (Proyectos y enlaces), B10 (Constructor · Selección), TC-50, TC-52 |
| **JSON Resume** | Formato abierto (v1.0.0) con el que se exporta un perfil curado, un archivo por idioma: lo que muestra la página, sin las secciones ocultas ni el año de las certificaciones. Se baja desde **Publicación**; no cuenta como visita. | B12 (Constructor · Publicación), TC-48 |
| **enlace de verificación** | La página pública de la credencial en el emisor (Credly, Accredible…); solo `https://`. El sitio lo muestra como «Ver credencial» y no comprueba que funcione. | B6 (Formación), TC-42 |
| **postulación** | Un proceso de selección que registrás en el panel: empresa, puesto, estado, fecha y, si querés, el perfil y el enlace de seguimiento que mandaste. Es privada: no se publica en ningún lado. | B15 (Postulaciones), TC-46 |
| **Abierto el** | La fecha de la primera apertura de una persona del enlace asociado a una postulación, o «Sin abrir». Las tuyas y las de bots no cuentan. | B15 (Postulaciones), TC-46 |
| **integración** | Un servicio externo con el que la plataforma se sincroniza fuera del camino de las peticiones (`fake`, de prueba, y `github`). Se habilita en el servidor con `INTEGRATIONS_ENABLED`; el panel muestra su estado y permite pausarla, sincronizarla y cargar su credencial. | B18 (Integraciones), TC-49 |
| **trabajo** | Una tarea de la cola de integraciones (por ejemplo, sincronizar un proveedor). Pasa por pendiente, en curso, hecho, con error (se reintenta con espera creciente) o fallido (no se reintenta); cada intento queda registrado. | B18 (Integraciones), TC-49 |
| **arriendo del ejecutor** | Una fila de la base que asegura que una sola instancia ejecute trabajos a la vez, incluso cuando conviven dos procesos durante un deploy. Vence sola si el proceso muere, así que nada queda trabado. | TC-49 |
| **sincronización atrasada** | Un proveedor habilitado que lleva más de 48 h sin una corrida exitosa. La tarjeta lo marca con «Sin sincronizar hace más de 48 h» y el Dashboard lo avisa; un proveedor pausado a mano no cuenta. | B18 (Integraciones), TC-49 |
| **vacante importada** | Una vacante que pegaste o leíste desde una URL en **Crear desde una vacante**: título, empresa, ubicación, modalidad, enlaces y los términos detectados; el texto se borra a los 90 días. Es privada: no se publica en ningún lado. | B17 (Crear desde una vacante), TC-51 |
| **cobertura** | Cuántos de los requisitos que se detectaron en una vacante existen como tags de tus datos («Cubre 4 de 8 requisitos detectados»). Los que tienen respaldo se pueden marcar para el borrador; los demás figuran como **Sin respaldo**. | B17 (Crear desde una vacante), TC-51 |
| **portal cerrado** | Un sitio de empleo (LinkedIn, Indeed…) cuyos términos no permiten leer sus vacantes: la plataforma no lo consulta y te pide pegar el texto. | B17 (Crear desde una vacante), TC-51 |
| **evidencia** | Lo verificado contra GitHub para un repositorio destacado: stars, lenguajes con porcentaje, topics, último push y si está archivado. La trae la sincronización (no se edita), se muestra solo si el repositorio es público y su URL no cambió desde la última verificación, y siempre lleva su fecha. | B7 (Proyectos y enlaces), B18 (Integraciones), TC-52 |
| **Verificado el…** | La fecha de la última vez que GitHub respondió por un repositorio. Si el token vence, la fecha deja de avanzar y el sitio sigue mostrando los datos de entonces: así se nota que están viejos. | B7 (Proyectos y enlaces), TC-52 |
| **tope de IA** | El máximo que la plataforma deja gastar en IA por mes (`AI_MONTHLY_BUDGET_USD`, 10 USD por defecto, mes calendario UTC). Al llegar, no se hace ninguna llamada más hasta el día 1 a las 00:00 UTC; el panel y el Dashboard lo avisan. | B18 (Integraciones), TC-54 |
| **reserva** | Lo que se aparta del tope antes de cada llamada de IA, calculado con el peor caso (el texto contado con margen más el máximo de salida). Al terminar se libera y se suma el costo real: así no se pasa del tope ni con llamadas simultáneas. | B18 (Integraciones), TC-54 |
| **muestra** | Cada una de las dos traducciones que pide la IA para un mismo campo. Se elige la mejor; las dos quedan visibles en el diálogo. | B13 (Vista previa), TC-69 |
| **juez** | La regla, sin IA, que elige entre las muestras: que conserve las cifras y los términos protegidos y que el largo sea razonable. | B13 (Vista previa), TC-69 |
| **empate** | Cuando el juez no puede decidir entre las dos muestras: el diálogo muestra las dos y elegís una. | B13 (Vista previa), TC-69 |
| **corrida de IA** | Un intento de una tarea de IA. Queda registrado con tarea, versión del prompt, modelo, tokens, costo, estado y duración, y nunca con el texto enviado; la salida validada se conserva 180 días. | B18 (Integraciones), TC-54 |
| **reautenticación** | Volver a escribir la contraseña con el panel abierto, cuando la sesión venció, sin desmontar la pantalla: lo que escribías queda como estaba. Solo se reenvían una vez los guardados con `PATCH` y `PUT`; no hay renovación sin contraseña. | B1 (Login), B9 (Constructor · Identidad), TC-59 |
