import { Inject, Injectable } from '@nestjs/common';
import { CLOCK, Clock } from '../../../../shared/domain/clock';
import { Locale } from '../../../../shared/domain/i18n';
import { Ok, ok } from '../../../../shared/domain/result';
import {
  CERTIFICATION_REPOSITORY,
  CertificationRepository,
  EDUCATION_REPOSITORY,
  EducationRepository,
} from '../../../education/domain/repositories/education.repository';
import {
  CURATED_PROFILE_REPOSITORY,
  CuratedProfileRepository,
} from '../../../curated-profile/domain/repositories/curated-profile.repository';
import {
  EXPERIENCE_REPOSITORY,
  ExperienceRepository,
} from '../../../experience/domain/repositories/experience.repository';
import {
  FEATURED_REPOSITORY_REPOSITORY,
  FeaturedRepositoryRepository,
} from '../../../featured-repository/domain/repositories/featured-repository.repository';
import {
  PROFILE_REPOSITORY,
  ProfileRepository,
} from '../../../profile/domain/repositories/profile.repository';
import {
  PROJECT_REPOSITORY,
  ProjectRepository,
} from '../../../project/domain/repositories/project.repository';
import {
  SKILL_CATEGORY_REPOSITORY,
  SkillCategoryRepository,
} from '../../../skill/domain/repositories/skill-category.repository';
import {
  SOCIAL_LINK_REPOSITORY,
  SocialLinkRepository,
} from '../../../social-link/domain/repositories/social-link.repository';
import {
  PROFILE_VIEW_REPOSITORY,
  ProfileViewRepository,
} from '../../../analytics/domain/repositories/profile-view.repository';
import { HOME_SLUG } from '../../../curated-profile/application/services/profile-path';
import { NO_RECENT_VIEWS_DAYS } from '../../domain/rules/no-recent-views.rule';
import { CvActivitySnapshot } from '../../domain/cv-activity';
import { buildCvReport } from '../build-cv-report';
import { CvConsistencyReport } from '../cv-consistency.output';
import { toCvSnapshot } from '../to-cv-snapshot';

export interface RunCvConsistencyCheckInput {
  readonly locale: Locale;
}

/**
 * Revisión de consistencia del CV (D9 de `add-cv-consistency-rules`). Solo lee: una consulta
 * por repositorio, en paralelo y fijas (nueve), más una de visitas por perfil (D10 de
 * `add-application-follow-up`), sin importar cuántos ítems haya, y nunca llama a un método de
 * escritura. `asOf` es el mes UTC del reloj inyectado (D11).
 */
@Injectable()
export class RunCvConsistencyCheckUseCase {
  constructor(
    @Inject(PROFILE_REPOSITORY) private readonly profiles: ProfileRepository,
    @Inject(EXPERIENCE_REPOSITORY) private readonly experiences: ExperienceRepository,
    @Inject(SKILL_CATEGORY_REPOSITORY) private readonly skills: SkillCategoryRepository,
    @Inject(EDUCATION_REPOSITORY) private readonly education: EducationRepository,
    @Inject(CERTIFICATION_REPOSITORY) private readonly certifications: CertificationRepository,
    @Inject(PROJECT_REPOSITORY) private readonly projects: ProjectRepository,
    @Inject(FEATURED_REPOSITORY_REPOSITORY)
    private readonly repositories: FeaturedRepositoryRepository,
    @Inject(SOCIAL_LINK_REPOSITORY) private readonly socialLinks: SocialLinkRepository,
    @Inject(CURATED_PROFILE_REPOSITORY) private readonly curatedProfiles: CuratedProfileRepository,
    @Inject(PROFILE_VIEW_REPOSITORY) private readonly views: ProfileViewRepository,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  async execute(input: RunCvConsistencyCheckInput): Promise<Ok<CvConsistencyReport>> {
    const [
      profile,
      experiences,
      skillCategories,
      education,
      certifications,
      projects,
      repositories,
      socialLinks,
      curatedProfiles,
    ] = await Promise.all([
      this.profiles.findOne(),
      this.experiences.findAll(),
      this.skills.findAll(),
      this.education.findAll(),
      this.certifications.findAll(),
      this.projects.findAll(),
      this.repositories.findAll(),
      this.socialLinks.findAll(),
      this.curatedProfiles.findAll(),
    ]);
    const snapshot = toCvSnapshot({
      profile,
      experiences,
      skillCategories,
      education,
      certifications,
      projects,
      repositories,
      socialLinks,
      curatedProfiles,
    });
    const now = this.clock.now();
    const since = new Date(now.getTime() - NO_RECENT_VIEWS_DAYS * 24 * 60 * 60 * 1000);
    const viewed = new Map(
      (await this.views.countHumanViewsByProfileSince(since)).map((row) => [
        row.curatedProfileId,
        row.views,
      ]),
    );
    const activity: CvActivitySnapshot = {
      now,
      curatedProfiles: curatedProfiles.map((profile) => ({
        id: profile.id,
        visibility: profile.visibility,
        listed: profile.listed,
        archived: profile.isArchived,
        isHome: profile.slug === HOME_SLUG,
        createdAt: profile.createdAt ?? null,
        humanViewsInWindow: viewed.get(profile.id) ?? 0,
      })),
    };
    const asOf = now.toISOString().slice(0, 7);
    return ok(buildCvReport(snapshot, asOf, input.locale, activity));
  }
}
