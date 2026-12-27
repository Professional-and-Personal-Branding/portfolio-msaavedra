import { describe, expect, it } from 'vitest';
import { formatPeriodDelta } from './period-delta';

describe('formatPeriodDelta', () => {
  it('sube', () => {
    expect(formatPeriodDelta(12, 8, 30)).toBe('+4 frente a los 30 días anteriores (8)');
  });

  it('baja, con el signo menos tipográfico', () => {
    const text = formatPeriodDelta(3, 5, 7);
    expect(text).toBe('\u22122 frente a los 7 días anteriores (5)');
    expect(text.startsWith('\u2212')).toBe(true);
  });

  it('igual', () => {
    expect(formatPeriodDelta(6, 6, 90)).toBe('Igual que los 90 días anteriores (6)');
  });

  it('sin período anterior', () => {
    expect(formatPeriodDelta(5, 0, 30)).toBe('Sin visitas de personas en los 30 días anteriores');
    expect(formatPeriodDelta(0, 0, 7)).toBe('Sin visitas de personas en los 7 días anteriores');
  });

  it('último año se nombra «el año anterior»', () => {
    expect(formatPeriodDelta(40, 25, 365)).toBe('+15 frente al año anterior (25)');
    expect(formatPeriodDelta(10, 25, 365)).toBe('\u221215 frente al año anterior (25)');
    expect(formatPeriodDelta(25, 25, 365)).toBe('Igual que el año anterior (25)');
    expect(formatPeriodDelta(4, 0, 365)).toBe('Sin visitas de personas en el año anterior');
  });
});
