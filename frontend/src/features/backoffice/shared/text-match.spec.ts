import { describe, expect, it } from 'vitest';
import { foldText, matchesQuery } from './text-match';

describe('foldText', () => {
  it('pasa a minúsculas y quita las marcas diacríticas', () => {
    expect(foldText('Ñandú Brújula')).toBe('nandu brujula');
  });
});

describe('matchesQuery', () => {
  it('Sin tildes ni mayúsculas', () => {
    expect(matchesQuery('nandu', ['Ñandú'])).toBe(true);
    expect(matchesQuery('BRUJULA', ['Brújula Demo'])).toBe(true);
  });

  it('«ARQ» coincide con «Arquitecto»', () => {
    expect(matchesQuery('ARQ', ['Arquitecto'])).toBe(true);
  });

  it('Solo espacios coincide con todo', () => {
    expect(matchesQuery('   ', ['lo que sea'])).toBe(true);
    expect(matchesQuery('', [])).toBe(true);
  });

  it('ignora los campos nulos o indefinidos', () => {
    expect(matchesQuery('x', [null, undefined])).toBe(false);
    expect(matchesQuery('x', [null, 'caja X'])).toBe(true);
  });

  it('coincide por subcadena en medio de una palabra', () => {
    expect(matchesQuery('ring bo', ['Spring Boot'])).toBe(true);
    expect(matchesQuery('rin', ['Spring'])).toBe(true);
  });

  it('recorta los espacios de los extremos pero no los del medio', () => {
    expect(matchesQuery('  spring boot ', ['Spring Boot'])).toBe(true);
    expect(matchesQuery('springboot', ['Spring Boot'])).toBe(false);
  });

  it('no coincide si ningún campo lo contiene', () => {
    expect(matchesQuery('zzz', ['a', 'b'])).toBe(false);
  });
});
