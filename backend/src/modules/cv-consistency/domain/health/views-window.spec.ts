import { healthViewsWindowStart } from './views-window';

describe('healthViewsWindowStart', () => {
  it('Borde de la ventana: con el reloj en 2026-12-23 10:00 UTC empieza el 24 de noviembre a las 00:00 UTC', () => {
    expect(healthViewsWindowStart(new Date('2026-12-23T10:00:00Z'))).toEqual(
      new Date('2026-11-24T00:00:00Z'),
    );
  });

  it('a medianoche exacta y a las 23:59 el inicio es el mismo', () => {
    const expected = new Date('2026-11-24T00:00:00Z');
    expect(healthViewsWindowStart(new Date('2026-12-23T00:00:00Z'))).toEqual(expected);
    expect(healthViewsWindowStart(new Date('2026-12-23T23:59:59.999Z'))).toEqual(expected);
  });

  it('usa el día UTC, no el local: 2026-12-23T23:30-04:00 es el 24 en UTC', () => {
    expect(healthViewsWindowStart(new Date('2026-12-23T23:30:00-04:00'))).toEqual(
      new Date('2026-11-25T00:00:00Z'),
    );
  });

  it('atraviesa el cambio de año', () => {
    expect(healthViewsWindowStart(new Date('2027-01-10T12:00:00Z'))).toEqual(
      new Date('2026-12-12T00:00:00Z'),
    );
  });

  it('con 1 día la ventana es hoy', () => {
    expect(healthViewsWindowStart(new Date('2026-12-23T10:00:00Z'), 1)).toEqual(
      new Date('2026-12-23T00:00:00Z'),
    );
  });
});
