import {
  ACTIVE_APPLICATION_STATUSES,
  APPLICATION_STATUSES,
  CLOSED_APPLICATION_STATUSES,
  STALE_AFTER_DAYS,
} from '../application-status';
import { isStale } from './is-stale';

const CHANGED = new Date('2026-12-01T10:00:00Z');
const at = (days: number, minutes = 0): Date =>
  new Date(CHANGED.getTime() + days * 86_400_000 + minutes * 60_000);

describe('isStale (D3)', () => {
  it('los umbrales son 7, 14, 10 y 5 días', () => {
    expect(STALE_AFTER_DAYS).toEqual({ DRAFT: 7, APPLIED: 14, INTERVIEWING: 10, OFFER: 5 });
  });

  it.each([
    ['DRAFT', 7],
    ['APPLIED', 14],
    ['INTERVIEWING', 10],
    ['OFFER', 5],
  ] as const)('%s: justo en el umbral (%i días) está estancada', (status, days) => {
    expect(isStale(status, CHANGED, at(days))).toBe(true);
  });

  it.each([
    ['DRAFT', 7],
    ['APPLIED', 14],
    ['INTERVIEWING', 10],
    ['OFFER', 5],
  ] as const)('%s: un minuto antes del umbral no lo está', (status, days) => {
    expect(isStale(status, CHANGED, at(days, -1))).toBe(false);
  });

  it.each(CLOSED_APPLICATION_STATUSES)('%s nunca está estancada, ni a 90 días', (status) => {
    expect(isStale(status, CHANGED, at(90))).toBe(false);
  });

  it('activos y cerrados son los siete estados, sin repetir', () => {
    const union = [...ACTIVE_APPLICATION_STATUSES, ...CLOSED_APPLICATION_STATUSES];
    expect(new Set(union).size).toBe(7);
    expect([...union].sort()).toEqual([...APPLICATION_STATUSES].sort());
  });
});
