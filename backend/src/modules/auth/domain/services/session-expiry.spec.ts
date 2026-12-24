import { parseSessionExpiry } from './session-expiry';

describe('parseSessionExpiry', () => {
  it('un entero positivo en segundos da la fecha UTC', () => {
    expect(parseSessionExpiry(1767000000)?.toISOString()).toBe('2025-12-29T09:20:00.000Z');
  });

  it.each([
    ['undefined', undefined],
    ['null', null],
    ['un texto numérico', '1767000000'],
    ['un fraccionario', 1.5],
    ['cero', 0],
    ['un negativo', -1],
    ['NaN', Number.NaN],
    ['Infinity', Number.POSITIVE_INFINITY],
    ['un valor fuera del rango de Date', Number.MAX_SAFE_INTEGER],
  ])('%s → null', (_nombre, valor) => {
    expect(parseSessionExpiry(valor)).toBeNull();
  });
});
