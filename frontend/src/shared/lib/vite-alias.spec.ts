import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import config from '../../../vite.config';

// D2 de `enforce-strict-site-csp`: el alias de `react-style-singleton` apunta a un archivo que existe.
describe('vite.config: alias de react-style-singleton', () => {
  it('coincide solo con el nombre exacto y resuelve a un archivo existente', () => {
    const alias = config.resolve?.alias;
    expect(Array.isArray(alias)).toBe(true);
    const entry = (alias as { find: string | RegExp; replacement: string }[]).find(
      (item) => item.find instanceof RegExp && item.find.test('react-style-singleton'),
    );
    expect(entry).toBeDefined();
    expect((entry!.find as RegExp).test('react-style-singleton/dist/es2015/index.js')).toBe(false);
    expect(existsSync(entry!.replacement)).toBe(true);
    expect(entry!.replacement.replaceAll('\\', '/')).toMatch(
      /src\/shared\/lib\/style-singleton\.ts$/,
    );
  });

  it('assetsInlineLimit nunca incrusta una fuente', () => {
    const limit = config.build?.assetsInlineLimit;
    expect(typeof limit).toBe('function');
    const decide = limit as (filePath: string, content: Buffer) => boolean | undefined;
    expect(decide('/x/a.woff2', Buffer.alloc(10))).toBe(false);
    expect(decide('/x/a.woff', Buffer.alloc(10))).toBe(false);
    expect(decide('/x/a.png', Buffer.alloc(10))).toBeUndefined();
  });
});
