import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

/** Vitest corre desde la carpeta frontend. */
const SRC = join(process.cwd(), 'src');

/**
 * Carpetas de la vista pública donde el texto no puede llevar texto transparente (D4 de
 * `relook-components`); el resto de `src/` queda cubierto por la regla de degradados (D5 de
 * `restyle-admin-shell-and-components`).
 */
const PUBLIC_DIRECTORIES = [
  'shared/components/portfolio',
  'features/curated-view',
  'features/navigation',
];

/** Únicos archivos con `bg-brand-gradient`: el ícono de marca, decorativo, del login y del token. */
const GRADIENT_ICON_ALLOWED = new Set([
  'features/backoffice/auth/LoginPage.tsx',
  'features/curated-view/components/AccessTokenForm.tsx',
]);

function tsxFiles(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) return tsxFiles(path);
    return /\.tsx$/.test(entry.name) && !/\.(test|spec)\.tsx$/.test(entry.name) ? [path] : [];
  });
}

function relativePath(file: string): string {
  return relative(SRC, file).split('\\').join('/');
}

/** Clases que pintan texto con degradado o lo dejan transparente para ver el fondo. */
const TEXT_FORBIDDEN = /(?<![\w-])(text-gradient|bg-clip-text|text-transparent)(?![\w-])/;
/** Degradados de fondo: nunca como estado, solo el ícono de marca. */
const BACKGROUND_FORBIDDEN = /(?<![\w-])bg-brand-gradient(?![\w-])/;

function linesMatching(source: string, pattern: RegExp): number[] {
  const bad: number[] = [];
  source.split('\n').forEach((line, index) => {
    if (pattern.test(line)) bad.push(index + 1);
  });
  return bad;
}

/** Líneas (base 1) con una clase de texto prohibida. */
export function offendingLines(source: string): number[] {
  return linesMatching(source, TEXT_FORBIDDEN);
}

/** Líneas (base 1) con un degradado de fondo. */
export function gradientBackgroundLines(source: string): number[] {
  return linesMatching(source, BACKGROUND_FORBIDDEN);
}

describe('la vista pública no usa texto con degradado', () => {
  it('ningún componente público usa text-gradient, bg-clip-text ni text-transparent', () => {
    const offenders: string[] = [];
    for (const directory of PUBLIC_DIRECTORIES) {
      for (const file of tsxFiles(join(SRC, directory))) {
        for (const line of offendingLines(readFileSync(file, 'utf8'))) {
          offenders.push(`${relativePath(file)}:${line}`);
        }
      }
    }
    expect(offenders).toEqual([]);
  });

  it('señala un Stats.tsx que vuelva a usar text-gradient (caso sintético)', () => {
    const sintetico = [
      '<li>',
      '  <p className="text-step-3 font-extrabold text-gradient tabular-nums">{value}</p>',
      '</li>',
    ].join('\n');
    expect(offendingLines(sintetico)).toEqual([2]);
  });

  it('señala bg-clip-text y text-transparent, y deja pasar text-text', () => {
    expect(offendingLines('<h1 className="bg-clip-text text-transparent">')).toEqual([1]);
    expect(offendingLines('<h1 className="text-text">')).toEqual([]);
  });
});

describe('nada en src/ expresa un estado con degradado (restyle-admin-shell-and-components, D5)', () => {
  const files = tsxFiles(SRC);

  it('ningún archivo usa text-gradient ni bg-clip-text', () => {
    const offenders: string[] = [];
    for (const file of files) {
      const source = readFileSync(file, 'utf8');
      for (const line of linesMatching(source, /(?<![\w-])(text-gradient|bg-clip-text)(?![\w-])/)) {
        offenders.push(`${relativePath(file)}:${line}`);
      }
    }
    expect(offenders).toEqual([]);
  });

  it('bg-brand-gradient queda solo en el ícono de marca del login y del formulario de token', () => {
    const offenders: string[] = [];
    for (const file of files) {
      if (GRADIENT_ICON_ALLOWED.has(relativePath(file))) continue;
      for (const line of gradientBackgroundLines(readFileSync(file, 'utf8'))) {
        offenders.push(`${relativePath(file)}:${line}`);
      }
    }
    expect(offenders).toEqual([]);
  });

  it('la utilidad text-gradient ya no existe en theme.css', () => {
    expect(readFileSync(join(SRC, 'themes/theme.css'), 'utf8')).not.toMatch(
      /@utility text-gradient/,
    );
  });

  it('señala un DashboardPage.tsx que use bg-brand-gradient o text-gradient (casos sintéticos)', () => {
    expect(gradientBackgroundLines('<div className="rounded-t-sm bg-brand-gradient" />')).toEqual([
      1,
    ]);
    expect(gradientBackgroundLines('<div className="bg-brand" />')).toEqual([]);
    expect(offendingLines('<p className="text-2xl text-gradient">')).toEqual([1]);
  });
});
