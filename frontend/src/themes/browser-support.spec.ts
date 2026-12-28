import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/** Vitest corre desde la carpeta frontend. */
const ROOT = process.cwd();

/** Consulta declarada por la política de navegadores (D1 de `adopt-browser-support-policy`). */
const DECLARED_QUERY = ['baseline widely available', 'not firefox < 128'];

/**
 * Destino de `'baseline-widely-available'` en Vite 8.2.2 (`ESBUILD_BASELINE_WIDELY_AVAILABLE_TARGET`
 * en `node_modules/vite/dist/node`). Vite no lo exporta: se copia acá y el test de la major avisa
 * cuando hay que revisarlo.
 */
const VITE_WIDELY_TARGET = ['chrome111', 'edge111', 'firefox114', 'safari16.4', 'ios16.4'];
const VITE_MAJOR = 8;

/** Piso de Tailwind 4 (`@tailwindcss/node`, Lightning CSS: `@property` y `color-mix`). */
const TAILWIND_FLOOR = { chrome: '111', firefox: '128', safari: '16.4', ios_saf: '16.4' };

/** Nombre de `browserslist` de cada navegador del destino de Vite. */
const BROWSERSLIST_NAME: Record<string, string> = {
  chrome: 'chrome',
  edge: 'edge',
  firefox: 'firefox',
  safari: 'safari',
  ios: 'ios_saf',
};

type Floors = Record<string, string>;

/** Compara versiones numéricas por tramos (`16.4` < `16.10`; `18.5-18.7` cuenta como `18.5`). */
export function compareVersions(a: string, b: string): number {
  const parts = (value: string) => (value.split('-')[0] ?? '').split('.').map(Number);
  const left = parts(a);
  const right = parts(b);
  for (let i = 0; i < Math.max(left.length, right.length); i += 1) {
    const diff = (left[i] ?? 0) - (right[i] ?? 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

/** Versión mínima por navegador de una lista `['chrome 125', …]` de `browserslist`. */
export function minimumVersions(resolved: string[]): Floors {
  const floors: Floors = {};
  for (const entry of resolved) {
    const [name, version] = entry.split(' ');
    if (!name || !version) continue;
    const current = floors[name];
    if (current === undefined || compareVersions(version, current) < 0) floors[name] = version;
  }
  return floors;
}

/** Navegadores cuyo piso queda por debajo de un destino (`{ chrome: '111' }`); vacío si cumple. */
export function floorsBelow(floors: Floors, target: Floors): string[] {
  return Object.entries(target)
    .filter(([name, version]) => {
      const floor = floors[name];
      return floor !== undefined && compareVersions(floor, version) < 0;
    })
    .map(([name]) => name);
}

function viteTargetAsFloors(): Floors {
  const floors: Floors = {};
  for (const item of VITE_WIDELY_TARGET) {
    const match = /^([a-z]+)([\d.]+)$/.exec(item);
    const name = match?.[1] ? BROWSERSLIST_NAME[match[1]] : undefined;
    if (match?.[2] && name) floors[name] = match[2];
  }
  return floors;
}

async function resolveQuery(query: string[]): Promise<string[]> {
  // Sin avisos de datos viejos en la salida del CI: se fijan antes de cargar las librerías.
  process.env.BROWSERSLIST_IGNORE_OLD_DATA = '1';
  process.env.BASELINE_BROWSER_MAPPING_IGNORE_OLD_DATA = '1';
  const { default: browserslist } = await import('browserslist');
  return browserslist(query);
}

const MAIN_BROWSERS = ['chrome', 'edge', 'firefox', 'safari', 'ios_saf'];

describe('política de navegadores (change adopt-browser-support-policy)', () => {
  it('package.json declara exactamente la consulta de la política', () => {
    const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')) as {
      browserslist?: unknown;
    };
    expect(pkg.browserslist).toEqual(DECLARED_QUERY);
  });

  it('el piso que resuelve browserslist no queda por debajo del destino de Vite ni del de Tailwind 4', async () => {
    const floors = minimumVersions(await resolveQuery(DECLARED_QUERY));
    for (const name of MAIN_BROWSERS) expect(floors[name], name).toBeDefined();

    expect(floorsBelow(floors, viteTargetAsFloors())).toEqual([]);
    expect(floorsBelow(floors, TAILWIND_FLOOR)).toEqual([]);
  });

  it('Vite sigue en la major cuyo destino se copió acá (revisar VITE_WIDELY_TARGET al subir)', () => {
    const vite = JSON.parse(readFileSync(join(ROOT, 'node_modules/vite/package.json'), 'utf8')) as {
      version: string;
    };
    expect(Number(vite.version.split('.')[0])).toBe(VITE_MAJOR);
  });

  it('vite.config.ts fija build.target en baseline-widely-available', () => {
    const config = readFileSync(join(ROOT, 'vite.config.ts'), 'utf8');
    expect(config).toMatch(/target:\s*'baseline-widely-available'/);
  });

  it('señala un piso por debajo del destino (caso sintético chrome >= 100)', async () => {
    const floors = minimumVersions(await resolveQuery(['chrome >= 100']));
    expect(floorsBelow(floors, viteTargetAsFloors())).toEqual(['chrome']);
    expect(floorsBelow(floors, TAILWIND_FLOOR)).toEqual(['chrome']);
  });

  it('compara versiones por tramos, no como texto', () => {
    expect(compareVersions('16.10', '16.4')).toBeGreaterThan(0);
    expect(compareVersions('18.5-18.7', '16.4')).toBeGreaterThan(0);
    expect(compareVersions('17.5', '17.5')).toBe(0);
  });
});
