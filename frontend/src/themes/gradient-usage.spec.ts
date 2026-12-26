import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

/** Vitest corre desde la carpeta frontend. */
const SRC = join(process.cwd(), 'src');

/**
 * Carpetas de la vista pública donde el texto no puede llevar degradado (D4 de
 * `relook-components`). El panel queda fuera hasta el change 16, que extiende la regla y retira
 * la utilidad `text-gradient`.
 */
const DIRECTORIES = ['shared/components/portfolio', 'features/curated-view', 'features/navigation'];

function tsxFiles(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) return tsxFiles(path);
    return /\.tsx$/.test(entry.name) && !/\.(test|spec)\.tsx$/.test(entry.name) ? [path] : [];
  });
}

/** Clases que pintan texto con degradado o lo dejan transparente para ver el fondo. */
const FORBIDDEN = /(?<![\w-])(text-gradient|bg-clip-text|text-transparent)(?![\w-])/;

/** Líneas (base 1) con una clase prohibida. */
export function offendingLines(source: string): number[] {
  const bad: number[] = [];
  source.split('\n').forEach((line, index) => {
    if (FORBIDDEN.test(line)) bad.push(index + 1);
  });
  return bad;
}

describe('la vista pública no usa texto con degradado', () => {
  it('ningún componente público usa text-gradient, bg-clip-text ni text-transparent', () => {
    const offenders: string[] = [];
    for (const directory of DIRECTORIES) {
      for (const file of tsxFiles(join(SRC, directory))) {
        for (const line of offendingLines(readFileSync(file, 'utf8'))) {
          offenders.push(`${relative(SRC, file).split('\\').join('/')}:${line}`);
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
