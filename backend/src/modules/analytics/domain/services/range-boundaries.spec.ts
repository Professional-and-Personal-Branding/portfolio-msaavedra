import { parseRangeEnd, parseRangeStart, previousRange } from './range-boundaries';

describe('parseRangeStart', () => {
  it('una fecha sin hora es la medianoche de ese día en UTC', () => {
    expect(parseRangeStart('2026-10-05')?.toISOString()).toBe('2026-10-05T00:00:00.000Z');
  });

  it('un instante completo se respeta', () => {
    expect(parseRangeStart('2026-10-05T14:30:00Z')?.toISOString()).toBe('2026-10-05T14:30:00.000Z');
  });

  it('sin valor no hay límite', () => {
    expect(parseRangeStart(undefined)).toBeUndefined();
  });
});

describe('parseRangeEnd (defecto D-01)', () => {
  it('una fecha sin hora cubre el día entero: el rango es cerrado', () => {
    expect(parseRangeEnd('2026-10-05')?.toISOString()).toBe('2026-10-05T23:59:59.999Z');
  });

  it('un rango de un solo día contiene cualquier visita de ese día', () => {
    const from = parseRangeStart('2026-10-05')!;
    const to = parseRangeEnd('2026-10-05')!;
    const visita = new Date('2026-10-05T18:42:11Z');
    expect(visita >= from && visita <= to).toBe(true);
  });

  it('un instante completo se respeta, para ventanas más finas que un día', () => {
    expect(parseRangeEnd('2026-10-05T14:30:00Z')?.toISOString()).toBe('2026-10-05T14:30:00.000Z');
  });

  it('sin valor no hay límite', () => {
    expect(parseRangeEnd(undefined)).toBeUndefined();
  });
});

describe('previousRange (D4 de add-dashboard-profile-filter)', () => {
  const iso = (range: { from: Date; to: Date }) => [
    range.from.toISOString(),
    range.to.toISOString(),
  ];

  it('7 días: los 7 días anteriores', () => {
    const range = { from: parseRangeStart('2026-12-01')!, to: parseRangeEnd('2026-12-07')! };
    expect(iso(previousRange(range))).toEqual([
      '2026-11-24T00:00:00.000Z',
      '2026-11-30T23:59:59.999Z',
    ]);
  });

  it('30 días del panel', () => {
    const range = { from: parseRangeStart('2026-11-24')!, to: parseRangeEnd('2026-12-23')! };
    expect(iso(previousRange(range))).toEqual([
      '2026-10-25T00:00:00.000Z',
      '2026-11-23T23:59:59.999Z',
    ]);
  });

  it('rango por defecto (from = to − 30 días)', () => {
    const to = new Date('2026-12-23T15:00:00.000Z');
    const range = { from: new Date(to.getTime() - 30 * 86_400_000), to };
    expect(iso(previousRange(range))).toEqual([
      '2026-10-24T14:59:59.999Z',
      '2026-11-23T14:59:59.999Z',
    ]);
  });

  it('una hora', () => {
    const range = {
      from: new Date('2026-10-05T12:00:00Z'),
      to: new Date('2026-10-05T13:00:00Z'),
    };
    expect(iso(previousRange(range))).toEqual([
      '2026-10-05T10:59:59.999Z',
      '2026-10-05T11:59:59.999Z',
    ]);
  });

  it('sin hueco ni superposición y de la misma longitud, también con un solo instante', () => {
    const instant = new Date('2026-10-05T12:00:00.000Z');
    for (const range of [
      { from: instant, to: instant },
      { from: parseRangeStart('2026-12-01')!, to: parseRangeEnd('2026-12-07')! },
    ]) {
      const previous = previousRange(range);
      expect(previous.to.getTime() + 1).toBe(range.from.getTime());
      expect(previous.to.getTime() - previous.from.getTime()).toBe(
        range.to.getTime() - range.from.getTime(),
      );
    }
  });
});
