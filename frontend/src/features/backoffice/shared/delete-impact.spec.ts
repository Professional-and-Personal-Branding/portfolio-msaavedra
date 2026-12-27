import { describe, expect, it } from 'vitest';
import { makeAdminCuratedProfile } from '@/test/fixtures/admin';
import { computeDeleteImpact, describeDeleteImpact, type DeleteImpactKind } from './delete-impact';

const profile = (id: string, over: Parameters<typeof makeAdminCuratedProfile>[0] = {}) =>
  makeAdminCuratedProfile({ id, title: { es: `Perfil ${id}`, en: `Profile ${id}` }, ...over });

describe('computeDeleteImpact', () => {
  it('incluido a mano: cuenta en `including`', () => {
    const impact = computeDeleteImpact(['p1'], [profile('a', { includeIds: ['p1'] })]);
    expect(impact.including).toEqual([{ id: 'a', title: 'Perfil a' }]);
    expect(impact.excluding).toEqual([]);
    expect(impact.archived).toBe(0);
  });

  it('excluido a mano: cuenta en `excluding`', () => {
    const impact = computeDeleteImpact(['p1'], [profile('a', { excludeIds: ['p1'] })]);
    expect(impact.excluding).toEqual([{ id: 'a', title: 'Perfil a' }]);
    expect(impact.including).toEqual([]);
  });

  it('en los dos arreglos: excluir gana y solo cuenta en `excluding`', () => {
    const impact = computeDeleteImpact(
      ['p1'],
      [profile('a', { includeIds: ['p1'], excludeIds: ['p1'] })],
    );
    expect(impact.including).toEqual([]);
    expect(impact.excluding).toHaveLength(1);
  });

  it('categoría con una skill incluida y otra excluida: cuenta en los dos', () => {
    const impact = computeDeleteImpact(
      ['s1', 's2', 's3'],
      [profile('a', { includeIds: ['s1'], excludeIds: ['s2'] })],
    );
    expect(impact.including.map((ref) => ref.id)).toEqual(['a']);
    expect(impact.excluding.map((ref) => ref.id)).toEqual(['a']);
  });

  it('los archivados se cuentan y no se nombran', () => {
    const impact = computeDeleteImpact(
      ['p1'],
      [
        profile('a', { includeIds: ['p1'], archivedAt: '2026-01-01T00:00:00.000Z' }),
        profile('b', { excludeIds: ['p1'], archivedAt: '2026-01-01T00:00:00.000Z' }),
      ],
    );
    expect(impact).toEqual({ including: [], excluding: [], archived: 2 });
  });

  it('sin referencias: todo vacío', () => {
    const impact = computeDeleteImpact(['p1'], [profile('a', { includeIds: ['otro'] })]);
    expect(impact).toEqual({ including: [], excluding: [], archived: 0 });
  });

  it('conserva el orden de la API', () => {
    const impact = computeDeleteImpact(
      ['p1'],
      [profile('z', { includeIds: ['p1'] }), profile('a', { includeIds: ['p1'] })],
    );
    expect(impact.including.map((ref) => ref.id)).toEqual(['z', 'a']);
  });
});

describe('describeDeleteImpact', () => {
  const empty = { including: [], excluding: [], archived: 0 };
  const ref = (id: string) => ({ id, title: id.toUpperCase() });

  it('incluido, singular, con huérfanas y tags', () => {
    const lines = describeDeleteImpact(
      { ...empty, including: [{ id: 'a', title: 'Backend con ajustes manuales' }] },
      'project',
    );
    expect(lines).toEqual([
      '1 perfil curado incluye este proyecto a mano: Backend con ajustes manuales. Dejará de verse ahí.',
      'Esas referencias quedan huérfanas: Revisión las marca y el constructor ofrece quitarlas.',
      'También deja de verse donde entraba por sus tags.',
    ]);
  });

  it('incluido, plural: «A, B y C»', () => {
    const lines = describeDeleteImpact(
      { ...empty, including: [ref('a'), ref('b'), ref('c')] },
      'experience',
    );
    expect(lines[0]).toBe(
      '3 perfiles curados incluyen esta experiencia a mano: A, B y C. Dejará de verse ahí.',
    );
  });

  it('excluido, singular y plural', () => {
    expect(describeDeleteImpact({ ...empty, excluding: [ref('a')] }, 'skill')[0]).toBe(
      '1 perfil curado excluye esta skill: A. No cambia lo que muestra.',
    );
    expect(describeDeleteImpact({ ...empty, excluding: [ref('a'), ref('b')] }, 'skill')[0]).toBe(
      '2 perfiles curados excluyen esta skill: A y B. No cambia lo que muestran.',
    );
  });

  it('7 perfiles: nombra 5 y agrega «y 2 más»', () => {
    const seven = ['a', 'b', 'c', 'd', 'e', 'f', 'g'].map(ref);
    const [line] = describeDeleteImpact({ ...empty, including: seven }, 'repository');
    expect(line).toBe(
      '7 perfiles curados incluyen este repositorio a mano: A, B, C, D, E y 2 más. Dejará de verse ahí.',
    );
  });

  it('archivados: singular y plural, con huérfanas', () => {
    expect(describeDeleteImpact({ ...empty, archived: 1 }, 'project')).toEqual([
      'Ningún perfil curado elige este proyecto a mano.',
      'Además lo referencia 1 perfil archivado.',
      'Esas referencias quedan huérfanas: Revisión las marca y el constructor ofrece quitarlas.',
      'También deja de verse donde entraba por sus tags.',
    ]);
    expect(describeDeleteImpact({ ...empty, archived: 2 }, 'project')[1]).toBe(
      'Además lo referencian 2 perfiles archivados.',
    );
  });

  it('sin referencias: sin línea de huérfanas', () => {
    expect(describeDeleteImpact(empty, 'experience')).toEqual([
      'Ningún perfil curado elige esta experiencia a mano.',
      'También deja de verse donde entraba por sus tags.',
    ]);
  });

  it.each<[DeleteImpactKind, string]>([
    ['experience', 'Ningún perfil curado elige esta experiencia a mano.'],
    ['skill', 'Ningún perfil curado elige esta skill a mano.'],
    ['skill-category', 'Ningún perfil curado elige alguna de sus skills a mano.'],
    ['project', 'Ningún perfil curado elige este proyecto a mano.'],
    ['repository', 'Ningún perfil curado elige este repositorio a mano.'],
  ])('el sustantivo de %s', (kind, expected) => {
    expect(describeDeleteImpact(empty, kind)[0]).toBe(expected);
  });

  it('categoría excluida: «alguna de sus skills»', () => {
    expect(
      describeDeleteImpact(
        { ...empty, excluding: [{ id: 'a', title: 'Backend con ajustes manuales' }] },
        'skill-category',
      )[0],
    ).toBe(
      '1 perfil curado excluye alguna de sus skills: Backend con ajustes manuales. No cambia lo que muestra.',
    );
  });
});
