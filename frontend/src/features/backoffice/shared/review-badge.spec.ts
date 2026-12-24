import { describe, expect, it } from 'vitest';
import { reviewBadge } from './review-badge';

describe('reviewBadge', () => {
  it('Errores y avisos: suma los dos con el tono de error', () => {
    expect(reviewBadge({ error: 2, warning: 3 })).toEqual({
      count: 5,
      tone: 'danger',
      description: ', 2 errores y 3 avisos',
    });
  });

  it('solo avisos: tono de aviso y el nombre sin errores', () => {
    expect(reviewBadge({ error: 0, warning: 4 })).toEqual({
      count: 4,
      tone: 'brand-2',
      description: ', 4 avisos',
    });
  });

  it('un solo error va en singular', () => {
    expect(reviewBadge({ error: 1, warning: 0 })).toEqual({
      count: 1,
      tone: 'danger',
      description: ', 1 error',
    });
  });

  it('un error y un aviso van en singular', () => {
    expect(reviewBadge({ error: 1, warning: 1 })?.description).toBe(', 1 error y 1 aviso');
  });

  it('Solo sugerencias: sin errores ni avisos no hay contador', () => {
    expect(reviewBadge({ error: 0, warning: 0 })).toBeNull();
  });
});
