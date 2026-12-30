import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const CSS = readFileSync(resolve(__dirname, 'theme.css'), 'utf-8');

/** Contenido del bloque que sigue a `header`, con llaves anidadas balanceadas. */
function blockAfter(css: string, header: string): string {
  const start = css.indexOf(header);
  if (start < 0) throw new Error(`sin ${header}`);
  const open = css.indexOf('{', start);
  let depth = 1;
  let index = open + 1;
  while (depth > 0 && index < css.length) {
    if (css[index] === '{') depth += 1;
    if (css[index] === '}') depth -= 1;
    index += 1;
  }
  return css.slice(open + 1, index - 1);
}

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

  describe('movimiento (D2 y D3 de relook-motion)', () => {
    /** Bloque con llaves balanceadas que sigue a `header` (el primero que aparezca). */

    /** Todo el CSS salvo el interior de `@keyframes t-enter` y del `@supports` de la entrada. */
    function outsideScrollBlocks(css: string): string {
      return [
        blockAfter(css, '@keyframes t-enter'),
        blockAfter(css, '@supports (animation-timeline: view())'),
      ].reduce((rest, block) => rest.replace(block, ''), css);
    }

    it('Tokens en el contenedor del tema', () => {
      const tokens = /:root,\s*\[data-theme\] \{[^}]*--t-dur-fast:[^}]*\}/.exec(CSS)?.[0] ?? '';
      expect(tokens).toMatch(/--t-dur-fast:\s*120ms/);
      expect(tokens).toMatch(/--t-dur-base:\s*calc\(200ms \* var\(--t-motion\)\)/);
      expect(tokens).toMatch(/--t-dur-slow:\s*calc\(450ms \* var\(--t-motion\)\)/);
      expect(tokens).toMatch(/--t-ease-out:\s*cubic-bezier\(0\.2, 0\.8, 0\.2, 1\)/);
      expect(tokens).toMatch(/--t-ease-in-out:\s*cubic-bezier\(0\.4, 0, 0\.2, 1\)/);
    });

    it('Curvas como utilidades', () => {
      const block = themeInlineBlock(CSS);
      expect(block).toMatch(/--ease-theme-out:\s*var\(--t-ease-out\)/);
      expect(block).toMatch(/--ease-theme-in-out:\s*var\(--t-ease-in-out\)/);
    });

    it('surface-card usa los tokens en la transición', () => {
      const card = blockAfter(CSS, '@utility surface-card');
      expect(card).toMatch(/transition:\s*border-color var\(--t-dur-fast\) var\(--t-ease-out\)/);
    });

    it('Keyframe con final explícito', () => {
      const keyframes = blockAfter(CSS, '@keyframes t-enter');
      expect(blockAfter(keyframes, 'from')).toMatch(/opacity:\s*0/);
      const to = blockAfter(keyframes, 'to');
      expect(to).toMatch(/opacity:\s*1/);
      expect(to).toMatch(/translate:\s*none/);

      const supports = blockAfter(CSS, '@supports (animation-timeline: view())');
      const media = blockAfter(
        supports,
        '@media screen and (prefers-reduced-motion: no-preference)',
      );
      expect(media).toMatch(/\[data-motion='scroll'\]\s*\{/);
      expect(media).toMatch(/animation-timeline:\s*view\(\)/);
      expect(media).toMatch(/animation-range:\s*entry 0% entry 20%/);
      expect(media).toMatch(/animation:\s*t-enter var\(--t-ease-out\) both/);

      // Ninguna regla estática oculta `scroll`: fuera del keyframe, del @supports y de impresión no aparece.
      const rest = outsideScrollBlocks(CSS)
        .replace(blockAfter(CSS, '@media print'), '')
        .replace(/\/\*[\s\S]*?\*\//g, '');
      expect(rest).not.toMatch(/data-motion='scroll'/);
    });

    it('Impresión: scroll y on quedan visibles, sin desplazamiento ni animación', () => {
      const print = blockAfter(CSS, '@media print');
      const rule =
        /\[data-motion='on'\],\s*\[data-motion='scroll'\]\s*\{([^}]*)\}/.exec(print)?.[1] ?? '';
      expect(rule).toMatch(/opacity:\s*1 !important/);
      expect(rule).toMatch(/transform:\s*none !important/);
      expect(rule).toMatch(/translate:\s*none !important/);
      expect(rule).toMatch(/animation:\s*none !important/);
    });

    it('Motion alineado al token', async () => {
      const { ENTRANCE_DURATION, ENTRANCE_EASE } = await import('./entrance-animation');
      const slow = /--t-dur-slow:\s*calc\((\d+)ms \* var\(--t-motion\)\)/.exec(CSS);
      expect(ENTRANCE_DURATION).toBeCloseTo(Number(slow?.[1]) / 1000, 5);
      const ease = /--t-ease-out:\s*cubic-bezier\(([^)]+)\)/.exec(CSS);
      expect(ENTRANCE_EASE).toEqual((ease?.[1] ?? '').split(',').map(Number));
    });
  });

  describe('transición entre perfiles (D3 de relook-view-transitions)', () => {
    const sinComentarios = CSS.replace(/\/\*[\s\S]*?\*\//g, '');

    it('Reglas condicionadas: fundido de la raíz y barra solo dentro de @supports y @media', () => {
      const supports = blockAfter(sinComentarios, '@supports (view-transition-name: none)');
      const media = blockAfter(
        supports,
        '@media screen and (prefers-reduced-motion: no-preference)',
      );
      expect(media).toMatch(/::view-transition-old\(root\),\s*::view-transition-new\(root\)/);
      expect(media).toMatch(/animation-duration:\s*var\(--t-dur-base\)/);
      expect(media).toMatch(/animation-timing-function:\s*var\(--t-ease-in-out\)/);
      expect(media).toMatch(/\.vt-topbar\s*\{[^}]*view-transition-name:\s*topbar/);

      // Fuera de ese bloque solo queda el apagado con `reduce`.
      const resto = sinComentarios.replace(
        `@supports (view-transition-name: none) {${supports}}`,
        '',
      );
      expect(resto).not.toMatch(/view-transition-name/);
      expect(resto).not.toMatch(/::view-transition-(old|new)\(root\)/);
    });

    it('Con movimiento reducido apaga las animaciones de los grupos, las fotos viejas y las nuevas', () => {
      const reduce = blockAfter(sinComentarios, '@media (prefers-reduced-motion: reduce)');
      expect(reduce).toMatch(/::view-transition-group\(\*\)/);
      expect(reduce).toMatch(/::view-transition-old\(\*\)/);
      expect(reduce).toMatch(/::view-transition-new\(\*\)/);
      expect(reduce).toMatch(/animation:\s*none !important/);
    });

    it('no agrega <style> ni atributos style (CSP estricta)', () => {
      expect(CSS).not.toMatch(/<style|style=/);
    });
  });

  describe('indicio de carga del cambio de perfil (D2 de polish-motion-range-and-nav-pending)', () => {
    const sinComentarios = CSS.replace(/\/\*[\s\S]*?\*\//g, '');

    it('la barra es de 3 px, usa el ink del acento y no tiene colores literales', () => {
      const base = /\.t-progress\s*\{([^}]*)\}/.exec(sinComentarios)?.[1] ?? '';
      expect(base).toMatch(/position:\s*absolute/);
      expect(base).toMatch(/bottom:\s*0/);
      expect(base).toMatch(/height:\s*3px/);
      const tramo = /\.t-progress::before\s*\{([^}]*)\}/.exec(sinComentarios)?.[1] ?? '';
      expect(tramo).toMatch(/background-color:\s*var\(--t-accent-ink\)/);
      expect(literalColorLines(`${base}\n${tramo}`)).toEqual([]);
    });

    it('sin animación por defecto: el tramo se mueve solo con movimiento permitido', () => {
      const media = blockAfter(
        sinComentarios,
        '@media screen and (prefers-reduced-motion: no-preference) {\n  .t-progress',
      );
      expect(media).toMatch(/\.t-progress::before\s*\{[^}]*animation:\s*t-progress/);
      // Fuera de ese bloque ninguna regla del indicio anima: con `reduce` queda una barra quieta.
      const fuera = sinComentarios.replace(media, '');
      expect(fuera).not.toMatch(/animation:\s*t-progress/);
    });

    it('en impresión no se muestra', () => {
      expect(blockAfter(sinComentarios, '@media print')).toMatch(
        /\.t-progress\s*\{\s*display:\s*none/,
      );
    });
  });
});
