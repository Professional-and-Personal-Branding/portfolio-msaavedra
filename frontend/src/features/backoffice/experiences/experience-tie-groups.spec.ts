import { describe, expect, it } from 'vitest';
import { groupTiedExperiences } from './experience-tie-groups';

const dates = (...startDates: string[]) => startDates.map((startDate) => ({ startDate }));

describe('groupTiedExperiences', () => {
  it('sin meses repetidos no hay grupos', () => {
    expect(groupTiedExperiences(dates('2024-03', '2022-01', '2019-05'))).toEqual([]);
  });

  it('una lista vacía o de una sola experiencia no tiene grupos', () => {
    expect(groupTiedExperiences([])).toEqual([]);
    expect(groupTiedExperiences(dates('2024-03'))).toEqual([]);
  });

  it('un par del mismo mes es un grupo', () => {
    expect(groupTiedExperiences(dates('2024-03', '2023-01', '2023-01', '2019-05'))).toEqual([
      { startDate: '2023-01', from: 1, to: 2 },
    ]);
  });

  it('dos pares consecutivos son dos grupos', () => {
    expect(groupTiedExperiences(dates('2023-01', '2023-01', '2021-06', '2021-06'))).toEqual([
      { startDate: '2023-01', from: 0, to: 1 },
      { startDate: '2021-06', from: 2, to: 3 },
    ]);
  });

  it('grupos no consecutivos quedan separados y un trío es un solo grupo', () => {
    expect(
      groupTiedExperiences(dates('2024-03', '2024-03', '2022-01', '2020-02', '2020-02', '2020-02')),
    ).toEqual([
      { startDate: '2024-03', from: 0, to: 1 },
      { startDate: '2020-02', from: 3, to: 5 },
    ]);
  });
});
