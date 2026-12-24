import { describe, expect, it } from 'vitest';
import type { Application } from '../shared/admin-types';
import {
  addDays,
  filterFollowUp,
  isDue,
  isStaleInView,
  openedAfterApplied,
  openedLabel,
} from './follow-up';

const TODAY = '2026-12-23';

function app(over: Partial<Application> = {}): Application {
  return {
    id: 'a1',
    company: 'Globex',
    role: 'Backend',
    jobUrl: null,
    portal: null,
    notes: null,
    status: 'APPLIED',
    appliedAt: '2026-12-10',
    statusChangedAt: '2026-12-10T10:00:00.000Z',
    nextActionAt: null,
    stale: false,
    curatedProfileId: null,
    profileSlug: null,
    shareLink: null,
    jobPosting: null,
    sentSnapshot: null,
    nextStatuses: [],
    createdAt: '2026-12-10T10:00:00.000Z',
    updatedAt: '2026-12-10T10:00:00.000Z',
    ...over,
  };
}

function withLink(lastOpenedAt: string | null, over: Partial<Application> = {}): Application {
  return app({
    shareLink: {
      id: 'sl1',
      label: 'Enlace',
      code: 'abcdefghjk',
      revoked: false,
      opens: 1,
      firstOpenedAt: lastOpenedAt,
      lastOpenedAt,
    },
    ...over,
  });
}

describe('addDays', () => {
  it('suma días y cruza mes y año sin zona horaria', () => {
    expect(addDays('2026-12-23', 3)).toBe('2026-12-26');
    expect(addDays('2026-12-23', 7)).toBe('2026-12-30');
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02');
    expect(addDays('2026-02-27', 3)).toBe('2026-03-02');
    expect(addDays('2026-01-01', -1)).toBe('2025-12-31');
  });
});

describe('isDue / isStaleInView', () => {
  it('Vencida y hoy cuentan; una futura no', () => {
    expect(isDue(app({ nextActionAt: '2026-12-20' }), TODAY)).toBe(true);
    expect(isDue(app({ nextActionAt: TODAY }), TODAY)).toBe(true);
    expect(isDue(app({ nextActionAt: '2026-12-24' }), TODAY)).toBe(false);
    expect(isDue(app(), TODAY)).toBe(false);
  });

  it('una cerrada nunca es «para hoy»', () => {
    expect(isDue(app({ status: 'REJECTED', nextActionAt: '2026-12-20' }), TODAY)).toBe(false);
  });

  it('Agendada pospone la estancada', () => {
    expect(isStaleInView(app({ stale: true }), TODAY)).toBe(true);
    expect(isStaleInView(app({ stale: true, nextActionAt: '2026-12-25' }), TODAY)).toBe(false);
    expect(isStaleInView(app({ stale: true, nextActionAt: '2026-12-22' }), TODAY)).toBe(true);
    expect(isStaleInView(app({ stale: false }), TODAY)).toBe(false);
  });
});

describe('openedAfterApplied / openedLabel', () => {
  it('La abrieron después de postular', () => {
    expect(openedAfterApplied(withLink('2026-12-21T15:00:00.000Z'))).toBe(true);
  });

  it('Apertura anterior a la postulación', () => {
    expect(openedAfterApplied(withLink('2026-12-05T15:00:00.000Z'))).toBe(false);
  });

  it('sin enlace, sin apertura o sin fecha de postulación no hay señal', () => {
    expect(openedAfterApplied(app())).toBe(false);
    expect(openedAfterApplied(withLink(null))).toBe(false);
    expect(openedAfterApplied(withLink('2026-12-21T15:00:00.000Z', { appliedAt: null }))).toBe(
      false,
    );
  });

  it('la medianoche UTC de appliedAt cuenta como después', () => {
    expect(openedAfterApplied(withLink('2026-12-10T00:00:00.000Z'))).toBe(true);
    expect(openedAfterApplied(withLink('2026-12-09T23:59:59.000Z'))).toBe(false);
  });

  it('hoy, ayer y hace N días por días de calendario locales', () => {
    const local = (day: number, hour = 12) => new Date(2026, 11, day, hour).toISOString();
    expect(openedLabel(local(23, 8), TODAY)).toBe('La abrieron hoy');
    expect(openedLabel(local(22, 23), TODAY)).toBe('La abrieron ayer');
    expect(openedLabel(local(21), TODAY)).toBe('La abrieron hace 2 días');
    expect(openedLabel(local(1), TODAY)).toBe('La abrieron hace 22 días');
  });
});

describe('filterFollowUp', () => {
  const list = [
    app({ id: 'a', company: 'Beta', nextActionAt: '2026-12-22' }),
    app({ id: 'b', company: 'Alfa', nextActionAt: '2026-12-22' }),
    app({ id: 'c', company: 'Gamma', nextActionAt: '2026-12-10' }),
    app({ id: 'd', company: 'Delta', nextActionAt: '2026-12-30' }),
    app({ id: 'e', company: 'Épsilon', stale: true, statusChangedAt: '2026-11-01T00:00:00.000Z' }),
    app({ id: 'f', company: 'Zeta', stale: true, statusChangedAt: '2026-10-01T00:00:00.000Z' }),
  ];

  it('todas conserva el orden de la API', () => {
    expect(filterFollowUp(list, 'todas', TODAY).map((a) => a.id)).toEqual([
      'a',
      'b',
      'c',
      'd',
      'e',
      'f',
    ]);
  });

  it('hoy: la más vencida primero y, a igual fecha, por empresa', () => {
    expect(filterFollowUp(list, 'hoy', TODAY).map((a) => a.id)).toEqual(['c', 'b', 'a']);
  });

  it('estancadas: por statusChangedAt ascendente', () => {
    expect(filterFollowUp(list, 'estancadas', TODAY).map((a) => a.id)).toEqual(['f', 'e']);
  });

  it('no muta la lista de entrada', () => {
    const before = list.map((a) => a.id);
    filterFollowUp(list, 'hoy', TODAY);
    expect(list.map((a) => a.id)).toEqual(before);
  });
});
