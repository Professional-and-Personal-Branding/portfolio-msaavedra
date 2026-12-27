import { describe, expect, it } from 'vitest';
import { applyOrder } from './use-reorder-mutation';

describe('applyOrder', () => {
  const list = [
    { id: 'a', order: 5, name: 'A' },
    { id: 'b', order: 5, name: 'B' },
    { id: 'c', order: 0, name: 'C' },
  ];

  it('reordena y deja order igual a la posición', () => {
    expect(applyOrder(list, ['c', 'a', 'b'])).toEqual([
      { id: 'c', order: 0, name: 'C' },
      { id: 'a', order: 1, name: 'A' },
      { id: 'b', order: 2, name: 'B' },
    ]);
  });

  it('ignora ids desconocidos y deja al final los ítems que no figuran', () => {
    expect(applyOrder(list, ['b', 'zzz']).map((item) => item.id)).toEqual(['b', 'a', 'c']);
  });

  it('no muta la lista de entrada', () => {
    applyOrder(list, ['c', 'b', 'a']);
    expect(list.map((item) => item.id)).toEqual(['a', 'b', 'c']);
  });
});
