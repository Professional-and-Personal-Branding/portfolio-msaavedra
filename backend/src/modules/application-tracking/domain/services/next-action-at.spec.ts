import { validateNextActionAt } from './next-action-at';

const NOW = new Date('2026-12-23T12:00:00Z');

describe('validateNextActionAt (D1)', () => {
  it('acepta una fecha futura y una vencida', () => {
    expect(validateNextActionAt('2026-12-26', NOW)).toEqual({ ok: true, value: '2026-12-26' });
    expect(validateNextActionAt('2026-12-01', NOW).ok).toBe(true);
  });

  it('rechaza una fecha que no existe y una forma inválida', () => {
    expect(validateNextActionAt('2026-02-30', NOW).ok).toBe(false);
    expect(validateNextActionAt('26/12/2026', NOW).ok).toBe(false);
    expect(validateNextActionAt('2026-12-26T10:00:00Z', NOW).ok).toBe(false);
  });

  it('rechaza 2028-01-10 con el reloj en 2026-12-23', () => {
    expect(validateNextActionAt('2028-01-10', NOW).ok).toBe(false);
  });

  it('el borde de 365 días es válido y 366 da 400', () => {
    // 2026-12-23 + 365 días = 2027-12-23
    expect(validateNextActionAt('2027-12-23', NOW).ok).toBe(true);
    const result = validateNextActionAt('2027-12-24', NOW);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.fields).toEqual(['nextActionAt']);
  });
});
