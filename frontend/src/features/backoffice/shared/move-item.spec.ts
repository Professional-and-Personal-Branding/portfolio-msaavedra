import { describe, expect, it } from 'vitest';
import { moveItem } from './move-item';

describe('moveItem', () => {
  const list = ['a', 'b', 'c', 'd'];

  it('sube una posición', () => {
    expect(moveItem(list, 2, 1)).toEqual(['a', 'c', 'b', 'd']);
  });

  it('baja una posición', () => {
    expect(moveItem(list, 1, 2)).toEqual(['a', 'c', 'b', 'd']);
  });

  it('lleva un elemento a los extremos', () => {
    expect(moveItem(list, 3, 0)).toEqual(['d', 'a', 'b', 'c']);
    expect(moveItem(list, 0, 3)).toEqual(['b', 'c', 'd', 'a']);
  });

  it('con índices fuera de rango devuelve la misma lista', () => {
    expect(moveItem(list, -1, 1)).toBe(list);
    expect(moveItem(list, 4, 1)).toBe(list);
    expect(moveItem(list, 1, -1)).toBe(list);
    expect(moveItem(list, 1, 4)).toBe(list);
    expect(moveItem(list, 1.5, 2)).toBe(list);
  });

  it('con el mismo índice devuelve la misma lista', () => {
    expect(moveItem(list, 2, 2)).toBe(list);
  });

  it('no muta la lista de entrada', () => {
    const input = ['a', 'b', 'c'];
    moveItem(input, 0, 2);
    expect(input).toEqual(['a', 'b', 'c']);
  });
});
