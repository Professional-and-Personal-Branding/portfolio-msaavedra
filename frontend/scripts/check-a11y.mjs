#!/usr/bin/env node
/* global document, window, getComputedStyle, requestAnimationFrame */
/**
 * Auditoría de accesibilidad reproducible (spec `web-accessibility` § Auditoría de
 * accesibilidad reproducible, decisión D10 de `improve-a11y-and-performance`).
 *
 *   A11Y_CHECK_DISPOSABLE_DB=1 npm run a11y:check -- http://localhost:8080
 *   A11Y_CHECK_DISPOSABLE_DB=1 npm run a11y:check -- http://localhost:8080 --out reports
 *
 * Corre axe-core (versión exacta, devDependency) sobre la home, un perfil con cada preset ×
 * layout, `?lang=en`, los perfiles cuyo acento no llega a 4,5:1 contra su fondo, el 404 y
 * `/admin/login`, en mobile y escritorio; y un recorrido de teclado (salto al contenido como
 * primer foco, foco que llega al contenido y contraste ≥ 3:1 del indicador de cada control).
 * Dos entradas abren un mensaje de error a la vista (D4 de `fix-error-contrast-and-date-modified`):
 * `admin-login-error` (el POST del login se responde 401 desde el navegador, sin tocar la API) y,
 * con panel, `admin-experiencias-error` («Guardar» vacío: validación del cliente, sin POST) y
 * `admin-postulaciones-error` (lo mismo con «Nueva postulación», change `add-application-tracking`).
 * `admin-tags-combobox` (change `add-tag-autocomplete`, D10) abre «Nueva experiencia», da foco a Tags y abre la
 * lista con flecha abajo; audita con la lista abierta y comprueba con el teclado `aria-activedescendant` y que
 * un primer Escape cierre solo la lista y un segundo cierre el diálogo, con cero escrituras a `/api/admin/`.
 * `admin-integraciones-error` (change `add-integrations-foundation`) pulsa «Guardar» con la credencial
 * vacía; solo hay formulario si la API tiene un proveedor cuya credencial no viene de una variable de
 * entorno: sin él (p. ej. producción, sin proveedores) la entrada audita la pantalla tal cual está.
 * `admin-skills-error` (categoría vacía, sin POST), `admin-404` (`/admin/no-existe`) y `admin-builder-diseno`
 * (`?tab=diseno`, con recorrido de teclado) son de `fix-admin-quick-frictions` (D11).
 * `admin-mover-item` (modo mover de una certificación con el teclado, cero escrituras) es de
 * `add-inline-visibility-and-reorder` (D10).
 * `admin-menu-mas` (el menú «Más» de la primera fila de Perfiles abierto con el teclado) y `admin-borrar-con-impacto`
 * (el diálogo de borrado del primer proyecto, con el impacto calculado), las dos con cero escrituras, son de
 * `add-safe-delete-with-impact` (D10), que también pasa `admin-confirm-destructive` por el menú «Más».
 * `admin-postulaciones-seguimiento` (el menú «Seguimiento de …» de la primera fila de Postulaciones abierto con el
 * teclado, con el grupo «Pasar a» y cero escrituras) es de `add-application-follow-up` (D13).
 * `admin-confirm-destructive` (diálogo «Borrar experiencia» abierto, sin ningún DELETE) y `admin-icon-tooltip`
 * (el tooltip aparece al dar foco con el teclado a un botón de solo ícono) son de `add-admin-ui-kit` (D9).
 * `admin-perfiles-agrupados` (`?agrupar=rol&estado=todos`, con al menos un `h2` de grupo) y
 * `admin-builder-salud` (`?tab=publicacion` del perfil `ejemplo-dirigido`, con el panel «Antes de publicar» y el `<details>` de
 * faltantes abiertos, sin escrituras) es de `add-curated-profile-health` (D16): su `setup` agrega el tag
 * `a11y-sin-coincidencias` a ese perfil, solo si no lo tiene, para que haya un hallazgo de tag sin coincidencias.
 * `admin-skills-sin-resultados` («Ningún resultado» con **Limpiar filtros** y cero escrituras) son de
 * `add-admin-list-toolbar` (D10).
 * `admin-builder-movil` (`?vista=movil`, con axe también dentro del `iframe` «Vista previa en móvil») y
 * `admin-builder-impresion` (`?vista=impresion&papel=carta`) son de `add-builder-action-bar-and-preview-modes` (D10).
 * `admin-sesion-por-vencer` (change `add-admin-session-reauth`, D10) responde `GET /api/auth/me` desde el navegador con
 * `expiresAt` a 4 minutos, audita con la franja a la vista, pulsa «Renovar sesión» y audita con el
 * `alertdialog` abierto; sin escribir en los campos y exigiendo 0 `POST /api/auth/login`.
 * `admin-registrar-postulacion` (change `add-application-from-job-posting`, D15) abre
 * `/admin/postulaciones?nueva=1&perfil={id}` con el diálogo de alta precargado y la casilla «Crear enlace de
 * seguimiento» marcada, y lo audita **sin pulsar Registrar**: exige 0 escrituras a `/api/admin/`. El paso «Listo»
 * no se audita porque exigiría escribir; se recorre en TC-62.
 * `admin-version-enviada` (change `add-sent-profile-snapshot`, D14) abre **Editar** de la postulación `APPLIED` de prueba
 * (creada con perfil, así que la API capturó su versión enviada), pulsa **Ver qué cambió**, espera «Enviada el» y
 * audita con el diálogo «Versión enviada» abierto; exige 0 escrituras a `/api/admin/`.
 * `admin-builder-traduccion` (change `add-ai-translation-assist`, D19) abre `?tab=publicacion` de `all`, pasa la vista previa a EN,
 * pulsa «Proponer traducción» y «Proponer» y audita con el diálogo abierto y la propuesta a la vista (un `winner`
 * y al menos un empate como `radiogroup`); después recorre el diálogo con Tab y flechas y cierra con Escape. Solo corre con
 * la IA encendida y el proveedor `fake` (`GET /api/admin/ai/usage`): si no, la salida dice «admin-builder-traduccion
 * omitida: la IA está apagada o no es fake». Su preparación crea, una sola vez, la experiencia «Auditoría a11y — traducción»
 * sin el inglés del resumen ni de los logros; las escrituras permitidas son la vista previa y la propuesta (nunca un `PATCH` ni un `PUT`).
 * `admin-desde-vacante-error` es el formulario de «Crear desde una vacante» enviado vacío (validación
 * del cliente, sin ningún POST; change `add-job-posting-intake`).
 * `admin-dashboard-perfil` (`/admin?perfil=<id de all>`, con la franja «Mostrando solo all» y las filas de «Por enlace») y
 * `admin-builder-actividad` (`?tab=publicacion` de `all`, con la región «Actividad · últimos 30 días» y al menos una fila de
 * enlace) son de `add-dashboard-profile-filter` (D11); las dos usan las visitas que ya siembra `seedShareLinkVisits`
 * y exigen cero escrituras a `/api/admin/`.
 * Contorno de los controles (change `relook-theme-tokens`, D7): después de axe, en cada página mide el borde en
 * reposo de cada campo, área de texto, combobox, checkbox y riel de switch visible y habilitado contra el primer
 * fondo opaco de sus ancestros (≥ 3:1, WCAG 1.4.11; axe no lo mide). Un control sin borde cuyo relleno ya contrasta
 * 3:1 pasa. `A11Y_CHECK_INJECT_WEAK_BORDER=1` inyecta un `<input class="border-border">` para probar que la
 * medición falla (solo para las pruebas del propio script; no se usa en el CI).
 * `home-menu-navegacion` (change `relook-view-transitions`, D6, escritorio y móvil) elige un perfil del menú con el
 * teclado y exige el foco en `#hero-title`, una llamada a `startViewTransition` y, en una segunda pasada con
 * `prefers-reduced-motion: reduce`, cero llamadas, el mismo foco y 0 violaciones `serious` o `critical`.
 * Colores forzados (change `relook-components`, D8): `home-menu-colores-forzados` (solo escritorio) abre el
 * menú de perfiles con el teclado y `admin-pestanas-colores-forzados` mira las pestañas del constructor, las
 * dos con `forced-colors: active` emulado; fallan con código 1 si el ítem o la pestaña activos pierden su
 * borde o su ícono. `A11Y_CHECK_INJECT_NO_ACTIVE_ICON=1` quita el ícono del ítem activo para probarlo.
 * Objetivos táctiles (change `relook-typography-and-controls`, D9): en el viewport móvil de las páginas públicas con
 * barra, cada control visible de la barra superior (`<header>`) y del hero mide 44 × 44 px o más; el panel no se
 * mide aquí (lo hace `measurePanelTouchTargets`). `A11Y_CHECK_INJECT_SMALL_TRIGGER=1` inyecta un disparador de 32 px para probar que la medición falla.
 * Tema del panel y panel móvil (change `restyle-admin-shell-and-components`, D9): `A11Y_CHECK_PANEL_THEME` (`dark` por
 * defecto, o `light`) pone la cookie `admin_theme` con `page.setCookie` antes de la primera página del panel y cada
 * entrada del panel comprueba que `[data-theme]` sea esa variante; `A11Y_CHECK_SCOPE=admin` salta las entradas
 * públicas y audita solo el login y el panel (la matriz de presets ya la cubren las otras piernas). Un valor
 * desconocido de cualquiera de las dos sale con 2 sin abrir páginas. Entradas nuevas: `admin-tema-claro` (fuerza la
 * cookie `light` y confirma `admin-light`), `admin-nav-colapsada` (cookie `admin_nav=icons`, solo escritorio: modo
 * íconos con tooltip al foco), `admin-customizador-contraste` (`?tab=diseno` con el Texto igual al Fondo y su insignia
 * «Bajo», cero escrituras) y `admin-postulaciones-movil` (solo móvil: la tabla apilada, sin desborde). En el viewport
 * móvil, todas las entradas del panel miden además cada botón, disparador de select y campo visible
 * (`[data-slot="button" | "select-trigger" | "input"]`): 44 px de alto (y de ancho, salvo los campos) o salen con 1;
 * `A11Y_CHECK_INJECT_SMALL_PANEL_BUTTON=1` inyecta un botón `h-8` fijo para probar que la medición falla.
 * Con A11Y_CHECK_ADMIN_EMAIL y A11Y_CHECK_ADMIN_PASSWORD también audita el panel: la sesión
 * se abre con `fetch('/api/auth/login')` desde la página, sin escribir la contraseña en un campo.
 * Para que `admin-postulaciones` audite una lista con filas, antes de recorrer el panel crea (por
 * la API, una sola vez) cinco postulaciones de prueba «Auditoría a11y …» en la base descartable;
 * y para `admin-desde-vacante-analisis` importa, por la API y sin red, una vacante PEGADA ficticia
 * («Auditoría a11y — vacante») que el análisis muestra con su cobertura y con el grupo «Punto de
 * partida» (espera un perfil base sugerido y no pulsa **Crear borrador**).
 * Para que `admin-dashboard-tablas` audite las tablas «Por enlace» y «Por portal» con filas (change
 * `polish-pre-deploy-cleanup`, D8) crea, una sola vez, un enlace de seguimiento con etiqueta larga en
 * el perfil `all` y registra desde Node, sin la cookie del panel y con un User-Agent de navegador
 * común, dos visitas con `?via=` y una con `?src=`: la API las clasifica como de persona (`HUMAN`) y
 * las atribuye. Sin eso las dos tablas siempre estarían vacías (las visitas de Chrome sin cabeza son
 * `BOT`, las del panel `OWNER`) y el Dashboard con filas nunca se auditaría. Si los datos no producen
 * el escenario, la entrada falla con código 1 en lugar de pasar en vacío.
 *
 * Entorno:
 *   A11Y_CHECK_DISPOSABLE_DB=1  OBLIGATORIA: la API tiene que apuntar a una base descartable
 *                         (cada carga registra una visita). Sin ella sale con código 2 sin abrir páginas.
 *   CHROME_PATH           Chrome del sistema.
 *   A11Y_CHECK_PANEL_THEME  variante del tema del panel: `dark` (por defecto) o `light`.
 *   A11Y_CHECK_SCOPE      vacío (todo), `admin` (solo el login y el panel) o `ia` (el login y solo las entradas que
 *                         dependen de la IA: `admin-builder-traduccion` y `admin-integraciones`; change
 *                         `run-ai-fake-in-ci`). Con `ia` la API tiene que tener la IA encendida con el proveedor
 *                         `fake`: si no, sale con 1 sin auditar el panel.
 *   A11Y_CHECK_PROFILE    perfil base de la matriz de presets (por defecto `tech-lead-dotnet`). Con
 *                         los datos de ejemplo hay que definirlo: `A11Y_CHECK_PROFILE=ejemplo-backend`.
 *
 * Contenido fuera de landmarks (change `fix-radix-popper-region`): la regla `region` bloquea con cualquier
 * impacto. Los envoltorios `[data-radix-popper-content-wrapper]` (menús y tooltips de Radix en un `Portal`)
 * cuentan como región solo si pasan la verificación propia de `verifyPoppers` (rol `menu`, `listbox`,
 * `tooltip` o `dialog` adentro y un disparador con `aria-controls` o `aria-describedby`). Autocontroles:
 * `A11Y_CHECK_INJECT_ORPHAN_CONTENT=1` agrega un `<div>` con texto al final de `<body>` y
 * `A11Y_CHECK_INJECT_BARE_POPPER=1` un envoltorio de popper sin rol ni disparador; ambos deben salir con 1.
 *
 * Sale con código 1 ante cualquier violación `serious` o `critical`, una `region` o una falla del teclado;
 * `moderate` y `minor` (salvo `region`) se informan sin bloquear. Sale con 2 si falta la variable de base descartable,
 * si `A11Y_CHECK_PANEL_THEME` o `A11Y_CHECK_SCOPE` traen un valor desconocido
 * o si el perfil base no resuelve en esta base (error de configuración, no de accesibilidad; no se
 * abre ninguna página).
 */
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import puppeteer from 'puppeteer-core';
import { describeViolations, watchCsp } from './lib/csp-violations.mjs';
import {
  chromeFlags,
  findChrome,
  parseArgs,
  QUALITY_CHECK_UA_TOKEN,
  requireDisposableDb,
  writeReport,
} from './lib/web-quality.mjs';

requireDisposableDb('a11y:check');

const require = createRequire(import.meta.url);
const axePath = require.resolve('axe-core/axe.min.js');
const axeSource = readFileSync(axePath, 'utf8');
const axeVersion = JSON.parse(
  readFileSync(axePath.replace('axe.min.js', 'package.json'), 'utf8'),
).version;

const { base: BASE, out: OUT } = parseArgs();
const PROFILE = process.env.A11Y_CHECK_PROFILE ?? 'tech-lead-dotnet';
const ADMIN_EMAIL = process.env.A11Y_CHECK_ADMIN_EMAIL;
const ADMIN_PASSWORD = process.env.A11Y_CHECK_ADMIN_PASSWORD;
const PANEL_THEME = process.env.A11Y_CHECK_PANEL_THEME ?? 'dark';
const SCOPE = process.env.A11Y_CHECK_SCOPE ?? '';
for (const [name, value, allowed] of [
  ['A11Y_CHECK_PANEL_THEME', PANEL_THEME, ['dark', 'light']],
  ['A11Y_CHECK_SCOPE', SCOPE, ['', 'admin', 'ia']],
]) {
  // Error de configuración, no de accesibilidad: no se abre ninguna página.
  if (!allowed.includes(value)) {
    console.error(
      `${name}=${value} no es válido: usá ${allowed.map((v) => (v === '' ? 'vacío' : `«${v}»`)).join(' o ')}.`,
    );
    process.exit(2);
  }
}
const AI_ONLY = SCOPE === 'ia';
// `ia` también es un alcance solo del panel: sin perfiles públicos que recorrer.
const ADMIN_ONLY = SCOPE === 'admin' || AI_ONLY;
// Entradas del panel que dependen de la IA (alcance `ia`).
const AI_ENTRY_IDS = new Set(['admin-builder-traduccion', 'admin-integraciones']);
const PRESETS = ['modern-dark', 'modern-light', 'minimal', 'elegant', 'corporate'];
const LAYOUTS = ['classic', 'sidebar'];
const VIEWPORTS = {
  mobile: { width: 375, height: 812, isMobile: true, hasTouch: true },
  desktop: { width: 1350, height: 940 },
};
const BLOCKING = new Set(['serious', 'critical']);
// Reglas que bloquean con cualquier impacto (D2 de `fix-radix-popper-region`).
const BLOCKING_RULES = new Set(['region']);
const isBlocking = (rule) => BLOCKING.has(rule.impact) || BLOCKING_RULES.has(rule.id);
const POPPER_WRAPPER = '[data-radix-popper-content-wrapper]';
const FOCUS_MIN_CONTRAST = 3;
const AA_TEXT = 4.5;
const CONTROL_BORDER_MIN_CONTRAST = 3;
const TAB_STEPS = 30;

// ---- Contraste (para elegir los perfiles con acento problemático) --------------------------

function luminance(hex) {
  const match = /^#?([a-f\d]{3}|[a-f\d]{6})$/i.exec(hex.trim());
  if (!match) return null;
  const full = match[1].length === 3 ? [...match[1]].map((c) => c + c).join('') : match[1];
  const [r, g, b] = [0, 2, 4].map((i) => {
    const c = parseInt(full.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function ratio(a, b) {
  const la = luminance(a);
  const lb = luminance(b);
  if (la === null || lb === null) return Infinity;
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

async function getJson(path) {
  // Cada GET de un perfil registra una visita: el token la marca como BOT (classify-profile-views, D10).
  const response = await fetch(`${BASE}${path}`, {
    headers: { 'User-Agent': QUALITY_CHECK_UA_TOKEN },
  });
  if (!response.ok) throw new Error(`GET ${path} respondió ${response.status}`);
  return response.json();
}

/** Perfiles cuyo acento no llega a 4,5:1 contra alguno de los fondos de su tema resuelto. */
async function accentProfiles() {
  const list = await getJson('/api/curated-profiles');
  const found = [];
  for (const { slug } of list) {
    const profile = await getJson(`/api/curated-profiles/${encodeURIComponent(slug)}`);
    const colors = profile.theme?.tokens?.colors;
    if (!colors?.accent) continue;
    const worst = Math.min(
      ...[colors.bg, colors.bgSoft, colors.card].map((s) => ratio(colors.accent, s)),
    );
    if (worst < AA_TEXT)
      found.push({ slug, accent: colors.accent, worst: Number(worst.toFixed(2)) });
  }
  return found;
}

// ---- Navegador -----------------------------------------------------------------------------

/** Recorre la página para disparar los `whileInView` (opacidad 0 hasta entrar en pantalla). */
async function settle(page) {
  await page.waitForNetworkIdle({ idleTime: 500, timeout: 15000 }).catch(() => {});
  await page.evaluate(async () => {
    const step = window.innerHeight / 2;
    for (let y = 0; y < document.body.scrollHeight; y += step) {
      window.scrollTo(0, y);
      await new Promise((resolve) => setTimeout(resolve, 120));
    }
    window.scrollTo(0, 0);
    // Entrada scroll-driven (`data-motion='scroll'`, change `relook-motion`): vuelta al tope, las
    // secciones de más abajo quedan antes de su rango, o sea transparentes, y axe mediría el
    // contraste a mitad del fundido. Se audita el estado final: se apaga la animación por CSSOM,
    // que la CSP permite (un `<style>` o un `style=` en el HTML no).
    for (const section of document.querySelectorAll("[data-motion='scroll']")) {
      section.style.setProperty('animation', 'none');
    }
  });
  await new Promise((resolve) => setTimeout(resolve, 900));
}

/**
 * Cada envoltorio de popper de Radix presente debe contener un elemento con rol `menu`, `listbox`,
 * `tooltip` o `dialog` y estar atado a un disparador de la página: algún elemento fuera del envoltorio con
 * `aria-controls` o `aria-describedby` hacia el contenido (D1 de `fix-radix-popper-region`). Devuelve los
 * problemas, uno por envoltorio que no cumple.
 */
async function verifyPoppers(page) {
  return page.evaluate((selector) => {
    const problems = [];
    const wrappers = [...document.querySelectorAll(selector)];
    wrappers.forEach((wrapper, index) => {
      const roleEl = wrapper.querySelector(
        '[role="menu"], [role="listbox"], [role="tooltip"], [role="dialog"]',
      );
      const ids = new Set(
        [wrapper, ...wrapper.querySelectorAll('[id]')].map((e) => e.id).filter(Boolean),
      );
      const tied =
        roleEl !== null &&
        [...document.querySelectorAll('[aria-controls], [aria-describedby]')].some((t) => {
          if (wrapper.contains(t)) return false;
          const refs = `${t.getAttribute('aria-controls') ?? ''} ${t.getAttribute('aria-describedby') ?? ''}`;
          return refs.split(/\s+/).some((id) => ids.has(id));
        });
      if (!roleEl || !tied) {
        problems.push(
          `popper sin rol o sin disparador: ${selector}${wrappers.length > 1 ? `:nth-of-type(${index + 1})` : ''} (${roleEl ? 'sin disparador' : 'sin rol'})`,
        );
      }
    });
    return problems;
  }, POPPER_WRAPPER);
}

async function runAxe(page, disabledRules = []) {
  await page.evaluate(axeSource);
  // Los problemas de los poppers se acumulan en la página y `audit` los suma a los de preparación.
  page.popperProblems = [...(page.popperProblems ?? []), ...(await verifyPoppers(page))];
  return page.evaluate(async (disabled, matcher) => {
    // `region`: se conserva el valor por defecto de axe y se suma el envoltorio de popper (ya verificado).
    window.axe.configure({
      checks: [
        {
          id: 'region',
          options: { regionMatcher: `dialog, [role=dialog], [role=alertdialog], svg, ${matcher}` },
        },
      ],
    });
    const result = await window.axe.run(document, {
      runOnly: {
        type: 'tag',
        values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'],
      },
      rules: Object.fromEntries(disabled.map((id) => [id, { enabled: false }])),
      resultTypes: ['violations'],
    });
    return result.violations.map((v) => ({
      id: v.id,
      impact: v.impact,
      help: v.help,
      nodes: v.nodes.map((n) => ({
        target: n.target.join(' '),
        html: n.html.slice(0, 160),
        summary: (n.failureSummary ?? '').slice(0, 240),
      })),
    }));
  }, disabledRules, POPPER_WRAPPER);
}

/**
 * Contorno de los controles en reposo (D7 de `relook-theme-tokens`, WCAG 1.4.11): cada campo, área de
 * texto, combobox, checkbox y riel de switch visible y habilitado debe pintar su borde (o, sin borde, su
 * relleno) con ≥ 3:1 contra el primer fondo opaco de sus ancestros. Devuelve `{ measured, problems }`.
 */
async function measureControlBorders(page) {
  if (process.env.A11Y_CHECK_INJECT_WEAK_BORDER === '1') {
    await page.evaluate(() => {
      const input = document.createElement('input');
      input.setAttribute('aria-label', 'Campo con borde decorativo (prueba)');
      input.className = 'border border-border bg-transparent px-3 py-1';
      document.body.prepend(input);
    });
  }
  return page.evaluate((minimum) => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 1;
    const context = canvas.getContext('2d', { willReadFrequently: true });
    // Cualquier sintaxis de color de Chrome (`rgb`, `color(srgb …)`, `oklab(…)`) se normaliza por el canvas.
    const parse = (value) => {
      if (!value || value === 'transparent') return { r: 0, g: 0, b: 0, a: 0 };
      context.clearRect(0, 0, 1, 1);
      context.fillStyle = '#000';
      context.fillStyle = value;
      context.fillRect(0, 0, 1, 1);
      const [r, g, b, a] = context.getImageData(0, 0, 1, 1).data;
      return { r, g, b, a: a / 255 };
    };
    const over = (top, base) => ({
      r: top.r * top.a + base.r * (1 - top.a),
      g: top.g * top.a + base.g * (1 - top.a),
      b: top.b * top.a + base.b * (1 - top.a),
    });
    const lin = (v) => {
      const c = v / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    };
    const lum = ({ r, g, b }) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
    const contrast = (a, b) => {
      const la = lum(a);
      const lb = lum(b);
      return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
    };
    // Fondo adyacente: se compone desde la raíz hasta el padre del control.
    const backdrop = (el) => {
      const chain = [];
      for (let node = el.parentElement; node; node = node.parentElement) chain.unshift(node);
      let bg = { r: 255, g: 255, b: 255 };
      for (const node of chain) {
        const c = parse(getComputedStyle(node).backgroundColor);
        if (c.a > 0) bg = over(c, bg);
      }
      return bg;
    };
    const selector = [
      'input:not([type=hidden]):not([type=checkbox]):not([type=radio]):not([type=button]):not([type=submit]):not([type=reset]):not([type=image]):not([type=file]):not([type=range]):not([type=color])',
      'textarea',
      '[role="combobox"]',
      '[role="checkbox"]',
      '[role="switch"]',
    ].join(',');
    const describe = (el) => {
      const label =
        el.getAttribute('aria-label') ||
        el.getAttribute('name') ||
        el.getAttribute('id') ||
        el.getAttribute('placeholder') ||
        '';
      const classes = (el.getAttribute('class') ?? '').split(/\s+/).slice(0, 3).join('.');
      return `${el.tagName.toLowerCase()}${el.getAttribute('role') ? `[role=${el.getAttribute('role')}]` : ''}${label ? `«${label.slice(0, 40)}»` : ''}${classes ? `.${classes}` : ''}`;
    };
    const problems = [];
    let measured = 0;
    for (const el of document.querySelectorAll(selector)) {
      const rect = el.getBoundingClientRect();
      const style = getComputedStyle(el);
      if (rect.width === 0 || rect.height === 0) continue;
      if (style.visibility === 'hidden' || style.display === 'none') continue;
      if (
        el.disabled ||
        el.getAttribute('aria-disabled') === 'true' ||
        el.hasAttribute('data-disabled')
      )
        continue;
      const parentBg = backdrop(el);
      const ownFill = over(parse(style.backgroundColor), parentBg);
      const border = parse(style.borderTopColor);
      const hasBorder =
        parseFloat(style.borderTopWidth) > 0 && style.borderTopStyle !== 'none' && border.a > 0;
      // El riel del switch no tiene borde: lo que se ve es su relleno.
      const isRail = el.getAttribute('role') === 'switch';
      let ratio = 0;
      let how = 'sin borde ni relleno visibles';
      if (hasBorder && !isRail) {
        // Un borde translúcido se compone sobre el relleno del control, que a su vez va sobre el fondo.
        ratio = contrast(over(border, ownFill), parentBg);
        how = 'borde';
      }
      if (ratio < minimum) {
        const fillRatio = contrast(ownFill, parentBg);
        if (fillRatio >= minimum || isRail) {
          ratio = Math.max(ratio, fillRatio);
          how = isRail ? 'riel' : 'relleno';
        }
      }
      measured++;
      if (ratio < minimum) {
        problems.push(
          `${describe(el)}: el contorno (${how}) mide ${ratio.toFixed(2)}:1 contra su fondo (mínimo ${minimum}:1)`,
        );
      }
    }
    return { measured, problems };
  }, CONTROL_BORDER_MIN_CONTRAST);
}

/** Objetivo táctil mínimo (px) de la barra superior y del hero públicos (D9 de `relook-typography-and-controls`). */
const TOUCH_TARGET_MIN = 44;

/**
 * Objetivos táctiles: en el viewport móvil, cada control visible de la barra superior (`<header>`) y del
 * hero (`#hero-title`) mide `TOUCH_TARGET_MIN` × `TOUCH_TARGET_MIN` o más. Solo las páginas públicas; el
 * panel conserva sus `sm` hasta el change 16. Devuelve `{ measured, problems }`.
 */
async function measureTouchTargets(page) {
  if (process.env.A11Y_CHECK_INJECT_SMALL_TRIGGER === '1') {
    await page.evaluate(() => {
      const button = document.createElement('button');
      button.setAttribute('aria-label', 'Disparador chico (prueba)');
      button.setAttribute('data-slot', 'button');
      button.className = 'size-8';
      button.style.width = '32px';
      button.style.height = '32px';
      document.querySelector('header')?.prepend(button);
    });
  }
  return page.evaluate((minimum) => {
    const roots = [
      document.querySelector('header'),
      document.querySelector('section[aria-labelledby="hero-title"]'),
    ];
    const selector = 'button, a[data-slot="button"], [role="combobox"]';
    const describe = (el) => {
      const label = el.getAttribute('aria-label') || el.textContent?.trim().slice(0, 30) || '';
      return `${el.tagName.toLowerCase()}${label ? `«${label}»` : ''}`;
    };
    const problems = [];
    let measured = 0;
    for (const root of roots) {
      if (!root) continue;
      for (const el of root.querySelectorAll(selector)) {
        const rect = el.getBoundingClientRect();
        const style = getComputedStyle(el);
        if (rect.width === 0 || rect.height === 0) continue;
        if (style.visibility === 'hidden' || style.display === 'none') continue;
        if (el.disabled || el.getAttribute('aria-disabled') === 'true') continue;
        measured++;
        if (rect.width < minimum - 0.5 || rect.height < minimum - 0.5) {
          problems.push(
            `${describe(el)}: mide ${Math.round(rect.width)} × ${Math.round(rect.height)} px (mínimo ${minimum} × ${minimum})`,
          );
        }
      }
    }
    return { measured, problems };
  }, TOUCH_TARGET_MIN);
}

/**
 * Objetivos táctiles del panel (D9 de `restyle-admin-shell-and-components`): en el viewport móvil, cada botón,
 * disparador de select y campo visible y habilitado del panel mide 44 px de alto, y los botones y disparadores
 * también 44 px de ancho (un campo ocupa su fila). Checkboxes y switches quedan fuera: WCAG 2.5.8 los cubre por
 * espaciado y axe los mide. Se mide la página entera, incluido el menú lateral abierto si lo hubiera.
 * Devuelve `{ measured, problems }`; cada problema nombra el control y su tamaño.
 */
async function measurePanelTouchTargets(page) {
  if (process.env.A11Y_CHECK_INJECT_SMALL_PANEL_BUTTON === '1') {
    await page.evaluate(() => {
      const button = document.createElement('button');
      button.setAttribute('aria-label', 'Botón compacto con altura fija (prueba)');
      button.setAttribute('data-slot', 'button');
      button.className = 'h-8 w-24';
      button.style.height = '32px';
      document.querySelector('main')?.prepend(button);
    });
  }
  return page.evaluate((minimum) => {
    const selector =
      '[data-slot="button"], [data-slot="select-trigger"], [data-slot="input"], [data-slot="textarea"]';
    const describe = (el) => {
      const label =
        el.getAttribute('aria-label') ||
        el.textContent?.trim().slice(0, 30) ||
        el.getAttribute('placeholder') ||
        el.getAttribute('id') ||
        '';
      return `${el.tagName.toLowerCase()}${label ? `«${label}»` : ''}`;
    };
    const problems = [];
    let measured = 0;
    for (const el of document.querySelectorAll(selector)) {
      const rect = el.getBoundingClientRect();
      const style = getComputedStyle(el);
      if (rect.width === 0 || rect.height === 0) continue;
      if (style.visibility === 'hidden' || style.display === 'none') continue;
      if (el.disabled || el.getAttribute('aria-disabled') === 'true') continue;
      // Un texto que pasa por `sr-only` (1 × 1 px) no es un objetivo.
      if (rect.width <= 1 && rect.height <= 1) continue;
      const isField = ['input', 'textarea'].includes(el.getAttribute('data-slot') ?? '');
      measured++;
      const tooShort = rect.height < minimum - 0.5;
      const tooNarrow = !isField && rect.width < minimum - 0.5;
      if (tooShort || tooNarrow) {
        problems.push(
          `${describe(el)}: mide ${Math.round(rect.width)} × ${Math.round(rect.height)} px (mínimo ${isField ? `${minimum} px de alto` : `${minimum} × ${minimum}`})`,
        );
      }
    }
    return { measured, problems };
  }, TOUCH_TARGET_MIN);
}

/**
 * Teclado: el primer Tab cae en el enlace de salto, activarlo enfoca el `<main>`, y cada control
 * alcanzado con Tab muestra un contorno sólido de ≥ 2 px con ≥ 3:1 contra el fondo adyacente.
 */
async function keyboardWalk(page, { expectSkipLink }) {
  const problems = [];
  await page.evaluate(() => {
    document.activeElement?.blur();
    window.scrollTo(0, 0);
  });

  if (expectSkipLink) {
    await page.keyboard.press('Tab');
    const first = await page.evaluate(() => {
      const el = document.activeElement;
      return { text: el?.textContent?.trim() ?? '', href: el?.getAttribute?.('href') ?? '' };
    });
    if (
      !/^(Saltar al contenido|Skip to content)$/.test(first.text) ||
      first.href !== '#contenido'
    ) {
      problems.push(`el primer Tab no cae en «Saltar al contenido» (cayó en «${first.text}»)`);
    } else {
      await page.keyboard.press('Enter');
      const target = await page.evaluate(() => {
        const el = document.activeElement;
        return { tag: el?.tagName ?? '', id: el?.id ?? '' };
      });
      if (target.tag !== 'MAIN' || target.id !== 'contenido') {
        problems.push(
          `activar el salto no enfoca el <main id="contenido"> (enfocó ${target.tag}#${target.id})`,
        );
      }
      await page.keyboard.press('Tab');
      const next = await page.evaluate(() => {
        const el = document.activeElement;
        return { insideMain: Boolean(el?.closest?.('main')), tag: el?.tagName ?? '' };
      });
      if (!next.insideMain)
        problems.push('el Tab posterior al salto no entra al contenido del <main>');
      // El foco secuencial sigue desde el último elemento enfocado: se recarga para empezar de cero.
      await page.reload({ waitUntil: 'domcontentloaded' });
      await page.waitForNetworkIdle({ idleTime: 500, timeout: 15000 }).catch(() => {});
    }
  }

  // Los botones animan el contorno (`transition-all`): se apagan las transiciones para medir
  // el color final del indicador y no un valor intermedio.
  // Hoja construida y no `addStyleTag`: un `<style>` inyectado lo bloquearía la CSP estricta (D7 de `enforce-strict-site-csp`).
  await page.evaluate(() => {
    const sheet = new CSSStyleSheet();
    sheet.replaceSync('*, *::before, *::after { transition: none !important; }');
    document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
  });

  const rows = [];
  for (let i = 0; i < TAB_STEPS; i++) {
    await page.keyboard.press('Tab');
    await new Promise((resolve) => setTimeout(resolve, 40));
    const info = await page.evaluate(() => {
      const el = document.activeElement;
      if (!el || el === document.body) return null;
      const style = getComputedStyle(el);
      // Chrome devuelve `rgb()/rgba()` o, para `color-mix()`, `color(srgb r g b / a)` (canales 0–1).
      const parse = (value) => {
        const rgb = /rgba?\(([^)]+)\)/.exec(value);
        if (rgb) {
          const [r, g, b, a = 1] = rgb[1]
            .split(/[ ,/]+/)
            .filter(Boolean)
            .map(Number);
          return { r, g, b, a };
        }
        const srgb = /color\(srgb ([^)]+)\)/.exec(value);
        if (srgb) {
          const [r, g, b, a = 1] = srgb[1].split(/[ /]+/).filter(Boolean).map(Number);
          return { r: r * 255, g: g * 255, b: b * 255, a };
        }
        return null;
      };
      // Fondo adyacente: se compone desde la raíz hasta el padre (el contorno cae afuera, con offset).
      const chain = [];
      for (let node = el.parentElement; node; node = node.parentElement) chain.unshift(node);
      let bg = { r: 255, g: 255, b: 255 };
      for (const node of chain) {
        const c = parse(getComputedStyle(node).backgroundColor);
        if (c && c.a > 0) {
          bg = {
            r: c.r * c.a + bg.r * (1 - c.a),
            g: c.g * c.a + bg.g * (1 - c.a),
            b: c.b * c.a + bg.b * (1 - c.a),
          };
        }
      }
      const outline = parse(style.outlineColor);
      return {
        label: (
          el.getAttribute('aria-label') ||
          el.textContent ||
          el.getAttribute('href') ||
          el.tagName
        )
          .trim()
          .replace(/\s+/g, ' ')
          .slice(0, 40),
        outlineStyle: style.outlineStyle,
        outlineWidth: parseFloat(style.outlineWidth),
        outline,
        bg,
        isMain: el.tagName === 'MAIN',
      };
    });
    if (info && !info.isMain) rows.push(info);
  }

  const lum = ({ r, g, b }) => {
    const lin = (v) => {
      const c = v / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    };
    return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
  };
  for (const row of rows) {
    if (row.outlineStyle === 'none' || !(row.outlineWidth >= 2) || !row.outline) {
      problems.push(`«${row.label}» no muestra un contorno sólido de 2 px al enfocarlo`);
      continue;
    }
    // Se mezcla el contorno con el fondo si fuera translúcido.
    const a = row.outline.a;
    const ink = {
      r: row.outline.r * a + row.bg.r * (1 - a),
      g: row.outline.g * a + row.bg.g * (1 - a),
      b: row.outline.b * a + row.bg.b * (1 - a),
    };
    const l1 = lum(ink);
    const l2 = lum(row.bg);
    const contrast = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
    if (contrast < FOCUS_MIN_CONTRAST) {
      problems.push(
        `«${row.label}»: el indicador de foco mide ${contrast.toFixed(2)}:1 (mínimo ${FOCUS_MIN_CONTRAST}:1)`,
      );
    }
  }
  return { focusables: rows.length, problems };
}

// ---- Corrida -------------------------------------------------------------------------------

// El perfil base tiene que existir: si no, la matriz de presets auditaría un 404 sin avisar.
const baseProfile = await fetch(
  `${BASE}/api/curated-profiles/${encodeURIComponent(PROFILE)}`,
).catch(() => null);
if (!baseProfile?.ok) {
  console.error(
    `El perfil base «${PROFILE}» no existe en esta base: definí A11Y_CHECK_PROFILE con un slug público.`,
  );
  process.exit(2);
}
// Se consume el cuerpo: con uno sin leer y el socket cerrado por el servidor, undici de Node 22 aborta el proceso.
await baseProfile.arrayBuffer();

const browser = await puppeteer.launch({
  executablePath: findChrome(),
  headless: true,
  args: chromeFlags().filter((flag) => flag !== '--headless=new'),
});

const consoleNotes = [];
const results = [];
/** Violaciones de CSP de todas las páginas (D7 de `enforce-strict-site-csp`). */
const cspViolations = [];

// Cookies de preferencias del panel (D2 y D3 de `restyle-admin-shell-and-components`): `Path=/admin` y
// `SameSite=Strict`, como las escribe la aplicación. Se ponen desde el navegador, sin tocar la URL.
const PANEL_COOKIE = { url: `${BASE}/admin`, path: '/admin', sameSite: 'Strict' };
const setPanelCookie = (page, name, value) => page.setCookie({ name, value, ...PANEL_COOKIE });
const clearPanelCookie = (page, name) =>
  page.deleteCookie({ name, url: PANEL_COOKIE.url, path: PANEL_COOKIE.path });
{
  // Antes de la primera página del panel (incluido el login): el navegador comparte la cookie con todas.
  const cookiePage = await browser.newPage();
  await setPanelCookie(cookiePage, 'admin_theme', PANEL_THEME);
  await cookiePage.close();
}

/** Espera hasta 5 s a que `check` se cumpla en la página; si no, devuelve false. */
async function waitFor(page, check, ...args) {
  return page
    .waitForFunction(check, { timeout: 5000 }, ...args)
    .then(() => true)
    .catch(() => false);
}

/** Por debajo de `xl` el constructor muestra una columna a la vez: elige «Vista previa». */
async function showPreviewColumn(page) {
  await page.evaluate(() => {
    if (window.innerWidth >= 1280) return;
    [...document.querySelectorAll('label')]
      .find((l) => l.textContent?.trim() === 'Vista previa')
      ?.click();
  });
  // El conmutador anima el color (150 ms): axe a mitad de la transición mide un contraste falso.
  await new Promise((resolve) => setTimeout(resolve, 600));
}

/** Pulsa el primer botón visible cuyo texto es exactamente `label`; false si no existe. */
function clickButton(page, label) {
  return page.evaluate((text) => {
    const button = [...document.querySelectorAll('button')].find(
      (b) => b.textContent?.trim() === text && b.offsetParent !== null,
    );
    button?.click();
    return Boolean(button);
  }, label);
}

/** Entrada que abre el diálogo `openLabel`, lo guarda vacío y espera sus mensajes, sin ningún POST. */
function dialogErrorEntry(openLabel) {
  return {
    async setup(page) {
      page.adminPosts = 0;
      page.on('request', (request) => {
        if (request.method() === 'POST' && request.url().includes('/api/admin/')) page.adminPosts++;
      });
    },
    async prepare(page) {
      if (!(await clickButton(page, openLabel))) return [`no hay botón «${openLabel}»`];
      if (!(await waitFor(page, () => document.querySelector('[role="dialog"]'))))
        return ['no se abrió el diálogo'];
      if (!(await clickButton(page, 'Guardar'))) return ['no hay botón «Guardar»'];
      const seen = await waitFor(page, () =>
        document.querySelector('[role="dialog"] [role="alert"]'),
      );
      await new Promise((resolve) => setTimeout(resolve, 300));
      const problems = seen ? [] : ['no apareció ningún mensaje de error en el diálogo'];
      if (page.adminPosts !== 0) problems.push(`salieron ${page.adminPosts} POST a /api/admin/`);
      return problems;
    },
  };
}

/**
 * Pantalla Integraciones con el error de credencial vacía a la vista: «Guardar» sin escribir
 * valida en el cliente y no sale ninguna escritura a /api/admin/. Si no hay formulario (la
 * credencial viene de una variable de entorno o no hay proveedores) no hay error que provocar.
 */
function credentialErrorEntry() {
  return {
    async setup(page) {
      page.adminPosts = 0;
      page.on('request', (request) => {
        if (request.method() !== 'GET' && request.url().includes('/api/admin/')) page.adminPosts++;
      });
    },
    async prepare(page) {
      const form = await waitFor(page, () => document.querySelector('input[id^="credential-"]'));
      if (!form) return [];
      if (!(await clickButton(page, 'Guardar'))) return ['no hay botón «Guardar»'];
      const seen = await waitFor(page, () => document.querySelector('form [role="alert"]'));
      await new Promise((resolve) => setTimeout(resolve, 300));
      const problems = seen ? [] : ['no apareció el error de la credencial vacía'];
      if (page.adminPosts !== 0)
        problems.push(`salieron ${page.adminPosts} escrituras a /api/admin/`);
      return problems;
    },
  };
}

/** Cuenta las escrituras (`POST`, `PATCH`, `PUT`, `DELETE`) a `/api/admin/` en `page.adminWrites`. */
async function countAdminWrites(page) {
  page.adminWrites = 0;
  page.on('request', (request) => {
    if (
      ['POST', 'PATCH', 'PUT', 'DELETE'].includes(request.method()) &&
      request.url().includes('/api/admin/')
    )
      page.adminWrites++;
  });
}

/**
 * Abre el menú «Más acciones de …» de la primera fila con el teclado y elige un ítem por su texto
 * (add-safe-delete-with-impact, D10). Devuelve el problema, o `null` si pudo elegirlo.
 */
async function openRowMenuItem(page, itemText) {
  const focused = await page.evaluate(() => {
    const button = [...document.querySelectorAll('button')].find((b) =>
      (b.getAttribute('aria-label') ?? '').startsWith('Más acciones de '),
    );
    button?.focus();
    return Boolean(button);
  });
  if (!focused) return 'no hay ningún botón «Más acciones de …»';
  await page.keyboard.press('Enter');
  if (!(await waitFor(page, () => Boolean(document.querySelector('[role="menu"]')))))
    return 'no se abrió el menú «Más» en 5 s';
  const chosen = await page.evaluate((text) => {
    const item = [...document.querySelectorAll('[role="menuitem"]')].find(
      (i) => i.textContent?.trim() === text,
    );
    item?.click();
    return Boolean(item);
  }, itemText);
  return chosen ? null : `el menú no tiene el ítem «${itemText}»`;
}

/**
 * Entradas con un mensaje de error a la vista (change `fix-error-contrast-and-date-modified`, D4):
 * `setup(page)` corre antes de navegar y `prepare(page)` después de `settle` y antes de axe;
 * devuelve la lista de problemas (vacía si el mensaje esperado apareció).
 */
const ERROR_ENTRIES = {
  // Login: el POST a /api/auth/login se responde 401 desde el navegador (no llega a la API, no
  // gasta el límite de intentos) y el formulario se envía vacío: no se escribe nada en los campos.
  'admin-login-error': {
    async setup(page) {
      await page.setRequestInterception(true);
      page.on('request', (request) => {
        if (request.method() === 'POST' && new URL(request.url()).pathname === '/api/auth/login') {
          void request.respond({
            status: 401,
            contentType: 'application/json',
            body: JSON.stringify({ statusCode: 401, message: 'Unauthorized' }),
          });
        } else {
          void request.continue();
        }
      });
    },
    async prepare(page) {
      if (!(await clickButton(page, 'Entrar'))) return ['no hay botón «Entrar»'];
      const seen = await waitFor(page, () =>
        [...document.querySelectorAll('[role="alert"]')].some((e) =>
          /Email o contraseña incorrectos/.test(e.textContent ?? ''),
        ),
      );
      return seen ? [] : ['no apareció «Email o contraseña incorrectos»'];
    },
  },
  // Diálogos del panel: «Guardar» vacío valida en el cliente y muestra los errores; no sale
  // ningún POST a /api/admin/ (se cuenta).
  'admin-experiencias-error': dialogErrorEntry('Nueva experiencia'),
  'admin-postulaciones-error': dialogErrorEntry('Nueva postulación'),
  // Skills: «Guardar» una categoría vacía muestra el error en línea (change `fix-admin-quick-frictions`, D11).
  'admin-skills-error': dialogErrorEntry('Nueva categoría'),
  // Una dirección del panel que no es ninguna pantalla: espera el `h1` del estado de «no existe».
  'admin-404': {
    async prepare(page) {
      const seen = await waitFor(page, () =>
        [...document.querySelectorAll('h1')].some(
          (h) => h.textContent?.trim() === 'Esta pantalla no existe',
        ),
      );
      return seen ? [] : ['no apareció el título «Esta pantalla no existe»'];
    },
  },
  // Pestaña Diseño del constructor por URL: espera la lista de secciones con sus nombres en español.
  'admin-builder-diseno': {
    async prepare(page) {
      const seen = await waitFor(page, () =>
        [...document.querySelectorAll('[aria-label="Secciones"] li')].some((li) =>
          /Encabezado/.test(li.textContent ?? ''),
        ),
      );
      return seen ? [] : ['no apareció la lista de secciones con «Encabezado»'];
    },
  },
  // Modo Móvil del constructor (change `add-builder-action-bar-and-preview-modes`, D10): en móvil
  // elige «Vista previa» (el editor ocupa la pantalla), espera el `h1` dentro del `iframe` e
  // inyecta axe también en el marco, para que `axe.run(document)` lo recorra. Si el marco no
  // muestra un `h1` en 5 s, o axe no llega a analizar nodos de su documento, es un problema.
  // Pestaña Publicación con «Antes de publicar» (change `add-curated-profile-health`, D16): espera el
  // panel con al menos un hallazgo de tag sin coincidencias y su enlace «Abrir», abre el `<details>` de
  // faltantes si existe (para que axe lo recorra abierto) y exige cero escrituras a /api/admin/.
  'admin-builder-salud': {
    // El constructor pide la vista previa con un `POST /api/admin/curated-profiles/preview`: es una
    // lectura que viaja por POST (no guarda nada), así que no cuenta como escritura.
    async setup(page) {
      page.adminWrites = 0;
      page.on('request', (request) => {
        if (
          ['POST', 'PATCH', 'PUT', 'DELETE'].includes(request.method()) &&
          request.url().includes('/api/admin/') &&
          !request.url().includes('/api/admin/curated-profiles/preview')
        )
          page.adminWrites++;
      });
    },
    async prepare(page) {
      const seen = await waitFor(page, () => {
        const panel = [...document.querySelectorAll('section')].find(
          (s) => s.getAttribute('aria-labelledby') === 'antes-de-publicar',
        );
        return Boolean(
          panel &&
          /no coincide con ninguna/i.test(panel.textContent ?? '') &&
          panel.querySelector('a'),
        );
      });
      const problems = seen
        ? []
        : ['no apareció «Antes de publicar» con el hallazgo del tag sin coincidencias y su enlace'];
      await page.evaluate(() => {
        for (const details of document.querySelectorAll(
          'section[aria-labelledby="antes-de-publicar"] details',
        ))
          details.open = true;
      });
      if (page.adminWrites !== 0)
        problems.push(`salieron ${page.adminWrites} escrituras a /api/admin/`);
      return problems;
    },
  },
  // Traducción asistida (change `add-ai-translation-assist`, D19): vista previa en EN, «Proponer traducción» →
  // «Proponer», diálogo con la propuesta (un `winner` y un empate como `radiogroup`). Solo se permiten dos
  // POST: la vista previa y la propuesta; ningún PATCH ni PUT. `finish` recorre el diálogo con el teclado.
  'admin-builder-traduccion': {
    async setup(page) {
      page.adminWrites = 0;
      // `POST /translations/proposals` tiene un límite de 5 por minuto (TRANSLATION_PROPOSAL_RATE_LIMIT):
      // cada corrida usa 2 (móvil y escritorio) y varias corridas seguidas contra la misma API lo agotan (429).
      page.proposalThrottled = false;
      page.on('response', (response) => {
        if (
          response.url().includes('/api/admin/translations/proposals') &&
          response.request().method() === 'POST'
        )
          page.proposalThrottled = response.status() === 429;
      });
      page.on('request', (request) => {
        const url = request.url();
        if (
          ['POST', 'PATCH', 'PUT', 'DELETE'].includes(request.method()) &&
          url.includes('/api/admin/') &&
          !url.includes('/api/admin/curated-profiles/preview') &&
          !url.includes('/api/admin/translations/proposals')
        )
          page.adminWrites++;
      });
    },
    async prepare(page) {
      const click = async (find) => {
        const point = await page.evaluate(find);
        if (!point) return false;
        await page.mouse.click(point.x, point.y);
        return true;
      };
      const localeTab = await waitFor(page, () =>
        [
          ...document.querySelectorAll('[aria-label="Idioma de la vista previa"] [role="tab"]'),
        ].some((tab) => tab.textContent?.trim() === 'en'),
      );
      if (!localeTab) return ['no apareció la pestaña «en» de la vista previa'];
      await showPreviewColumn(page);
      await page.evaluate(() => {
        const tab = [
          ...document.querySelectorAll('[aria-label="Idioma de la vista previa"] [role="tab"]'),
        ].find((t) => t.textContent?.trim() === 'en');
        tab?.scrollIntoView({ block: 'center', behavior: 'instant' });
      });
      await click(() => {
        const tab = [
          ...document.querySelectorAll('[aria-label="Idioma de la vista previa"] [role="tab"]'),
        ].find((t) => t.textContent?.trim() === 'en');
        if (!tab) return null;
        const box = tab.getBoundingClientRect();
        return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
      });
      // El aviso vive en la columna del editor: en móvil se vuelve a ella antes de buscar el botón.
      await page.evaluate(() => {
        if (window.innerWidth >= 1280) return;
        [...document.querySelectorAll('label')]
          .find((l) => l.textContent?.trim() === 'Editar')
          ?.click();
      });
      await new Promise((resolve) => setTimeout(resolve, 600));
      const enabled = await waitFor(page, () =>
        [...document.querySelectorAll('button')].some(
          (b) => b.textContent?.trim() === 'Proponer traducción' && !b.disabled,
        ),
      );
      if (!enabled)
        return ['no apareció «Proponer traducción» habilitado con la vista previa en EN'];
      await page.evaluate(() => {
        [...document.querySelectorAll('button')]
          .find((b) => b.textContent?.trim() === 'Proponer traducción')
          ?.scrollIntoView({ block: 'center', behavior: 'instant' });
      });
      await new Promise((resolve) => setTimeout(resolve, 400));
      await click(() => {
        const button = [...document.querySelectorAll('button')].find(
          (b) => b.textContent?.trim() === 'Proponer traducción',
        );
        if (!button) return null;
        const box = button.getBoundingClientRect();
        return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
      });
      const estimated = await waitFor(page, () =>
        [...document.querySelectorAll('[role="dialog"]')].some((d) =>
          /Hasta [\d,]+ USD por 2 muestras|Sin costo: estas propuestas ya están guardadas/.test(
            d.textContent ?? '',
          ),
        ),
      );
      if (!estimated)
        return [
          'el diálogo no mostró el costo estimado («Hasta … USD por 2 muestras» o «Sin costo»)',
        ];
      const hasApply = () =>
        [...document.querySelectorAll('[role="dialog"] button')].some((b) =>
          (b.textContent ?? '').startsWith('Aplicar:'),
        );
      let proposed = false;
      // Si el servidor responde 429 (límite de 5 propuestas por minuto) se espera la ventana completa y se
      // reintenta una vez: es la respuesta legítima del límite, no un defecto. Cualquier otro fallo no se reintenta.
      for (let attempt = 0; attempt < 2 && !proposed; attempt++) {
        if (attempt > 0) {
          console.log('admin-builder-traduccion: 429 en la propuesta; se espera 61 s a que ceda el límite');
          await new Promise((resolve) => setTimeout(resolve, 61_000));
        }
        page.proposalThrottled = false;
        await click(() => {
          const button = [...document.querySelectorAll('[role="dialog"] button')].find(
            (b) => b.textContent?.trim() === 'Proponer' && !b.disabled,
          );
          if (!button) return null;
          const box = button.getBoundingClientRect();
          return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
        });
        proposed = await waitFor(page, hasApply);
        if (!proposed && !page.proposalThrottled) break;
      }
      if (!proposed) return ['no apareció la propuesta con sus botones «Aplicar»'];
      await new Promise((resolve) => setTimeout(resolve, 400));
      const problems = [];
      const shape = await page.evaluate(() => ({
        groups: document.querySelectorAll('[role="dialog"] [role="radiogroup"]').length,
        fields: document.querySelectorAll('[role="dialog"] textarea').length,
      }));
      if (shape.groups < 1) problems.push('la propuesta no tiene ningún empate como radiogroup');
      if (shape.fields < 1) problems.push('la propuesta no tiene ningún campo editable (winner)');
      if (page.adminWrites !== 0)
        problems.push(`salieron ${page.adminWrites} escrituras a /api/admin/`);
      return problems;
    },
    // Teclado en el diálogo: el foco queda atrapado, las flechas cambian la muestra elegida y Escape cierra
    // devolviendo el foco a «Proponer traducción».
    async finish(page) {
      const problems = [];
      const insideDialog = () => document.activeElement?.closest('[role="dialog"]') !== null;
      for (let i = 0; i < 30; i++) {
        await page.keyboard.press('Tab');
        if (!(await page.evaluate(insideDialog))) {
          problems.push('el foco salió del diálogo con Tab');
          break;
        }
      }
      const focusedRadio = await page.evaluate(() => {
        const radio = document.querySelector(
          '[role="dialog"] [role="radiogroup"] input[type="radio"]',
        );
        radio?.focus();
        return Boolean(radio);
      });
      if (focusedRadio) {
        await page.keyboard.press('ArrowDown');
        const arrows = await page.evaluate(() => {
          const radios = [
            ...document.querySelectorAll('[role="dialog"] [role="radiogroup"] input[type="radio"]'),
          ];
          return radios.slice(0, 2).map((r) => r.checked);
        });
        if (!arrows.includes(true)) problems.push('las flechas no cambiaron la muestra elegida');
      } else problems.push('no hay radios en el diálogo para recorrer con flechas');
      await page.keyboard.press('Escape');
      const closed = await waitFor(page, () => document.querySelector('[role="dialog"]') === null);
      if (!closed) problems.push('Escape no cerró el diálogo');
      // Radix devuelve el foco al disparador después de desmontar el diálogo: se espera en vez de
      // leerlo una sola vez, que en el runner a veces llegaba antes que el foco.
      const returned = await waitFor(
        page,
        () => document.activeElement?.textContent?.trim() === 'Proponer traducción',
      );
      if (!returned) problems.push('el foco no volvió a «Proponer traducción»');
      return problems;
    },
  },
  'admin-builder-movil': {
    async prepare(page) {
      await showPreviewColumn(page);
      const seen = await waitFor(page, () => {
        const frame = document.querySelector('iframe[title="Vista previa en móvil"]');
        return Boolean(frame?.contentDocument?.querySelector('h1'));
      });
      if (!seen) return ['el marco «Vista previa en móvil» no mostró un h1 en 5 s'];
      const frames = page.frames().filter((frame) => frame !== page.mainFrame());
      for (const frame of frames) await frame.evaluate(axeSource);
      await page.evaluate(axeSource);
      const analyzed = await page.evaluate(async () => {
        const result = await window.axe.run(document, {
          runOnly: { type: 'rule', values: ['color-contrast'] },
          resultTypes: ['passes'],
        });
        return result.passes.some((rule) => rule.nodes.some((node) => node.target.length > 1));
      });
      return analyzed ? [] : ['axe no analizó ningún nodo del documento del marco'];
    },
  },
  // Modo Impresión (`?vista=impresion&papel=carta`): la hoja de pantalla y su aviso a la vista.
  'admin-builder-impresion': {
    async prepare(page) {
      await showPreviewColumn(page);
      const seen = await waitFor(
        page,
        () =>
          Boolean(document.querySelector('[data-print-preview]')) &&
          [...document.querySelectorAll('[role="status"]')].some((n) =>
            /hoja/.test(n.textContent ?? ''),
          ),
      );
      return seen
        ? []
        : ['no aparecieron la hoja [data-print-preview] y su aviso en role="status"'];
    },
  },
  'admin-integraciones-error': credentialErrorEntry(),
  // Combobox de tags (change `add-tag-autocomplete`, D10): abre «Nueva experiencia», da foco a Tags y
  // abre la lista con flecha abajo (se reintenta hasta 5 s: el vocabulario llega de cinco consultas).
  // `prepare` deja la lista abierta para axe y comprueba `aria-activedescendant` tras una segunda flecha;
  // `finish` corre después de axe: Escape cierra solo la lista y un segundo Escape cierra el diálogo
  // sin aviso. Nunca se escribe en los campos de otro formulario ni se guarda: cero escrituras.
  'admin-tags-combobox': {
    setup: countAdminWrites,
    async prepare(page) {
      if (!(await clickButton(page, 'Nueva experiencia')))
        return ['no hay botón «Nueva experiencia»'];
      if (!(await waitFor(page, () => document.querySelector('[role="dialog"]'))))
        return ['no se abrió el diálogo'];
      const focused = await page.evaluate(() => {
        const label = [...document.querySelectorAll('[role="dialog"] label')].find(
          (l) => l.textContent?.trim() === 'Tags',
        );
        const field = label ? document.getElementById(label.htmlFor) : null;
        field?.focus();
        return field?.getAttribute('role') === 'combobox';
      });
      if (!focused) return ['no se pudo dar foco al combobox «Tags»'];
      const expanded = () =>
        page.evaluate(
          () =>
            Boolean(document.querySelector('[role="listbox"]')) &&
            document.activeElement?.getAttribute('aria-expanded') === 'true',
        );
      let open = false;
      for (let i = 0; i < 20 && !open; i++) {
        await page.keyboard.press('ArrowDown');
        await new Promise((resolve) => setTimeout(resolve, 250));
        open = await expanded();
      }
      if (!open) return ['el listbox de Tags no apareció en 5 s'];
      await page.keyboard.press('ArrowDown');
      const problems = [];
      const active = await page.evaluate(() => {
        const id = document.activeElement?.getAttribute('aria-activedescendant');
        return Boolean(id && document.getElementById(id)?.getAttribute('role') === 'option');
      });
      if (!active) problems.push('aria-activedescendant no apunta a una opción existente');
      await new Promise((resolve) => setTimeout(resolve, 300));
      return problems;
    },
    async finish(page) {
      const problems = [];
      await page.keyboard.press('Escape');
      await new Promise((resolve) => setTimeout(resolve, 300));
      const afterFirst = await page.evaluate(() => ({
        collapsed:
          document.querySelector('[role="combobox"][aria-expanded="true"]') === null &&
          document.querySelector('[role="listbox"]') === null,
        dialog: Boolean(document.querySelector('[role="dialog"]')),
      }));
      if (!afterFirst.collapsed) problems.push('el primer Escape no cerró la lista');
      if (!afterFirst.dialog) problems.push('el primer Escape cerró el diálogo');
      await page.keyboard.press('Escape');
      await new Promise((resolve) => setTimeout(resolve, 400));
      const afterSecond = await page.evaluate(() => ({
        dialog: Boolean(document.querySelector('[role="dialog"]')),
        alert: Boolean(document.querySelector('[role="alertdialog"]')),
      }));
      if (afterSecond.dialog) problems.push('el segundo Escape no cerró el diálogo');
      if (afterSecond.alert) problems.push('apareció el aviso de cambios sin guardar');
      if (page.adminWrites !== 0)
        problems.push(`salieron ${page.adminWrites} escrituras a /api/admin/`);
      return problems;
    },
  },
  // Confirmación destructiva abierta (change `add-admin-ui-kit`, D9; con el menú «Más» desde
  // `add-safe-delete-with-impact`, D10): abre «Más acciones de …» de la primera experiencia, elige
  // **Borrar**, espera el diálogo «Borrar experiencia» y exige cero DELETE (nunca se confirma).
  'admin-confirm-destructive': {
    async setup(page) {
      page.adminDeletes = 0;
      page.on('request', (request) => {
        if (request.method() === 'DELETE' && request.url().includes('/api/admin/'))
          page.adminDeletes++;
      });
    },
    async prepare(page) {
      const opened = await openRowMenuItem(page, 'Borrar');
      if (opened) return [opened];
      const seen = await waitFor(page, () =>
        [...document.querySelectorAll('[role="alertdialog"]')].some((d) =>
          /Borrar experiencia/.test(d.textContent ?? ''),
        ),
      );
      await new Promise((resolve) => setTimeout(resolve, 300));
      const problems = seen ? [] : ['no se abrió la confirmación «Borrar experiencia»'];
      if (page.adminDeletes !== 0)
        problems.push(`salieron ${page.adminDeletes} DELETE a /api/admin/`);
      return problems;
    },
  },
  // Menú «Más» abierto con el teclado (change `add-safe-delete-with-impact`, D10): da foco al primer
  // «Más acciones de …» de Perfiles, Enter y espera `[role="menu"]` en 5 s; axe corre con el menú abierto y
  // se exige cero escrituras a /api/admin/ (nunca se elige una acción).
  'admin-menu-mas': {
    setup: countAdminWrites,
    async prepare(page) {
      const focused = await page.evaluate(() => {
        const button = [...document.querySelectorAll('button')].find((b) =>
          (b.getAttribute('aria-label') ?? '').startsWith('Más acciones de '),
        );
        button?.focus();
        return Boolean(button);
      });
      if (!focused) return ['no hay ningún botón «Más acciones de …»'];
      await page.keyboard.press('Enter');
      const seen = await waitFor(page, () => Boolean(document.querySelector('[role="menu"]')));
      await new Promise((resolve) => setTimeout(resolve, 400));
      const problems = seen ? [] : ['no se abrió el menú «Más» en 5 s'];
      if (page.adminWrites !== 0)
        problems.push(`salieron ${page.adminWrites} escrituras a /api/admin/`);
      return problems;
    },
  },
  // Borrado con impacto (change `add-safe-delete-with-impact`, D10): abre «Más» del primer proyecto,
  // elige **Borrar** y espera el diálogo «Borrar proyecto» con el impacto ya calculado (sin
  // «Buscando…») en 5 s; cero escrituras a /api/admin/ (nunca se confirma ni se oculta).
  'admin-borrar-con-impacto': {
    setup: countAdminWrites,
    async prepare(page) {
      const opened = await openRowMenuItem(page, 'Borrar');
      if (opened) return [opened];
      const seen = await waitFor(page, () =>
        [...document.querySelectorAll('[role="alertdialog"]')].some(
          (d) =>
            /Borrar proyecto/.test(d.textContent ?? '') &&
            /Ningún perfil curado elige este proyecto a mano|perfil(es)? curados? (incluye|excluye|incluyen|excluyen) este proyecto/.test(
              d.textContent ?? '',
            ) &&
            !/Buscando qué perfiles curados/.test(d.textContent ?? ''),
        ),
      );
      await new Promise((resolve) => setTimeout(resolve, 400));
      const problems = seen ? [] : ['el diálogo «Borrar proyecto» no mostró el impacto en 5 s'];
      if (page.adminWrites !== 0)
        problems.push(`salieron ${page.adminWrites} escrituras a /api/admin/`);
      return problems;
    },
  },
  // Registrar postulación (change `add-application-from-job-posting`, D15): el diálogo precargado desde
  // `?nueva=1&perfil=` con la casilla marcada, en 5 s; nunca se pulsa «Registrar» (0 escrituras).
  'admin-registrar-postulacion': {
    setup: countAdminWrites,
    async prepare(page) {
      const seen = await waitFor(page, () => {
        const dialog = document.querySelector('[role="dialog"]');
        const box = dialog?.querySelector('#app-create-link');
        return Boolean(box && box.checked);
      });
      await new Promise((resolve) => setTimeout(resolve, 400));
      const problems = seen ? [] : ['no apareció el diálogo con la casilla marcada en 5 s'];
      if (page.adminWrites !== 0)
        problems.push(`salieron ${page.adminWrites} escrituras a /api/admin/`);
      return problems;
    },
  },
  // Versión enviada (change `add-sent-profile-snapshot`, D14): abre «Editar» de la postulación `APPLIED` de prueba,
  // pulsa «Ver qué cambió» y espera «Enviada el» (el diálogo con su fecha) en 5 s; cero escrituras a /api/admin/.
  'admin-version-enviada': {
    setup: countAdminWrites,
    async prepare(page) {
      const edit = await page.evaluate(() => {
        const button = [...document.querySelectorAll('button')].find(
          (b) => b.getAttribute('aria-label') === 'Editar Auditoría a11y 2',
        );
        button?.click();
        return Boolean(button);
      });
      if (!edit) return ['no hay ningún botón «Editar Auditoría a11y 2»'];
      const view = await waitFor(page, () => {
        const button = [...document.querySelectorAll('[role="dialog"] button')].find(
          (b) => b.textContent?.trim() === 'Ver qué cambió',
        );
        button?.click();
        return Boolean(button);
      });
      if (!view)
        return ['la postulación de prueba no tiene versión enviada (no apareció «Ver qué cambió»)'];
      const seen = await waitFor(page, () =>
        [...document.querySelectorAll('[role="dialog"]')].some((d) =>
          /Enviada el/.test(d.textContent ?? ''),
        ),
      );
      await new Promise((resolve) => setTimeout(resolve, 400));
      const problems = seen ? [] : ['no apareció «Enviada el» en el diálogo en 5 s'];
      if (page.adminWrites !== 0)
        problems.push(`salieron ${page.adminWrites} escrituras a /api/admin/`);
      return problems;
    },
  },
  // Menú de seguimiento de la fila (change `add-application-follow-up`, D13): da foco al primer
  // «Seguimiento de …», Enter y espera el grupo «Pasar a»; axe corre con el menú abierto y se exige
  // cero escrituras a /api/admin/ (nunca se elige una acción).
  'admin-postulaciones-seguimiento': {
    setup: countAdminWrites,
    async prepare(page) {
      const focused = await page.evaluate(() => {
        const button = [...document.querySelectorAll('button')].find((b) =>
          (b.getAttribute('aria-label') ?? '').startsWith('Seguimiento de '),
        );
        button?.focus();
        return Boolean(button);
      });
      if (!focused) return ['no hay ningún botón «Seguimiento de …»'];
      await page.keyboard.press('Enter');
      const seen = await waitFor(page, () =>
        [...document.querySelectorAll('[role="menu"] [role="group"]')].some(
          (group) => group.getAttribute('aria-label') === 'Pasar a',
        ),
      );
      await new Promise((resolve) => setTimeout(resolve, 400));
      const problems = seen ? [] : ['no se abrió el menú con el grupo «Pasar a» en 5 s'];
      if (page.adminWrites !== 0)
        problems.push(`salieron ${page.adminWrites} escrituras a /api/admin/`);
      return problems;
    },
  },
  // Tooltip de un botón de solo ícono (change `add-admin-ui-kit`, D9): da foco con el teclado al primer
  // «Editar …» de Perfiles y espera `role="tooltip"` con ese mismo texto en 5 s.
  'admin-icon-tooltip': {
    async prepare(page) {
      let label = null;
      for (let i = 0; i < 80 && !label; i++) {
        await page.keyboard.press('Tab');
        label = await page.evaluate(() => {
          const name = document.activeElement?.getAttribute('aria-label') ?? '';
          return name.startsWith('Editar ') ? name : null;
        });
      }
      if (!label) return ['el teclado no llegó a ningún botón «Editar …»'];
      const seen = await waitFor(
        page,
        (text) =>
          [...document.querySelectorAll('[role="tooltip"]')].some(
            (t) => t.textContent?.trim() === text,
          ),
        label,
      );
      // Espera a que termine el fundido de entrada: axe medido a mitad de la animación ve el contraste a medias.
      await new Promise((resolve) => setTimeout(resolve, 600));
      return seen ? [] : [`no apareció el tooltip «${label}» al dar foco`];
    },
  },
  // Listado de Perfiles con su semáforo de salud (change `add-curated-profile-health`, D16): espera
  // al menos un enlace «Salud de …» en 5 s; si no aparece, la entrada cuenta como problema.
  'admin-perfiles': {
    async prepare(page) {
      const seen = await waitFor(
        page,
        () => [...document.querySelectorAll('a[aria-label^="Salud de "]')].length > 0,
      );
      return seen ? [] : ['no apareció ningún semáforo de salud («Salud de …») en el listado'];
    },
  },
  // Perfiles agrupados por tipo de rol (change `add-admin-list-toolbar`, D10): espera al menos un `h2`
  // de grupo («Backend · 2») en 5 s; si no aparece, la entrada cuenta como problema.
  'admin-perfiles-agrupados': {
    async prepare(page) {
      const seen = await waitFor(page, () =>
        [...document.querySelectorAll('h2')].some((h) => / · \d+$/.test(h.textContent ?? '')),
      );
      return seen ? [] : ['no apareció ningún encabezado de grupo («Backend · 2», …)'];
    },
  },
  // Skills con una búsqueda sin coincidencias (change `add-admin-list-toolbar`, D10): espera el
  // estado «Ningún resultado» con **Limpiar filtros** y exige cero escrituras a /api/admin/.
  'admin-skills-sin-resultados': {
    async setup(page) {
      page.adminWrites = 0;
      page.on('request', (request) => {
        if (
          ['POST', 'PATCH', 'PUT', 'DELETE'].includes(request.method()) &&
          request.url().includes('/api/admin/')
        )
          page.adminWrites++;
      });
    },
    async prepare(page) {
      const seen = await waitFor(
        page,
        () =>
          document.body.innerText.includes('Ningún resultado') &&
          [...document.querySelectorAll('button')].some(
            (b) => b.textContent?.trim() === 'Limpiar filtros',
          ),
      );
      const problems = seen ? [] : ['no apareció «Ningún resultado» con «Limpiar filtros»'];
      if (page.adminWrites !== 0)
        problems.push(`salieron ${page.adminWrites} escrituras a /api/admin/`);
      return problems;
    },
  },
  // Modo mover de una fila (change `add-inline-visibility-and-reorder`, D10): da foco a «Mover …» de la
  // primera certificación, Enter, Flecha abajo y espera el anuncio «posición 2 de» en 5 s; axe corre con
  // el modo mover activo (nunca se guarda) y se exige cero escrituras a /api/admin/ (nunca se guarda).
  'admin-mover-item': {
    async setup(page) {
      page.adminWrites = 0;
      page.on('request', (request) => {
        if (
          ['POST', 'PATCH', 'PUT', 'DELETE'].includes(request.method()) &&
          request.url().includes('/api/admin/')
        )
          page.adminWrites++;
      });
    },
    async prepare(page) {
      const focused = await page.evaluate(() => {
        const region = [...document.querySelectorAll('section')].find(
          (s) => s.getAttribute('aria-label') === 'Certificaciones',
        );
        const button = region?.querySelector('button[aria-label^="Mover "]');
        button?.focus();
        return Boolean(button);
      });
      if (!focused) return ['no hay ningún botón «Mover …» en Certificaciones'];
      await page.keyboard.press('Enter');
      await page.keyboard.press('ArrowDown');
      const seen = await waitFor(page, () =>
        [...document.querySelectorAll('[role="status"]')].some((n) =>
          /posición 2 de/.test(n.textContent ?? ''),
        ),
      );
      await new Promise((resolve) => setTimeout(resolve, 300));
      const problems = seen ? [] : ['no se anunció «posición 2 de …» al mover con el teclado'];
      if (page.adminWrites !== 0)
        problems.push(`salieron ${page.adminWrites} escrituras a /api/admin/`);
      return problems;
    },
  },
  // Crear desde una vacante: «Analizar vacante» con la URL vacía valida en el cliente y no sale
  // ningún POST (no hay importación ni red).
  'admin-desde-vacante-error': {
    async setup(page) {
      page.adminPosts = 0;
      page.on('request', (request) => {
        if (request.method() === 'POST' && request.url().includes('/api/admin/')) page.adminPosts++;
      });
    },
    async prepare(page) {
      if (!(await clickButton(page, 'Analizar vacante')))
        return ['no hay botón «Analizar vacante»'];
      const seen = await waitFor(page, () =>
        [...document.querySelectorAll('[role="alert"]')].some((e) =>
          /Pegá la URL de la vacante/.test(e.textContent ?? ''),
        ),
      );
      await new Promise((resolve) => setTimeout(resolve, 300));
      const problems = seen ? [] : ['no apareció «Pegá la URL de la vacante»'];
      if (page.adminPosts !== 0) problems.push(`salieron ${page.adminPosts} POST a /api/admin/`);
      return problems;
    },
  },
};

/**
 * Dashboard con las tablas «Por enlace» y «Por portal» con filas (change `polish-pre-deploy-cleanup`,
 * D8). Exige filas en las dos tablas y, en móvil (change `relook-components`, D6), que la de «Por
 * enlace» se vea apilada: sin desborde horizontal (`scrollWidth` igual a `clientWidth`) y con el rótulo
 * de cada celda a la vista (`::before` con `content` = el `data-label`). Si no se apila, la entrada no
 * prueba lo que dice. Que el contenedor sea enfocable lo juzga axe.
 */
const dashboardTablesEntry = {
  async setup() {},
  async prepare(page) {
    // La preparación no depende de que las tablas ya sean regiones con nombre: eso lo juzga axe.
    const ready = await waitFor(page, () =>
      ['por-enlace', 'por-portal'].every(
        (id) => document.querySelectorAll(`section[aria-labelledby="${id}"] tbody tr`).length > 0,
      ),
    );
    if (!ready)
      return [
        'las tablas «Por enlace» y «Por portal» no tienen filas: las visitas de preparación no llegaron a HUMAN con enlace y portal',
      ];
    if (!page.viewport()?.isMobile) return [];
    const stacked = await page.evaluate(() => {
      const el = document.querySelector(
        'section[aria-labelledby="por-enlace"] [data-slot="table-container"]',
      );
      const cell = el?.querySelector('tbody td[data-label]');
      const label = cell ? getComputedStyle(cell, '::before').content : 'none';
      return {
        overflow: el ? el.scrollWidth - el.clientWidth : -1,
        label,
        display: cell ? getComputedStyle(cell).display : 'none',
      };
    });
    const problems = [];
    if (stacked.overflow !== 0)
      problems.push(
        `en móvil la tabla «Por enlace» desborda en horizontal (scrollWidth - clientWidth = ${stacked.overflow}): no se apila`,
      );
    if (!/^"[^"]+"$/.test(stacked.label))
      problems.push(
        `en móvil las celdas de «Por enlace» no muestran su rótulo (::before content = ${stacked.label}, display = ${stacked.display})`,
      );
    return problems;
  },
};
ERROR_ENTRIES['admin-dashboard-tablas'] = dashboardTablesEntry;

/**
 * Colores forzados (change `relook-components`, D8): emula `forced-colors: active` antes de cargar
 * la página. Con ese modo el navegador reemplaza los fondos por `Canvas` y conserva los bordes, así
 * que lo que marca un estado tiene que vivir en un borde o en un ícono.
 */
async function emulateForcedColors(page) {
  await page.emulateMediaFeatures([{ name: 'forced-colors', value: 'active' }]);
}

/**
 * Menú de perfiles abierto en la home con colores forzados. Se abre con el teclado (Enter en el
 * disparador «Perfiles») y se mide el ítem `aria-current="page"`: conserva su ícono y un borde de 1 px
 * o más de un color distinto del fondo del menú. `A11Y_CHECK_INJECT_NO_ACTIVE_ICON=1` le quita el
 * ícono antes de medir, para probar que la comprobación falla con código 1.
 */
const forcedMenuEntry = {
  setup: emulateForcedColors,
  forcedColors: true,
  // `color-contrast`: con colores forzados axe lee los colores del sistema, no los del tema (el contraste del
  // tema lo juzgan las demás entradas). `aria-hidden-focus`: Radix oculta `#root` con `aria-hidden` mientras
  // el menú modal está abierto y mantiene el foco dentro del menú; axe solo lo da por bueno si ve un
  // `role="dialog"` o una superposición de 75 % del viewport. `landmark-one-main` y `page-has-heading-one`: el
  // mismo `aria-hidden` sobre `#root` deja sin `main` ni `h1` visibles a la página mientras el menú modal está
  // abierto; ambas se auditan en las demás entradas con la página entera (change `fix-radix-popper-region`).
  axeDisable: ['color-contrast', 'aria-hidden-focus', 'landmark-one-main', 'page-has-heading-one'],
  async prepare(page) {
    const focused = await page.evaluate(() => {
      const trigger = [...document.querySelectorAll('header button')].find(
        (b) => b.offsetParent !== null && /^(Perfiles|Profiles)$/.test(b.textContent?.trim() ?? ''),
      );
      trigger?.focus();
      return Boolean(trigger);
    });
    if (!focused) return ['no hay un disparador «Perfiles» visible en la barra'];
    await page.keyboard.press('Enter');
    const open = await waitFor(
      page,
      () => document.querySelector('[role="menu"] a[aria-current="page"]') !== null,
    );
    if (!open) return ['el menú de perfiles no abrió con Enter o no marca un perfil activo'];
    if (process.env.A11Y_CHECK_INJECT_NO_ACTIVE_ICON === '1') {
      await page.evaluate(() =>
        document.querySelector('[role="menu"] a[aria-current="page"] svg')?.remove(),
      );
    }
    // Que termine la animación de entrada: axe a mitad de la transición mide un contraste falso.
    await new Promise((resolve) => setTimeout(resolve, 600));
    const info = await page.evaluate(() => {
      const item = document.querySelector('[role="menu"] a[aria-current="page"]');
      const menu = item?.closest('[role="menu"]');
      if (!item || !menu) return null;
      const style = getComputedStyle(item);
      return {
        icon: item.querySelector('svg') !== null,
        width: parseFloat(style.borderTopWidth),
        border: style.borderTopColor,
        menuBackground: getComputedStyle(menu).backgroundColor,
        forced: window.matchMedia('(forced-colors: active)').matches,
      };
    });
    if (!info) return ['no se pudo medir el ítem activo del menú'];
    const problems = [];
    if (!info.forced) problems.push('el navegador no activó forced-colors');
    if (!info.icon) problems.push('el ítem activo perdió el ícono de check con colores forzados');
    if (!(info.width >= 1))
      problems.push(`el ítem activo no tiene borde (ancho ${info.width} px) con colores forzados`);
    else if (info.border === info.menuBackground)
      problems.push(
        `el borde del ítem activo (${info.border}) es del mismo color que el fondo del menú`,
      );
    return problems;
  },
};
ERROR_ENTRIES['home-menu-colores-forzados'] = forcedMenuEntry;

/**
 * Cambio de perfil con el teclado (change `relook-view-transitions`, D6): en la home abre el menú de
 * perfiles (el menú de escritorio o el panel móvil), elige con Enter el primer perfil que no es el activo y
 * exige que el foco llegue a `#hero-title`. Cuenta las llamadas a `document.startViewTransition` (el
 * `setup` la envuelve sin cambiar su comportamiento): la primera pasada exige exactamente una; una segunda
 * pasada, con `prefers-reduced-motion: reduce` emulado, exige cero y el mismo foco. La CSP la vigila el
 * `watchCsp` de la página entera.
 */
async function chooseProfileFromMenu(page, label) {
  const problems = [];
  await page.evaluate(() => {
    window.__vtCalls = 0;
  });
  const opened = await page.evaluate(() => {
    const mobile = window.innerWidth < 768;
    const trigger = [...document.querySelectorAll('header button')].find(
      (b) =>
        b.offsetParent !== null &&
        (mobile
          ? /^(Abrir menú|Open menu)$/.test(b.getAttribute('aria-label') ?? '')
          : /^(Perfiles|Profiles)$/.test(b.textContent?.trim() ?? '')),
    );
    trigger?.focus();
    return Boolean(trigger);
  });
  if (!opened) return [`${label}: no hay un disparador del menú de perfiles visible en la barra`];
  await page.keyboard.press('Enter');
  const ready = await waitFor(
    page,
    () =>
      document.querySelector(
        '[role="menu"] a:not([aria-current]), [role="dialog"] nav a:not([aria-current])',
      ) !== null,
  );
  if (!ready) return [`${label}: el menú de perfiles no abrió con Enter`];
  await page.evaluate(() => {
    document
      .querySelector(
        '[role="menu"] a:not([aria-current]), [role="dialog"] nav a:not([aria-current])',
      )
      ?.focus();
  });
  await page.keyboard.press('Enter');
  const landed = await waitFor(
    page,
    () => window.location.pathname !== '/' && document.activeElement?.id === 'hero-title',
  );
  const state = await page.evaluate(() => ({
    path: window.location.pathname,
    active: `${document.activeElement?.tagName.toLowerCase()}#${document.activeElement?.id ?? ''}`,
    calls: window.__vtCalls,
  }));
  if (!landed)
    problems.push(
      `${label}: el foco no llegó a #hero-title (ruta ${state.path}, foco en ${state.active})`,
    );
  return { problems, calls: state.calls };
}

ERROR_ENTRIES['home-menu-navegacion'] = {
  async setup(page) {
    await page.evaluateOnNewDocument(() => {
      window.__vtCalls = 0;
      const original = document.startViewTransition;
      if (typeof original === 'function') {
        document.startViewTransition = function (...args) {
          window.__vtCalls += 1;
          return original.apply(this, args);
        };
      }
    });
  },
  async prepare(page) {
    const first = await chooseProfileFromMenu(page, 'con movimiento');
    if (Array.isArray(first)) return first;
    const problems = [...first.problems];
    // Chrome del runner tiene view transitions: una sola llamada por cambio de perfil.
    if (first.calls !== 1)
      problems.push(
        `con movimiento: startViewTransition se llamó ${first.calls} vez/veces y se esperaba 1`,
      );
    // Que termine el fundido y el revelado en dos tiempos: axe mide el estado final.
    await settle(page);
    return problems;
  },
  async finish(page) {
    // Segunda pasada: de nuevo la home, con movimiento reducido emulado antes de cargarla.
    await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
    await page.goto(BASE + '/', { waitUntil: 'domcontentloaded' });
    await settle(page);
    const second = await chooseProfileFromMenu(page, 'con movimiento reducido');
    if (Array.isArray(second)) return second;
    const problems = [...second.problems];
    if (second.calls !== 0)
      problems.push(
        `con movimiento reducido: startViewTransition se llamó ${second.calls} vez/veces y se esperaba 0`,
      );
    await settle(page);
    const violations = (await runAxe(page)).filter(
      (v) => v.impact === 'serious' || v.impact === 'critical',
    );
    for (const violation of violations)
      problems.push(
        `con movimiento reducido: axe ${violation.id} (${violation.impact}) x${violation.nodes.length}`,
      );
    return problems;
  },
};

/**
 * Pestañas del constructor (`?tab=diseno` del perfil `all`) con colores forzados: la pestaña activa
 * conserva su borde inferior de 2 px, visible (no transparente).
 */
const forcedTabsEntry = {
  setup: emulateForcedColors,
  forcedColors: true,
  axeDisable: ['color-contrast'],
  async prepare(page) {
    const ready = await waitFor(
      page,
      () => document.querySelector('[role="tab"][aria-selected="true"]') !== null,
    );
    if (!ready) return ['no apareció ninguna pestaña activa'];
    const info = await page.evaluate(() => {
      const active = document.querySelector('[role="tab"][aria-selected="true"]');
      if (!active) return null;
      const style = getComputedStyle(active);
      const other = [...document.querySelectorAll('[role="tab"]')].find((t) => t !== active);
      return {
        label: active.textContent?.trim(),
        width: parseFloat(style.borderBottomWidth),
        color: style.borderBottomColor,
        otherColor: other ? getComputedStyle(other).borderBottomColor : null,
        forced: window.matchMedia('(forced-colors: active)').matches,
      };
    });
    if (!info) return ['no se pudo medir la pestaña activa'];
    const problems = [];
    if (!info.forced) problems.push('el navegador no activó forced-colors');
    if (!(info.width >= 2))
      problems.push(
        `la pestaña activa «${info.label}» perdió su borde inferior de 2 px con colores forzados (ancho ${info.width} px)`,
      );
    if (/^rgba\(.*,\s*0\)$/.test(info.color) || info.color === 'transparent')
      problems.push(`la pestaña activa «${info.label}» tiene el borde inferior transparente`);
    // El modo pinta de color de sistema hasta los bordes transparentes: la activa tiene que distinguirse de las demás.
    if (info.otherColor !== null && info.color === info.otherColor)
      problems.push(
        `la pestaña activa «${info.label}» y las demás tienen el mismo borde inferior (${info.color}) con colores forzados`,
      );
    return problems;
  },
};
ERROR_ENTRIES['admin-pestanas-colores-forzados'] = forcedTabsEntry;

/**
 * Cuenta las escrituras a `/api/admin/` de una página (`page.adminWrites`). El constructor pide la
 * vista previa con un `POST /api/admin/curated-profiles/preview`: es una lectura que viaja por POST
 * (no guarda nada), así que no cuenta.
 */
async function countBuilderWrites(page) {
  page.adminWrites = 0;
  page.on('request', (request) => {
    if (
      ['POST', 'PATCH', 'PUT', 'DELETE'].includes(request.method()) &&
      request.url().includes('/api/admin/') &&
      !request.url().includes('/api/admin/curated-profiles/preview')
    )
      page.adminWrites++;
  });
}

/**
 * Dashboard filtrado por perfil (change `add-dashboard-profile-filter`, D11): espera la franja
 * «Mostrando solo all» y las filas de «Por enlace» (las visitas de `seedShareLinkVisits` son de `all`).
 */
ERROR_ENTRIES['admin-dashboard-perfil'] = {
  setup: countAdminWrites,
  async prepare(page) {
    const ready = await waitFor(page, () => {
      const strip = document.querySelector('[aria-label="Perfil elegido"]');
      return Boolean(
        strip &&
        /Mostrando solo\s+all/.test(strip.textContent ?? '') &&
        document.querySelectorAll('section[aria-labelledby="por-enlace"] tbody tr').length > 0,
      );
    });
    const problems = ready ? [] : ['no apareció «Mostrando solo all» con filas en «Por enlace»'];
    if (page.adminWrites !== 0)
      problems.push(`salieron ${page.adminWrites} escrituras a /api/admin/`);
    return problems;
  },
};

/**
 * Bloque «Actividad · últimos 30 días» de la pestaña Publicación (change
 * `add-dashboard-profile-filter`, D11): espera la región con al menos una fila de aperturas por enlace.
 */
ERROR_ENTRIES['admin-builder-actividad'] = {
  setup: countBuilderWrites,
  async prepare(page) {
    const ready = await waitFor(
      page,
      () => document.querySelectorAll('section[aria-labelledby="actividad-30-dias"] li').length > 0,
    );
    const problems = ready
      ? []
      : ['no apareció «Actividad · últimos 30 días» con filas de aperturas por enlace'];
    if (page.adminWrites !== 0)
      problems.push(`salieron ${page.adminWrites} escrituras a /api/admin/`);
    return problems;
  },
};

/**
 * Análisis de una vacante con el grupo «Punto de partida» (change `add-intake-smart-defaults`, D14):
 * espera el `fieldset` con **Empezar de cero** y al menos un perfil base sugerido (5 s). Con los datos
 * de ejemplo y la vacante ficticia, `ejemplo-backend` es el primero. No pulsa **Crear borrador** y exige
 * cero escrituras a `/api/admin/`.
 */
ERROR_ENTRIES['admin-desde-vacante-analisis'] = {
  setup: countAdminWrites,
  async prepare(page) {
    const ready = await waitFor(page, () => {
      const group = [...document.querySelectorAll('fieldset')].find(
        (f) => f.querySelector('legend')?.textContent?.trim() === 'Punto de partida',
      );
      return Boolean(group && group.querySelectorAll('input[type="radio"]').length >= 2);
    });
    const problems = ready
      ? []
      : ['no apareció el grupo «Punto de partida» con un perfil base sugerido'];
    if (page.adminWrites !== 0)
      problems.push(`salieron ${page.adminWrites} escrituras a /api/admin/`);
    return problems;
  },
};

/**
 * Franja «Tu sesión vence a las HH:MM» y diálogo de reautenticación a la vista (change
 * `add-admin-session-reauth`, D10). Solo `GET /api/auth/me` se intercepta: se pide la respuesta real
 * (con la cookie de la sesión de la auditoría) y se devuelve el mismo cuerpo con `expiresAt` en ahora
 * + 4 min; el resto va a la API. Axe corre dos veces: con la franja y con el `alertdialog` abierto
 * (las dos pasadas se suman a las violaciones de la entrada). No se escribe nada en los campos y se
 * exige 0 `POST /api/auth/login`.
 */
const sessionExpiringEntry = {
  async setup(page) {
    page.loginPosts = 0;
    await page.setRequestInterception(true);
    page.on('request', (request) => {
      const url = new URL(request.url());
      if (request.method() === 'POST' && url.pathname === '/api/auth/login') page.loginPosts++;
      if (request.method() === 'GET' && url.pathname === '/api/auth/me') {
        void (async () => {
          try {
            const cookie = (await page.cookies()).map((c) => `${c.name}=${c.value}`).join('; ');
            const real = await fetch(`${BASE}/api/auth/me`, { headers: { cookie } });
            if (!real.ok)
              return void request.respond({ status: real.status, body: await real.text() });
            const body = {
              ...(await real.json()),
              expiresAt: new Date(Date.now() + 4 * 60_000).toISOString(),
            };
            await request.respond({
              status: 200,
              contentType: 'application/json',
              body: JSON.stringify(body),
            });
          } catch {
            await request.continue().catch(() => undefined);
          }
        })();
      } else {
        void request.continue();
      }
    });
  },
  async prepare(page) {
    const strip = await waitFor(page, () =>
      [...document.querySelectorAll('[role="status"]')].some((e) =>
        /Tu sesión vence a las/.test(e.textContent ?? ''),
      ),
    );
    if (!strip) return ['no apareció la franja «Tu sesión vence a las»'];
    // Primera pasada: con la franja a la vista. La segunda la corre `audit` con el diálogo abierto.
    page.preAxe = await runAxe(page);
    if (!(await clickButton(page, 'Renovar sesión'))) return ['no hay botón «Renovar sesión»'];
    const dialog = await waitFor(page, () => {
      const box = document.querySelector('[role="alertdialog"]');
      const input = box?.querySelector('input[type="password"]');
      return Boolean(box && input && document.activeElement === input);
    });
    // Que termine la animación de entrada: axe a mitad de la transición mide un contraste falso.
    await new Promise((resolve) => setTimeout(resolve, 600));
    const problems = dialog ? [] : ['a los 5 s no hay un alertdialog con la contraseña enfocada'];
    if (page.loginPosts !== 0) problems.push(`salieron ${page.loginPosts} POST a /api/auth/login`);
    return problems;
  },
};
ERROR_ENTRIES['admin-sesion-por-vencer'] = sessionExpiringEntry;

/**
 * Panel con el tema claro forzado (D9 de `restyle-admin-shell-and-components`): pone la cookie `admin_theme=light`
 * antes de cargar, la entrada comprueba (en `audit`) que el shell sea `admin-light` y `finish` devuelve la cookie
 * a la variante de la corrida, así las demás entradas siguen con `A11Y_CHECK_PANEL_THEME`.
 */
ERROR_ENTRIES['admin-tema-claro'] = {
  async setup(page) {
    await setPanelCookie(page, 'admin_theme', 'light');
  },
  async prepare() {
    return [];
  },
  async finish(page) {
    await setPanelCookie(page, 'admin_theme', PANEL_THEME);
    return [];
  },
};

/**
 * Barra lateral en modo íconos (cookie `admin_nav=icons`, solo escritorio): el botón dice «Expandir barra» con
 * `aria-expanded="false"`, cada enlace conserva su nombre accesible y, con el teclado, el foco en un enlace
 * muestra un tooltip con su nombre. `finish` borra la cookie.
 */
ERROR_ENTRIES['admin-nav-colapsada'] = {
  async setup(page) {
    await setPanelCookie(page, 'admin_nav', 'icons');
  },
  async prepare(page) {
    const state = await page.evaluate(() => {
      const button = [...document.querySelectorAll('button')].find(
        (b) => b.getAttribute('aria-label') === 'Expandir barra',
      );
      const links = [...document.querySelectorAll('aside nav a')];
      return {
        expanded: button?.getAttribute('aria-expanded') ?? null,
        links: links.length,
        unnamed: links.filter((a) => !(a.textContent ?? '').trim()).length,
      };
    });
    const problems = [];
    if (state.expanded !== 'false')
      problems.push(`el botón «Expandir barra» no está (aria-expanded = ${state.expanded})`);
    if (state.links !== 10)
      problems.push(`la barra tiene ${state.links} enlaces y se esperaban 10`);
    if (state.unnamed > 0)
      problems.push(`${state.unnamed} enlace(s) sin nombre accesible en modo íconos`);
    let label = null;
    for (let i = 0; i < 20 && !label; i++) {
      await page.keyboard.press('Tab');
      label = await page.evaluate(() => {
        const el = document.activeElement;
        return el?.getAttribute?.('data-slot') === 'admin-nav-link'
          ? (el.textContent ?? '').trim()
          : null;
      });
    }
    if (!label) return [...problems, 'el teclado no llegó a ningún enlace de la barra'];
    const seen = await waitFor(
      page,
      (text) =>
        [...document.querySelectorAll('[role="tooltip"]')].some(
          (t) => t.textContent?.trim() === text,
        ),
      label,
    );
    // Espera a que termine el fundido del tooltip: axe a mitad de la animación mide un contraste falso.
    await new Promise((resolve) => setTimeout(resolve, 600));
    if (!seen) problems.push(`no apareció el tooltip «${label}» al dar foco al enlace`);
    return problems;
  },
  async finish(page) {
    await clearPanelCookie(page, 'admin_nav');
    return [];
  },
};

/**
 * Customizador con un color ilegible (D8): escribe el valor de **Fondo** en **Texto** (un borrador del cliente: sin ninguna
 * escritura a /api/admin/, la vista previa viaja por POST pero solo lee) y espera la insignia «Bajo». Audita con
 * la insignia a la vista y comprueba que **Guardar** siga habilitado.
 */
ERROR_ENTRIES['admin-customizador-contraste'] = {
  async setup(page) {
    page.adminWrites = 0;
    page.on('request', (request) => {
      if (
        ['POST', 'PATCH', 'PUT', 'DELETE'].includes(request.method()) &&
        request.url().includes('/api/admin/') &&
        !request.url().includes('/api/admin/curated-profiles/preview')
      )
        page.adminWrites++;
    });
  },
  async prepare(page) {
    if (!(await waitFor(page, () => document.querySelector('#color-text'))))
      return ['no apareció el campo «Texto» del customizador'];
    // El Texto toma el valor del Fondo (ilegible con cualquier tema del perfil).
    const background = await page.$eval('#color-bg', (input) => input.value);
    await page.click('#color-text');
    await page.keyboard.down('Control');
    await page.keyboard.press('KeyA');
    await page.keyboard.up('Control');
    await page.type('#color-text', background);
    const seen = await waitFor(page, () =>
      [...document.querySelectorAll('[data-slot="badge"]')].some(
        (b) => b.textContent?.trim() === 'Bajo',
      ),
    );
    await new Promise((resolve) => setTimeout(resolve, 300));
    const problems = seen ? [] : ['no apareció la insignia «Bajo» con el Texto ilegible'];
    const saveEnabled = await page.evaluate(() =>
      [...document.querySelectorAll('button')].some(
        (b) => /Guardar/.test(b.textContent ?? '') && !b.disabled,
      ),
    );
    if (!saveEnabled) problems.push('«Guardar» no quedó habilitado con el contraste bajo');
    if (page.adminWrites !== 0)
      problems.push(`salieron ${page.adminWrites} escrituras a /api/admin/`);
    return problems;
  },
};

/**
 * Recorrido de la CSP estricta (change `enforce-strict-site-csp`, D7, solo escritorio): en la pestaña Diseño del
 * constructor con el modo Móvil, abre el selector «Fuente del cuerpo» (el `<style>` de Radix Select y el bloqueo de
 * desplazamiento de `react-remove-scroll`), elige `Playfair Display` (se aloja en el sitio y carga bajo demanda),
 * comprueba con `document.fonts` dentro del marco Móvil que la familia cargó y dispara un aviso de error y uno de
 * éxito con el PATCH interceptado (nada se escribe en la base). Los dos avisos quedan a la vista para axe. Las
 * violaciones de CSP las junta el vigilante de `audit`.
 */
ERROR_ENTRIES['admin-csp-recorrido'] = {
  async setup(page) {
    page.adminWrites = 0;
    page.patchMode = 'error';
    page.profileBody = null;
    await page.setRequestInterception(true);
    page.on('request', (request) => {
      const url = new URL(request.url());
      if (
        request.method() === 'PATCH' &&
        /^\/api\/admin\/curated-profiles\/[^/]+$/.test(url.pathname)
      ) {
        // Primero un error y después un éxito con el perfil que ya existe: no se escribe nada.
        if (page.patchMode === 'error') {
          void request.respond({
            status: 500,
            contentType: 'application/json',
            body: JSON.stringify({ statusCode: 500, message: 'Error de prueba del check' }),
          });
        } else {
          void request.respond({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify(page.profileBody ?? {}),
          });
        }
        return;
      }
      if (
        ['POST', 'PATCH', 'PUT', 'DELETE'].includes(request.method()) &&
        url.pathname.startsWith('/api/admin/') &&
        !url.pathname.startsWith('/api/admin/curated-profiles/preview')
      )
        page.adminWrites++;
      void request.continue();
    });
  },
  async prepare(page) {
    const problems = [];
    const click = async (find, ...args) => {
      const point = await page.evaluate(find, ...args);
      if (!point) return false;
      await page.mouse.click(point.x, point.y);
      return true;
    };
    if (!(await waitFor(page, () => document.querySelector('#font-sans'))))
      return ['no apareció el selector «Fuente del cuerpo»'];
    // Perfil que devolverá el PATCH de éxito (el mismo que ya existe).
    page.profileBody = await page.evaluate(async () => {
      const id = location.pathname.split('/').pop();
      const list = await (
        await fetch('/api/admin/curated-profiles', { credentials: 'same-origin' })
      ).json();
      return (Array.isArray(list) ? list : (list.items ?? [])).find((p) => p.id === id) ?? null;
    });
    if (!page.profileBody) problems.push('no se pudo leer el perfil para el PATCH de éxito');

    const centerOf = (selector) => {
      const el = document.querySelector(selector);
      if (!el) return null;
      el.scrollIntoView({ block: 'center', behavior: 'instant' });
      const box = el.getBoundingClientRect();
      return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    };
    if (!(await click(centerOf, '#font-sans'))) return ['no se pudo abrir «Fuente del cuerpo»'];
    if (!(await waitFor(page, () => document.querySelector('[role="listbox"] [role="option"]'))))
      return ['el selector «Fuente del cuerpo» no mostró sus opciones'];
    // Con el selector abierto, Radix inserta su `<style>` y el bloqueo de desplazamiento (hojas construidas).
    const picked = await click(() => {
      const option = [...document.querySelectorAll('[role="option"]')].find(
        (o) => o.textContent?.trim() === 'Playfair Display',
      );
      if (!option) return null;
      const box = option.getBoundingClientRect();
      return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    });
    if (!picked) return ['no apareció la opción «Playfair Display»'];

    // La familia cargó en el marco Móvil: `document.fonts` es por documento, así que se mira dentro del `iframe`.
    const loaded = await waitFor(page, () => {
      const doc = document.querySelector('iframe')?.contentDocument;
      return Boolean(
        doc &&
        [...doc.fonts].some(
          (face) =>
            face.family.replaceAll('"', '') === 'Playfair Display' && face.status === 'loaded',
        ),
      );
    });
    if (!loaded)
      problems.push('«Playfair Display» no cargó dentro del marco Móvil (document.fonts)');
    const hosted = await page.evaluate(() =>
      [...document.querySelectorAll('link[rel="stylesheet"]')].some((link) =>
        /playfair-display/.test(link.getAttribute('href') ?? ''),
      ),
    );
    if (!hosted) problems.push('no hay un <link> con la hoja propia de Playfair Display');

    const save = () =>
      click(() => {
        const button = [...document.querySelectorAll('button')].find(
          (b) => /^Guardar/.test(b.textContent?.trim() ?? '') && !b.disabled,
        );
        if (!button) return null;
        button.scrollIntoView({ block: 'center', behavior: 'instant' });
        const box = button.getBoundingClientRect();
        return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
      });
    // Sin la lista abierta ni el bloqueo de desplazamiento del selector: el clic en «Guardar» tiene que llegar.
    if (!(await waitFor(page, () => !document.querySelector('[role="listbox"]'))))
      problems.push('el selector «Fuente del cuerpo» no se cerró al elegir la fuente');
    page.patchMode = 'error';
    if (!(await save()))
      return [...problems, '«Guardar» no quedó habilitado tras elegir la fuente'];
    if (!(await waitFor(page, () => document.querySelector('[role="alert"] [data-toast="error"]'))))
      problems.push('no apareció el aviso de error');
    page.patchMode = 'ok';
    if (!(await save())) problems.push('«Guardar» no quedó habilitado para el segundo intento');
    else if (
      !(await waitFor(page, () => document.querySelector('[role="status"] [data-toast="success"]')))
    )
      problems.push('no apareció el aviso de éxito');
    // Los avisos entran con una animación corta: axe mide el contraste cuando ya terminó, no a mitad del fundido.
    await new Promise((resolve) => setTimeout(resolve, 700));
    if (page.adminWrites !== 0)
      problems.push(`salieron ${page.adminWrites} escrituras a /api/admin/`);
    return problems;
  },
};

/**
 * Postulaciones apiladas en el teléfono (D7, solo móvil): la tabla tiene su `caption`, no desborda en horizontal
 * y las celdas muestran su rótulo con `::before`; el contenedor no es una región con `tabindex`.
 */
ERROR_ENTRIES['admin-postulaciones-movil'] = {
  async prepare(page) {
    if (!(await waitFor(page, () => document.querySelectorAll('table tbody tr').length > 0)))
      return ['la tabla de Postulaciones no tiene filas'];
    const info = await page.evaluate(() => {
      const table = document.querySelector('table');
      const container = table?.closest('[data-slot="table-container"]');
      const cell = table?.querySelector('tbody td[data-label]');
      return {
        caption: table?.querySelector('caption')?.textContent?.trim() ?? '',
        overflow: container ? container.scrollWidth - container.clientWidth : -1,
        label: cell ? getComputedStyle(cell, '::before').content : 'none',
        display: cell ? getComputedStyle(cell).display : 'none',
        focusable: container?.hasAttribute('tabindex') ?? false,
      };
    });
    const problems = [];
    if (info.caption !== 'Postulaciones') problems.push(`el caption es «${info.caption}»`);
    if (info.overflow !== 0)
      problems.push(
        `la tabla desborda en horizontal (scrollWidth - clientWidth = ${info.overflow}): no se apila`,
      );
    if (!/^"[^"]+"$/.test(info.label))
      problems.push(
        `las celdas no muestran su rótulo (::before content = ${info.label}, display = ${info.display})`,
      );
    if (info.focusable)
      problems.push('el contenedor de la tabla tiene tabindex: no debería ser una región');
    return problems;
  },
};

let regionInjected = false;

async function audit(
  entry,
  viewportName,
  { keyboard = false, skipLink = true, touch = false, panelTouch = false } = {},
) {
  const page = await browser.newPage();
  const csp = await watchCsp(page, `${entry.id}.${viewportName}`);
  await page.setViewport(VIEWPORTS[viewportName]);
  const errorEntry = ERROR_ENTRIES[entry.id];
  await errorEntry?.setup?.(page);
  page.on('console', (m) => {
    if (m.type() === 'error')
      consoleNotes.push({ page: `${entry.id}.${viewportName}`, text: m.text().slice(0, 200) });
  });
  await page.goto(BASE + entry.path, { waitUntil: 'domcontentloaded' });
  await settle(page);
  const prepareProblems = (await errorEntry?.prepare(page)) ?? [];
  // Autocontroles de `region` (D3 de `fix-radix-popper-region`): una sola vez, en la primera entrada del panel.
  if (entry.id.startsWith('admin') && !entry.id.startsWith('admin-login') && !regionInjected) {
    regionInjected = true;
    await page.evaluate(
      (orphan, bare) => {
        if (orphan) {
          const div = document.createElement('div');
          div.textContent = 'Contenido fuera de landmarks (prueba)';
          document.body.appendChild(div);
        }
        if (bare) {
          const wrapper = document.createElement('div');
          wrapper.setAttribute('data-radix-popper-content-wrapper', '');
          wrapper.innerHTML = '<div>Sin rol (prueba)</div>';
          document.body.appendChild(wrapper);
        }
      },
      process.env.A11Y_CHECK_INJECT_ORPHAN_CONTENT === '1',
      process.env.A11Y_CHECK_INJECT_BARE_POPPER === '1',
    );
  }
  // El shell del panel usa la variante pedida (D9); `admin-tema-claro` fuerza la clara por su cuenta.
  if (entry.id.startsWith('admin')) {
    const expected = entry.id === 'admin-tema-claro' ? 'light' : PANEL_THEME;
    const actual = await page.evaluate(() => document.querySelector('[data-theme]')?.dataset.theme);
    if (actual !== `admin-${expected}`) {
      prepareProblems.push(`el shell del panel usa «${actual}» y se esperaba «admin-${expected}»`);
    }
  }
  // Las entradas de dos pasadas (franja y diálogo) dejan la primera en `page.preAxe`.
  const violations = [...(page.preAxe ?? []), ...(await runAxe(page, errorEntry?.axeDisable))];
  // `finish` corre después de axe (por ejemplo, el recorrido de Escape del combobox de tags).
  prepareProblems.push(...((await errorEntry?.finish?.(page)) ?? []));
  prepareProblems.push(...(page.popperProblems ?? []));
  const row = { page: entry.id, path: entry.path, viewport: viewportName, violations };
  row.csp = csp.collect();
  cspViolations.push(...row.csp);
  // Con colores forzados el navegador reemplaza todos los colores por los del sistema: el contorno por
  // contraste no se mide (lo hacen las demás entradas, con los colores del tema).
  row.borders = errorEntry?.forcedColors
    ? { measured: 0, problems: [] }
    : await measureControlBorders(page);
  // Objetivos táctiles solo en las páginas públicas con barra (`touch`), en el viewport móvil: el panel no se mide.
  if (touch && viewportName === 'mobile') row.touch = await measureTouchTargets(page);
  // Y las del panel (D9 de `restyle-admin-shell-and-components`): el panel entero, no solo la barra y el hero.
  if (panelTouch && viewportName === 'mobile') row.touch = await measurePanelTouchTargets(page);
  if (prepareProblems.length > 0) row.prepareProblems = prepareProblems;
  if (keyboard) row.keyboard = await keyboardWalk(page, { expectSkipLink: skipLink });
  results.push(row);
  const summary = violations.map((v) => `${v.id}(${v.impact})x${v.nodes.length}`).join(', ');
  if (prepareProblems.length > 0)
    console.log(`  ${entry.id}.${viewportName}: ${prepareProblems.join('; ')}`);
  if (row.borders.problems.length > 0)
    console.log(`  ${entry.id}.${viewportName}: contorno: ${row.borders.problems.join('; ')}`);
  if (row.touch?.problems.length > 0)
    console.log(`  ${entry.id}.${viewportName}: táctil: ${row.touch.problems.join('; ')}`);
  const kb = row.keyboard
    ? ` · teclado: ${row.keyboard.problems.length === 0 ? `ok (${row.keyboard.focusables} controles)` : `${row.keyboard.problems.length} problema(s)`}`
    : '';
  const cspNote = row.csp.length > 0 ? ` · CSP: ${row.csp.length} violación(es)` : '';
  console.log(`${entry.id}.${viewportName}: ${summary || 'sin violaciones'}${kb}${cspNote}`);
  await page.close();
}

// Con `A11Y_CHECK_SCOPE=admin` no hay perfiles que recorrer: solo el login y el panel.
const accentList = ADMIN_ONLY ? [] : await accentProfiles();
console.log(
  `Perfiles con acento bajo 4,5:1: ${accentList.map((p) => `${p.slug} ${p.accent} (${p.worst}:1)`).join(', ') || 'ninguno'}`,
);

const allPublicPages = [
  { id: 'home', path: '/', keyboard: true },
  { id: 'profile', path: `/${PROFILE}`, keyboard: true },
  {
    id: 'profile-en-dark-sidebar',
    path: `/${PROFILE}?lang=en&theme=modern-dark&layout=sidebar`,
    keyboard: true,
  },
  { id: 'not-found', path: '/no-existe-este-perfil' },
  // Solo escritorio: en móvil el menú es un panel lateral (change `relook-components`, D8).
  { id: 'home-menu-colores-forzados', path: '/', desktopOnly: true },
  // Elige un perfil del menú con el teclado y exige el foco en el título (change `relook-view-transitions`, D6).
  { id: 'home-menu-navegacion', path: '/' },
  { id: 'admin-login', path: '/admin/login', skipLink: false },
  { id: 'admin-login-error', path: '/admin/login', skipLink: false },
  ...PRESETS.flatMap((preset) =>
    LAYOUTS.map((layout) => ({
      id: `preset-${preset}-${layout}`,
      path: `/${PROFILE}?theme=${preset}&layout=${layout}`,
    })),
  ),
  ...accentList.map(({ slug }) => ({ id: `accent-${slug}`, path: `/${slug}` })),
];
// El login es parte del panel: con `A11Y_CHECK_SCOPE=admin` se audita; el resto de lo público, no.
const publicPages = ADMIN_ONLY
  ? allPublicPages.filter((entry) => entry.id.startsWith('admin-login'))
  : allPublicPages;

for (const viewport of Object.keys(VIEWPORTS)) {
  for (const entry of publicPages) {
    if (entry.desktopOnly && viewport !== 'desktop') continue;
    await audit(entry, viewport, {
      keyboard: Boolean(entry.keyboard),
      skipLink: entry.skipLink !== false,
      touch: !entry.id.startsWith('admin-') && entry.id !== 'not-found',
      // El login es del panel: sus botones y campos también miden 44 px en el teléfono.
      panelTouch: entry.id.startsWith('admin-login'),
    });
  }
}

/**
 * Cinco postulaciones de prueba (una por tono de insignia, una con enlace de seguimiento) para que
 * `admin-postulaciones` audite una lista con filas. Idempotente: si ya existe alguna «Auditoría
 * a11y», no escribe nada. Corre por la API con la sesión del panel, en la base descartable.
 */
async function seedApplications(page, profileId) {
  await page.evaluate(async (profile) => {
    const call = async (method, path, body) => {
      const response = await fetch(path, {
        method,
        headers: body ? { 'Content-Type': 'application/json' } : undefined,
        body: body ? JSON.stringify(body) : undefined,
        credentials: 'same-origin',
      });
      return response.ok ? response.json() : null;
    };
    // La próxima acción de la postulada es el día local de la corrida (change
    // `add-application-follow-up`, D13): `admin-postulaciones` audita el bloque «Para hacer hoy» y «Hoy».
    const now = new Date();
    const pad = (value) => String(value).padStart(2, '0');
    const today = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
    const existing = (await call('GET', '/api/admin/applications')) ?? [];
    if (existing.some((a) => a.company.startsWith('Auditoría a11y'))) {
      const planned = existing.find((a) => a.company === 'Auditoría a11y 2');
      if (planned && planned.nextActionAt !== today) {
        await call('PATCH', `/api/admin/applications/${planned.id}`, { nextActionAt: today });
      }
      return;
    }
    const link = profile
      ? await call('POST', `/api/admin/curated-profiles/${profile}/share-links`, {
          label: 'Auditoría a11y — RR. HH.',
        })
      : null;
    const rows = [
      { status: 'DRAFT' },
      {
        status: 'APPLIED',
        nextActionAt: today,
        // Con perfil, al crearla en `APPLIED` la API captura la versión enviada (change
        // `add-sent-profile-snapshot`, D14): `admin-version-enviada` la abre sin escribir nada.
        ...(profile ? { curatedProfileId: profile } : {}),
        ...(link ? { shareLinkId: link.id } : {}),
      },
      { status: 'INTERVIEWING', portal: 'linkedin' },
      { status: 'OFFER' },
      { status: 'REJECTED' },
    ];
    for (const [i, row] of rows.entries()) {
      await call('POST', '/api/admin/applications', {
        company: `Auditoría a11y ${i + 1}`,
        role: 'Backend Senior',
        ...row,
      });
    }
  }, profileId ?? null);
}

const SHARE_LINK_LABEL = 'Auditoría a11y — enlace de seguimiento con etiqueta larga para el móvil';
const SHARE_LINK_PORTAL = 'portal-de-empleo-ejemplo';
// Un navegador de escritorio común, sin `HeadlessChrome` ni ningún token de la lista de bots.
const HUMAN_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36';

/**
 * Visitas de PERSONA con enlace y portal para que el Dashboard tenga filas en «Por enlace» y «Por
 * portal» (D8). El enlace se crea una sola vez (idempotente por etiqueta) con la sesión del panel;
 * las visitas salen desde Node, sin cookies, y esperan a que la agregación las muestre (la
 * atribución se resuelve en segundo plano). Devuelve la lista de problemas de preparación.
 */
async function seedShareLinkVisits(page, homeId) {
  if (!homeId) return ['no hay perfil `all` en la lista del panel: no se crean visitas con enlace'];
  const link = await page.evaluate(
    async (id, label) => {
      const call = async (method, body) => {
        const response = await fetch(`/api/admin/curated-profiles/${id}/share-links`, {
          method,
          headers: body ? { 'Content-Type': 'application/json' } : undefined,
          body: body ? JSON.stringify(body) : undefined,
          credentials: 'same-origin',
        });
        return response.ok ? response.json() : null;
      };
      const existing = (await call('GET')) ?? [];
      return (
        existing.find((l) => l.label === label) ??
        (await call('POST', { label, portal: 'linkedin' }))
      );
    },
    homeId,
    SHARE_LINK_LABEL,
  );
  if (!link?.code)
    return ['no se pudo crear ni encontrar el enlace de seguimiento de la auditoría'];
  for (const query of [`via=${link.code}`, `via=${link.code}`, `src=${SHARE_LINK_PORTAL}`]) {
    const response = await fetch(`${BASE}/api/curated-profiles/all?${query}`, {
      headers: { 'User-Agent': HUMAN_UA },
    });
    if (!response.ok)
      return [`GET /api/curated-profiles/all?${query.split('=')[0]}= respondió ${response.status}`];
    await response.arrayBuffer();
  }
  // La atribución corre en segundo plano: se consulta hasta 5 s a que aparezcan las filas.
  for (let i = 0; i < 25; i++) {
    const attributed = await page.evaluate(async () => {
      const response = await fetch('/api/admin/analytics/views', { credentials: 'same-origin' });
      if (!response.ok) return false;
      const views = await response.json();
      return views.byShareLink.length > 0 && views.bySource.length > 0;
    });
    if (attributed) return [];
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  return [
    'las visitas con enlace y portal no aparecieron en /api/admin/analytics/views (¿se clasificaron como BOT?)',
  ];
}

/**
 * Una vacante PEGADA ficticia (sin red: el texto no sale del servidor) para que
 * `admin-desde-vacante-analisis` audite el resultado con cobertura. Idempotente: el mismo texto
 * reimporta la misma fila. Devuelve su id o `null`.
 */
async function seedJobPosting(page) {
  return page.evaluate(async () => {
    const response = await fetch('/api/admin/job-postings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'same-origin',
      body: JSON.stringify({
        title: 'Auditoría a11y — vacante',
        company: 'Acme Ejemplo',
        text: 'Auditoría a11y — vacante ficticia. Buscamos un líder técnico con Java, Spring Boot, Kubernetes y liderazgo para nuestro equipo. Modalidad híbrida, tiempo completo.',
      }),
    });
    return response.ok ? (await response.json()).id : null;
  });
}

/** Tag sin coincidencias que la auditoría agrega a `ejemplo-dirigido` para tener un hallazgo a la vista. */
const HEALTH_AUDIT_TAG = 'a11y-sin-coincidencias';
/** Perfil de los datos de ejemplo con el que se audita la salud: el que lleva el hallazgo. */
const HEALTH_AUDIT_SLUG = 'ejemplo-dirigido';

/**
 * Idempotente (D16 de `add-curated-profile-health`): le agrega a `ejemplo-dirigido` el `filterTag`
 * `a11y-sin-coincidencias` solo si no lo tiene, para que «Antes de publicar» muestre un hallazgo
 * `curated.unmatched-filter-tag` con enlace a Selección. Se corre antes de abrir ninguna página
 * auditada (la entrada `admin-builder-salud` exige cero escrituras). Si el perfil no existe en esta
 * base (datos que no son los de ejemplo), no hace nada. Devuelve los problemas de preparación.
 */
async function seedHealthFilterTag(page, profiles) {
  const target = profiles.find((p) => p.slug === HEALTH_AUDIT_SLUG);
  if (!target) return [];
  if ((target.filterTags ?? []).includes(HEALTH_AUDIT_TAG)) return [];
  const ok = await page.evaluate(
    async (id, tags) => {
      const response = await fetch(`/api/admin/curated-profiles/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ filterTags: tags }),
      });
      return response.ok;
    },
    target.id,
    [...(target.filterTags ?? []), HEALTH_AUDIT_TAG],
  );
  return ok ? [] : [`no se pudo agregar el tag «${HEALTH_AUDIT_TAG}» a «${HEALTH_AUDIT_SLUG}»`];
}

/**
 * Fixture de la traducción asistida (change `add-ai-translation-assist`, D19): solo con la IA encendida y el
 * proveedor `fake`. Crea, una vez, la experiencia «Auditoría a11y — traducción» con el resumen y los logros sin
 * inglés (dos faltantes en EN del perfil `all`). Devuelve `false` si la IA está apagada o no es `fake`.
 */
async function seedTranslationFixture(page) {
  return page.evaluate(async () => {
    const get = async (path) => {
      const response = await fetch(path, { credentials: 'same-origin' });
      return response.ok ? response.json() : null;
    };
    const usage = await get('/api/admin/ai/usage');
    if (!usage || usage.enabled !== true || usage.provider !== 'fake') return false;
    const experiences = (await get('/api/admin/experiences')) ?? [];
    if (experiences.some((e) => e.company === 'Auditoría a11y — traducción')) return true;
    const response = await fetch('/api/admin/experiences', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'same-origin',
      body: JSON.stringify({
        company: 'Auditoría a11y — traducción',
        role: { es: 'Líder técnica', en: 'Tech lead' },
        startDate: '2024-01',
        location: 'Remoto',
        summary: { es: 'Lideré un equipo de 6 personas desde 2019 con CI/CD.' },
        highlights: { es: ['Reduje el costo un 30 %', 'Migré a Kubernetes'] },
        technologies: ['Kubernetes'],
        tags: ['auditoria-traduccion'],
      }),
    });
    return response.ok;
  });
}

let adminAudited = false;
const setupProblems = [];
if (ADMIN_EMAIL && ADMIN_PASSWORD) {
  const session = await browser.newPage();
  const sessionCsp = await watchCsp(session, 'admin-sesion.desktop');
  await session.goto(`${BASE}/admin/login`, { waitUntil: 'networkidle0' });
  // Login por `fetch` desde la página: la cookie httpOnly queda en el navegador y la contraseña
  // nunca se escribe en un campo.
  const status = await session.evaluate(
    async (email, password) =>
      (
        await fetch('/api/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, password }),
          credentials: 'same-origin',
        })
      ).status,
    ADMIN_EMAIL,
    ADMIN_PASSWORD,
  );
  if (status !== 200 && status !== 201) {
    console.error(`El login del panel respondió ${status}: no se audita el panel.`);
    await browser.close();
    process.exit(1);
  }
  const profiles = await session.evaluate(async () =>
    (await fetch('/api/admin/curated-profiles', { credentials: 'same-origin' })).json(),
  );
  const first = (Array.isArray(profiles) ? profiles : (profiles.items ?? []))[0];
  await seedApplications(session, first?.id);
  const profileList = Array.isArray(profiles) ? profiles : (profiles.items ?? []);
  setupProblems.push(...(await seedHealthFilterTag(session, profileList)));
  const visitProblems = await seedShareLinkVisits(
    session,
    profileList.find((p) => p.slug === 'all')?.id,
  );
  setupProblems.push(...visitProblems);
  const postingId = await seedJobPosting(session);
  const translationAi = await seedTranslationFixture(session);
  if (!translationAi) {
    if (AI_ONLY) {
      // Sin este corte, una pierna mal configurada quedaría en verde sin auditar nada (D3).
      console.error(
        'La IA no está encendida con el proveedor fake: el alcance ia no puede auditar nada.',
      );
      await browser.close();
      process.exit(1);
    }
    console.log('admin-builder-traduccion omitida: la IA está apagada o no es fake');
  }
  const baseProfile = profileList.find((p) => p.slug === PROFILE);
  const homeProfile = profileList.find((p) => p.slug === 'all');
  const healthProfile = profileList.find((p) => p.slug === HEALTH_AUDIT_SLUG);
  cspViolations.push(...sessionCsp.collect());
  await session.close();
  const adminPages = [
    ['admin', '/admin'],
    ['admin-dashboard-tablas', '/admin'],
    // Pestañas del constructor con colores forzados (change `relook-components`, D8).
    ...(homeProfile?.id
      ? [['admin-pestanas-colores-forzados', `/admin/perfiles/${homeProfile.id}?tab=diseno`]]
      : []),
    // Dashboard de un solo perfil (`all`, el que recibe las visitas con enlace de la preparación).
    ...(homeProfile?.id ? [['admin-dashboard-perfil', `/admin?perfil=${homeProfile.id}`]] : []),
    ['admin-portada', '/admin/portada'],
    ['admin-experiencias', '/admin/experiencias'],
    ['admin-experiencias-error', '/admin/experiencias'],
    // Combobox de tags con la lista abierta y su recorrido de Escape (change `add-tag-autocomplete`, D10).
    ['admin-tags-combobox', '/admin/experiencias'],
    ['admin-confirm-destructive', '/admin/experiencias'],
    ['admin-skills', '/admin/skills'],
    ['admin-skills-error', '/admin/skills'],
    ['admin-skills-sin-resultados', '/admin/skills?q=zzzz-sin-resultados'],
    ['admin-404', '/admin/no-existe'],
    ['admin-formacion', '/admin/formacion'],
    ['admin-mover-item', '/admin/formacion'],
    ['admin-proyectos', '/admin/proyectos'],
    ['admin-borrar-con-impacto', '/admin/proyectos'],
    ['admin-cuenta', '/admin/cuenta'],
    // Tema claro forzado por cookie y barra lateral en modo íconos (change `restyle-admin-shell-and-components`, D9).
    ['admin-tema-claro', '/admin'],
    ['admin-nav-colapsada', '/admin'],
    // Franja de sesión por vencer y diálogo de reautenticación (change `add-admin-session-reauth`, D10).
    ['admin-sesion-por-vencer', '/admin/cuenta'],
    ['admin-perfiles', '/admin/perfiles'],
    ['admin-menu-mas', '/admin/perfiles'],
    ['admin-perfiles-agrupados', '/admin/perfiles?agrupar=rol&estado=todos'],
    ['admin-icon-tooltip', '/admin/perfiles'],
    ['admin-postulaciones', '/admin/postulaciones?estado=todas'],
    ['admin-postulaciones-error', '/admin/postulaciones'],
    ['admin-postulaciones-movil', '/admin/postulaciones?estado=todas'],
    // Menú de seguimiento de la fila abierto (change `add-application-follow-up`, D13).
    ['admin-postulaciones-seguimiento', '/admin/postulaciones?estado=todas'],
    // Diálogo «Versión enviada» abierto desde Editar (change `add-sent-profile-snapshot`, D14).
    ['admin-version-enviada', '/admin/postulaciones?estado=todas'],
    // El perfil base elegido por `A11Y_CHECK_PROFILE` (D15): precarga el diálogo sin escribir nada.
    ...(baseProfile?.id
      ? [['admin-registrar-postulacion', `/admin/postulaciones?nueva=1&perfil=${baseProfile.id}`]]
      : []),
    ['admin-desde-vacante', '/admin/perfiles/desde-vacante'],
    ...(postingId
      ? [['admin-desde-vacante-analisis', `/admin/perfiles/desde-vacante?vacante=${postingId}`]]
      : []),
    ['admin-desde-vacante-error', '/admin/perfiles/desde-vacante'],
    ['admin-revision', '/admin/revision'],
    // Sin ítem en la barra (D25): se audita por su URL.
    ['admin-integraciones', '/admin/integraciones'],
    ['admin-integraciones-error', '/admin/integraciones'],
    ...(first?.id ? [['admin-builder', `/admin/perfiles/${first.id}`]] : []),
    ...(first?.id ? [['admin-builder-diseno', `/admin/perfiles/${first.id}?tab=diseno`]] : []),
    ...(first?.id
      ? [['admin-customizador-contraste', `/admin/perfiles/${first.id}?tab=diseno`]]
      : []),
    // Recorrido de la CSP estricta: selector con Playfair Display, modo Móvil y avisos (change `enforce-strict-site-csp`, D7).
    ...(first?.id
      ? [['admin-csp-recorrido', `/admin/perfiles/${first.id}?tab=diseno&vista=movil`]]
      : []),
    ...(healthProfile?.id
      ? [['admin-builder-salud', `/admin/perfiles/${healthProfile.id}?tab=publicacion`]]
      : []),
    // Bloque «Actividad» del perfil `all` (change `add-dashboard-profile-filter`, D11).
    ...(homeProfile?.id
      ? [['admin-builder-actividad', `/admin/perfiles/${homeProfile.id}?tab=publicacion`]]
      : []),
    // Traducción asistida con el proveedor `fake` (change `add-ai-translation-assist`, D19).
    ...(translationAi && homeProfile?.id
      ? [['admin-builder-traduccion', `/admin/perfiles/${homeProfile.id}?tab=publicacion`]]
      : []),
    ...(first?.id ? [['admin-builder-movil', `/admin/perfiles/${first.id}?vista=movil`]] : []),
    ...(first?.id
      ? [['admin-builder-impresion', `/admin/perfiles/${first.id}?vista=impresion&papel=carta`]]
      : []),
  ]
    .filter(([id]) => !AI_ONLY || AI_ENTRY_IDS.has(id))
    .map(([id, path]) => ({
      id,
      path,
      keyboard: id === 'admin' || id === 'admin-builder' || id === 'admin-builder-diseno',
      // La barra en modo íconos es de escritorio; la tabla apilada, del teléfono.
      only:
        id === 'admin-nav-colapsada' || id === 'admin-csp-recorrido'
          ? 'desktop'
          : id === 'admin-postulaciones-movil'
            ? 'mobile'
            : null,
    }));
  for (const viewport of Object.keys(VIEWPORTS)) {
    for (const entry of adminPages) {
      if (entry.only && entry.only !== viewport) continue;
      await audit(entry, viewport, { keyboard: entry.keyboard, panelTouch: true });
    }
  }
  adminAudited = true;
} else {
  console.log(
    'Sin A11Y_CHECK_ADMIN_EMAIL / A11Y_CHECK_ADMIN_PASSWORD: no se audita el panel autenticado.',
  );
}

await browser.close();

// ---- Resumen -------------------------------------------------------------------------------

const byRule = new Map();
for (const r of results) {
  for (const v of r.violations) {
    const key = `${v.id}|${v.impact}`;
    const e = byRule.get(key) ?? {
      id: v.id,
      impact: v.impact,
      nodes: 0,
      pages: new Set(),
      sample: v.nodes[0]?.target,
    };
    e.nodes += v.nodes.length;
    e.pages.add(`${r.page}.${r.viewport}`);
    byRule.set(key, e);
  }
}
const order = { critical: 0, serious: 1, moderate: 2, minor: 3 };
const rules = [...byRule.values()].sort((a, b) => order[a.impact] - order[b.impact]);
const blocking = rules.filter(isBlocking);
const keyboardProblems = results.flatMap((r) =>
  (r.keyboard?.problems ?? []).map((p) => `${r.page}.${r.viewport}: ${p}`),
);
// Contorno de los controles (D7 de `relook-theme-tokens`): cada control por debajo de 3:1 es un problema.
const borderProblems = results.flatMap((r) =>
  (r.borders?.problems ?? []).map((p) => `${r.page}.${r.viewport}: ${p}`),
);
const bordersMeasured = results.reduce((n, r) => n + (r.borders?.measured ?? 0), 0);
// Objetivos táctiles (D9 de `relook-typography-and-controls`): cada control público por debajo de 44 px es un problema.
const touchProblems = results.flatMap((r) =>
  (r.touch?.problems ?? []).map((p) => `${r.page}.${r.viewport}: ${p}`),
);
const touchMeasured = results.reduce((n, r) => n + (r.touch?.measured ?? 0), 0);
// Una entrada con error a la vista que no vio el error no prueba nada: cuenta como problema.
const failedPrepare = [
  ...setupProblems.map((p) => `preparación: ${p}`),
  ...results.flatMap((r) => (r.prepareProblems ?? []).map((p) => `${r.page}.${r.viewport}: ${p}`)),
];

let md = `# a11y:check · axe-core ${axeVersion}\n\nBase: ${BASE} · ${new Date().toISOString()} · ${results.length} cargas${adminAudited ? ` (con panel, tema ${PANEL_THEME}${ADMIN_ONLY ? ', solo el panel' : ''})` : ' (sin panel)'}\n\n`;
md += '| Regla | Impacto | Nodos | Páginas | Ejemplo |\n|---|---|---|---|---|\n';
for (const e of rules) {
  md += `| ${e.id} | ${e.impact} | ${e.nodes} | ${e.pages.size}: ${[...e.pages].slice(0, 4).join(', ')}${e.pages.size > 4 ? ', …' : ''} | \`${e.sample}\` |\n`;
}
if (rules.length === 0) md += '| (ninguna) | | 0 | | |\n';
md += `\nViolaciones bloqueantes (serious/critical y region): ${blocking.reduce((n, r) => n + r.nodes, 0)} nodos en ${blocking.length} regla(s).\n`;
md += `Recorrido de teclado: ${keyboardProblems.length === 0 ? 'sin problemas' : `${keyboardProblems.length} problema(s)`}.\n`;
for (const p of keyboardProblems) md += `- ${p}\n`;
md += `Contorno de los controles (≥ ${CONTROL_BORDER_MIN_CONTRAST}:1, ${bordersMeasured} controles medidos): ${borderProblems.length === 0 ? 'sin problemas' : `${borderProblems.length} problema(s)`}.\n`;
for (const p of borderProblems) md += `- ${p}\n`;
md += `Objetivos táctiles de la vista pública y del panel (≥ ${TOUCH_TARGET_MIN} × ${TOUCH_TARGET_MIN} px en móvil, ${touchMeasured} controles medidos): ${touchProblems.length === 0 ? 'sin problemas' : `${touchProblems.length} problema(s)`}.\n`;
for (const p of touchProblems) md += `- ${p}\n`;
md += `Entradas con error a la vista: ${failedPrepare.length === 0 ? 'sin problemas' : `${failedPrepare.length} problema(s)`}.\n`;
for (const p of failedPrepare) md += `- ${p}\n`;
const cspLines = describeViolations(cspViolations);
md += `Violaciones de CSP: ${cspLines.length === 0 ? 'ninguna' : `${cspLines.length}`}.\n`;
for (const line of cspLines) md += `- ${line}\n`;

console.log(`\n${md}`);
if (OUT) {
  writeReport(
    OUT,
    'axe.json',
    JSON.stringify(
      { axeVersion, base: BASE, date: new Date().toISOString(), results, console: consoleNotes },
      null,
      2,
    ),
  );
  writeReport(OUT, 'a11y-summary.md', md);
}
process.exit(
  blocking.length > 0 ||
    keyboardProblems.length > 0 ||
    borderProblems.length > 0 ||
    touchProblems.length > 0 ||
    failedPrepare.length > 0 ||
    cspLines.length > 0
    ? 1
    : 0,
);
