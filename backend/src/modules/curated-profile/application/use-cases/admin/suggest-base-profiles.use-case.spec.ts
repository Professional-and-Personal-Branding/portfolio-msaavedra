import { NotFoundError } from '../../../../../shared/domain/errors';
import { JobPostingDraftSource } from '../../../../job-posting/application/ports/job-posting.reader';
import { CuratedProfile } from '../../../domain/entities/curated-profile.entity';
import { CuratedProfileRepository } from '../../../domain/repositories/curated-profile.repository';
import { AccessToken } from '../../../domain/value-objects/access-token.vo';
import { SuggestBaseProfilesForJobPostingUseCase } from './suggest-base-profiles.use-case';

const POSTING: JobPostingDraftSource = {
  id: 'jp1',
  title: 'Tech Lead Java',
  company: 'Acme Ejemplo',
  language: 'es',
  detectedTerms: ['java', 'kubernetes'],
};

const profile = (slug: string, filterTags: string[]): CuratedProfile =>
  CuratedProfile.create({
    id: `id-${slug}`,
    slug,
    title: { es: slug, en: slug },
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
    visibility: 'PRIVATE',
    accessToken: AccessToken.none(),
    sourceJobPostingId: null,
    views: 0,
  });

function setup(posting: JobPostingDraftSource | null, profiles: CuratedProfile[]) {
  const reader = { findDraftSource: jest.fn(() => Promise.resolve(posting)) };
  const repo = { findAll: jest.fn(() => Promise.resolve(profiles)) };
  const useCase = new SuggestBaseProfilesForJobPostingUseCase(
    reader,
    repo as unknown as CuratedProfileRepository,
  );
  return { useCase, reader, repo };
}

describe('SuggestBaseProfilesForJobPostingUseCase (D4)', () => {
  it('una vacante inexistente da NotFoundError y no lee perfiles', async () => {
    const { useCase, repo } = setup(null, []);
    const result = await useCase.execute({ jobPostingId: 'nope' });
    expect(!result.ok && result.error).toBeInstanceOf(NotFoundError);
    expect(repo.findAll).not.toHaveBeenCalled();
  });

  it('sin perfiles devuelve una lista vacía', async () => {
    const { useCase } = setup(POSTING, []);
    const result = await useCase.execute({ jobPostingId: 'jp1' });
    expect(result.ok && result.value).toEqual({ candidates: [] });
  });

  it('rankea con los detectedTerms del puerto y mapea la salida', async () => {
    const { useCase, reader } = setup(POSTING, [
      profile('solo-kube', ['kubernetes', 'x']),
      profile('java-puro', ['java']),
      profile('ajeno', ['dotnet']),
    ]);
    const result = await useCase.execute({ jobPostingId: 'jp1' });
    expect(reader.findDraftSource).toHaveBeenCalledWith('jp1');
    expect(result.ok && result.value.candidates).toEqual([
      {
        id: 'id-java-puro',
        slug: 'java-puro',
        title: { es: 'java-puro', en: 'java-puro' },
        visibility: 'PRIVATE',
        matchedTags: ['java'],
        matchedCount: 1,
        filterTagCount: 1,
      },
      {
        id: 'id-solo-kube',
        slug: 'solo-kube',
        title: { es: 'solo-kube', en: 'solo-kube' },
        visibility: 'PRIVATE',
        matchedTags: ['kubernetes'],
        matchedCount: 1,
        filterTagCount: 2,
      },
    ]);
  });
});
