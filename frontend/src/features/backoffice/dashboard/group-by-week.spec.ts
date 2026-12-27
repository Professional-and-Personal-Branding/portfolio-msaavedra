import { describe, expect, it } from 'vitest';
import { groupByIsoWeek } from './group-by-week';

describe('groupByIsoWeek', () => {
  it('agrupa de lunes a domingo y suma las visitas', () => {
    // 2026-11-02 es lunes; 2026-11-08 es domingo; 2026-11-09 es lunes.
    const weeks = groupByIsoWeek([
      { day: '2026-11-02', views: 1 },
      { day: '2026-11-04', views: 3 },
      { day: '2026-11-08', views: 2 },
      { day: '2026-11-09', views: 5 },
    ]);
    expect(weeks).toEqual([
      { weekStart: '2026-11-02', views: 6 },
      { weekStart: '2026-11-09', views: 5 },
    ]);
  });

  it('la semana parcial del inicio empieza en su lunes anterior', () => {
    // Un miércoles (2026-11-04) inicia la serie: su semana arranca el lunes 2.
    expect(groupByIsoWeek([{ day: '2026-11-04', views: 7 }])).toEqual([
      { weekStart: '2026-11-02', views: 7 },
    ]);
  });

  it('la semana parcial del final suma solo los días que hay', () => {
    const weeks = groupByIsoWeek([
      { day: '2026-11-09', views: 1 },
      { day: '2026-11-10', views: 1 },
    ]);
    expect(weeks).toEqual([{ weekStart: '2026-11-09', views: 2 }]);
  });

  it('un domingo cae en la semana que termina ese día, no en la siguiente', () => {
    expect(groupByIsoWeek([{ day: '2026-11-08', views: 4 }])).toEqual([
      { weekStart: '2026-11-02', views: 4 },
    ]);
  });

  it('ordena cronológicamente aunque la entrada venga desordenada y cruza el cambio de año', () => {
    const weeks = groupByIsoWeek([
      { day: '2027-01-05', views: 1 },
      { day: '2026-12-30', views: 2 },
    ]);
    expect(weeks.map((w) => w.weekStart)).toEqual(['2026-12-28', '2027-01-04']);
    expect(weeks.map((w) => w.views)).toEqual([2, 1]);
  });

  it('ignora fechas inválidas y devuelve vacío sin datos', () => {
    expect(groupByIsoWeek([])).toEqual([]);
    expect(groupByIsoWeek([{ day: 'no-es-fecha', views: 3 }])).toEqual([]);
  });
});
