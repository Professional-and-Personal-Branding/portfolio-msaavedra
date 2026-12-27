import { describe, expect, it } from 'vitest';
import { cn } from './utils';

describe('cn con la escala tipográfica', () => {
  it('conserva text-step-* junto a un color de texto', () => {
    expect(cn('text-step-4 leading-tight', 'text-transparent')).toBe(
      'text-step-4 leading-tight text-transparent',
    );
    expect(cn('text-step--1', 'text-brand-ink')).toBe('text-step--1 text-brand-ink');
  });

  it('un tamaño posterior reemplaza a text-step-*', () => {
    expect(cn('text-step-2', 'text-sm')).toBe('text-sm');
    expect(cn('text-sm', 'text-step-2')).toBe('text-step-2');
  });

  it('sigue resolviendo los conflictos de siempre', () => {
    expect(cn('px-2 px-4', 'text-xs text-sm')).toBe('px-4 text-sm');
  });
});
