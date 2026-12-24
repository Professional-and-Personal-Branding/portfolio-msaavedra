import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

/** Vitest corre desde la carpeta frontend. */
const ROOT = join(process.cwd(), 'src/features/backoffice');

function tsxFiles(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) return tsxFiles(path);
    return /\.tsx$/.test(entry.name) && !/\.(test|spec)\.tsx$/.test(entry.name) ? [path] : [];
  });
}

/**
 * Devuelve `archivo:n` de cada `<Button …>` con `size="icon…"`: un botón de solo ícono tiene que
 * ser un `IconButton`. Se mira la etiqueta completa (puede ocupar varias líneas) y no la línea:
 * `IconButton` también admite `size="icon-xs"`, que es correcto.
 */
export function findLooseIconButtons(files: { name: string; text: string }[]): string[] {
  return files.flatMap(({ name, text }) =>
    [...text.matchAll(/<Button(?=[\s>])[^>]*?size="icon[^"]*"/gs)].map((match) => {
      const line = text.slice(0, match.index).split('\n').length;
      return `${name}:${line}`;
    }),
  );
}

describe('IconButton es el único botón de solo ícono del panel', () => {
  it('el detector atrapa un Button con size="icon…" (también en varias líneas)', () => {
    const loose = findLooseIconButtons([
      {
        name: 'a.tsx',
        text: '<Button\n  variant="outline"\n  size="icon-sm"\n  aria-label="x"\n/>',
      },
    ]);
    expect(loose).toEqual(['a.tsx:1']);
  });

  it('el detector deja pasar un IconButton y un Button de texto', () => {
    const loose = findLooseIconButtons([
      {
        name: 'b.tsx',
        text: '<IconButton size="icon-xs" label="x" />\n<Button size="sm">Guardar</Button>',
      },
    ]);
    expect(loose).toEqual([]);
  });

  it('ningún <Button> de producción del panel usa size="icon…"', () => {
    const files = tsxFiles(ROOT).map((path) => ({
      name: relative(ROOT, path).replaceAll('\\', '/'),
      text: readFileSync(path, 'utf8'),
    }));
    expect(findLooseIconButtons(files)).toEqual([]);
  });
});
