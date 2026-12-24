import { describe, expect, it } from 'vitest';
import { fitScale, mmToPx, paperGeometry } from './preview-modes';

describe('fitScale', () => {
  it('escala un panel de 343 px a 343/375', () => {
    expect(fitScale(343, 375)).toBeCloseTo(343 / 375, 6);
  });

  it('no agranda: con espacio de sobra vale 1', () => {
    expect(fitScale(800, 375)).toBe(1);
    expect(fitScale(375, 375)).toBe(1);
  });

  it('sin una medida válida no escala', () => {
    expect(fitScale(0, 375)).toBe(1);
    expect(fitScale(-10, 375)).toBe(1);
    expect(fitScale(Number.NaN, 375)).toBe(1);
    expect(fitScale(300, 0)).toBe(1);
  });
});

describe('paperGeometry', () => {
  it('A4: 210 × 297 mm con área útil de 186 × 273 mm', () => {
    expect(paperGeometry('a4')).toEqual({
      widthMm: 210,
      heightMm: 297,
      usableWidthMm: 186,
      usableHeightMm: 273,
    });
  });

  it('Carta: 215,9 × 279,4 mm con área útil de 191,9 × 255,4 mm', () => {
    expect(paperGeometry('carta')).toEqual({
      widthMm: 215.9,
      heightMm: 279.4,
      usableWidthMm: 191.9,
      usableHeightMm: 255.4,
    });
  });
});

describe('mmToPx', () => {
  it('convierte a 96 ppp', () => {
    expect(mmToPx(25.4)).toBeCloseTo(96, 6);
    expect(mmToPx(210)).toBeCloseTo(793.7, 1);
  });
});
