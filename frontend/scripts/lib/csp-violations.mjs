/**
 * Vigilante de violaciones de CSP para los checks que abren páginas reales (D7 de
 * `enforce-strict-site-csp`): `a11y:check`, `print:check` y `manual:capture`.
 *
 *   const csp = await watchCsp(page, 'admin-perfiles.desktop');
 *   ... navegar y operar la página ...
 *   const violations = csp.collect();      // [{ label, directive, blocked, source, text }]
 *
 * Dos fuentes que se complementan:
 *   - el evento `securitypolicyviolation` de cada documento, registrado con `evaluateOnNewDocument`
 *     (corre en la página y en sus marcos, antes que cualquier script de la aplicación) y reenviado a
 *     Node con `exposeFunction`: sobrevive a las navegaciones y a recargas de la misma página;
 *   - los mensajes de consola de tipo error que nombran «Content Security Policy» (cubre el `iframe`
 *     `about:blank` del modo Móvil del constructor, que hereda la política del panel).
 * Si el servidor responde en modo Report-Only el evento también se dispara: sirve para probar la
 * vuelta atrás (D8) sin cambiar el check.
 */

/** @typedef {{ label: string, directive: string, blocked: string, source: 'evento' | 'consola', text: string }} CspViolation */

/** Primera palabra de la directiva violada dentro del texto de la consola de Chrome. */
const directiveFromConsole = (text) =>
  /Content Security Policy directive:?\s*["']?([a-z-]+)/i.exec(text)?.[1] ?? 'desconocida';

/**
 * @param {import('puppeteer').Page} page
 * @param {string} label  Nombre de la página o entrada, para el informe.
 */
export async function watchCsp(page, label) {
  /** @type {CspViolation[]} */
  const events = [];
  /** @type {CspViolation[]} */
  const consoleHits = [];

  await page.exposeFunction('__reportCspViolation', (violation) => {
    events.push({
      label,
      directive: String(violation.directive ?? 'desconocida'),
      blocked: String(violation.blocked ?? ''),
      source: 'evento',
      text: String(violation.text ?? '').slice(0, 200),
    });
  });
  await page.evaluateOnNewDocument(() => {
    document.addEventListener(
      'securitypolicyviolation',
      (event) => {
        // `__reportCspViolation` es la función que expone Puppeteer a todos los marcos.
        const report = /** @type {any} */ (window).__reportCspViolation;
        if (typeof report !== 'function') return;
        report({
          directive: event.violatedDirective,
          blocked: event.blockedURI,
          text: `${event.violatedDirective} bloqueó ${event.blockedURI || 'un recurso en línea'} (${event.sourceFile || 'documento'}:${event.lineNumber || 0})`,
        });
      },
      true,
    );
  });
  page.on('console', (message) => {
    if (message.type() !== 'error') return;
    const text = message.text();
    if (!/Content Security Policy/i.test(text)) return;
    consoleHits.push({
      label,
      directive: directiveFromConsole(text),
      blocked: '',
      source: 'consola',
      text: text.slice(0, 200),
    });
  });

  return {
    /** @returns {CspViolation[]} Violaciones vistas hasta ahora, sin repetir la que ya trajo un evento. */
    collect() {
      // El evento trae la directiva efectiva (`style-src-elem`) y la consola la general (`style-src`).
      const seen = events.map((violation) => violation.directive.split(' ')[0]);
      const extra = consoleHits.filter(
        (hit) => !seen.some((name) => name.startsWith(hit.directive)),
      );
      return [...events, ...extra];
    },
  };
}

/**
 * Líneas para el informe: una por violación distinta (página, directiva y bloqueado).
 * @param {CspViolation[]} violations
 */
export function describeViolations(violations) {
  const unique = new Map();
  for (const violation of violations) {
    const key = `${violation.label}|${violation.directive}|${violation.blocked}`;
    if (!unique.has(key)) unique.set(key, violation);
  }
  return [...unique.values()].map(
    (v) => `${v.label}: ${v.directive}${v.blocked ? ` bloqueó ${v.blocked}` : ''} (${v.source})`,
  );
}
