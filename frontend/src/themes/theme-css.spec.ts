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

  describe('escala tipográfica fluida (D1 de relook-typography-and-controls)', () => {
    /** Bloque `@media <condición> { ... }` con llaves anidadas balanceadas. */
    function mediaBlocks(css: string, query: string): string[] {
      const blocks: string[] = [];
      let from = 0;
      for (;;) {
        const start = css.indexOf(`@media ${query}`, from);
        if (start < 0) return blocks;
        const open = css.indexOf('{', start);
        let depth = 1;
        let index = open + 1;
        while (depth > 0 && index < css.length) {
          if (css[index] === '{') depth += 1;
          if (css[index] === '}') depth -= 1;
          index += 1;
        }
        blocks.push(css.slice(open + 1, index - 1));
        from = index;
      }
    }

    it('todo clamp() de un paso vive dentro de @media screen', () => {
      const screen = mediaBlocks(CSS, 'screen').join('\n');
      const outside = mediaBlocks(CSS, 'screen').reduce(
        (css, block) => css.replace(block, ''),
        CSS,
      );
      expect(screen).toMatch(/--t-step-4:\s*calc\(clamp\(/);
      expect(outside).not.toMatch(/--t-step-[\d-]+:[^;]*clamp\(/);
    });

    it('el máximo de cada paso fluido es 2,5 veces su mínimo o menos', () => {
      const steps = [
        ...CSS.matchAll(/--t-step-(\d):\s*calc\(clamp\(([\d.]+)rem,[^,]+,\s*([\d.]+)rem\)/g),
      ];
      expect(steps.map((step) => step[1])).toEqual(['1', '2', '3', '4']);
      for (const [, id, min, max] of steps) {
        expect(Number(max) / Number(min), `paso ${id}`).toBeLessThanOrEqual(2.5);
      }
    });

    it('cada paso se multiplica por --t-scale y los define también [data-theme]', () => {
      const fixed = CSS.slice(CSS.search(/:root,\s*\[data-theme\] \{/));
      for (const id of ['-1', '1', '2', '3', '4']) {
        expect(fixed).toMatch(new RegExp(`--t-step-${id}:[^;]*var\\(--t-scale\\)`));
      }
    });

    it('--t-control-h pasa a 2,75rem solo con puntero grueso en pantalla', () => {
      expect(CSS).toMatch(/--t-control-h:\s*2\.5rem/);
      const coarse = mediaBlocks(CSS, 'screen and (pointer: coarse)').join('\n');
      expect(coarse).toMatch(/--t-control-h:\s*2\.75rem/);
    });

    it('los radios chico y medio son proporcionales al del tema', () => {
      expect(CSS).toMatch(/--t-radius-sm:\s*calc\(var\(--t-radius\) \* 0\.5\)/);
      expect(CSS).toMatch(/--t-radius-md:\s*calc\(var\(--t-radius\) \* 0\.75\)/);
      expect(CSS).toMatch(/--radius-md:\s*var\(--t-radius-md\)/);
    });
  });
});
