import { createRequire } from 'node:module';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { stylesheetSingleton } from './style-singleton';
import * as own from './style-singleton';

// D2 de `enforce-strict-site-csp`. jsdom no trae `adoptedStyleSheets` ni `CSSStyleSheet.replaceSync`:
// se simulan acá, en el propio archivo (`src/test/setup.ts` no se toca).
class FakeSheet {
  css = '';
  replaceSync(css: string) {
    this.css = css;
  }
}

const original = {
  sheet: Object.getOwnPropertyDescriptor(globalThis, 'CSSStyleSheet'),
  adopted: Object.getOwnPropertyDescriptor(document, 'adoptedStyleSheets'),
};

function simulateSupport() {
  Object.defineProperty(globalThis, 'CSSStyleSheet', { value: FakeSheet, configurable: true });
  Object.defineProperty(document, 'adoptedStyleSheets', {
    value: [],
    writable: true,
    configurable: true,
  });
}

function restore() {
  if (original.sheet) Object.defineProperty(globalThis, 'CSSStyleSheet', original.sheet);
  else Reflect.deleteProperty(globalThis, 'CSSStyleSheet');
  if (original.adopted) Object.defineProperty(document, 'adoptedStyleSheets', original.adopted);
  else Reflect.deleteProperty(document, 'adoptedStyleSheets');
}

const adopted = () =>
  (document as unknown as { adoptedStyleSheets: FakeSheet[] }).adoptedStyleSheets;

afterEach(restore);

describe('stylesheetSingleton con adoptedStyleSheets', () => {
  beforeEach(simulateSupport);

  it('agrega la hoja con la primera instancia y la quita con la última', () => {
    const singleton = stylesheetSingleton();
    singleton.add('body{overflow:hidden}');
    expect(adopted()).toHaveLength(1);
    expect(adopted()[0]?.css).toBe('body{overflow:hidden}');

    singleton.add('body{overflow:hidden}');
    expect(adopted()).toHaveLength(1);

    singleton.remove();
    expect(adopted()).toHaveLength(1);
    singleton.remove();
    expect(adopted()).toHaveLength(0);
  });

  it('cada singleton lleva su propia hoja y no toca el `head`', () => {
    const a = stylesheetSingleton();
    const b = stylesheetSingleton();
    const styles = document.querySelectorAll('style').length;
    a.add('a{}');
    b.add('b{}');
    expect(adopted().map((sheet) => sheet.css)).toEqual(['a{}', 'b{}']);
    a.remove();
    expect(adopted().map((sheet) => sheet.css)).toEqual(['b{}']);
    b.remove();
    expect(document.querySelectorAll('style')).toHaveLength(styles);
  });

  it('una hoja nueva después de retirar la última vuelve a agregarse', () => {
    const singleton = stylesheetSingleton();
    singleton.add('x{}');
    singleton.remove();
    singleton.add('y{}');
    expect(adopted().map((sheet) => sheet.css)).toEqual(['y{}']);
  });
});

describe('stylesheetSingleton sin soporte', () => {
  it('no hace nada ni agrega un <style>', () => {
    Reflect.deleteProperty(document, 'adoptedStyleSheets');
    const before = document.querySelectorAll('style').length;
    const singleton = stylesheetSingleton();
    expect(() => {
      singleton.add('x{}');
      singleton.remove();
    }).not.toThrow();
    expect(document.querySelectorAll('style')).toHaveLength(before);
  });
});

describe('API pública', () => {
  it('exporta los mismos nombres que react-style-singleton', () => {
    const req = createRequire(import.meta.url);
    const theirs = Object.keys(req('react-style-singleton') as object)
      .filter((name) => name !== '__esModule')
      .sort();
    expect(Object.keys(own).sort()).toEqual(theirs);
  });
});
