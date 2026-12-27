#!/usr/bin/env node
/* global document, window */
/**
 * Capturas reproducibles del manual (change `add-learning-guide-and-example-data`, D11, D12).
 *
 *   MANUAL_CAPTURE_DISPOSABLE_DB=1 \
 *   MANUAL_CAPTURE_ADMIN_EMAIL=capture@example.com MANUAL_CAPTURE_ADMIN_PASSWORD=... \
 *   npm run manual:capture -- http://localhost:5190
 *   npm run manual:capture -- http://localhost:5190 --only tc19b-formulario,tc01-home-es
 *
 * Genera todas las imágenes de `docs/manual/` desde el manifiesto de abajo, con `puppeteer-core`
 * y el Chrome del sistema: JPEG de calidad 78, 1280x800 en escritorio y 390x844 en móvil, con
 * movimiento reducido. Pensado para correr contra el frontend servido (imagen de
 * `frontend/Dockerfile` o `vite dev` con `VITE_PROXY_TARGET`) cuya API apunta a la BASE DE EJEMPLO
 * (`npm run seed:example` en una base descartable).
 *
 * Guardas (código 2, antes de abrir ninguna página):
 *   - exige MANUAL_CAPTURE_DISPOSABLE_DB=1: las cargas públicas registran visitas;
 *   - `GET /api/profile` debe devolver el `fullName` de `docs/examples/cv-data.example.json`.
 *
 * Sin escrituras, salvo las siguientes: el inicio de sesión (`fetch('/api/auth/login')` desde la página, con
 * credenciales de prueba por variables de entorno); para la captura `tc41-enlaces` (change
 * `add-share-links`), la creación de UN enlace de seguimiento de ejemplo por la API del panel
 * (`POST /api/admin/curated-profiles/:id/share-links`, solo si el perfil todavía no tiene uno con
 * esa etiqueta); y, para `bo-postulaciones` y la franja del dashboard (change
 * `add-application-tracking`, D14), tres postulaciones ficticias (`POST /api/admin/applications`,
 * cada una solo si todavía no existe una postulación con esa empresa) y, para `tc63-para-hacer-hoy` (change
 * `add-application-follow-up`, D14), UN `PATCH { nextActionAt }` de *Atlas Demo* cuando su próxima acción no es
 * el día de la captura; y, para `bo-integraciones`
 * (change `add-integrations-foundation`), UNA sincronización del proveedor `fake`
 * (`POST /api/admin/integrations/fake/sync`, solo si todavía no corrió ninguna), que exige que la API
 * esté arrancada con `INTEGRATIONS_ENABLED=fake` e `INTEGRATIONS_SCHEDULER_ENABLED=true`;
 * y, para `bo-desde-vacante` (change `add-job-posting-intake`), la importación de UNA vacante PEGADA ficticia
 * (`POST /api/admin/job-postings` con `text`: sin red, y idempotente porque el mismo texto
 * reimporta la misma fila); y, para `bo-integraciones-ia` (change `add-ai-foundation`), UNA corrida de la tarea de humo
 * (`POST /api/admin/ai/smoke`, solo si todavía no hay ninguna), que exige el proveedor `fake` (sin red ni clave: el script se
 * niega con el proveedor real); y, para `tc65-antes-de-publicar` (change `add-curated-profile-health`, D17), UN
 * `PATCH { filterTags }` de `ejemplo-dirigido` que le agrega el tag `cobol`, solo si todavía no lo tiene; y, para `tc69-propuesta`
 * (change `add-ai-translation-assist`, D19), UN `POST /api/admin/translations/proposals` al pulsar **Proponer** (exige el proveedor `fake`:
 * sin red ni clave; `tc69-costo` no escribe nada y no pulsa **Proponer**). El script no
 * hace ningún otro POST, PATCH ni DELETE, y
 * nunca escribe una contraseña real en un campo: la captura del error de credenciales usa un
 * email inexistente y un valor de relleno que no pertenece a nadie, y la de Cuenta (`bo-cuenta`)
 * solo valores de relleno que la validación del cliente rechaza sin enviar nada. Los errores de validación
 * se provocan con *Guardar* sobre un formulario vacío (valida en el cliente) y los avisos de
 * cambios sin guardar se abren y se cierran con *Cancelar*.
 */
import { readFileSync, mkdirSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
import { describeViolations, watchCsp } from './lib/csp-violations.mjs';
import { chromeFlags, findChrome } from './lib/web-quality.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const OUT_DIR = join(here, '../../docs/manual');
const EXAMPLE = join(here, '../../docs/examples/cv-data.example.json');

const args = process.argv.slice(2);
const base = (args.find((a) => !a.startsWith('--')) ?? 'http://localhost:5173').replace(/\/+$/, '');
const onlyFlag = args.indexOf('--only');
const only = onlyFlag >= 0 ? new Set(args[onlyFlag + 1].split(',')) : null;

const VIEWPORTS = {
  desktop: { width: 1280, height: 800, deviceScaleFactor: 1 },
  mobile: { width: 390, height: 844, deviceScaleFactor: 1, isMobile: true, hasTouch: true },
  // Teléfono de 375 × 812 (TC-73): el ancho de la auditoría de accesibilidad.
  mobile375: { width: 375, height: 812, deviceScaleFactor: 1, isMobile: true, hasTouch: true },
  // Zoom del navegador al 200 % en una ventana de 1280 × 800: 640 × 400 px CSS a densidad 2 (TC-72).
  zoom200: { width: 640, height: 400, deviceScaleFactor: 2 },
};
const JPEG_QUALITY = 78;
const MAX_BYTES = 150 * 1024;
/** Token del perfil protegido del ejemplo (documentado en docs/DATA-POPULATION.md). */
const EXAMPLE_TOKEN = 'ejemplo-token-2026';

// ── Manifiesto ────────────────────────────────────────────────────────────────
// `ruta`: se abre tal cual (`{id:slug}` se reemplaza por el id del perfil curado).
// `sesion`: requiere el panel abierto. `pasos`: acciones sin escritura. `recorte`: selector CSS
// o `{ fullPage: true }`. `viewport`: escritorio por defecto.
const L = '?lang=es';
const MANIFEST = [
  // El dashboard va primero: las cargas públicas siguientes registran visitas.
  // `calidad` 70: con la jerarquía nueva la página completa pasa de 150 KB con la calidad por defecto (change `restyle-admin-shell-and-components`).
  { id: 'tc18-dashboard', ruta: '/admin', sesion: true, esperar: 'Por origen', recorte: { fullPage: true }, calidad: 70 },
  // Panel con el tema claro (change `restyle-admin-shell-and-components`, TC-70): la cookie `admin_theme=light`
  // se pone antes de cargar. Todas las demás capturas del panel salen con `admin_theme=dark`. Solo lectura.
  {
    id: 'tc70-panel-claro',
    ruta: '/admin',
    sesion: true,
    temaPanel: 'light',
    esperar: 'Por origen',
    recorte: { altoMax: 800 },
  },
  // El customizador con un Texto ilegible y su insignia «Bajo» (TC-70, D8): el color se escribe en un borrador del
  // cliente; no se pulsa Guardar, así que no se escribe nada.
  {
    id: 'tc70-contraste-customizador',
    ruta: '/admin/perfiles/{id:ejemplo-backend}?tab=diseno',
    sesion: true,
    esperar: 'Tema base',
    pasos: [
      ['borrarYEscribir', '#color-text', '#0a0e1a'],
      ['esperarTexto', 'Bajo'],
      ['verSeccion', '#color-text'],
      ['esperar', 500],
    ],
  },
  // El Dashboard a 375 px con «Por enlace» apilada: cada fila es un bloque con el rótulo de sus columnas (change
  // `relook-components`, TC-73). Solo lectura, antes de las cargas públicas.
  {
    id: 'tc73-tabla-apilada',
    ruta: '/admin',
    sesion: true,
    viewport: 'mobile375',
    esperar: 'Por origen',
    pasos: [['verSeccion', '#por-enlace'], ['esperar', 500]],
    recorte: '#por-enlace',
  },
  // Dashboard de un solo perfil y bloque «Actividad» (change `add-dashboard-profile-filter`, TC-66): solo lectura,
  // con las visitas que el ejemplo siembra en los últimos días. Van antes de las cargas públicas.
  {
    id: 'tc66-dashboard-perfil',
    ruta: '/admin?perfil={id:ejemplo-backend}',
    sesion: true,
    esperar: 'Mostrando solo',
    pasos: [['esperarTexto', 'Por origen'], ['esperar', 400]],
    recorte: { fullPage: true },
  },
  {
    id: 'tc66-actividad',
    ruta: '/admin/perfiles/{id:ejemplo-backend}?tab=publicacion',
    sesion: true,
    esperar: 'Actividad',
    pasos: [['esperarTexto', 'visitas de personas'], ['verSeccion', '#actividad-30-dias'], ['esperar', 500]],
  },
  { id: 'tc11-login', ruta: '/admin/login', limpio: true },
  {
    id: 'tc11-login-error',
    ruta: '/admin/login',
    limpio: true,
    pasos: [
      ['type', 'input[type="email"]', 'nadie@example.com'],
      ['type', 'input[type="password"]', 'relleno-que-no-es-de-nadie'],
      ['click', 'button[type="submit"]'],
      ['esperarTexto', 'Email o contraseña incorrectos'],
    ],
  },
  { id: 'tc01-home-es', ruta: `/${L}` },
  { id: 'tc02-home-en', ruta: '/?lang=en' },
  { id: 'tc03-perfil-curado', ruta: `/ejemplo-backend${L}` },
  {
    id: 'tc04-tema-layout',
    ruta: `/ejemplo-backend${L}&theme=corporate&layout=sidebar`,
  },
  {
    id: 'tc05-menu-perfiles',
    ruta: `/${L}`,
    pasos: [['click', 'aria/Perfiles[role="button"]'], ['esperar', 700]],
  },
  { id: 'tc06-token-form', ruta: `/ejemplo-protegido${L}` },
  { id: 'tc07-token-resuelto', ruta: `/ejemplo-protegido${L}&token=${EXAMPLE_TOKEN}` },
  { id: 'tc08-404', ruta: `/ejemplo-borrador${L}` },
  { id: 'tc09-movil', ruta: `/ejemplo-backend${L}`, viewport: 'mobile' },
  { id: 'tc24-alias', ruta: `/ejemplo-nombre-anterior${L}` },
  { id: 'tc31-imprimir', ruta: `/ejemplo-backend${L}`, impresion: true, recorte: { fullPage: true } },
  {
    id: 'tc33-foco',
    ruta: `/ejemplo-backend${L}`,
    pasos: [['tecla', 'Tab'], ['esperar', 400]],
  },
  { id: 'tc34-acento', ruta: `/ejemplo-backend${L}&theme=modern-light` },
  // Formulario de token de un perfil PROTEGIDO con un tema claro: el contorno del campo se ve (TC-71).
  { id: 'tc71-campos-visibles', ruta: `/ejemplo-protegido${L}&theme=modern-light` },
  // El hero con el zoom del navegador al 200 %: la escala fluida crece sin recortes ni desplazamiento horizontal (TC-72).
  { id: 'tc72-zoom-200', ruta: `/ejemplo-backend${L}`, viewport: 'zoom200' },
  { id: 'tc35-movil-hero', ruta: `/ejemplo-backend${L}`, viewport: 'mobile' },
  { id: 'tc36-ejemplo-home', ruta: `/${L}`, recorte: { fullPage: true, altoMax: 1700 } },
  {
    // La sección Repositorios destacados de la home (chunk diferido, dos tarjetas).
    id: 'tc50-seccion-publica',
    ruta: `/${L}`,
    pasos: [['verSeccion', '#repositories'], ['esperar', 800], ['esperarTexto', 'Repositorios destacados'], ['esperar', 400]],
  },
  // ── Panel ──
  { id: 'tc12a-perfiles-lista', ruta: '/admin/perfiles', sesion: true, esperar: 'ejemplo-backend' },
  { id: 'tc12b-identidad', ruta: '/admin/perfiles/{id:ejemplo-backend}', sesion: true, esperar: 'Slug' },
  {
    id: 'tc13-seleccion',
    ruta: '/admin/perfiles/{id:ejemplo-overrides}',
    sesion: true,
    esperar: 'Slug',
    pasos: [['click', 'aria/Selección[role="tab"]'], ['esperar', 900]],
  },
  {
    // Change add-builder-skill-project-overrides: Skills (Kotlin excluida, «1 excluida» en su
    // categoría) y Proyectos (con el oculto marcado) de ejemplo-overrides, con los overrides del seed.
    id: 'tc43-overrides',
    ruta: '/admin/perfiles/{id:ejemplo-overrides}',
    sesion: true,
    esperar: 'Slug',
    pasos: [
      ['click', 'aria/Selección[role="tab"]'],
      ['esperar', 900],
      ['verSeccion', '[role="region"][aria-label="Skills"]'],
      ['esperar', 500],
    ],
  },
  {
    id: 'tc14-secciones',
    ruta: '/admin/perfiles/{id:ejemplo-secciones}',
    sesion: true,
    esperar: 'Slug',
    pasos: [['click', 'aria/Diseño[role="tab"]'], ['esperar', 900]],
  },
  {
    id: 'tc15-tema',
    ruta: '/admin/perfiles/{id:ejemplo-backend}',
    sesion: true,
    esperar: 'Slug',
    pasos: [['click', 'aria/Diseño[role="tab"]'], ['esperar', 900]],
  },
  {
    id: 'bo-constructor-diseno',
    ruta: '/admin/perfiles/{id:ejemplo-secciones}',
    sesion: true,
    esperar: 'Slug',
    pasos: [['click', 'aria/Diseño[role="tab"]'], ['esperar', 900]],
    recorte: { fullPage: true },
  },
  {
    id: 'tc16-publicacion',
    ruta: '/admin/perfiles/{id:ejemplo-protegido}',
    sesion: true,
    esperar: 'Slug',
    pasos: [['click', 'aria/Publicación[role="tab"]'], ['esperar', 700]],
  },
  {
    id: 'tc41-enlaces',
    ruta: '/admin/perfiles/{id:ejemplo-backend}',
    sesion: true,
    esperar: 'Slug',
    preparar: 'enlace-de-ejemplo',
    pasos: [
      ['click', 'aria/Publicación[role="tab"]'],
      ['esperarTexto', 'Cobalto — Laura, RR. HH.'],
      ['verEnlaces'],
      ['esperar', 600],
    ],
  },
  {
    id: 'tc17-preview-en',
    ruta: '/admin/perfiles/{id:ejemplo-backend}',
    sesion: true,
    esperar: 'Slug',
    pasos: [
      ['type', '#slug', 'ejemplo-backend-vacante'],
      ['click', '[aria-label="Idioma de la vista previa"] [role="tab"]:nth-child(2)'],
      ['esperar', 1500],
    ],
  },
  {
    id: 'tc22-archivado',
    ruta: '/admin/perfiles/{id:ejemplo-archivado}',
    sesion: true,
    esperar: 'Slug',
    pasos: [['click', 'aria/Publicación[role="tab"]'], ['esperar', 700]],
  },
  {
    id: 'tc23-dirigido',
    ruta: '/admin/perfiles/{id:ejemplo-dirigido}',
    sesion: true,
    esperar: 'Slug',
    pasos: [['click', 'aria/Publicación[role="tab"]'], ['esperar', 700]],
  },
  {
    id: 'tc21-duplicar',
    ruta: '/admin/perfiles',
    sesion: true,
    esperar: 'ejemplo-backend',
    pasos: [
      ['click', 'aria/Más acciones de ejemplo-backend'],
      ['click', 'aria/Duplicar[role="menuitem"]'],
      ['esperarTexto', 'Duplicar perfil curado'],
      ['esperar', 500],
    ],
  },
  {
    id: 'tc32-faltantes',
    ruta: '/admin/perfiles/{id:ejemplo-borrador}',
    sesion: true,
    esperar: 'Slug',
    pasos: [
      ['click', 'aria/Publicación[role="tab"]'],
      ['click', '[aria-label="Idioma de la vista previa"] [role="tab"]:nth-child(2)'],
      ['esperarTexto', 'Falta 1 traducción en EN'],
      ['esperar', 600],
    ],  },
  // Traducción asistida (change `add-ai-translation-assist`, TC-69): el diálogo con el costo estimado antes de pedir
  // nada (sin escribir) y, después de **Proponer**, la propuesta de `ejemplo-borrador` (la muestra 2 pierde la cifra 404 y gana la 1). Exigen la
  // API con `AI_ENABLED=true` y `AI_PROVIDER=fake`.
  {
    id: 'tc69-costo',
    ruta: '/admin/perfiles/{id:ejemplo-borrador}',
    sesion: true,
    preparar: 'ia-fake',
    esperar: 'Slug',
    pasos: [
      ['click', 'aria/Publicación[role="tab"]'],
      ['click', '[aria-label="Idioma de la vista previa"] [role="tab"]:nth-child(2)'],
      ['esperarTexto', 'Falta 1 traducción en EN'],
      ['click', 'aria/Proponer traducción[role="button"]'],
      ['esperarTexto', 'por 2 muestras', 'Sin costo'],
      ['esperar', 600],
    ],
  },
  {
    id: 'tc69-propuesta',
    ruta: '/admin/perfiles/{id:ejemplo-borrador}',
    sesion: true,
    preparar: 'ia-fake',
    esperar: 'Slug',
    pasos: [
      ['click', 'aria/Publicación[role="tab"]'],
      ['click', '[aria-label="Idioma de la vista previa"] [role="tab"]:nth-child(2)'],
      ['esperarTexto', 'Falta 1 traducción en EN'],
      ['click', 'aria/Proponer traducción[role="button"]'],
      ['esperarTexto', 'por 2 muestras', 'Sin costo'],
      ['click', 'aria/Proponer[role="button"]'],
      ['esperarTexto', 'Aplicar: Perfil curado · Descripción'],
      ['esperar', 600],
    ],
  },
  {
    // Change add-builder-action-bar-and-preview-modes (D11): modos Móvil e Impresión de la vista previa.
    id: 'tc58-vista-movil',
    ruta: '/admin/perfiles/{id:ejemplo-backend}?vista=movil',
    sesion: true,
    esperar: 'Slug',
    pasos: [['esperarMarco', 'Alex Rivera'], ['esperar', 600]],
  },
  {
    id: 'tc58-vista-impresion',
    ruta: '/admin/perfiles/{id:ejemplo-backend}?vista=impresion&papel=a4',
    sesion: true,
    esperar: 'Slug',
    pasos: [['esperarTexto', 'Fin de la página 1'], ['esperar', 500]],
  },
  {
    // Change add-admin-session-reauth (D10 y D11): la franja de sesión por vencer y el diálogo de reautenticación.
    // `interceptarMe` responde `GET /api/auth/me` con `expiresAt` en ahora + 4 min (el resto va a la API) y exige
    // que no salga ningún `POST /api/auth/login`: el diálogo se abre, pero nunca se envía.
    id: 'tc59-sesion-por-vencer',
    ruta: '/admin/perfiles/{id:ejemplo-backend}',
    sesion: true,
    interceptarMe: true,
    esperar: 'Slug',
    pasos: [['esperarTexto', 'Tu sesión vence a las'], ['esperar', 500]],
  },
  {
    id: 'tc59-reautenticar',
    ruta: '/admin/perfiles/{id:ejemplo-backend}',
    sesion: true,
    interceptarMe: true,
    esperar: 'Slug',
    pasos: [
      ['esperarTexto', 'Tu sesión vence a las'],
      ['click', 'aria/Renovar sesión[role="button"]'],
      ['esperarTexto', 'Renovar la sesión'],
      ['esperar', 700],
    ],
  },
  { id: 'tc19a-experiencias', ruta: '/admin/experiencias', sesion: true, esperar: 'Cobalto Ejemplo' },
  {
    id: 'tc19b-formulario',
    ruta: '/admin/experiencias',
    sesion: true,
    esperar: 'Cobalto Ejemplo',
    pasos: [['click', 'aria/Editar Cobalto Ejemplo'], ['esperarTexto', 'Logros (en)'], ['esperar', 500]],
  },
  {
    id: 'bo-experiencia-errores',
    ruta: '/admin/experiencias',
    sesion: true,
    esperar: 'Cobalto Ejemplo',
    pasos: [
      ['click', 'aria/Nueva experiencia[role="button"]'],
      ['esperarTexto', 'Logros (en)'],
      ['click', 'aria/Guardar[role="button"]'],
      ['esperar', 600],
    ],
  },
  { id: 'tc20-skills', ruta: '/admin/skills', sesion: true, esperar: 'Spring Boot' },
  // Revisión del CV (change `add-cv-consistency-rules`, B16 y TC-47): solo lectura, sobre el ejemplo.
  { id: 'bo-revision', ruta: '/admin/revision', sesion: true, esperar: 'Sugerencias' },
  // Cuenta (change `add-admin-password-change`): el formulario con «Las contraseñas no coinciden».
  // Valores de relleno que no pertenecen a nadie; la validación es del cliente y no sale ninguna
  // petición (no se pulsa nada que envíe: el error aparece al salir del último campo).
  {
    id: 'bo-cuenta',
    ruta: '/admin/cuenta',
    sesion: true,
    esperar: 'Cambiar contraseña',
    pasos: [
      ['type', '#current-password', 'relleno-actual-sin-uso'],
      ['type', '#new-password', 'relleno-nueva-sin-uso-1'],
      ['type', '#confirm-password', 'relleno-nueva-sin-uso-2'],
      ['click', 'aria/Nueva contraseña'],
      ['esperarTexto', 'Las contraseñas no coinciden'],
      ['esperar', 400],
    ],
  },
  // Integraciones (change `add-integrations-foundation`, B18 y TC-49): la tarjeta del proveedor
  // `fake` con una corrida exitosa. Sin ítem en la barra (D25): se abre por su URL.
  {
    id: 'bo-integraciones',
    ruta: '/admin/integraciones',
    sesion: true,
    esperar: 'Sincronizar ahora',
    preparar: 'integracion-de-ejemplo',
    pasos: [['esperarTexto', 'Exitosa'], ['esperar', 500]],
  },
  {
    id: 'bo-skills-dialogo',
    ruta: '/admin/skills',
    sesion: true,
    esperar: 'Spring Boot',
    // El diálogo trae el selector Categoría (change `fix-admin-quick-frictions`): se espera su descripción.
    pasos: [['click', 'aria/Editar Spring Boot'], ['esperarTexto', 'La categoría decide en qué tarjeta se muestra'], ['esperar', 500]],
  },
  // Dirección del panel que no es ninguna pantalla (change `fix-admin-quick-frictions`, TC-55).
  { id: 'tc55-pantalla-inexistente', ruta: '/admin/no-existe', sesion: true, esperar: 'Esta pantalla no existe' },
  // Confirmación destructiva abierta (change `add-admin-ui-kit`, TC-56): nunca pulsa «Borrar».
  {
    id: 'tc56-confirmar-borrado',
    ruta: '/admin/experiencias',
    sesion: true,
    esperar: 'Cobalto Ejemplo',
    // Con el menú «Más» y el bloque de impacto ya calculado (change `add-safe-delete-with-impact`).
    pasos: [
      ['click', 'aria/Más acciones de Cobalto Ejemplo'],
      ['click', 'aria/Borrar[role="menuitem"]'],
      ['esperarTexto', 'Borrar experiencia'],
      ['esperarTexto', 'También deja de verse donde entraba por sus tags'],
      ['esperar', 500],
    ],
  },
  // Menú «Más» de una fila de Perfiles abierto (change `add-safe-delete-with-impact`, TC-61). Sin escrituras.
  {
    id: 'tc61-menu-mas',
    ruta: '/admin/perfiles',
    sesion: true,
    esperar: 'ejemplo-backend',
    pasos: [
      ['click', 'aria/Más acciones de ejemplo-backend'],
      ['esperarTexto', 'Duplicar'],
      ['esperar', 500],
    ],
  },
  // Borrado de un proyecto incluido a mano, con el impacto y «Ocultar en su lugar»; nunca confirma (TC-61).
  {
    id: 'tc61-borrar-con-impacto',
    ruta: '/admin/proyectos',
    sesion: true,
    esperar: 'Herramienta Interna de Métricas',
    pasos: [
      ['click', 'aria/Más acciones de Herramienta Interna de Métricas'],
      ['click', 'aria/Borrar[role="menuitem"]'],
      ['esperarTexto', 'incluye este proyecto a mano'],
      ['esperar', 500],
    ],
  },
  // Registrar postulación (change `add-application-from-job-posting`, TC-62): el diálogo precargado desde
  // `?nueva=1&perfil=` con la casilla «Crear enlace de seguimiento» marcada; nunca pulsa «Registrar».
  {
    id: 'tc62-registrar-postulacion',
    ruta: '/admin/postulaciones?nueva=1&perfil={id:ejemplo-backend}',
    sesion: true,
    esperar: 'Nueva postulación',
    pasos: [['esperarTexto', 'Crear enlace de seguimiento'], ['esperar', 500]],
  },
  // Perfiles agrupados por tipo de rol (change `add-admin-list-toolbar`, TC-57). Sin escrituras.
  { id: 'tc57-perfiles-agrupados', ruta: '/admin/perfiles?agrupar=rol', sesion: true, esperar: 'Backend' },
  { id: 'tc25-portada', ruta: '/admin/portada', sesion: true, esperar: 'Identidad y contacto' },
  {
    id: 'bo-portada-idioma',
    ruta: '/admin/portada',
    sesion: true,
    esperar: 'Identidad y contacto',
    pasos: [['click', 'aria/Editar Inglés'], ['esperarTexto', 'Nivel'], ['esperar', 500]],
  },
  { id: 'tc26-formacion', ruta: '/admin/formacion', sesion: true, esperar: 'Universidad Ejemplo' },
  {
    // Change add-inline-visibility-and-reorder (D12): el modo mover abierto en una certificación; nunca se guarda.
    id: 'tc60-mover-item',
    ruta: '/admin/formacion',
    sesion: true,
    esperar: 'Universidad Ejemplo',
    pasos: [
      ['click', 'aria/Mover Arquitecto de Soluciones en la Nube'],
      ['tecla', 'ArrowDown'],
      ['esperarTexto', 'posición 2 de'],
      ['esperar', 500],
    ],
  },
  {
    id: 'bo-formacion-certificacion',
    ruta: '/admin/formacion',
    sesion: true,
    esperar: 'Universidad Ejemplo',
    pasos: [
      ['click', 'aria/Nueva certificación[role="button"]'],
      ['esperarTexto', 'Emisor'],
      ['type', '#certification-year', '20x'],
      ['type', '#certification-verification-url', 'http://example.org/credenciales/1'],
      ['click', 'aria/Guardar[role="button"]'],
      ['esperar', 600],
    ],
  },
  // TC-42 (change `add-certification-verification`): la sección pública con «Ver credencial»
  // (primera certificación del ejemplo) y «Vencida» (segunda). Sin escrituras.
  {
    id: 'tc42-credencial',
    ruta: `/${L}`,
    pasos: [['verSeccion', '#certifications'], ['esperar', 700]],
    recorte: { fullPage: false },
  },
  // Postulaciones (change `add-application-tracking`, D14): la lista con el filtro `Todas` y las
  // tres postulaciones ficticias que el script crea de forma idempotente al abrir la sesión.
  {
    id: 'bo-postulaciones',
    ruta: '/admin/postulaciones?estado=todas',
    sesion: true,
    esperar: 'Atlas Demo',
    pasos: [['esperarTexto', 'Sin abrir'], ['esperar', 500]],
  },
  // Seguimiento de postulaciones (change `add-application-follow-up`, TC-63): el filtro «Para hoy» con
  // el bloque «Para hacer hoy»; *Atlas Demo* queda con la próxima acción del día de la captura.
  {
    id: 'tc63-para-hacer-hoy',
    ruta: '/admin/postulaciones?seguimiento=hoy',
    sesion: true,
    esperar: 'Para hacer hoy',
    pasos: [['esperarTexto', 'Atlas Demo'], ['esperar', 500]],
  },
  // Versión enviada (change `add-sent-profile-snapshot`, TC-68): el diálogo de *Atlas Demo* sin cambios desde el envío.
  // Abre Editar y luego «Ver qué cambió»; nunca guarda.
  {
    id: 'tc68-version-enviada',
    ruta: '/admin/postulaciones?estado=todas',
    sesion: true,
    esperar: 'Atlas Demo',
    pasos: [
      ['click', 'aria/Editar Atlas Demo'],
      ['esperarTexto', 'Ver qué cambió'],
      ['click', 'aria/Ver qué cambió[role="button"]'],
      ['esperarTexto', 'No cambió nada desde que lo enviaste.'],
      ['esperar', 500],
    ],
  },
  // Autocompletado de tags (change `add-tag-autocomplete`, TC-64): el diálogo de una experiencia con «Jav»
  // escrito en Tags y la lista abierta, y con «kafka-streams» y la opción de tag nuevo. Nunca guarda.
  {
    id: 'tc64-tags-sugerencias',
    ruta: '/admin/experiencias',
    sesion: true,
    esperar: 'Cobalto Ejemplo',
    pasos: [
      ['click', 'aria/Nueva experiencia[role="button"]'],
      ['esperarTexto', 'Logros (en)'],
      ['esperar', 1500],
      ['type', '[role="dialog"] input[role="combobox"]', 'Jav'],
      ['esperar', 800],
    ],
  },
  {
    id: 'tc64-tag-nuevo',
    ruta: '/admin/experiencias',
    sesion: true,
    esperar: 'Cobalto Ejemplo',
    pasos: [
      ['click', 'aria/Nueva experiencia[role="button"]'],
      ['esperarTexto', 'Logros (en)'],
      ['esperar', 1500],
      ['type', '[role="dialog"] input[role="combobox"]', 'kafka-streams'],
      ['esperarTexto', 'tag nuevo: no lo usa ningún perfil'],
      ['esperar', 500],
    ],
  },
  // Salud del perfil (change `add-curated-profile-health`, TC-65): la pestaña Publicación de `ejemplo-dirigido` con
  // el bloque «Antes de publicar» y el hallazgo del tag `cobol`, que el script agrega con un solo PATCH si falta.
  {
    id: 'tc65-antes-de-publicar',
    ruta: '/admin/perfiles/{id:ejemplo-dirigido}?tab=publicacion',
    sesion: true,
    preparar: 'tag-sin-coincidencias',
    esperar: 'Antes de publicar',
    pasos: [
      ['esperarTexto', 'no coincide con ninguna experiencia'],
      ['verSeccion', '#antes-de-publicar'],
      ['esperar', 500],
    ],
  },
  // Crear desde una vacante (change `add-job-posting-intake`, B17 y TC-51): el análisis de la
  // vacante pegada ficticia que el script importa de forma idempotente (sin red).
  {
    id: 'bo-desde-vacante',
    ruta: '/admin/perfiles/desde-vacante',
    sesion: true,
    esperar: 'Analizar vacante',
    pasos: [
      ['click', 'aria/Abrir Ingeniero Backend Senior (vacante de ejemplo)[role="button"]'],
      ['esperarTexto', 'requisitos detectados'],
      ['esperarTexto', 'Punto de partida'],
      ['esperarTexto', 'Comparte'],
      ['esperar', 600],
    ],
    recorte: { fullPage: true, altoMax: 1500 },
  },
  { id: 'tc27-proyectos', ruta: '/admin/proyectos', sesion: true, esperar: 'Plataforma de Reservas' },
  {
    // Change add-featured-repositories: el bloque Repositorios destacados de /admin/proyectos.
    id: 'tc50-repositorios',
    ruta: '/admin/proyectos',
    sesion: true,
    esperar: 'experimento-oculto',
    pasos: [['verSeccion', 'section[aria-label="Repositorios destacados"]'], ['esperar', 500]],
  },
  {
    // La URL que no es de GitHub se rechaza en el cliente: no se envía nada.
    id: 'tc50-repositorio-dialogo',
    ruta: '/admin/proyectos',
    sesion: true,
    esperar: 'experimento-oculto',
    pasos: [
      ['click', 'aria/Nuevo repositorio'],
      ['esperarTexto', 'URL de GitHub'],
      ['borrarYEscribir', '#repository-url', 'https://gitlab.com/a/b'],
      ['borrarYEscribir', '#repository-name', 'repo-de-prueba'],
      ['click', 'aria/Guardar[role="button"]'],
      ['esperarTexto', 'La URL tiene que ser'],
      ['esperar', 500],
    ],
  },
  // Evidencia de GitHub (change `add-github-code-evidence`, B7, B18 y TC-52). Sin escrituras: exigen
  // que ANTES se haya sincronizado el proveedor `github` con `GITHUB_TRANSPORT=fixture` contra la base
  // de ejemplo (`npm run integrations:sync -- --provider github`); `tc52-token-vencido` y
  // `bo-integraciones-github-fallida` exigen además que la última corrida haya quedado `DEAD` (credencial
  // `fixture-invalid-token`). Se generan con `--only`: el resto del manual se conserva tal cual.
  {
    id: 'tc52-tarjeta',
    ruta: `/${L}`,
    pasos: [
      ['verSeccion', '#repositories'],
      ['esperarTexto', 'Verificado en GitHub el'],
      ['esperar', 500],
    ],
  },
  {
    id: 'tc52-panel',
    ruta: '/admin/proyectos',
    sesion: true,
    esperar: 'experimento-oculto',
    pasos: [
      ['esperarTexto', 'Verificado el'],
      ['verSeccion', 'section[aria-label="Repositorios destacados"]'],
      ['esperar', 500],
    ],
  },
  {
    id: 'tc52-token-vencido',
    ruta: '/admin/proyectos',
    sesion: true,
    esperar: 'experimento-oculto',
    pasos: [
      ['esperarTexto', 'La última sincronización con GitHub falló'],
      ['verSeccion', 'section[aria-label="Repositorios destacados"]'],
      ['esperar', 500],
    ],
  },
  {
    id: 'bo-integraciones-github',
    ruta: '/admin/integraciones',
    sesion: true,
    esperar: 'Sincronizar ahora',
    pasos: [
      ['esperarTexto', 'Exitosa'],
      ['verSeccion', 'section[aria-labelledby="integration-github"]'],
      ['esperar', 500],
    ],
  },
  {
    id: 'bo-integraciones-github-fallida',
    ruta: '/admin/integraciones',
    sesion: true,
    esperar: 'Sincronizar ahora',
    pasos: [
      ['esperarTexto', 'Fallida (no se reintenta)'],
      ['verSeccion', 'section[aria-labelledby="integration-github"]'],
      ['esperar', 500],
    ],
  },
  // Inteligencia artificial (change `add-ai-foundation`, B18 y TC-54). Se generan con `--only` contra una API con
  // `AI_ENABLED=true` y `AI_PROVIDER=fake` (sin red ni clave). `bo-integraciones-ia` crea UNA corrida de humo si todavía
  // no hay ninguna; `tc54-tope` exige la API arrancada con `AI_MONTHLY_BUDGET_USD=0`.
  {
    id: 'bo-integraciones-ia',
    ruta: '/admin/integraciones',
    sesion: true,
    esperar: 'Inteligencia artificial',
    preparar: 'ia-de-ejemplo',
    pasos: [
      ['esperarTexto', 'Exitosa'],
      ['verSeccion', 'section[aria-labelledby="ai-usage-heading"]'],
      ['esperar', 500],
    ],
  },
  {
    id: 'tc54-tope',
    ruta: '/admin/integraciones',
    sesion: true,
    esperar: 'Inteligencia artificial',
    pasos: [
      ['esperarTexto', 'Se alcanzó el tope de IA del mes'],
      ['verSeccion', 'section[aria-labelledby="ai-usage-heading"]'],
      ['esperar', 500],
    ],
  },
  {
    id: 'bo-enlace-stats',
    ruta: '/admin/proyectos',
    sesion: true,
    esperar: 'Plataforma de Reservas',
    pasos: [
      ['click', 'aria/Editar enlace Código y proyectos abiertos'],
      ['esperarTexto', 'Estadísticas (JSON)'],
      ['borrarYEscribir', '#link-stats', '{ no es json'],
      ['click', 'aria/Guardar[role="button"]'],
      ['esperar', 600],
    ],
  },
  {
    id: 'tc28-constructor-con-cambios',
    ruta: '/admin/perfiles/{id:ejemplo-backend}',
    sesion: true,
    esperar: 'Slug',
    pasos: [
      ['type', '#slug', 'ejemplo-backend-vacante'],
      ['click', 'aria/Skills[role="link"]'],
      ['esperarTexto', 'cambios sin guardar'],
      ['esperar', 500],
    ],
  },
  {
    id: 'tc29-portada-con-cambios',
    ruta: '/admin/portada',
    sesion: true,
    esperar: 'Identidad y contacto',
    pasos: [
      ['type', '#fullName', 'Alex Rivera Duarte x'],
      ['click', 'aria/Skills[role="link"]'],
      ['esperarTexto', 'cambios sin guardar'],
      ['esperar', 500],
    ],
  },
  {
    id: 'tc30-dialogo-con-cambios',
    ruta: '/admin/experiencias',
    sesion: true,
    esperar: 'Cobalto Ejemplo',
    pasos: [
      ['click', 'aria/Editar Cobalto Ejemplo'],
      ['esperarTexto', 'Logros (en)'],
      ['type', '#company', ' '],
      ['click', 'aria/Cancelar[role="button"]'],
      ['esperarTexto', 'cambios sin guardar'],
      ['esperar', 500],
    ],
  },
];

// ── Utilidades ────────────────────────────────────────────────────────────────
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function fail(code, message) {
  console.error(message);
  process.exit(code);
}

// Guarda 1: base descartable. Las cargas públicas registran visitas (ProfileView).
if (process.env.MANUAL_CAPTURE_DISPOSABLE_DB !== '1') {
  fail(
    2,
    [
      'manual:capture se niega a correr: cada página pública que abre registra una visita en la base.',
      'Definí MANUAL_CAPTURE_DISPOSABLE_DB=1 solo si la API apunta a la BASE DE EJEMPLO descartable',
      '(npm run seed:example sobre portfolio_example), nunca a la base del owner.',
    ].join('\n'),
  );
}

// Guarda 2: la API sirve el archivo de ejemplo, antes de abrir ninguna página.
const exampleName = JSON.parse(readFileSync(EXAMPLE, 'utf8')).profile.fullName;
let servedName;
try {
  const response = await fetch(`${base}/api/profile`);
  servedName = response.ok ? (await response.json()).fullName : `(HTTP ${response.status})`;
} catch (error) {
  fail(2, `No pude consultar ${base}/api/profile: ${error.message}`);
}
if (servedName !== exampleName) {
  fail(
    2,
    [
      `La API de ${base} sirve el perfil "${servedName}", no el del archivo de ejemplo ("${exampleName}").`,
      'No se abrió ninguna página ni se registró ninguna visita.',
    ].join('\n'),
  );
}

const adminEmail = process.env.MANUAL_CAPTURE_ADMIN_EMAIL;
const adminPassword = process.env.MANUAL_CAPTURE_ADMIN_PASSWORD;
const selected = MANIFEST.filter((entry) => !only || only.has(entry.id));
if (only) {
  const unknown = [...only].filter((id) => !MANIFEST.some((entry) => entry.id === id));
  if (unknown.length > 0) fail(1, `Ids que no están en el manifiesto: ${unknown.join(', ')}`);
}
if (selected.some((entry) => entry.sesion) && (!adminEmail || !adminPassword)) {
  fail(
    1,
    'Las capturas del panel necesitan MANUAL_CAPTURE_ADMIN_EMAIL y MANUAL_CAPTURE_ADMIN_PASSWORD (administrador de prueba de la base de ejemplo).',
  );
}

mkdirSync(OUT_DIR, { recursive: true });
const browser = await puppeteer.launch({
  executablePath: findChrome(),
  args: chromeFlags(),
  headless: true,
});

/** Contexto con la sesión del panel: se abre una sola vez (el login tiene límite de peticiones). */
let adminContext = null;

/** Una página nueva por captura, con movimiento reducido. Las públicas van en un contexto limpio. */
async function openPage(entry) {
  let context;
  if (entry.sesion) {
    adminContext ??= await browser.createBrowserContext();
    context = adminContext;
  } else {
    context = await browser.createBrowserContext();
  }
  const page = await context.newPage();
  // Vigilante de CSP (D7 de `enforce-strict-site-csp`): lo junta `capture` al terminar cada entrada.
  page.csp = await watchCsp(page, entry.id);
  // Tema del panel (change `restyle-admin-shell-and-components`, D2): las capturas del panel salen siempre con la
  // cookie `admin_theme=dark` (la de las rutas públicas no la lee) para que no dependan de `prefers-color-scheme`.
  await page.setCookie({
    name: 'admin_theme',
    value: entry.temaPanel ?? 'dark',
    url: `${base}/admin`,
    path: '/admin',
    sameSite: 'Strict',
  });
  await page.setViewport(VIEWPORTS[entry.viewport ?? 'desktop']);
  await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
  page.setDefaultTimeout(15000);
  return { page, context: entry.sesion ? null : context };
}

/**
 * D10 de `add-admin-session-reauth`: responde `GET /api/auth/me` con el cuerpo real de la sesión pero con
 * `expiresAt` en ahora + 4 min, para que aparezca la franja sin esperar; el resto de las peticiones sigue a la
 * API. Cuenta los `POST /api/auth/login` en `page.loginPosts` (la captura exige 0).
 */
async function interceptMe(page) {
  page.loginPosts = 0;
  await page.setRequestInterception(true);
  page.on('request', (request) => {
    const url = new URL(request.url());
    if (request.method() === 'POST' && url.pathname === '/api/auth/login') page.loginPosts++;
    if (request.method() !== 'GET' || url.pathname !== '/api/auth/me') {
      void request.continue().catch(() => undefined);
      return;
    }
    void (async () => {
      try {
        const cookie = (await page.cookies()).map((c) => `${c.name}=${c.value}`).join('; ');
        const real = await fetch(`${base}/api/auth/me`, { headers: { cookie } });
        if (!real.ok) return void (await request.respond({ status: real.status, body: await real.text() }));
        const body = { ...(await real.json()), expiresAt: new Date(Date.now() + 4 * 60_000).toISOString() };
        await request.respond({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });
      } catch {
        await request.continue().catch(() => undefined);
      }
    })();
  });
}

/** Abre el panel con `fetch('/api/auth/login')` desde la página: la contraseña nunca va a un campo. */
async function loginInto(page) {
  await page.goto(`${base}/admin/login`, { waitUntil: 'networkidle0' });
  const status = await page.evaluate(
    async (email, password) => {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ email, password }),
      });
      return response.status;
    },
    adminEmail,
    adminPassword,
  );
  if (status !== 200 && status !== 201) fail(1, `El login del panel respondió ${status}.`);
}

/** Ids de los perfiles curados por slug (lectura con la sesión abierta). */
async function profileIds(page) {
  const list = await page.evaluate(async () => {
    const response = await fetch('/api/admin/curated-profiles', { credentials: 'same-origin' });
    return response.json();
  });
  return Object.fromEntries(list.map((profile) => [profile.slug, profile.id]));
}

/** Etiqueta y portal del enlace de ejemplo que muestra TC-41 (el único dato que el script escribe). */
const EXAMPLE_LINK = { label: 'Cobalto — Laura, RR. HH.', portal: 'linkedin' };

/** Crea el enlace de ejemplo por la API del panel si el perfil todavía no lo tiene (idempotente). */
async function ensureExampleLink(page, profileId) {
  await page.evaluate(
    async (id, example) => {
      const url = `/api/admin/curated-profiles/${id}/share-links`;
      const links = await (await fetch(url, { credentials: 'same-origin' })).json();
      if (links.some((link) => link.label === example.label)) return;
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify(example),
      });
      if (!response.ok) throw new Error(`No pude crear el enlace de ejemplo: ${response.status}`);
    },
    profileId,
    EXAMPLE_LINK,
  );
}

/**
 * Tres postulaciones ficticias (D14), con empresas del archivo de ejemplo: una en entrevistas con
 * el enlace de ejemplo de `ejemplo-backend`, una postulada sin enlace y una rechazada. Cada una se
 * crea solo si todavía no existe una postulación con esa empresa; no hay PATCH ni DELETE.
 */
const EXAMPLE_APPLICATIONS = [
  { company: 'Cobalto Ejemplo', role: 'Backend Senior', status: 'INTERVIEWING', portal: 'linkedin', withLink: true },
  // `nextActionAt: 'hoy'` se resuelve al día local de la captura (change `add-application-follow-up`, D14).
  {
    company: 'Atlas Demo',
    role: 'Líder técnico',
    status: 'APPLIED',
    portal: 'get-on-board',
    nextActionAt: 'hoy',
    // Con perfil (change `add-sent-profile-snapshot`, D15): al crearla en `APPLIED` la API captura la versión enviada.
    withProfile: true,
  },
  { company: 'Nimbus Ejemplo', role: 'Ingeniero de plataforma', status: 'REJECTED' },
];

async function ensureExampleApplications(page, profileId) {
  await page.evaluate(
    async (id, example, applications) => {
      const json = async (path, init) => {
        const response = await fetch(path, { credentials: 'same-origin', ...init });
        if (!response.ok) throw new Error(`${init?.method ?? 'GET'} ${path}: ${response.status}`);
        return response.json();
      };
      const post = (path, body) =>
        json(path, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        });
      const pad = (value) => String(value).padStart(2, '0');
      const now = new Date();
      const today = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
      const existing = await json('/api/admin/applications');
      const links = await json(`/api/admin/curated-profiles/${id}/share-links`);
      const link =
        links.find((item) => item.label === example.label) ??
        (await post(`/api/admin/curated-profiles/${id}/share-links`, example));
      for (const { withLink, withProfile, nextActionAt, ...application } of applications) {
        const day = nextActionAt === 'hoy' ? today : nextActionAt;
        const found = existing.find((item) => item.company === application.company);
        if (found) {
          // Una *Atlas Demo* anterior al change no tiene versión enviada y la captura mostraría otra cosa:
          // se corta en lugar de escribir (recrear la base de ejemplo descartable).
          if (withProfile && !found.sentSnapshot) {
            throw new Error(
              `«${found.company}» ya existe sin versión enviada: recreá la base de ejemplo descartable y volvé a sembrarla`,
            );
          }
          // Un solo PATCH para que la imagen sea reproducible: la fecha de la captura es hoy.
          if (day && found.nextActionAt !== day) {
            await json(`/api/admin/applications/${found.id}`, {
              method: 'PATCH',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ nextActionAt: day }),
            });
          }
          continue;
        }
        await post('/api/admin/applications', {
          ...application,
          ...(day ? { nextActionAt: day } : {}),
          ...(withLink ? { curatedProfileId: id, shareLinkId: link.id } : {}),
          ...(withProfile ? { curatedProfileId: id } : {}),
        });
      }
    },
    profileId,
    EXAMPLE_LINK,
    EXAMPLE_APPLICATIONS,
  );
}

/** Tag que `tc65-antes-de-publicar` le agrega a `ejemplo-dirigido` para que el bloque tenga un hallazgo. */
const HEALTH_EXAMPLE_TAG = 'cobol';

/**
 * Para `tc65-antes-de-publicar` (change `add-curated-profile-health`, D17): UN `PATCH { filterTags }` que le suma
 * `cobol` a `ejemplo-dirigido` solo si todavía no lo tiene (idempotente). Devuelve si escribió.
 */
async function ensureExampleUnmatchedTag(page, profileId) {
  return page.evaluate(
    async (id, tag) => {
      const list = await (await fetch('/api/admin/curated-profiles', { credentials: 'same-origin' })).json();
      const profile = list.find((item) => item.id === id);
      if (!profile) throw new Error('No existe el perfil ejemplo-dirigido');
      if (profile.filterTags.includes(tag)) return false;
      const response = await fetch(`/api/admin/curated-profiles/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ filterTags: [...profile.filterTags, tag] }),
      });
      if (!response.ok) throw new Error(`PATCH curated-profiles/${id}: ${response.status}`);
      return true;
    },
    profileId,
    HEALTH_EXAMPLE_TAG,
  );
}

/**
 * La integración `fake` con una corrida exitosa (idempotente): si todavía no corrió, la encola por
 * la API del panel y espera al tick del ejecutor. Falla con un mensaje claro si la API no tiene
 * `INTEGRATIONS_ENABLED=fake` o si el scheduler está apagado (nada correría).
 */
/**
 * Para `bo-integraciones-ia` (change `add-ai-foundation`): UNA corrida de la tarea de humo con el proveedor
 * `fake` (sin red ni clave), solo si todavía no hay ninguna. Exige la API con `AI_ENABLED=true` y `AI_PROVIDER=fake`.
 */
async function ensureExampleAiRun(page) {
  const outcome = await page.evaluate(async () => {
    const usage = await (await fetch('/api/admin/ai/usage', { credentials: 'same-origin' })).json();
    if (!usage.enabled) return 'apagada';
    if (usage.provider !== 'fake') return 'proveedor-real';
    if (usage.recentRuns.length > 0) return 'listo';
    const response = await fetch('/api/admin/ai/smoke', { method: 'POST', credentials: 'same-origin' });
    return response.ok ? 'listo' : `smoke-${response.status}`;
  });
  if (outcome === 'apagada') {
    throw new Error('La API tiene la IA apagada: arrancala con AI_ENABLED=true y AI_PROVIDER=fake.');
  }
  if (outcome === 'proveedor-real') {
    throw new Error('La API usa el proveedor real: la captura solo corre con AI_PROVIDER=fake (no hace llamadas facturables).');
  }
  if (outcome !== 'listo') throw new Error(`No pude crear la corrida de humo de ejemplo: ${outcome}`);
}

/** Para `tc69-*` (change `add-ai-translation-assist`): solo lee el uso y se niega sin la IA encendida o con el proveedor real. */
async function ensureAiFake(page) {
  const outcome = await page.evaluate(async () => {
    const usage = await (await fetch('/api/admin/ai/usage', { credentials: 'same-origin' })).json();
    if (!usage.enabled) return 'apagada';
    return usage.provider === 'fake' ? 'listo' : 'proveedor-real';
  });
  if (outcome === 'apagada') {
    throw new Error('La API tiene la IA apagada: arrancala con AI_ENABLED=true y AI_PROVIDER=fake.');
  }
  if (outcome === 'proveedor-real') {
    throw new Error('La API usa el proveedor real: la captura solo corre con AI_PROVIDER=fake (no hace llamadas facturables).');
  }
}

async function ensureExampleIntegration(page) {
  const outcome = await page.evaluate(async () => {
    const json = async (path, init) => {
      const response = await fetch(path, { credentials: 'same-origin', ...init });
      if (!response.ok) throw new Error(`${init?.method ?? 'GET'} ${path}: ${response.status}`);
      return response.json();
    };
    const overview = await json('/api/admin/integrations');
    const fake = overview.providers.find((p) => p.provider === 'fake');
    if (!fake) return 'sin-fake';
    if (fake.lastRun?.outcome === 'SUCCESS') return 'listo';
    if (!overview.schedulerEnabled) return 'scheduler-apagado';
    await json('/api/admin/integrations/fake/sync', { method: 'POST' });
    for (let i = 0; i < 40; i++) {
      await new Promise((resolve) => setTimeout(resolve, 3000));
      const again = (await json('/api/admin/integrations')).providers.find((p) => p.provider === 'fake');
      if (again?.lastRun?.outcome === 'SUCCESS') return 'listo';
    }
    return 'sin-corrida';
  });
  if (outcome === 'sin-fake') {
    throw new Error('La API no tiene el proveedor fake: arrancala con INTEGRATIONS_ENABLED=fake (ver docs/MANUAL.md § 5.1).');
  }
  if (outcome === 'scheduler-apagado') {
    throw new Error('La API tiene el scheduler apagado: arrancala con INTEGRATIONS_SCHEDULER_ENABLED=true.');
  }
  if (outcome === 'sin-corrida') throw new Error('El trabajo de fake no terminó en 2 minutos.');
}

/**
 * Una vacante PEGADA ficticia (sin red: el texto no sale del servidor), con tags del archivo de
 * ejemplo. El mismo texto reimporta la misma fila (200), así que correr la captura dos veces deja
 * una sola vacante.
 */
const EXAMPLE_JOB_POSTING = {
  title: 'Ingeniero Backend Senior (vacante de ejemplo)',
  company: 'Atlas Demo',
  text: 'Ingeniero Backend Senior (vacante de ejemplo). Buscamos una persona con Java, Spring Boot y microservicios para nuestro equipo de plataforma. Se valora liderazgo, Kafka, Kubernetes, AWS y Terraform. Modalidad híbrida, tiempo completo.',
};

async function ensureExampleJobPosting(page) {
  await page.evaluate(async (example) => {
    const response = await fetch('/api/admin/job-postings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'same-origin',
      body: JSON.stringify(example),
    });
    if (!response.ok) throw new Error(`No pude importar la vacante de ejemplo: ${response.status}`);
  }, EXAMPLE_JOB_POSTING);
}

async function waitForText(page, ...candidates) {
  await page.waitForFunction(
    (texts) => texts.some((t) => document.body.innerText.includes(t)),
    {},
    candidates,
  );
}

async function settle(page) {
  await page.evaluate(async () => {
    if (document.fonts?.ready) await document.fonts.ready;
  });
  // Hoja construida y no `addStyleTag`: un `<style>` inyectado lo bloquearía la CSP estricta (D7 de `enforce-strict-site-csp`).
  await page.evaluate(() => {
    const sheet = new CSSStyleSheet();
    sheet.replaceSync('* { caret-color: transparent !important; }');
    document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
  });
  // Recorre la página para terminar las animaciones de entrada por scroll y vuelve arriba.
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await sleep(350);
  await page.evaluate(() => window.scrollTo(0, 0));
  await sleep(450);
}

async function runStep(page, step) {
  const [kind, a, b] = step;
  if (kind === 'click') {
    // Centra el elemento antes de pulsar: la barra de acciones del constructor es fija abajo y, con el elemento pegado
    // al borde, el clic caería sobre ella.
    const handle = await page.locator(a).waitHandle();
    await handle.evaluate((el) => el.scrollIntoView({ block: 'center' }));
    await handle.click();
  }
  else if (kind === 'type') await page.locator(a).fill(b);
  else if (kind === 'borrarYEscribir') await page.locator(a).fill(b);
  else if (kind === 'tecla') await page.keyboard.press(a);
  else if (kind === 'esperar') await sleep(a);
  else if (kind === 'esperarTexto') await waitForText(page, ...step.slice(1));
  else if (kind === 'esperarMarco') {
    // Espera un texto dentro del documento del `iframe` «Vista previa en móvil».
    await page.waitForFunction(
      (text) =>
        document.querySelector('iframe[title="Vista previa en móvil"]')?.contentDocument?.body
          ?.innerText.includes(text),
      {},
      a,
    );
  }
  else if (kind === 'verEnlaces') {
    // Desplaza hasta el bloque de enlaces de seguimiento para que entre en la captura.
    await page.evaluate(() => {
      document.querySelector('#enlaces-seguimiento')?.scrollIntoView({ block: 'start' });
    });
  } else if (kind === 'verSeccion') {
    // Desplaza hasta la sección indicada (selector CSS) para que entre en la captura.
    await page.evaluate((selector) => {
      document.querySelector(selector)?.scrollIntoView({ block: 'center' });
    }, a);
  } else if (kind === 'verTexto') {
    // Desplaza hasta el primer elemento que contiene el texto (para que entre en la captura).
    await page.evaluate((text) => {
      const el = [...document.querySelectorAll('[role="status"]')].find((n) => n.textContent.includes(text));
      el?.scrollIntoView({ block: 'center' });
    }, a);
  }
  else throw new Error(`Paso desconocido: ${kind}`);
}

let ids = null;
let loggedIn = false;
const results = [];
/** Violaciones de CSP de todas las capturas (D7 de `enforce-strict-site-csp`). */
const cspLines = [];

for (const entry of selected) {
  const { page, context } = await openPage(entry);
  try {
    if (entry.sesion && !loggedIn) {
      await loginInto(page);
      loggedIn = true;
    }
    if (entry.sesion && !ids) {
      ids = await profileIds(page);
      await ensureExampleApplications(page, ids['ejemplo-backend']);
      await ensureExampleJobPosting(page);
    }
    const route = entry.ruta.replace(/\{id:([^}]+)\}/g, (_m, slug) => {
      if (!ids?.[slug]) throw new Error(`No existe el perfil ${slug} en la base de ejemplo`);
      return ids[slug];
    });
    if (entry.interceptarMe) await interceptMe(page);
    await page.goto(`${base}${route}`, { waitUntil: 'networkidle0' });
    if (entry.preparar === 'enlace-de-ejemplo') {
      // El `fetch` relativo necesita el origen de la página: se crea acá y se recarga para verlo.
      await ensureExampleLink(page, ids['ejemplo-backend']);
      await page.reload({ waitUntil: 'networkidle0' });
    }
    if (entry.preparar === 'tag-sin-coincidencias') {
      if (await ensureExampleUnmatchedTag(page, ids['ejemplo-dirigido'])) {
        await page.reload({ waitUntil: 'networkidle0' });
      }
    }
    if (entry.preparar === 'integracion-de-ejemplo') {
      await ensureExampleIntegration(page);
      await page.reload({ waitUntil: 'networkidle0' });
    }
    if (entry.preparar === 'ia-fake') await ensureAiFake(page);
    if (entry.preparar === 'ia-de-ejemplo') {
      await ensureExampleAiRun(page);
      await page.reload({ waitUntil: 'networkidle0' });
    }
    if (entry.esperar) await waitForText(page, entry.esperar);
    if (entry.impresion) await page.emulateMediaType('print');
    await settle(page);
    for (const step of entry.pasos ?? []) await runStep(page, step);
    if (entry.interceptarMe && page.loginPosts !== 0) {
      throw new Error(`salieron ${page.loginPosts} POST a /api/auth/login: la captura no debe enviar ningún login`);
    }
    const file = join(OUT_DIR, `${entry.id}.jpg`);
    const fullPage = entry.recorte?.fullPage === true;
    // `altoMax` recorta una página muy larga: el tope de 150 KB por imagen manda.
    const clip = entry.recorte?.altoMax
      ? { x: 0, y: 0, width: VIEWPORTS[entry.viewport ?? 'desktop'].width, height: entry.recorte.altoMax }
      : undefined;
    await page.screenshot({
      path: file,
      type: 'jpeg',
      quality: entry.calidad ?? JPEG_QUALITY,
      ...(clip ? { clip } : { fullPage }),
    });
    const size = statSync(file).size;
    results.push({ id: entry.id, size });
    console.log(`${size > MAX_BYTES ? '!!' : 'ok'} ${entry.id}.jpg  ${(size / 1024).toFixed(1)} KB`);
  } catch (error) {
    console.error(`FALLA ${entry.id}: ${error.message}`);
    results.push({ id: entry.id, error: error.message });
  } finally {
    for (const line of describeViolations(page.csp.collect())) {
      cspLines.push(line);
      console.error(`CSP ${line}`);
    }
    await page.close();
    if (context) await context.close();
  }
}

await browser.close();
const failed = results.filter((r) => r.error);
if (cspLines.length > 0) console.error(`\nViolaciones de CSP: ${cspLines.length}.`);
const heavy = results.filter((r) => r.size > MAX_BYTES);
console.log(`\n${results.length - failed.length}/${results.length} capturas; ${heavy.length} sobre 150 KB.`);
process.exit(failed.length > 0 || cspLines.length > 0 ? 1 : 0);
