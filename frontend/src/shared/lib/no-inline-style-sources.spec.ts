import { describe, expect, it } from 'vitest';
import { listProductionSources } from '@/test/source-files';

// D2 y D4 de `enforce-strict-site-csp`: nada del código propio puede crear estilos que una CSP sin
// `'unsafe-inline'` bloquee, ni volver a Google Fonts ni a `sonner`.
const FORBIDDEN: { name: string; test: RegExp }[] = [
  { name: 'dangerouslySetInnerHTML', test: /dangerouslySetInnerHTML/ },
  { name: "createElement('style')", test: /createElement\(\s*['"`]style['"`]\s*\)/ },
  { name: 'insertAdjacentHTML', test: /insertAdjacentHTML/ },
  { name: 'innerHTML con style', test: /innerHTML[^\n;]*<style|innerHTML[^\n;]*style\s*=/ },
  { name: 'Google Fonts', test: /fonts\.(googleapis|gstatic)\.com/ },
  { name: 'sonner', test: /from\s+['"]sonner['"]|import\(\s*['"]sonner['"]\s*\)/ },
];

/** Devuelve `archivo: motivo` por cada coincidencia en las fuentes dadas. */
export function findForbidden(sources: { path: string; text: string }[]): string[] {
  return sources.flatMap(({ path, text }) =>
    FORBIDDEN.filter((rule) => rule.test.test(text)).map((rule) => `${path}: ${rule.name}`),
  );
}

describe('Código fuente sin fuentes de estilos bloqueables por la CSP', () => {
  it('frontend/src no usa dangerouslySetInnerHTML, <style> dinámicos, Google Fonts ni sonner', () => {
    expect(findForbidden(listProductionSources())).toEqual([]);
  });

  it('el detector falla con un caso sintético que importa sonner', () => {
    const sintetico = [{ path: 'src/x.ts', text: "import { toast } from 'sonner';" }];
    expect(findForbidden(sintetico)).toEqual(['src/x.ts: sonner']);
  });

  it('detecta también <style> creados a mano y Google Fonts', () => {
    const sintetico = [
      { path: 'a.ts', text: "document.createElement('style')" },
      { path: 'b.ts', text: 'https://fonts.googleapis.com/css2' },
    ];
    expect(findForbidden(sintetico)).toEqual([
      "a.ts: createElement('style')",
      'b.ts: Google Fonts',
    ]);
  });
});
