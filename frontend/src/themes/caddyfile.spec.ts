import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { readFrontendFile } from '@/test/source-files';

// D5/D6 de `polish-pre-deploy-cleanup`: la regla de caché por defecto del sitio. Sin el prefijo `?`,
// Caddy agrega `no-cache` aunque la API ya mande su `Cache-Control` y la respuesta sale con dos
// líneas. Este test falla antes de que lo vea el paso de Docker del CI.
describe('Caddyfile: Cache-Control por defecto', () => {
  const lineas = readFrontendFile('Caddyfile')
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l !== '' && !l.startsWith('#'));

  it('la regla @noCache usa `?Cache-Control "no-cache"` (valor por defecto, no cabecera agregada)', () => {
    expect(lineas).toContain('header @noCache ?Cache-Control "no-cache"');
  });

  it('ninguna directiva `header @noCache Cache-Control` queda sin el prefijo', () => {
    expect(lineas.filter((l) => /^header @noCache\s+Cache-Control\b/.test(l))).toEqual([]);
  });

  it('los assets y las fuentes siguen siendo inmutables', () => {
    expect(lineas).toContain(
      'header /assets/* Cache-Control "public, max-age=31536000, immutable"',
    );
    expect(lineas).toContain('header /fonts/* Cache-Control "public, max-age=31536000, immutable"');
  });
});

// D1 y D3 de `enforce-strict-site-csp`: la CSP del sitio sin 'unsafe-inline' ni terceros, con el
// hash del <style> fijo de Radix Select recalculado desde `node_modules`.
describe('Caddyfile: CSP estricta', () => {
  const POLICY =
    "default-src 'self'; script-src 'self'; style-src 'self' 'sha256-441zG27rExd4/il+NvIqyL8zFx5XmyNQtE381kSkUJk=' 'sha256-47DEQpj8HBSa+/TImW+5JCeuQeRkm5NMpJWZG3hSuFU='; font-src 'self'; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'";

  const lineas = readFrontendFile('Caddyfile')
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.startsWith('header {$CSP_HEADER'));
  const linea = lineas[0] ?? '';
  const politica = /"([^"]*)"/.exec(linea)?.[1] ?? '';

  it('hay una sola línea de CSP y su nombre de cabecera sale de CSP_HEADER', () => {
    expect(lineas).toHaveLength(1);
    expect(linea.startsWith('header {$CSP_HEADER:Content-Security-Policy} ')).toBe(true);
  });

  it('la política es exactamente la de D1', () => {
    expect(politica).toBe(POLICY);
  });

  it("no autoriza 'unsafe-inline', 'unsafe-eval' ni a Google", () => {
    for (const prohibido of ['unsafe-inline', 'unsafe-eval', 'googleapis', 'gstatic']) {
      expect(politica).not.toContain(prohibido);
    }
  });

  it('los hashes son el SHA-256 del <style> de SelectViewport en node_modules y el de la cadena vacía', () => {
    const fuente = readFrontendFile('node_modules/@radix-ui/react-select/dist/index.mjs');
    const html = /__html:\s*`([^`]*)`/.exec(fuente)?.[1];
    expect(html).toBeDefined();
    const hash = `'sha256-${createHash('sha256')
      .update(html as string, 'utf8')
      .digest('base64')}'`;
    // El de la cadena vacía existe porque React 19 vuelve a asignar `innerHTML` al <style> conectado en cada
    // render de `SelectViewport` y Chrome evalúa el vaciado previo (D3 de `enforce-strict-site-csp`); no autoriza nada.
    const vacio = `'sha256-${createHash('sha256').update('', 'utf8').digest('base64')}'`;
    expect(vacio).toBe("'sha256-47DEQpj8HBSa+/TImW+5JCeuQeRkm5NMpJWZG3hSuFU='");
    expect(politica.match(/'sha256-[^']+'/g)).toEqual([hash, vacio]);
  });
});
