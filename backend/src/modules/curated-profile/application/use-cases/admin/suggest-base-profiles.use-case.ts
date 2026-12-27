import { Inject, Injectable } from '@nestjs/common';
import { NotFoundError } from '../../../../../shared/domain/errors';
import { fail, ok, Result } from '../../../../../shared/domain/result';
import {
  JOB_POSTING_READER,
  JobPostingReader,
} from '../../../../job-posting/application/ports/job-posting.reader';
import {
  CURATED_PROFILE_REPOSITORY,
  CuratedProfileRepository,
} from '../../../domain/repositories/curated-profile.repository';
import { rankBaseProfiles } from '../../../domain/services/rank-base-profiles';
import { BaseProfileCandidatesOutput } from '../../dto/base-profile-candidates.output';

/**
 * Perfiles base sugeridos para una vacante (D4 de `add-intake-smart-defaults`). Lee la vacante por
 * el puerto de `job-posting` (solo sus `detectedTerms`, que sobreviven a la purga del texto) y
 * delega el orden en `rankBaseProfiles`, una función pura. Cuentan los perfiles de cualquier
 * visibilidad: un borrador anterior para un puesto parecido es una buena base. No escribe.
 */
@Injectable()
export class SuggestBaseProfilesForJobPostingUseCase {
  constructor(
    @Inject(JOB_POSTING_READER) private readonly postings: JobPostingReader,
    @Inject(CURATED_PROFILE_REPOSITORY) private readonly repo: CuratedProfileRepository,
  ) {}

  async execute(input: {
    jobPostingId: string;
  }): Promise<Result<BaseProfileCandidatesOutput, NotFoundError>> {
    const posting = await this.postings.findDraftSource(input.jobPostingId);
    if (!posting) return fail(new NotFoundError('Vacante', input.jobPostingId));

    const ranked = rankBaseProfiles(posting.detectedTerms, await this.repo.findAll());
    return ok({
      candidates: ranked.map((candidate) => ({
        id: candidate.profile.id,
        slug: candidate.profile.slug,
        title: candidate.profile.title,
        visibility: candidate.profile.visibility,
        matchedTags: candidate.matchedTags,
        matchedCount: candidate.matchedCount,
        filterTagCount: candidate.filterTagCount,
      })),
    });
  }
}
