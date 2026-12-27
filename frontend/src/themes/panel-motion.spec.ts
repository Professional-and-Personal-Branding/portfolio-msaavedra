import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

/** Vitest corre desde la carpeta frontend. */
const SRC = join(process.cwd(), 'src');
const PANEL = join(SRC, 'features/backoffice');
const MAX_DURATION_MS = 150;

function tsxFiles(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) return tsxFiles(path);
    return /\.tsx$/.test(entry.name) && !/\.(test|spec)\.tsx$/.test(entry.name) ? [path] : [];
  });
}

/** Clase `transition`, `transition-colors`, `transition-all`…, sin contar `motion-reduce:transition-none`. */
const TRANSITION = /(?<![\w:.-])transition(?:-(?!none)[a-z[\]-]+)?(?![\w-])/;

/** Líneas (base 1) con una transición sin `motion-reduce:transition-none` o con una duración mayor a 150 ms. */
export function offendingMotionLines(source: string): number[] {
  const bad: number[] = [];
  source.split('\n').forEach((line, index) => {
    const slow = [...line.matchAll(/(?<![\w-])duration-(\d+)(?![\w-])/g)].some(
      (match) => Number(match[1]) > MAX_DURATION_MS,
    );
    const unguarded = TRANSITION.test(line) && !line.includes('motion-reduce:transition-none');
    if (slow || unguarded) bad.push(index + 1);
  });
  return bad;
}

describe('transiciones del panel (D5 de restyle-admin-shell-and-components)', () => {
  it('todas duran 150 ms o menos y se apagan con prefers-reduced-motion', () => {
    const offenders: string[] = [];
    for (const file of tsxFiles(PANEL)) {
      for (const line of offendingMotionLines(readFileSync(file, 'utf8'))) {
        offenders.push(`${relative(SRC, file).split('\\').join('/')}:${line}`);
      }
    }
    expect(offenders).toEqual([]);
  });

  it('señala una transición sin motion-reduce y una duración de 300 ms (casos sintéticos)', () => {
    expect(offendingMotionLines('<a className="transition-colors">')).toEqual([1]);
    expect(
      offendingMotionLines('<a className="transition duration-300 motion-reduce:transition-none">'),
    ).toEqual([1]);
  });

  it('deja pasar una transición corta y apagada, y los spinners', () => {
    expect(
      offendingMotionLines(
        '<a className="transition-colors duration-150 motion-reduce:transition-none">',
      ),
    ).toEqual([]);
    expect(offendingMotionLines('<Loader2 className="animate-spin" />')).toEqual([]);
  });
});
