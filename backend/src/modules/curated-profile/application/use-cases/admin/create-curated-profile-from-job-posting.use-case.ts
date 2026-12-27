import { Inject, Injectable } from '@nestjs/common';
import { ConflictError, NotFoundError, ValidationError } from '../../../../../shared/domain/errors';
import { fail, Result } from '../../../../../shared/domain/result';
import { neutralSlugBase } from '../../../../../shared/domain/neutral-slug-base';
import {
  JOB_POSTING_READER,
  JobPostingReader,
} from '../../../../job-posting/application/ports/job-posting.reader';
import { NewCuratedProfileProps } from '../../../domain/entities/curated-profile.entity';
import {
  CURATED_PROFILE_REPOSITORY,
  CuratedProfileRepository,
} from '../../../domain/repositories/curated-profile.repository';
import {
  TAG_VOCABULARY_READER,
  TagVocabularyReader,
} from '../../../domain/repositories/tag-vocabulary.reader';
import { AccessToken } from '../../../domain/value-objects/access-token.vo';
import { copyProfileStructure } from '../../../domain/services/copy-profile-structure';
import { AdminCuratedProfileOutput } from '../../dto/curated-profile.admin-output';
import { findFreeSlug } from '../../services/find-free-slug';
import { CreateCuratedProfileUseCase } from './curated-profile-admin.use-cases';

export interface CreateFromJobPostingInput {
  jobPostingId: string;
  filterTags: readonly string[];
  title?: string;
  slug?: string;
  /** Perfil del que se copia la estructura (D5); sin él, los valores por defecto. */
  baseProfileId?: string;
}

/**
 * Borrador de un perfil curado desde una vacante importada (change `add-job-posting-intake`, D17).
 * `job-posting` solo **sugiere**; este caso de uso, de `curated-profile`, es el que crea. Los
 * `filterTags` deben existir en el vocabulario de los datos del owner (el mismo criterio que la
 * regla `curated.unmatched-filter-tag`), así el borrador nunca nace con un filtro vacío de
 * resultados. Nace `PRIVATE`, no enumerado y sin token: nadie lo ve hasta que el owner lo publique.
 * La vacante no se modifica; el perfil sí guarda su id en `sourceJobPostingId` (D1 de
 * `add-intake-smart-defaults`). Con `baseProfileId` hereda la estructura de otro perfil con
 * `copyProfileStructure` (la misma función de duplicar), nunca sus textos ni su visibilidad. El
 * slug es neutro (`neutralSlugBase`): sale del puesto o de la tecnología, nunca de la empresa.
 */
@Injectable()
export class CreateCuratedProfileFromJobPostingUseCase {
  constructor(
    @Inject(JOB_POSTING_READER) private readonly postings: JobPostingReader,
    @Inject(TAG_VOCABULARY_READER) private readonly vocabulary: TagVocabularyReader,
    @Inject(CURATED_PROFILE_REPOSITORY) private readonly repo: CuratedProfileRepository,
    private readonly createProfile: CreateCuratedProfileUseCase,
  ) {}

  async execute(
    input: CreateFromJobPostingInput,
  ): Promise<Result<AdminCuratedProfileOutput, NotFoundError | ValidationError | ConflictError>> {
    const posting = await this.postings.findDraftSource(input.jobPostingId);
    if (!posting) return fail(new NotFoundError('Vacante', input.jobPostingId));

    const tags = input.filterTags;
    if (tags.length === 0) {
      return fail(new ValidationError('Elegí al menos un tag', ['filterTags']));
    }
    if (new Set(tags).size !== tags.length) {
      return fail(new ValidationError('filterTags no admite tags repetidos', ['filterTags']));
    }
    const known = new Set((await this.vocabulary.read()).tags);
    const unknown = tags.filter((tag) => !known.has(tag));
    if (unknown.length > 0) {
      return fail(
        new ValidationError(`Estos tags no existen en tus datos: ${unknown.join(', ')}`, [
          'filterTags',
        ]),
      );
    }

    let structure: ReturnType<typeof copyProfileStructure> = {
      includeIds: [],
      excludeIds: [],
      themeId: null,
      themeOverrides: null,
      layout: 'classic',
      sectionsOrder: [],
      sectionsHidden: [],
    };
    if (input.baseProfileId !== undefined) {
      const base = await this.repo.findById(input.baseProfileId);
      if (!base) {
        return fail(new ValidationError('El perfil base ya no existe', ['baseProfileId']));
      }
      structure = copyProfileStructure(base);
    }

    const slug =
      input.slug ??
      (await findFreeSlug(
        this.repo,
        neutralSlugBase({ title: posting.title, company: posting.company, tags }),
        { includeBase: true },
      ));
    if (slug === null) {
      return fail(
        new ConflictError('Perfil curado', 'no hay un slug libre para este borrador; indicá uno'),
      );
    }

    const title = input.title?.trim() || posting.title;
    const props: NewCuratedProfileProps = {
      slug,
      title: { es: title, en: title },
      headline: {},
      description: null,
      roleType: null,
      techFocus: null,
      filterTags: [...tags],
      ...structure,
      visibility: 'PRIVATE',
      listed: false,
      accessToken: AccessToken.none(),
      sourceJobPostingId: posting.id,
    };
    // El mismo camino que crear a mano: validación de dominio y slug único (alias incluidos).
    return this.createProfile.execute(props);
  }
}
