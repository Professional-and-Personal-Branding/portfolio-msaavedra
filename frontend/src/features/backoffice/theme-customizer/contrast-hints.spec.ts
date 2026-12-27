import { describe, expect, it } from 'vitest';
import { DEFAULT_TOKENS, mergeTokens } from '@/themes/tokens';
import { contrastHint } from './contrast-hints';

describe('contrastHint', () => {
  it('Texto legible: «AA» en tono de éxito', () => {
    const hint = contrastHint(DEFAULT_TOKENS, 'text');
    expect(hint).toMatchObject({ label: 'AA', tone: 'success', kind: 'ok' });
  });

  it('Texto #1f2937 sobre modern-dark: «Bajo» con su razón', () => {
    const tokens = mergeTokens(DEFAULT_TOKENS, { colors: { text: '#1f2937' } });
    const hint = contrastHint(tokens, 'text');
    expect(hint).toMatchObject({ label: 'Bajo', tone: 'danger', kind: 'warn' });
    expect(hint?.detail).toMatch(/^\d,\d:1 contra (Fondo|Tarjeta); el mínimo es 4,5:1/);
  });

  it('Acento #5B2C87 sobre modern-dark: «Se ajusta en texto», nunca «Bajo»', () => {
    const tokens = mergeTokens(DEFAULT_TOKENS, { colors: { accent: '#5B2C87' } });
    const hint = contrastHint(tokens, 'accent');
    expect(hint).toMatchObject({ label: 'Se ajusta en texto', tone: 'muted', kind: 'info' });
    expect(hint?.detail).toContain('tono ajustado');
  });

  it('el acento por defecto cumple y dice «AA»', () => {
    expect(contrastHint(DEFAULT_TOKENS, 'accent')?.label).toBe('AA');
  });

  it('Borde: siempre informativo, con el contraste contra el fondo', () => {
    const hint = contrastHint(DEFAULT_TOKENS, 'border');
    expect(hint).toMatchObject({ label: 'Decorativo', tone: 'muted', kind: 'info' });
    expect(hint?.detail).toContain('contra Fondo');
  });

  it('elige la pareja más exigente y la nombra', () => {
    // Texto igual a la tarjeta, distinto del fondo: el peor caso es la tarjeta.
    const tokens = mergeTokens(DEFAULT_TOKENS, { colors: { text: DEFAULT_TOKENS.colors.card } });
    expect(contrastHint(tokens, 'text')?.detail).toContain('1,0:1 contra Tarjeta');
  });

  it('un color que no es hex no tiene veredicto', () => {
    const tokens = mergeTokens(DEFAULT_TOKENS, { colors: { text: 'rojo' } });
    expect(contrastHint(tokens, 'text')).toBeNull();
  });
});
