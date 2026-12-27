import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { FRONTEND_ROOT, readFrontendFile } from '@/test/source-files';

beforeEach(() => {
  vi.resetModules();
});

/** Carga `fonts.ts` con los cargadores de hojas simulados (los `.css` no se evalúan en jsdom). */
async function loadFonts(failing: string[] = []) {
  const calls: string[] = [];
  const sheets = ['poppins', 'playfair-display', 'jetbrains-mono', 'lora', 'merriweather'];
  for (const sheet of sheets) {
    vi.doMock(`./fonts/${sheet}.css`, () => {
      calls.push(sheet);
      if (failing.includes(sheet)) throw new Error('sin red');
      return {};
    });
  }
  const mod = await import('./fonts');
  return { ...mod, calls };
}

describe('ensureFontLoaded (fuentes alojadas, D5 y D6 de enforce-strict-site-csp)', () => {
  it('el cargador de cada familia alojada corre una sola vez', async () => {
    const { ensureFontLoaded, calls } = await loadFonts();
    ensureFontLoaded('Playfair Display');
    ensureFontLoaded('Playfair Display');
    ensureFontLoaded(' Playfair Display ');
    await vi.waitFor(() => expect(calls).toEqual(['playfair-display']));
    expect(document.head.querySelector('link[href*="googleapis"]')).toBeNull();
  });

  it('cada familia de la lista tiene su hoja', async () => {
    const { ensureFontLoaded, calls } = await loadFonts();
    for (const family of ['Poppins', 'JetBrains Mono', 'Lora', 'Merriweather'])
      ensureFontLoaded(family);
    await vi.waitFor(() =>
      expect(calls.sort()).toEqual(['jetbrains-mono', 'lora', 'merriweather', 'poppins']),
    );
  });

  it('Inter y Georgia no cargan nada', async () => {
    const { ensureFontLoaded, calls } = await loadFonts();
    ensureFontLoaded('Inter');
    ensureFontLoaded('Georgia');
    ensureFontLoaded('Comic Sans');
    ensureFontLoaded('constructor');
    await Promise.resolve();
    expect(calls).toEqual([]);
  });

  it('una importación fallida libera la familia y permite reintentar', async () => {
    const { ensureFontLoaded, calls } = await loadFonts(['lora']);
    ensureFontLoaded('Lora');
    await vi.waitFor(() => expect(calls).toEqual(['lora']));
    await new Promise((resolveTick) => setTimeout(resolveTick, 0));
    ensureFontLoaded('Lora');
    await vi.waitFor(() => expect(calls).toEqual(['lora', 'lora']));
  });
});

describe('fuentes alojadas: pesos y licencias', () => {
  const families = [
    { family: 'Poppins', pkg: 'poppins', sheet: 'poppins' },
    { family: 'Playfair Display', pkg: 'playfair-display', sheet: 'playfair-display' },
    { family: 'JetBrains Mono', pkg: 'jetbrains-mono', sheet: 'jetbrains-mono' },
    { family: 'Lora', pkg: 'lora', sheet: 'lora' },
    { family: 'Merriweather', pkg: 'merriweather', sheet: 'merriweather' },
  ];

  it.each(families)('$family: cada @import de su hoja existe en el paquete', ({ pkg, sheet }) => {
    const css = readFrontendFile(`src/themes/fonts/${sheet}.css`);
    const imports = [...css.matchAll(/@import '@fontsource\/([^/']+)\/(latin-\d+\.css)';/g)];
    expect(imports.length).toBeGreaterThan(0);
    for (const [, importedPkg, file] of imports) {
      expect(importedPkg).toBe(pkg);
      expect(existsSync(resolve(FRONTEND_ROOT, 'node_modules/@fontsource', pkg, file!))).toBe(true);
    }
  });

  it('Lora no declara el peso 800 (su eje llega a 700)', () => {
    const css = readFrontendFile('src/themes/fonts/lora.css');
    expect(css).not.toContain('latin-800');
    expect(css).toContain('latin-700');
  });

  it.each(families)(
    '$family: la licencia OFL del paquete está en public/fonts/licenses',
    ({ pkg }) => {
      const copy = readFrontendFile(`public/fonts/licenses/${pkg}-OFL.txt`);
      const original = readFileSync(
        resolve(FRONTEND_ROOT, 'node_modules/@fontsource', pkg, 'LICENSE'),
        'utf8',
      );
      expect(copy).toBe(original);
      expect(copy).toContain('SIL Open Font License');
    },
  );
});

// D6 de `improve-mobile-performance`: `/fonts/*` se sirve como inmutable (Caddyfile).
describe('fuentes del propio origen', () => {
  const fontsDir = resolve(FRONTEND_ROOT, 'public/fonts');
  const woff2 = readdirSync(fontsDir).filter((name) => name.endsWith('.woff2'));

  it('hay al menos una y todas llevan la versión en el nombre (-v<n>)', () => {
    expect(woff2.length).toBeGreaterThan(0);
    for (const name of woff2) expect(name).toMatch(/-v\d+\.woff2$/);
  });

  it('cada fuente tiene su licencia junto al archivo', () => {
    expect(readdirSync(fontsDir)).toContain('OFL.txt');
  });

  it('theme.css e index.html apuntan al mismo archivo, y existe', () => {
    const css = readFrontendFile('src/themes/theme.css');
    const html = readFrontendFile('index.html');
    const fromCss = /url\(['"]?\/fonts\/([^'")]+\.woff2)['"]?\)/.exec(css)?.[1];
    const fromHtml = /<link[^>]*rel="preload"[^>]*href="\/fonts\/([^"]+\.woff2)"/s.exec(html)?.[1];

    expect(fromCss).toBeDefined();
    expect(fromHtml).toBe(fromCss);
    expect(woff2).toContain(fromCss);
  });

  it('el preload de la fuente es CORS (crossorigin) y de tipo woff2', () => {
    const html = readFrontendFile('index.html');
    const preload = /<link[^>]*as="font"[^>]*>/s.exec(html)?.[0] ?? '';
    expect(preload).toContain('type="font/woff2"');
    expect(preload).toContain('crossorigin');
  });

  it('index.html no menciona fonts.googleapis.com ni fonts.gstatic.com', () => {
    const html = readFrontendFile('index.html');
    expect(html).not.toContain('fonts.googleapis.com');
    expect(html).not.toContain('fonts.gstatic.com');
  });
});

describe('THEME_FONT_FAMILIES (restyle-admin-shell-and-components, D8)', () => {
  it('lista Inter, las familias que sabe cargar y Georgia, en ese orden', async () => {
    const { THEME_FONT_FAMILIES } = await import('./fonts');
    expect(THEME_FONT_FAMILIES).toEqual([
      'Inter',
      'Poppins',
      'Playfair Display',
      'JetBrains Mono',
      'Lora',
      'Merriweather',
      'Georgia',
    ]);
  });
});
