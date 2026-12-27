import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { describe, expect, it } from 'vitest';

/** Vitest corre desde la carpeta frontend. */
const SRC = join(process.cwd(), 'src');

/** Mínimo legible en rem (spec `web-accessibility` § Texto de 0,75rem o más sin tamaños en px). */
const MIN_REM = 0.75;

/** Única carpeta donde `pt` es correcto: la hoja imprimible mide en puntos. */
const PRINT_DIRECTORY = join('features', 'curated-view', 'print');

function tsxFiles(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) return tsxFiles(path);
    return /\.tsx$/.test(entry.name) && !/\.(test|spec)\.tsx$/.test(entry.name) ? [path] : [];
  });
}

/**
 * Líneas con un tamaño de texto arbitrario que la regla no permite: cualquier `text-[<n>px]`, un
 * `text-[<n>rem]` por debajo de 0,75 y un `text-[<n>pt]` fuera de la hoja imprimible.
 */
export function offendingLines(source: string, allowPoints: boolean): number[] {
  const bad: number[] = [];
  source.split('\n').forEach((line, index) => {
    for (const match of line.matchAll(/text-\[(\d*\.?\d+)(px|rem|pt)\]/g)) {
      const value = Number(match[1]);
      const unit = match[2];
      if (unit === 'px' || (unit === 'rem' && value < MIN_REM) || (unit === 'pt' && !allowPoints)) {
        bad.push(index + 1);
      }
    }
  });
  return bad;
}

describe('tamaños de texto (D3 de relook-typography-and-controls)', () => {
  it('ningún .tsx de producción usa tamaños en px ni por debajo de 0,75rem', () => {
    const offenders: string[] = [];
    for (const file of tsxFiles(SRC)) {
      const relativePath = relative(SRC, file);
      const lines = offendingLines(
        readFileSync(file, 'utf8'),
        relativePath.startsWith(PRINT_DIRECTORY + sep),
      );
      for (const line of lines) offenders.push(`${relativePath.split(sep).join('/')}:${line}`);
    }
    expect(offenders).toEqual([]);
  });

  it('señala text-[10px] y text-[0.7rem]', () => {
    expect(
      offendingLines('<p className="text-[10px]">\n<p className="text-[0.7rem]">', false),
    ).toEqual([1, 2]);
  });

  it('permite 0,75rem o más y los puntos de la hoja imprimible', () => {
    expect(offendingLines('<p className="text-[0.75rem] text-[1rem]">', false)).toEqual([]);
    expect(offendingLines('<p className="text-[18pt]">', true)).toEqual([]);
    expect(offendingLines('<p className="text-[18pt]">', false)).toEqual([1]);
  });
});
