import { CuratedProfile } from '../entities/curated-profile.entity';
import { AccessToken } from '../value-objects/access-token.vo';
import { MAX_BASE_CANDIDATES, rankBaseProfiles } from './rank-base-profiles';

function profile(
  slug: string,
  filterTags: string[],
  over: { archived?: boolean; visibility?: 'PUBLIC' | 'PRIVATE' | 'PROTECTED' } = {},
): CuratedProfile {
  return CuratedProfile.create({
    id: `id-${slug}`,
    slug,
    title: { es: slug },
    headline: {},
    description: null,
    roleType: null,
    techFocus: null,
    filterTags,
    includeIds: [],
    excludeIds: [],
    themeId: null,
    themeOverrides: null,
    layout: 'classic',
    sectionsOrder: [],
    sectionsHidden: [],
    visibility: over.visibility ?? 'PUBLIC',
    accessToken: AccessToken.none(),
    sourceJobPostingId: null,
    archivedAt: over.archived ? new Date('2026-01-01T00:00:00Z') : null,
    views: 0,
  });
}

const slugs = (result: ReturnType<typeof rankBaseProfiles>) => result.map((c) => c.profile.slug);

describe('rankBaseProfiles (D4)', () => {
  const DETECTED = ['java', 'spring-boot', 'kubernetes', 'leadership'];

  it('el ejemplo de D4: ejemplo-backend, ejemplo-overrides y ejemplo-protegido', () => {
    const result = rankBaseProfiles(DETECTED, [
      profile('ejemplo-protegido', ['leadership', 'microservices'], { visibility: 'PROTECTED' }),
      profile('ejemplo-overrides', ['java', 'microservices']),
      profile('ejemplo-backend', ['java', 'spring-boot', 'microservices']),
    ]);
    expect(slugs(result)).toEqual(['ejemplo-backend', 'ejemplo-overrides', 'ejemplo-protegido']);
    expect(result[0]).toMatchObject({
      matchedTags: ['java', 'spring-boot'],
      matchedCount: 2,
      filterTagCount: 3,
    });
    // 1 de 2 empata con 1 de 2: gana el slug ascendente.
    expect(result[1].matchedCount).toBe(1);
    expect(result[2].matchedCount).toBe(1);
  });

  it('orden determinístico: no depende del orden de entrada', () => {
    const list = [profile('b', ['java']), profile('a', ['java']), profile('c', ['java', 'x'])];
    const forward = slugs(rankBaseProfiles(DETECTED, list));
    const backward = slugs(rankBaseProfiles(DETECTED, [...list].reverse()));
    expect(forward).toEqual(['a', 'b', 'c']);
    expect(backward).toEqual(forward);
  });

  it('desempata por proporción: el perfil más enfocado primero', () => {
    const result = rankBaseProfiles(DETECTED, [
      profile('amplio', ['java', 'a', 'b', 'c']),
      profile('enfocado', ['java', 'a']),
    ]);
    expect(slugs(result)).toEqual(['enfocado', 'amplio']);
  });

  it('más coincidencias gana aunque la proporción sea menor', () => {
    const result = rankBaseProfiles(DETECTED, [
      profile('uno-de-uno', ['java']),
      profile('dos-de-cinco', ['java', 'spring-boot', 'a', 'b', 'c']),
    ]);
    expect(slugs(result)).toEqual(['dos-de-cinco', 'uno-de-uno']);
  });

  it('descarta archivados, filterTags vacío y cero coincidencias', () => {
    const result = rankBaseProfiles(DETECTED, [
      profile('archivado', ['java'], { archived: true }),
      profile('todo', []),
      profile('ajeno', ['dotnet']),
      profile('bueno', ['java']),
    ]);
    expect(slugs(result)).toEqual(['bueno']);
  });

  it('incluye privados y protegidos', () => {
    const result = rankBaseProfiles(DETECTED, [
      profile('privado', ['java'], { visibility: 'PRIVATE' }),
      profile('protegido', ['spring-boot'], { visibility: 'PROTECTED' }),
    ]);
    expect(slugs(result)).toEqual(['privado', 'protegido']);
  });

  it(`toma como máximo ${MAX_BASE_CANDIDATES}`, () => {
    const list = ['a', 'b', 'c', 'd', 'e'].map((slug) => profile(slug, ['java']));
    expect(rankBaseProfiles(DETECTED, list)).toHaveLength(MAX_BASE_CANDIDATES);
  });

  it('sin términos detectados o sin perfiles, lista vacía', () => {
    expect(rankBaseProfiles([], [profile('a', ['java'])])).toEqual([]);
    expect(rankBaseProfiles(DETECTED, [])).toEqual([]);
  });

  it('los filterTags repetidos cuentan una vez', () => {
    const [candidate] = rankBaseProfiles(DETECTED, [profile('a', ['java', 'java', 'x'])]);
    expect(candidate.filterTagCount).toBe(2);
    expect(candidate.matchedCount).toBe(1);
  });
});
