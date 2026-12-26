import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const CSS = readFileSync(resolve(__dirname, 'theme.css'), 'utf-8');

/** Contenido del bloque `@theme inline { ... }` (sin llaves anidadas). */
function themeInlineBlock(css: string): string {
  const start = css.indexOf('@theme inline');
  if (start < 0) throw new Error('sin bloque @theme inline');
  const open = css.indexOf('{', start);
  const close = css.indexOf('}', open);
  return css.slice(open + 1, close);
}

/** Líneas del bloque con un color literal (hex, rgb, hsl u oklch). */
export function literalColorLines(block: string): string[] {
  return block.split('\n').filter((line) => /#[0-9a-f]{3,8}\b|\b(rgba?|hsla?|oklch)\(/i.test(line));
}

describe('theme.css (D8 de relook-theme-tokens)', () => {
  it('@theme inline no tiene colores literales: todo sale de variables --t-*', () => {
    expect(literalColorLines(themeInlineBlock(CSS))).toEqual([]);
  });

  it('el detector señala un literal agregado al bloque', () => {
    const bloque = `${themeInlineBlock(CSS)}\n  --color-success: #00bc7d;\n`;
    expect(literalColorLines(bloque)).toEqual(['  --color-success: #00bc7d;']);
  });

  it('los defaults de :root conservan literales y color-scheme oscuro', () => {
    const root = CSS.slice(CSS.indexOf(':root {'));
    expect(root).toMatch(/color-scheme:\s*dark/);
    expect(root).toMatch(/--t-border-strong:\s*#[0-9a-f]{6}/i);
  });

  it('--color-input sale del borde fuerte y --color-border del borde decorativo', () => {
    expect(CSS).toMatch(/--color-input:\s*var\(--t-border-strong\)/);
    expect(CSS).toMatch(/--color-border:\s*var\(--t-border\)/);
  });
});
