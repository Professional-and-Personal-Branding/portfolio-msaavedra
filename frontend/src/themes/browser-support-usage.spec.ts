import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

/** Vitest corre desde la carpeta frontend. */
const SRC = join(process.cwd(), 'src');

/**
 * Funciones Baseline «Newly available» (D3 de `adopt-browser-support-policy`). Revisión: 2026-12-28 en
 * https://webstatus.dev (API `api.webstatus.dev/v1/features`):
 *   scroll-driven-animations  Newly (desde 2026-10-27)
 *   view-transitions          Newly (desde 2025-10-14)
 *   font-size-adjust          Newly (desde 2024-07-25)
 *   content-visibility        Newly (desde 2025-09-15)
 * Ya Widely available, fuera de la lista: `light-dark()` y `text-wrap: balance` (desde 2026-11-13).
 * Limited, solo como mejora que no rompe nada: `text-wrap: pretty`.
 * `field-sizing` figura hoy como Newly (desde 2026-06-16) y no está en la lista: su único uso es un
 * `textarea` que, sin ella, conserva sus filas (mejora inocua). Si crece su uso, se suma acá.
 * Al usar una función nueva en un change, se agrega con su estado.
 */
interface NewlyAvailable {
  id: string;
  /** Propiedades CSS que la delatan. */
  properties: string[];
  /** Patrones extra (pseudo-elementos), como fuente de expresión regular. */
  patterns?: string[];
  /** Una condición de `@supports` que nombre alguna de estas propiedades la habilita. */
  supportedBy: string[];
}

export const NEWLY_AVAILABLE: NewlyAvailable[] = [
  {
    id: 'scroll-driven',
    properties: ['animation-timeline', 'view-timeline', 'scroll-timeline', 'animation-range'],
    supportedBy: ['animation-timeline'],
  },
  {
    id: 'view-transitions',
    properties: ['view-transition-name', 'view-transition-class'],
    patterns: ['::view-transition'],
    supportedBy: ['view-transition-name'],
  },
  { id: 'font-size-adjust', properties: ['font-size-adjust'], supportedBy: ['font-size-adjust'] },
  {
    id: 'content-visibility',
    properties: ['content-visibility'],
    supportedBy: ['content-visibility'],
  },
];

export interface Finding {
  id: string;
  line: number;
}

/** Reemplaza los comentarios por espacios (y conserva los saltos) para no mover las líneas. */
function stripComments(css: string): string {
  return css.replace(/\/\*[\s\S]*?\*\//g, (comment) => comment.replace(/[^\n]/g, ' '));
}

function lineOf(text: string, index: number): number {
  return text.slice(0, index).split('\n').length;
}

function declarationRegex(entry: NewlyAvailable): RegExp {
  const sources = [
    ...entry.properties.map((property) => `(?<![\\w-])${property}\\s*:`),
    ...(entry.patterns ?? []),
  ];
  return new RegExp(sources.join('|'));
}

/** Preludio `@supports` que prueba alguna de las propiedades de la entrada. */
function supportsProves(prelude: string, entry: NewlyAvailable): boolean {
  return (
    /^@supports\b/.test(prelude) &&
    entry.supportedBy.some((property) => new RegExp(`\\(\\s*${property}\\s*:`).test(prelude))
  );
}

/**
 * Usos de funciones Newly available en CSS fuera de un `@supports` que las pruebe. Recorre el texto
 * por bloques `{}` guardando la pila de preludios. Excepción: los pseudo-elementos
 * `::view-transition-*` dentro de `prefers-reduced-motion: reduce`, que solo apagan animaciones.
 */
export function scanCss(source: string): Finding[] {
  const css = stripComments(source);
  const findings: Finding[] = [];
  const stack: string[] = [];
  let segmentStart = 0;
  for (let i = 0; i < css.length; i += 1) {
    const char = css[i];
    if (char !== '{' && char !== '}' && char !== ';') continue;
    const segment = css.slice(segmentStart, i);
    const text = segment.trim();
    if (char === '{') {
      if (!text.startsWith('@')) check(segment, segmentStart);
      stack.push(text);
    } else {
      if (char === ';' && !text.startsWith('@')) check(segment, segmentStart);
      if (char === '}') stack.pop();
    }
    segmentStart = i + 1;
  }

  function check(segment: string, offset: number) {
    for (const entry of NEWLY_AVAILABLE) {
      const match = declarationRegex(entry).exec(segment);
      if (!match) continue;
      if (stack.some((prelude) => supportsProves(prelude, entry))) continue;
      const pseudoOnly = match[0].startsWith('::');
      const reducedMotion = stack.some((prelude) =>
        /@media[^{]*prefers-reduced-motion\s*:\s*reduce/.test(prelude),
      );
      if (pseudoOnly && reducedMotion) continue;
      findings.push({ id: entry.id, line: lineOf(css, offset + match.index) });
    }
  }
  return findings;
}

/**
 * Propiedades arbitrarias de Tailwind (`[prop:valor]`) de la lista sin la variante `supports-[prop…]:`
 * en la misma clase.
 */
export function scanClasses(source: string): Finding[] {
  const findings: Finding[] = [];
  for (const token of source.matchAll(/[^\s'"`]+/g)) {
    for (const entry of NEWLY_AVAILABLE) {
      for (const property of entry.properties) {
        const arbitrary = new RegExp(`(?<!supports-)\\[${property}:`);
        const match = arbitrary.exec(token[0]);
        if (!match) continue;
        if (token[0].includes(`supports-[${property}`)) continue;
        findings.push({ id: entry.id, line: lineOf(source, (token.index ?? 0) + match.index) });
      }
    }
  }
  return findings;
}

const VIEW_TRANSITION_CALL = /startViewTransition\s*\(/;
const VIEW_TRANSITION_GUARD =
  /['"]startViewTransition['"]\s+in\s+document|typeof\s+document\.startViewTransition/;

/** Un archivo que llama a `startViewTransition` sin detectarla. */
export function scanViewTransitionCalls(source: string): Finding[] {
  if (!VIEW_TRANSITION_CALL.test(source) || VIEW_TRANSITION_GUARD.test(source)) return [];
  const index = source.search(VIEW_TRANSITION_CALL);
  return [{ id: 'view-transitions', line: lineOf(source, index) }];
}

function filesUnder(directory: string, accept: (path: string) => boolean): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) return filesUnder(path, accept);
    return accept(path) ? [path] : [];
  });
}

function label(path: string, finding: Finding): string {
  return `${relative(SRC, path).split('\\').join('/')}:${finding.line} (${finding.id})`;
}

const IS_TEST = /\.(test|spec)\.(ts|tsx)$/;
const normalized = (path: string) => path.split('\\').join('/');

describe('funciones Newly available solo con detección (spec browser-support)', () => {
  it('el CSS propio las usa dentro de un @supports que las pruebe', () => {
    const files = filesUnder(
      SRC,
      (path) => path.endsWith('.css') && !normalized(path).includes('/themes/fonts/'),
    );
    expect(files.length).toBeGreaterThan(0);
    const offenders = files.flatMap((path) =>
      scanCss(readFileSync(path, 'utf8')).map((finding) => label(path, finding)),
    );
    expect(offenders).toEqual([]);
  });

  it('las clases arbitrarias de Tailwind llevan la variante supports-[...]', () => {
    const files = filesUnder(SRC, (path) => path.endsWith('.tsx') && !IS_TEST.test(path));
    const offenders = files.flatMap((path) =>
      scanClasses(readFileSync(path, 'utf8')).map((finding) => label(path, finding)),
    );
    expect(offenders).toEqual([]);
  });

  it('todo startViewTransition propio va con detección', () => {
    const files = filesUnder(
      SRC,
      (path) => /\.(ts|tsx)$/.test(path) && !IS_TEST.test(path) && !path.endsWith('.d.ts'),
    );
    const offenders = files.flatMap((path) =>
      scanViewTransitionCalls(readFileSync(path, 'utf8')).map((finding) => label(path, finding)),
    );
    expect(offenders).toEqual([]);
  });
});

describe('escáner (casos sintéticos)', () => {
  it('señala animation-timeline suelto con su id y su línea', () => {
    const css = '.a {\n  color: red;\n  animation-timeline: view();\n}';
    expect(scanCss(css)).toEqual([{ id: 'scroll-driven', line: 3 }]);
  });

  it('acepta la misma declaración dentro de @supports', () => {
    const css =
      '@supports (animation-timeline: view()) {\n  .a {\n    animation-timeline: view();\n  }\n}';
    expect(scanCss(css)).toEqual([]);
  });

  it('un @supports de otra propiedad no la habilita', () => {
    const css = '@supports (display: grid) { .a { animation-timeline: view(); } }';
    expect(scanCss(css)).toHaveLength(1);
  });

  it('no cuenta los comentarios ni el preludio del propio @supports', () => {
    const css =
      '/* animation-timeline: view(); */\n@supports (font-size-adjust: from-font) {\n  body { font-size-adjust: from-font; }\n}';
    expect(scanCss(css)).toEqual([]);
  });

  it('deja pasar ::view-transition dentro de prefers-reduced-motion y lo señala fuera', () => {
    const reduced =
      '@media (prefers-reduced-motion: reduce) { ::view-transition-group(*) { animation: none; } }';
    expect(scanCss(reduced)).toEqual([]);
    expect(scanCss('::view-transition-group(*) { animation: none; }')).toEqual([
      { id: 'view-transitions', line: 1 },
    ]);
  });

  it('señala [content-visibility:auto] sin variante y acepta la que lleva supports-[...]', () => {
    expect(scanClasses('className="[content-visibility:auto]"')).toEqual([
      { id: 'content-visibility', line: 1 },
    ]);
    expect(
      scanClasses('className="supports-[content-visibility:auto]:[content-visibility:auto]"'),
    ).toEqual([]);
  });

  it('señala document.startViewTransition( sin detección y lo acepta con ella', () => {
    expect(scanViewTransitionCalls('document.startViewTransition(() => go());')).toEqual([
      { id: 'view-transitions', line: 1 },
    ]);
    expect(
      scanViewTransitionCalls(
        "if ('startViewTransition' in document) document.startViewTransition(() => go());",
      ),
    ).toEqual([]);
    expect(
      scanViewTransitionCalls(
        'if (typeof document.startViewTransition === "function") document.startViewTransition(go);',
      ),
    ).toEqual([]);
  });
});
