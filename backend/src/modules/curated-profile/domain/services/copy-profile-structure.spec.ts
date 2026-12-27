import { CuratedProfile } from '../entities/curated-profile.entity';
import { AccessToken } from '../value-objects/access-token.vo';
import { copyProfileStructure } from './copy-profile-structure';

const SOURCE = CuratedProfile.create({
  id: 'cp1',
  slug: 'ejemplo-backend',
  title: { es: 'Backend', en: 'Backend' },
  headline: { es: 'Titular', en: 'Headline' },
  description: { es: 'Desc' },
  roleType: { es: 'Backend' },
  techFocus: 'Java',
  filterTags: ['java'],
  includeIds: ['exp-a'],
  excludeIds: ['exp-b'],
  themeId: 't1',
  themeOverrides: { colors: { accent: '#5B2C87' } },
  layout: 'sidebar',
  sectionsOrder: ['skills', 'experience'],
  sectionsHidden: ['education'],
  visibility: 'PROTECTED',
  accessToken: AccessToken.create('secreto-secreto-1234'),
  sourceJobPostingId: 'jp1',
  views: 5,
});

describe('copyProfileStructure (D5)', () => {
  it('copia los siete campos de estructura y nada más', () => {
    const copy = copyProfileStructure(SOURCE);
    expect(copy).toEqual({
      includeIds: ['exp-a'],
      excludeIds: ['exp-b'],
      themeId: 't1',
      themeOverrides: { colors: { accent: '#5B2C87' } },
      layout: 'sidebar',
      sectionsOrder: ['skills', 'experience'],
      sectionsHidden: ['education'],
    });
  });

  it('devuelve arrays y overrides nuevos, no las mismas referencias', () => {
    const copy = copyProfileStructure(SOURCE);
    expect(copy.includeIds).not.toBe(SOURCE.includeIds);
    expect(copy.excludeIds).not.toBe(SOURCE.excludeIds);
    expect(copy.sectionsOrder).not.toBe(SOURCE.sectionsOrder);
    expect(copy.sectionsHidden).not.toBe(SOURCE.sectionsHidden);
    expect(copy.themeOverrides).not.toBe(SOURCE.themeOverrides);
  });

  it('un perfil sin overrides da null', () => {
    const copy = copyProfileStructure(SOURCE.with({ themeOverrides: null, themeId: null }));
    expect(copy.themeOverrides).toBeNull();
    expect(copy.themeId).toBeNull();
  });
});
